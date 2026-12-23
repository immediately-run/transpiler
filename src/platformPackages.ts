/** One third-party package the platform itself loads into every app frame. */
export interface PlatformPackage {
  /** The exact version the platform asks for. */
  readonly version: string;
  /** npm's `dist.integrity` of that version's tarball. Site-main's build checks the tarball
   *  against it before it hashes the files the sandbox will accept. */
  readonly integrity: string;
}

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
 */
export const PLATFORM_PACKAGES = Object.freeze({
  'core-js': {
    version: '3.51.0',
    integrity: 'sha512-7bDKx/5jm5MxzsXxc93g6Z2+4ZsuT/MddrfRmTDJNAkWsYWHU8EVNEsBiIEWnMAMCHMmRfUEjkuo3jeNBOIHRw==',
  },
  react: {
    version: '19.3.1',
    integrity: 'sha512-QNhWdt7nrgVWWQG58QuGsAR3jv3Hbe4mb4vz7w2csnHavciZJgda1CPNaldF6eVxv90ud3jUXpKlHL69gO38yw==',
  },
  'react-dom': {
    version: '19.3.1',
    integrity: 'sha512-Y0bARz53lhEC1NMCASs0/j+faB/zqt3R8hpvg1e8+61ZVJ4UL0UdC4cBbXfZMcIuhrfgeILTLe+ZeBCavQPtKQ==',
  },
  'react-error-boundary': {
    version: '6.1.6',
    integrity: 'sha512-CDXPnXDGyFIbkwaaJ6u+xgsRmJhSi6YdgUDW1vnyKHfXp1a9pfAlM+ZET2CDu80/A+8iRcmXN0NSY9BCCoWP5A==',
  },
  'react-refresh': {
    version: '0.11.0',
    integrity: 'sha512-F27qZr8uUqwhWZboondsPx8tnC3Ct3SxZA3V5WyEvujRyyNv0VYPhoBg1gZ8/MV5tubQp76Trw8lTv9hzRBa+A==',
  },
  scheduler: {
    version: '0.28.0',
    integrity: 'sha512-juorfCmIkIw8tT+p5BXSm6PJjQF/ycEYmKyzURCIt/RaZIhL+PulbQ9Yu2z1HdOJDdqDTlxA1+xKBmHXJsczAw==',
  },
} satisfies Record<string, PlatformPackage>);
