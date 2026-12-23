import type { DepMap } from '../depmap';
import { PLATFORM_PACKAGES } from '../platformPackages';

// Chain-selection logic moved from
// sandbox/src/bundler/presets/react/ReactPreset.ts (`mapTransformers`),
// restricted to the source-module types this package owns. The CSS/asset
// branches stay in the sandbox preset (this package transpiles source modules,
// not styles); the MDX branch now lives HERE too (MDX_CONTENT_COLLECTIONS_SPEC
// §1.1) so the CLI can pre-transpile `.mdx` through the identical chain.
//
// The two Babel configs and the regexes are reproduced VERBATIM from the
// sandbox preset; they pick which of the three chain variants a file gets and so
// are part of the byte-identity contract (§4.4):
//   - app-root .md/.mdx           -> MDX compile + Babel(react-refresh) + react-refresh wrap
//   - app-root js/jsx/mjs/cjs/tsx  -> Babel(react-refresh) + react-refresh wrap
//   - everything else covered (.ts/.mts/.cts, anything under /node_modules/)
//     -> plain Babel(react), no HMR instrumentation
// Note the original asymmetry, preserved deliberately: the app-root regexes are
// case-insensitive (MDX + js/jsx/tsx) and exclude `/node_modules/`; the fallback
// regex is case-sensitive and excludes bare `.ts` only via `.d.ts`.

/** Babel config for app-root files that receive HMR instrumentation. */
export const REACT_REFRESH_BABEL_CONFIG = {
  presets: [['react', { runtime: 'automatic' }]],
  plugins: [
    ['react-refresh/babel', { skipEnvCheck: true }],
    '@babel/plugin-transform-explicit-resource-management',
  ],
};

/** Babel config for the non-app-root / non-refresh variant (`.ts`, node_modules). */
export const PLAIN_BABEL_CONFIG = {
  presets: [['react', { runtime: 'automatic' }]],
};

// App-root `.md`/`.mdx` (the `mdx?` alternative of the sandbox preset's outer
// regex). MDX is app-root-only — a `/node_modules/` `.mdx` is owned by no branch,
// matching the sandbox (whose js/ts fallback regex never matches `.md(x)`).
const MDX_APP_ROOT_RE = /^(?!\/node_modules\/).*\.mdx?$/i;
const APP_ROOT_REFRESH_RE = /^(?!\/node_modules\/).*\.((m|c)?jsx?|tsx)$/i;
const COVERED_RE = /\.(m|c)?(t|j)sx?$/;

export type ReactChain =
  | {
      variant: 'react-refresh';
      babelConfig: typeof REACT_REFRESH_BABEL_CONFIG;
      /** `.md`/`.mdx`: run the MDX compile stage before Babel. */
      mdx?: boolean;
    }
  | { variant: 'plain'; babelConfig: typeof PLAIN_BABEL_CONFIG };

/**
 * True for the source-module types this package transpiles into artifacts
 * (`.ts .tsx .js .jsx` + their `.m`/`.c` variants excluding `.d.ts`, **and**
 * app-root `.md`/`.mdx`). The CLI uses this to decide which files to
 * pre-transpile; it is the atomic coverage switch — it widens to `.mdx` only
 * because `transformFile` below can now compile MDX
 * (MDX_CONTENT_COLLECTIONS_SPEC §1.1).
 */
export function isTransformable(filepath: string): boolean {
  return selectReactChain(filepath) !== null;
}

/** Pick the chain variant for a path, or `null` if this preset doesn't own it. */
export function selectReactChain(filepath: string): ReactChain | null {
  if (MDX_APP_ROOT_RE.test(filepath)) {
    return { variant: 'react-refresh', babelConfig: REACT_REFRESH_BABEL_CONFIG, mdx: true };
  }
  if (APP_ROOT_REFRESH_RE.test(filepath)) {
    return { variant: 'react-refresh', babelConfig: REACT_REFRESH_BABEL_CONFIG };
  }
  if (COVERED_RE.test(filepath) && !filepath.endsWith('.d.ts')) {
    return { variant: 'plain', babelConfig: PLAIN_BABEL_CONFIG };
  }
  return null;
}

/**
 * The `core-js` version the platform adds to every app's input DepMap (its home is
 * `PLATFORM_PACKAGES`): the sandbox's presets and the CLI's tests import it, and the CLI's own
 * `core-js` dependency is checked against it by `check:platform-provided`.
 */
export const PLATFORM_CORE_JS_VERSION = PLATFORM_PACKAGES['core-js'].version;

/**
 * The react preset's dependency augmentation, moved verbatim from
 * `ReactPreset.augmentDependencies`. The CLI needs this to compute the same
 * input DepMap the runtime resolves (`computeInputDepMap`). The versions are exact,
 * so the CDN does not choose them. Mutates and returns the passed map, matching the
 * sandbox.
 */
export function augmentDependencies(dependencies: DepMap): DepMap {
  if (!dependencies['react-refresh']) {
    dependencies['react-refresh'] = PLATFORM_PACKAGES['react-refresh'].version;
  }
  dependencies['core-js'] = PLATFORM_CORE_JS_VERSION;
  dependencies['react-error-boundary'] = PLATFORM_PACKAGES['react-error-boundary'].version;
  return dependencies;
}
