/**
 * @fileoverview Shell configuration and the active JSON-RPC provider.
 * @description Loads `ethershell/config.json` on import, creates the provider,
 * and fills a missing default wallet from the account list. Writes the file
 * back at the end of import. This module must not import services: account
 * data comes from `state/accounts.js`, and the version parser is a leaf.
 * @module configSync
 */

import { extractLoadableVersion } from '../utils/compilerVersion.js';
import { allAccounts } from '../state/accounts.js';
import { serializeBigInts } from '../utils/serialize.js';
import fs from 'fs';
import path from 'path';
import { ethers } from 'ethers';
import solc from 'solc';
import { configPath } from '../utils/paths.js';

export { configPath };

// Sync Config Memory with Storage Config:
/**
 * Default JSON-RPC URL for local Ethereum node
 * @constant {string}
 */
export const defaultUrl = 'http://127.0.0.1:8545' ;

/**
 * Currently active network URL
 * @type {string}
 */
export let currentUrl;

/**
 * Ethers.js JSON-RPC provider instance
 * @type {ethers.JsonRpcProvider}
 */
export let provider 

/**
 * Global compiler configuration state
 * @type {Object}
 * @property {boolean} optimizer - Whether gas optimizer is enabled
 * @property {number} optimizerRuns - Number of optimizer runs
 * @property {boolean} viaIR - Whether to use IR-based code generation
 */
export let compConfig = {};

/**
 * JSON file fields of compiler configuration
 * @type {Object}
 * @property {string} version - Current Solidity compiler version
 * @property {boolean} optimizer - Whether gas optimizer is enabled
 * @property {number} optimizerRuns - Number of optimizer runs
 * @property {boolean} viaIR - Whether to use IR-based code generation
 */
export let configFile = { 
    providerEndpoint: '',
    defaultWallet: {},
    compiler: {} 
  };

/**
 * Global compiler configuration state
 * @type {Object}
 * @property {boolean} optimizer - Whether gas optimizer is enabled
 * @property {number} optimizerRuns - Number of optimizer runs
 * @property {boolean} viaIR - Whether to use IR-based code generation
 */
let storedCompConfig;

/**
 * Object containing properties of config file
 * @type {Object}
 */
let configObj = {
        providerEndpoint: "http://127.0.0.1:8545",
        defaultWallet: {},
        compiler: {
            version: "v0.8.29+commit.ab55807c",
            optimizer: false,
            viaIR: false,
            optimizerRuns: 200,
            compilePath: "./build"
        }
    }

/**
 * Read `config.json` from the current working directory into memory
 * and write it back. A missing file is created with the defaults.
 * `cd`, `pushd`, and `popd` call this after the directory has changed.
 * @returns {void}
 */
export function reloadConfig() {
  let storedUrl;
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  if(!fs.existsSync(configPath)){
    storedCompConfig = null;
    storedUrl = null;
    configObj = {
        providerEndpoint: "http://127.0.0.1:8545",
        defaultWallet: {},
        compiler: {
            version: "v0.8.29+commit.ab55807c",
            optimizer: false,
            viaIR: false,
            optimizerRuns: 200,
            compilePath: "./build"
        }
    };
  } else {
      configObj = JSON.parse(fs.readFileSync(configPath));
      storedCompConfig = configObj;
      storedUrl = configObj.providerEndpoint;
  }

  if(storedUrl) {
      provider = new ethers.JsonRpcProvider(storedUrl);
      currentUrl = storedUrl;
      configFile.providerEndpoint = storedUrl;
  } else {
      provider = new ethers.JsonRpcProvider(defaultUrl);
      currentUrl = defaultUrl;
      configFile.providerEndpoint = defaultUrl;
  }

  const stored = storedCompConfig?.compiler ?? {};
  const defaultVersion = stored.version ?? extractLoadableVersion(solc.version());
  configFile.compiler = {
    version: defaultVersion,
    versions: stored.versions ?? [defaultVersion],
    overrides: stored.overrides ?? {},
    evmVersion: stored.evmVersion ?? null,   // null = compiler default
    optimizer: stored.optimizer ?? false,
    viaIR: stored.viaIR ?? false,
    optimizerRuns: stored.optimizerRuns ?? 200,
    compilePath: stored.compilePath ?? './build'
  };
  Object.assign(compConfig, {
    optimizer: configFile.compiler.optimizer,
    viaIR: configFile.compiler.viaIR,
    optimizerRuns: configFile.compiler.optimizerRuns,
    compilePath: configFile.compiler.compilePath
  });

  if(allAccounts && allAccounts.length > 0) {
      const defWallet = configObj.defaultWallet;
      if(defWallet && defWallet.address) {
          configFile.defaultWallet = serializeBigInts(defWallet);
      } else {
          configFile.defaultWallet = serializeBigInts(allAccounts[0]);
      }
  } else {
      configFile.defaultWallet = {};
  }

  fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
}

reloadConfig();

/**
 * Replace the in-memory JSON-RPC provider.
 * Does not write `config.json`. The argument is a URL, despite the name.
 * @param {string} newProvider - JSON-RPC endpoint URL.
 * @returns {void}
 */
export function setProvider(newProvider) {
    provider = new ethers.JsonRpcProvider(newProvider);
}

/**
 * Replace the in-memory network URL.
 * Does not write `config.json` and does not reconnect.
 * @param {string} newUrl - JSON-RPC endpoint URL.
 * @returns {void}
 */
export function setCurrentUrl(newUrl) {
    currentUrl = newUrl;
}

/**
 * Replace the in-memory config object.
 * Does not write `config.json`.
 * @param {Object} newConfig - Full config object.
 * @returns {void}
 */
export function setConfigFile(newConfig) {
    configFile = newConfig;
}

/**
 * Return the in-memory config object.
 * @returns {Object} Provider endpoint, default wallet, and compiler settings.
 */
export function getConfigInfo() {
    return configFile; 
}

/**
 * Return the in-memory default wallet.
 * @returns {Object} Default wallet record, or `{}` when none is set.
 */
export function getDefaultAccount() {
    return configFile.defaultWallet;
}

/**
 * Copy of the current compiler settings.
 * Re-exported by the build service as the `compInfo` command.
 * @returns {Object} Shallow copy of `configFile.compiler`.
 * @example
 * const opts = getCompilerOptions();
 */
export function getCompilerOptions() {
  return { ...configFile.compiler };
}

/**
 * Persist a new provider endpoint on the config object and in `config.json`.
 * Does not replace the live provider. {@link setProvider} does that.
 * @param {string} url - JSON-RPC endpoint URL.
 * @returns {void}
 */
export function changeProvider(url) {
    configFile.providerEndpoint = url;
    fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
}