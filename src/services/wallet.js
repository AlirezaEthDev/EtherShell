/**
 * @fileoverview Ethereum wallet commands.
 * @description Creates, imports, deletes, and inspects regular and HD wallets,
 * including node-managed accounts derived from the public local-node mnemonic.
 * Live arrays live in `state/accounts.js` and are re-exported here.
 * Wallet-file helpers live in `utils/storage.js`.
 * @module wallet
 */

import { ethers } from 'ethers';
import { provider } from './configSync.js';
import { 
    deleteByIndex, 
    deleteByIndexArr, 
    getAccountInfo, 
    detectDupWallet,
    setDefaultAccount
 } from '../utils/accounter.js';
import { w2CJSONPath } from '../utils/paths.js';
import { updateWalletJSON, getContractJSON } from '../utils/storage.js';
import { w2cObj } from '../state/walletContracts.js';
import { allAccounts, accounts, hdAccounts } from '../state/accounts.js';
import fs from 'fs';
import { serializeBigInts } from '../utils/serialize.js';

export { allAccounts, accounts, hdAccounts };

/**
 * Add accounts from private key(s)
 * @param {string|Array<string>} privKeyArr - Single private key or array of private keys
 * @throws {Error} If no private key is provided
 * @example
 * addAccounts('0x1234...');
 * addAccounts(['0x1234...', '0x5678...']);
 */
export function addAccounts(privKeyArr) {
    if(!privKeyArr){
        throw `\u{1F6A8} You need to add at least one private key. If you have no private key you can create new accounts by 'newAccounts()'! `;
    }

    if(!privKeyArr.length){
        throw `\u{1F6A8} You need to add at least one private key. If you have no private key you can create new accounts by 'newAccounts()'! `;
    }

    let newAccObj;
    const dupWallet = detectDupWallet(privKeyArr);

    if(dupWallet.status) {
        throw `\u{1F6A8} Wallets may NOT be duplicated! You are adding wallet index ${dupWallet.index} again!`
    }

    const newFrom = allAccounts.length;

    if(typeof privKeyArr === 'string'){
        const newAccount = new ethers.Wallet(privKeyArr, provider);
        newAccObj = {
            index: allAccounts.length,
            address: newAccount.address,
            privateKey: privKeyArr,
            type: 'user-imported'
        }
        allAccounts.push(newAccObj);
        updateWalletJSON(allAccounts);
        newAccObj.index = allAccounts.length - 1;
        accounts.push(newAccObj);
        return allAccounts[newFrom];
    }

    if(Array.isArray(privKeyArr)){
        privKeyArr.map(privKey => {
            const newAccount = new ethers.Wallet(privKey, provider);
            newAccObj = {
                index: allAccounts.length,
                address: newAccount.address,
                privateKey: privKey,
                type: 'user-imported'
            }
            allAccounts.push(newAccObj);
            updateWalletJSON(allAccounts);
            newAccObj.index = allAccounts.length - 1;
            accounts.push(newAccObj);
        });

        return allAccounts.slice(newFrom);
    }
}

/**
 * Add HD wallets from a mnemonic phrase
 * @param {string} phrase - BIP39 mnemonic phrase
 * @param {number} [count=10] - Number of accounts to derive from the mnemonic
 * @example
 * addHD('witch collapse practice feed shame open despair creek road again ice least', 5);
 */
export function addHD(phrase, count = 10) {
    return _deriveHDAccounts(phrase, count, 'user-imported');
}

/**
 * Create new random accounts
 * @param {number} [count=1] - Number of accounts to create
 * @example
 * createAccounts(3);
 */
export function createAccounts(count = 1) {
    const newAccounts = Array.from({length: count}, () => ethers.Wallet.createRandom());
    const newFrom = accounts.length;
    let newAccObj;

    for(let i = 0; i < newAccounts.length; i++) {
        newAccObj = {
            index: allAccounts.length,
            address:  newAccounts[i].address,
            privateKey: newAccounts[i].privateKey,
            type: 'user-generated'
        }
        allAccounts.push(newAccObj);
        newAccObj.index = allAccounts.length - 1;
        accounts.push(newAccObj);

    }
    updateWalletJSON(allAccounts);
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return allAccounts.slice(newFrom);
}

/**
 * Create new HD wallet with random mnemonic
 * @param {number} [count=10] - Number of accounts to derive
 * @example
 * createHD(5);
 */
export function createHD(count = 10) {
    const hdNode = ethers.HDNodeWallet.createRandom();
    const newFrom = allAccounts.length;
    let newAccObj;
    
    for (let i = 0; i < count; i++) {
        const hdWallet = hdNode.derivePath(i.toString());
        newAccObj = {
            index: allAccounts.length,
            address: hdWallet.address,
            phrase: hdWallet.mnemonic.phrase,
            privateKey: hdWallet.privateKey,
            type: 'user-generated',
            path: hdWallet.path,
            depth: hdWallet.depth
        }
        allAccounts.push(newAccObj);
        newAccObj.index = allAccounts.length - 1;
        hdAccounts.push(newAccObj);
    }
    updateWalletJSON(allAccounts);
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return allAccounts.slice(newFrom);
}

/**
 * Get all accounts (imported, generated, HD, and node-managed)
 * @example
 * getAllAccounts();
 */
export function getAllAccounts() {
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return allAccounts;
}

/**
 * Get regular accounts (imported and generated only)
 * @example
 * getAccounts();
 */
export function getAccounts() {
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return accounts;
}

/**
 * Get HD accounts only
 * @example
 * getHDAccounts();
 */
export function getHDAccounts() {
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return hdAccounts;
}

/**
 * Delete account(s) by index, address, mnemonic, or a list of indexes.
 * No argument deletes every account. Exactly one branch runs.
 * @param {number|string|Array<number>|null} [accPointer] - Index, address,
 *   mnemonic, or indexes. Omit to delete every account.
 * @returns {Array<Object>} The accounts that remain.
 * @throws {string} When the value is not an index, address, mnemonic, or index list.
 * @example
 * deleteAccount(0); // Delete by index
 * deleteAccount('0x1234...'); // Delete by address
 * deleteAccount([0, 2, 5]); // Delete multiple by indices
 * deleteAccount('witch collapse...'); // Delete all accounts from mnemonic
 * deleteAccount(); // Delete all accounts
 */
export function deleteAccount(accPointer) {
    if(!accPointer && accPointer !== 0) {
        deleteByIndex(null);
    } else if(typeof accPointer === 'number') {
        deleteByIndex(accPointer);
    } else if(ethers.isAddress(accPointer)) {
        const index = allAccounts.findIndex(wallet => wallet.address === accPointer);

        if(index !== -1) {
            deleteByIndex(index);
        }
    } else if(Array.isArray(accPointer)) {
        deleteByIndexArr(accPointer);
    } else if(ethers.Mnemonic.isValidMnemonic(accPointer)) {

        // Find which accounts to be deleted
        const indicesToDelete = [];
            
        for(let i = 0; i < allAccounts.length; i++) {
            if(allAccounts[i].phrase === accPointer) {
                indicesToDelete.push(allAccounts[i].index);
            }
        }

        // Sort in descending order and delete from highest to lowest
        indicesToDelete.sort((a, b) => b - a);

        // Delete accounts
        for(let i = 0; i < indicesToDelete.length; i++) {
            deleteByIndex(indicesToDelete[i]);
        }
    } else {
        throw `\u{1F6A8} Input ${accPointer} is NOT valid. Valid values are wallet index, address, and mnemonic.`;
    }
    fs.writeFileSync(w2CJSONPath, JSON.stringify(serializeBigInts(w2cObj), null, 2));
    return allAccounts
}

/**
 * Default BIP39 mnemonic used by local development nodes
 * (Hardhat Network, Anvil, ...). Its keys are PUBLIC: never use them on main net.
 * @type {string}
 */
export const LOCAL_NODE_MNEMONIC =
    'test test test test test test test test test test test junk';

/**
 * Connect to the wallets of a local development node (Hardhat, Anvil, ...).
 * Nodes never expose their private keys over JSON-RPC, but their default
 * accounts come from a well-known mnemonic, so the accounts are derived from
 * `LOCAL_NODE_MNEMONIC`. They keep their private keys (so they can also sign
 * offline) and are stored with the type 'node-managed'.
 * For a node started with a custom mnemonic use `addHD(phrase)` instead.
 * @async
 * @param {number} [count] - Accounts to derive. Defaults to the number of
 * accounts the connected node reports (20 for Hardhat, 10 for Anvil), or 10.
 * @returns {Promise<Array<Object>|undefined>} The newly added accounts
 * @example
 * await connectWallet();
 * await connectWallet(5);
 */
export async function connectWallet(count) {
    try {
        let nodeAddresses = [];
        try {
            nodeAddresses = (await provider.listAccounts()).map(acc => acc.address);
        } catch {
            // Node unreachable or does not expose accounts; fall back to defaults
        }

        const newAccounts = _deriveHDAccounts(
            LOCAL_NODE_MNEMONIC,
            count ?? (nodeAddresses.length || 10),
            'node-managed'
        );

        // Warn if the node does not actually hold these accounts
        if (nodeAddresses.length && !nodeAddresses.includes(newAccounts[0].address)) {
            console.warn(
                '\u{2622}  The connected node does not manage these accounts. ' +
                'It may have been started with a different mnemonic.'
            );
        }
        return newAccounts;
    } catch(err) {
        console.error(err);
    }
}

/**
 * Get detailed wallet information including balance and nonce
 * @async
 * @param {number|string|Array} accPointer - Account index, address, or array of indices
 * @throws {Error} If input is empty or invalid
 * @example
 * await getWalletInfo(0); // Get info by index
 * await getWalletInfo('0x1234...'); // Get info by address
 * await getWalletInfo([0, 1, 2]); // Get info for multiple accounts
 */
export async function getWalletInfo(accPointer) {
    try {
        if(!accPointer && accPointer != 0) {
            throw new Error('\u{1F6A8} Empty input is NOT valid!');
        }

        if(typeof accPointer === 'number') {
            const index = allAccounts.findIndex(wallet => wallet.index == accPointer);
            return await getAccountInfo(index);
        }

        if(ethers.isAddress(accPointer)) {
            const index = allAccounts.findIndex(wallet => wallet.address == accPointer);
            return await getAccountInfo(index);
        }

        if(Array.isArray(accPointer)) {
            return await getAccountInfo(accPointer);
        }
    
    } catch(err) {
        console.error(err);
    }
}

/**
 * Changes the default account in config file by user
 * @param {number | string} accPointer 
 * @throws {Error} If input is empty or invalid
 */
export function changeDefaultAccount(accPointer) {
    try {
        if(!accPointer && accPointer != 0) {
            throw new Error('\u{1F6A8} Empty input is NOT valid!');
        }

        if(typeof accPointer === 'number') {
            const index = allAccounts.findIndex(wallet => wallet.index == accPointer);
            setDefaultAccount(allAccounts[index]);
        }

        if(ethers.isAddress(accPointer)) {
            const index = allAccounts.findIndex(wallet => wallet.address == accPointer);
            setDefaultAccount(allAccounts[index]);
        }

        if(ethers.isHexString(accPointer, 32)) {
            const dupWallet = detectDupWallet(accPointer);
            if(dupWallet.status) {
                throw `\u{1F6A8} Wallets may NOT be duplicated! You are adding wallet index ${dupWallet.index} again!`
            }
            const newAccount = new ethers.Wallet(accPointer, provider);
            const newAccObj = {
                index: allAccounts.length,
                address: newAccount.address,
                privateKey: accPointer,
                type: 'user-imported'
            }
            allAccounts.push(newAccObj);
            accounts.push(newAccObj);
            updateWalletJSON(allAccounts);
            setDefaultAccount(newAccObj);
        }
    
    } catch(err) {
        console.error(err);
    }
}

/**
 * Returns the deployed contracts of specific wallet
 * @param {Number} pointer 
 * @returns {Array}
 */
export function contractOf(pointer) {
    let walletAddr;
    // If the pointer is wallet index
    if(typeof pointer === 'number') {
        // Check the index is valid
        if(0 <= pointer && pointer <= allAccounts.length - 1) {
            walletAddr = allAccounts[pointer].address;
        } else {
            throw `\u{1F6A8} Wallet index is NOT valid. Valid value is integer between 0 and ${allAccounts.length - 1}`;
        }
        // If the pointer is wallet address
    } else if(ethers.isAddress(pointer)) {
        // Check the wallet address exists
        const wallet = allAccounts.find(
            account => account.address?.toLowerCase() === pointer.toLowerCase()
        );
        if (!wallet) {
            throw `\u{1F6A8} Wallet address NOT imported before!`;
        }
        walletAddr = wallet.address;
    } else {
        throw `\u{1F6A8} The input is neither index nor address!`
    }
    // Return deployed contracts of wallet
    if(!Array.isArray(w2cObj[walletAddr])) {
        w2cObj[walletAddr] = [];
    }
    return w2cObj[walletAddr].map((spec) => withDeployType(spec));
}

/**
 * Registry index and deployType for one wallet-to-contract record.
 * `index` is the contract's index in `contracts.json`, not its place
 * in this wallet's list. Older records that do not store `deployType`
 * take it from the matching registry entry.
 * @param {Object} spec
 * @returns {Object}
 */
function withDeployType(spec) {
    const found = getContractJSON().find((contract) =>
        String(contract.address).toLowerCase() === String(spec.address).toLowerCase()
        && String(contract.chainId) === String(spec.chainId)
    );
    return {
        index: found?.index ?? null,
        address: spec.address,
        deployedOn: spec.deployedOn,
        chainId: spec.chainId,
        deployType: spec.deployType ?? found?.deployType ?? null
    };
}

/**
 * Derive HD accounts from a mnemonic and store them with the given type
 * @private
 * @param {string} phrase - BIP39 mnemonic phrase
 * @param {number} count - Number of accounts to derive
 * @param {string} type - Account type, e.g. 'user-imported' or 'node-managed'
 * @returns {Array<Object>} The newly added accounts
 */
function _deriveHDAccounts(phrase, count, type) {
    const newFrom = allAccounts.length;
    let newAccObj;
    // Normalize the phrase (trim + collapse whitespace) and derive from the ROOT
    // node ('m'), so account i is the standard m/44'/60'/0'/0/i used by
    // MetaMask, Hardhat and Anvil.
    const normalizedPhrase = phrase.trim().split(/\s+/).join(' ');
    const hdNode = ethers.HDNodeWallet.fromPhrase(normalizedPhrase, undefined, 'm');

    const existingPhrase = allAccounts.find(wallet => wallet.phrase == normalizedPhrase);
    if(existingPhrase) {
        throw `\u{1F6A8} HD wallet with this mnemonic phrase already exists at index ${existingPhrase.index}!`
    }
    
    for (let i = 0; i < count; i++) {
        const hdWallet = hdNode.derivePath(`44'/60'/0'/0/${i}`);
        const dupHDWallet = detectDupWallet(hdWallet.privateKey);
        if(dupHDWallet.status) {
            throw `\u{1F6A8}  Wallets may NOT be duplicated! You are adding wallet index ${dupHDWallet.index} again!`
        } else {
            newAccObj = {
                index: allAccounts.length,
                address: hdWallet.address,
                phrase: hdWallet.mnemonic.phrase,
                privateKey: hdWallet.privateKey,
                type,
                path: hdWallet.path,
                depth: hdWallet.depth
            },
            allAccounts.push(newAccObj);
            newAccObj.index = allAccounts.length - 1;
            hdAccounts.push(newAccObj);
        }
    }
    updateWalletJSON(allAccounts);
    console.info('\u{2622}  The generated accounts are NOT safe. Do NOT use them on mainnet!');
    return allAccounts.slice(newFrom);
}