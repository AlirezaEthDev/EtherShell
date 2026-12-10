/**
 * @fileoverview Account deletion and chain lookups.
 * @description Internal helpers for the wallet commands. Deletes accounts
 * across the three live arrays, reads nonce and balance, and writes the
 * default wallet into config. Does not own the arrays or load the wallet
 * file at startup.
 * @module accounter
 */

import { allAccounts, accounts, hdAccounts } from '../state/accounts.js';
import { provider, configFile, configPath } from '../services/configSync.js';
import fs from 'fs';
import { serializeBigInts } from './serialize.js';
import { w2cObj } from '../state/walletContracts.js';
import { walletJSONPath } from './paths.js';

/**
 * Delete account(s) by index
 * @param {number|Array<number>|null} index - Account index, array of indices, or null to delete all
 * @returns {void}
 * @example
 * deleteByIndex(0); // Delete account at index 0
 * deleteByIndex([1, 3, 5]); // Delete multiple accounts
 * deleteByIndex(null); // Delete all accounts
 */
export function deleteByIndex(index) {
    if (Array.isArray(index)) {
        deleteByIndexArr(index);
    } else if (typeof index === 'number') {
        _deleteBySingIndex(index);
        // Update wallet json file
        fs.writeFileSync(walletJSONPath, JSON.stringify(allAccounts, null, 2));
    } else if (index === null || index === undefined) {
        _deleteAll();
    }
}

/**
 * Delete multiple accounts by array of indices
 * @param {Array<number>} indices - Array of account indices to delete
 * @returns {void}
 * @example
 * deleteByIndexArr([0, 2, 4]);
 */
export function deleteByIndexArr(indices) {
    if (!indices || !indices.length) {
        console.error('\u{1F6A8} Empty input is NOT valid!');
        return;
    }
    
    // Sort indices in descending order to avoid shifting issues
    const sortedIndices = [...indices].sort((a, b) => b - a);
    
    // Delete each index from highest to lowest
    for (const index of sortedIndices) {
        _deleteBySingIndex(index);
    }
    // Update wallet json file
    fs.writeFileSync(walletJSONPath, JSON.stringify(allAccounts, null, 2));
}

/**
 * Get account information including balance and nonce
 * @async
 * @param {number|Array<number>} index - One account index, or a list of them.
 * @returns {Promise<Object|Array<Object>|string|undefined>} One account for a
 *   single index. For a list, the accounts from lowest index to highest.
 *   `undefined` when `index` is neither a number nor an array, or when the
 *   list is empty (an error is logged).
 * @example
 * await getAccountInfo(0);
 * await getAccountInfo([0, 1, 2]);
 */
export async function getAccountInfo(index) {
    if (Array.isArray(index)) {
        return await _getAccArrInfo(index);
    } else if (typeof index === 'number') {
        return await _getAccountInfo(index);
    }
}

/**
 * Checks if an imported wallet added before or not.
 * @param {string|Array<string>} privKeyArr - Account private key or array of private keys
 * @returns {Object}
 * @example
 * detectDupWallet('0x12cb...');
 * detectDupWallet(['0x12cb...','0x34cd...', ...]);
 */
export function detectDupWallet(privKeyArr) {
    if(typeof privKeyArr === 'string') {
        return _findDupWalletByKey(privKeyArr);
    }

    if(Array.isArray(privKeyArr)) {
       return  _findDupWalletByArr(privKeyArr);
    }
}

/**
 * Get information for multiple accounts (internal)
 * @private
 * @async
 * @param {Array<number>} _indices - Account indexes.
 * @returns {Promise<Array<Object>|string|undefined>} Account info from the
 *   lowest index to the highest. `undefined` when the list is empty.
 */
async function _getAccArrInfo(_indices) {
    if (!_indices || !_indices.length) {
        console.error('\u{1F6A8} Empty input is NOT valid!');
        return;
    }

    // Sort indices in descending order to avoid shifting issues
    const sortedIndices = [..._indices].sort((a, b) => a - b);
    
    // Return each wallet from lowest index to highest
    let walletInfoArr = [];
    for (const index of sortedIndices) {
        walletInfoArr.push(await _getAccountInfo(index));
    }
    if (!walletInfoArr) {
        return `\u{1F6A8} There are not such wallets!`;
    } else {
        return walletInfoArr;
    }
}

/**
 * Get information for a single account (internal)
 * @private
 * @async
 * @param {number} _index - Account index in `allAccounts`.
 * @returns {Promise<Object>} Account fields plus `nonce` and `balance`.
 *   HD accounts also include `phrase`, `path`, and `depth`.
 */
async function _getAccountInfo(_index) {
    const accInfo = {
        index: allAccounts[_index].index,
        address: allAccounts[_index].address,
        privateKey: allAccounts[_index].privateKey,
        type: allAccounts[_index].type,
        nonce: 0,
        balance: 0
    }
    accInfo.nonce = await provider.getTransactionCount(accInfo.address);
    accInfo.balance = await provider.getBalance(accInfo.address);
    // For HD account
    if(allAccounts[_index].phrase) {
        accInfo.phrase = allAccounts[_index].phrase;
        accInfo.path = allAccounts[_index].path;
        accInfo.depth = allAccounts[_index].depth;
    }

    return accInfo;
}

/**
 * Delete a single account by index (internal implementation)
 * @private
 * @param {number|null} _index - Account index or null to clear all
 * @returns {void}
 */
function _deleteBySingIndex(_index) {
    const accountIndex = allAccounts.findIndex(acc => acc.index === _index);
    if (accountIndex === -1) {
        console.error(`\u{1F6A8} Wallet index ${_index} is NOT valid!`);
        return;
    }
    const removedAccount = allAccounts[accountIndex];
    // Remove its contract mapping
    delete w2cObj[removedAccount.address];
    // Remove the exact same object from every account collection
    allAccounts.splice(accountIndex, 1);
    const regularIndex = accounts.indexOf(removedAccount);
    if (regularIndex !== -1) {
        accounts.splice(regularIndex, 1);
    }
    const hdIndex = hdAccounts.indexOf(removedAccount);
    if (hdIndex !== -1) {
        hdAccounts.splice(hdIndex, 1);
    }
    // Reindex only once; accounts and hdAccounts share these objects
    allAccounts.forEach((account, index) => {
        account.index = index;
    });
    // Clear default wallet only if the removed wallet was default
    if (configFile.defaultWallet?.address === removedAccount.address) {
        deleteDefaultAccount();
    }
}

/**
 * Find a duplicated wallet using passed private key
 * @private
 * @param {string} privKey - Account private key
 * @returns {Object}
 */
function _findDupWalletByKey(privKey) {
    const foundWallet = allAccounts.find(wallet => wallet.privateKey == privKey);
    if(foundWallet) {
        return {
            status: true,
            privateKey: privKey,
            index: foundWallet.index
        }
    } else {
        return {
            status: false
        }
    }
}

/**
 * Find a duplicated wallet using passed private key array
 * @private
 * @param {Array<string>} privKeyArr - Account private key array
 * @returns {Object}
 */
function _findDupWalletByArr(privKeyArr) {
        for(let i = 0; i < privKeyArr.length; i++) {
            const foundWallet = allAccounts.find(wallet => wallet.privateKey == privKeyArr[i]);
            if(foundWallet) {
                return {
                    status: true,
                    privateKey: privKeyArr[i],
                    index: foundWallet.index
                }
            }
        }
        return {
            status: false
        }
}

/**
 * Removes all accounts from storage and memory
 * @private
 * @returns {null}
 */
function _deleteAll() {
    allAccounts.splice(0);
    accounts.splice(0);
    hdAccounts.splice(0);
    deleteDefaultAccount();
    fs.writeFileSync(walletJSONPath, JSON.stringify([], null, 2));
    return;
}

/**
 * Updates default account in config file
 * @param {Object} account - // The given account to set as default account
 */
export function setDefaultAccount(account) {
    configFile.defaultWallet = serializeBigInts(account);
    fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
}

/**
 * Deletes default account from config file
 */
export function deleteDefaultAccount() {
    configFile.defaultWallet = {};
    fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
}
