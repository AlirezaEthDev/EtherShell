/**
 * @fileoverview JSON persistence for EtherShell runtime data.
 * @description Read and write the wallet list, the contract registry, and
 * the wallet-to-contract map. Creates a missing file as an empty array or
 * object. Does not import services or state.
 * @module storage
 */

import fs from 'fs';
import { serializeBigInts } from './serialize.js';
import {
    walletJSONPath,
    contractsJSONPath,
    w2CJSONPath
} from './paths.js';

export { walletJSONPath, contractsJSONPath, w2CJSONPath };

/**
 * Write the contract registry to `contracts.json`.
 * Bigints are stringified first.
 * @param {Array<Object>} contractArr - Registry records to persist.
 * @returns {void}
 * @example
 * updateContractJSON([{ name: 'MyToken', address: '0xabc...' }]);
 */
export function updateContractJSON(contractArr) {
    const contractObj = serializeBigInts(contractArr);
    fs.writeFileSync(contractsJSONPath, JSON.stringify(contractObj, null, 2));
}

/**
 * Load the contract registry from `contracts.json`.
 * @returns {Array<Object>} Stored records, or `[]` when the file is missing or blank.
 */
export function getContractJSON() {
    return returnArrJSON(contractsJSONPath);
}

/**
 * Load the wallet-to-contract map from `wallet2contract.json`.
 * A missing or blank file is created as `{}` and returned as an object.
 * @returns {Record<string, Array<Object>>}
 */
export function getW2CJSON() {
    if (!fs.existsSync(w2CJSONPath)) {
        fs.writeFileSync(w2CJSONPath, '{}');
        return {};
    }
    const w2cJSON = fs.readFileSync(w2CJSONPath, 'utf8');
    // Treat an empty/whitespace-only file as an empty object
    if (w2cJSON.trim().length === 0) {
        fs.writeFileSync(w2CJSONPath, '{}');
        return {};
    }
    return JSON.parse(w2cJSON);
}

/**
 * Write the wallet list to `wallets.json`.
 * Bigints are stringified first.
 * @param {Array<Object>} walletArr - Wallet records to persist.
 * @returns {void}
 * @example
 * updateWalletJSON([{
 *   index: allAccounts.length,
 *   address: newAccount.address,
 *   privateKey: privKeyArr,
 *   type: 'user-imported',
 *   contracts: []
 * }]);
 */
export function updateWalletJSON(walletArr) {
    const walletObj = serializeBigInts(walletArr);
    fs.writeFileSync(walletJSONPath, JSON.stringify(walletObj, null, 2));
}

/**
 * Load wallets from `wallets.json`.
 * @returns {Array<Object>} Stored wallets, or `[]` when the file is missing or blank.
 */
export function getWalletJSON() {
    return returnArrJSON(walletJSONPath);
}

/**
 * Read a JSON array from `filePath`.
 * Creates `[]` when the file is missing or contains only whitespace.
 * Does not create missing parent directories.
 * @param {string} filePath - Path to a JSON array file.
 * @returns {Array<unknown>}
 */
export function returnArrJSON(filePath) {
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, '[]');
        return [];
    }
    const contractJSON = fs.readFileSync(filePath, 'utf8');
    // Treat an empty/whitespace-only file as an empty array
    if (contractJSON.trim().length === 0) {
        fs.writeFileSync(filePath, '[]');
        return [];
    }
    return JSON.parse(contractJSON);
}
