import type { DepMap, ResolvedDependency } from './depmap';

/** One third-party package the platform itself loads into every app frame. */
export interface PlatformPackage {
  /** The exact version the platform asks for. */
  readonly version: string;
  /** npm's `dist.integrity` of that version's tarball. Site-main's build checks the tarball
   *  against it before it hashes the files the sandbox will accept. */
  readonly integrity: string;
  /** The files a boot reads, for a package that loads file by file (`package.json` is always
   *  one). They are fetched together, and a cache zip carries them; any other file is fetched
   *  when something imports it. Absent for a package that loads as its npm tarball. */
  readonly bootFiles?: readonly string[];
}

/** The key a package's hash has in the host's manifest when it loads as one npm tarball, where
 *  a package that loads file by file has one key per file. */
export const PLATFORM_TARBALL_KEY = 'package.tgz';

/**
 * The third-party packages that load beside the SDK because the platform needs them, not
 * because the app chose them (SDK_PACKAGING_SPEC §5.2, IR-150). `core-js`,
 * `react-error-boundary` and `react-refresh` come from `augmentDependencies`, `react` and
 * `react-dom` are the SDK's peers, and `scheduler` is what `react-dom` depends on.
 *
 * The one home for these versions. The sandbox asks for them and refuses other bytes, and
 * site-main builds the host's hashes from them. To change one, set its version and copy
 * `npm view <name>@<version> dist.integrity`. `react`, `react-dom` and `scheduler` move
 * together: React refuses to run beside another version of `react-dom`.
 *
 * `core-js` loads as its tarball: an app needs about a hundred of its files, nine imports
 * deep, and hashing all 3740 would add some 400 KB to the manifest the host sends. The rest
 * load file by file, because `react-dom`'s tarball is six times the size of what a page runs.
 * Include both branches of the CommonJS entry points: the sandbox scans both even when
 * evaluation uses only the development build.
 */
export const PLATFORM_PACKAGES = Object.freeze({
  'core-js': {
    version: '3.51.0',
    integrity: 'sha512-7bDKx/5jm5MxzsXxc93g6Z2+4ZsuT/MddrfRmTDJNAkWsYWHU8EVNEsBiIEWnMAMCHMmRfUEjkuo3jeNBOIHRw==',
  },
  react: {
    version: '19.3.1',
    integrity: 'sha512-QNhWdt7nrgVWWQG58QuGsAR3jv3Hbe4mb4vz7w2csnHavciZJgda1CPNaldF6eVxv90ud3jUXpKlHL69gO38yw==',
    bootFiles: [
      'index.js',
      'jsx-runtime.js',
      'jsx-dev-runtime.js',
      'cjs/react.development.js',
      'cjs/react.production.js',
      'cjs/react-jsx-runtime.development.js',
      'cjs/react-jsx-runtime.production.js',
      'cjs/react-jsx-dev-runtime.development.js',
      'cjs/react-jsx-dev-runtime.production.js',
    ],
  },
  'react-dom': {
    version: '19.3.1',
    integrity: 'sha512-Y0bARz53lhEC1NMCASs0/j+faB/zqt3R8hpvg1e8+61ZVJ4UL0UdC4cBbXfZMcIuhrfgeILTLe+ZeBCavQPtKQ==',
    bootFiles: [
      'index.js',
      'client.js',
      'cjs/react-dom.development.js',
      'cjs/react-dom.production.js',
      'cjs/react-dom-client.development.js',
      'cjs/react-dom-client.production.js',
    ],
  },
  'react-error-boundary': {
    version: '6.1.6',
    integrity: 'sha512-CDXPnXDGyFIbkwaaJ6u+xgsRmJhSi6YdgUDW1vnyKHfXp1a9pfAlM+ZET2CDu80/A+8iRcmXN0NSY9BCCoWP5A==',
    bootFiles: [
      'dist/react-error-boundary.js',
    ],
  },
  'react-refresh': {
    version: '0.11.0',
    integrity: 'sha512-F27qZr8uUqwhWZboondsPx8tnC3Ct3SxZA3V5WyEvujRyyNv0VYPhoBg1gZ8/MV5tubQp76Trw8lTv9hzRBa+A==',
    bootFiles: [
      'runtime.js',
      'cjs/react-refresh-runtime.development.js',
      'cjs/react-refresh-runtime.production.min.js',
    ],
  },
  scheduler: {
    version: '0.28.0',
    integrity: 'sha512-juorfCmIkIw8tT+p5BXSm6PJjQF/ycEYmKyzURCIt/RaZIhL+PulbQ9Yu2z1HdOJDdqDTlxA1+xKBmHXJsczAw==',
    bootFiles: [
      'index.js',
      'cjs/scheduler.development.js',
      'cjs/scheduler.production.js',
    ],
  },
} satisfies Record<string, PlatformPackage>);

const BY_NAME: ReadonlyMap<string, PlatformPackage> = new Map(Object.entries(PLATFORM_PACKAGES));

/** The platform's entry for `name` at exactly `version`, or undefined. */
export function platformPackage(name: string, version: string): PlatformPackage | undefined {
  const entry = BY_NAME.get(name);
  return entry?.version === version ? entry : undefined;
}

/**
 * Hold a CDN's answer to the platform's versions. A package requested at exactly the
 * platform's version resolves to it whatever the CDN answered, or if it did not answer, so
 * the CDN cannot move the app to a version the host has no hash for. `scheduler` follows
 * `react-dom`, unless the app asks for `scheduler` itself. A package the app requests at
 * another version or as a range is the app's choice, and its answer is returned as it came.
 * The sandbox passes `covered` to leave out a package its host sent no hashes for.
 */
export function pinPlatformPackages<T extends ResolvedDependency>(
  requested: DepMap,
  resolved: readonly T[],
  covered: (name: string, version: string) => boolean = () => true,
): Array<T | ResolvedDependency> {
  const pins = new Map<string, ResolvedDependency>();
  for (const [name, version] of Object.entries(requested)) {
    if (platformPackage(name, version) && covered(name, version)) pins.set(name, { n: name, v: version, d: 0 });
  }
  const reactDom = pins.has('react-dom') || resolved.some((d) => d.n === 'react-dom' && platformPackage(d.n, d.v));
  const { version: scheduler } = PLATFORM_PACKAGES.scheduler;
  if (reactDom && requested.scheduler === undefined && covered('scheduler', scheduler)) {
    pins.set('scheduler', { n: 'scheduler', v: scheduler, d: 1 });
  }
  const out: Array<T | ResolvedDependency> = [];
  const applied = new Set<string>();
  for (const dep of resolved) {
    if (applied.has(dep.n)) continue;
    const pin = pins.get(dep.n);
    if (pin) {
      applied.add(dep.n);
      pins.delete(dep.n);
    }
    // The same record when nothing changes: a caller may tell its sources apart by identity.
    out.push(pin && pin.v !== dep.v ? { ...dep, v: pin.v } : dep);
  }
  return [...out, ...pins.values()];
}
