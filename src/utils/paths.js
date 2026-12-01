/**
 * @fileoverview Runtime paths under `./ethershell`.
 * @description Single source for on-disk locations. No imports, so every
 * other module can depend on this file without creating a cycle.
 * Paths stay relative to `process.cwd()` — the directory where the
 * shell was started — which is the existing EtherShell behavior.
 * @module paths
 */

/**
 * Persisted shell configuration (provider, default wallet, compiler).
 * @type {string}
 */
export const configPath = './ethershell/config.json';

/**
 * Persisted wallet records, including private keys.
 * @type {string}
 */
export const walletJSONPath = './ethershell/wallets.json';

/**
 * Persisted contract registry.
 * @type {string}
 */
export const contractsJSONPath = './ethershell/contracts.json';

/**
 * Map of deployer address to the contracts recorded for that wallet.
 * @type {string}
 */
export const w2CJSONPath = './ethershell/wallet2contract.json';

/**
 * Map of contract name to ABI and bytecode artifact paths.
 * @type {string}
 */
export const buildJSONPath = './ethershell/build.json';

/**
 * Directory of downloaded soljson builds.
 * @type {string}
 */
export const compilersDir = './ethershell/compilers';
