/**
 * @fileoverview Pure Solidity version-string parsing.
 * @description Leaf module. Config bootstrap needs this at import time, and
 * the compiler loader needs it too. Keeping it here stops `configSync` from
 * importing the compiler loader (that import was a cycle).
 * @module compilerVersion
 */

/**
 * Extract the loadable solc id from a full version string.
 * @param {string} fullVersion - Full version, for example
 *   `"0.8.20+commit.a1b79de6.Emscripten.clang"`.
 * @returns {string} Loadable id, for example `"v0.8.20+commit.a1b79de6"`.
 * @throws {Error} If `fullVersion` does not contain a version and commit hash.
 * @example
 * extractLoadableVersion("0.8.20+commit.a1b79de6.Emscripten.clang");
 * // "v0.8.20+commit.a1b79de6"
 */
export function extractLoadableVersion(fullVersion) {
  // Match version number and commit hash from full version string
  const match = fullVersion.match(/(\d+\.\d+\.\d+)\+commit\.([a-f0-9]+)/);
  if (!match) {
    throw new Error(`\u{1F6A8} Unable to extract version from: ${fullVersion}`);
  }
  return `v${match[1]}+commit.${match[2]}`;
}
