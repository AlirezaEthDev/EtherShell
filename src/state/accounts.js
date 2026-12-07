/**
 * @fileoverview In-memory wallet collections.
 * @description Owns the live account arrays and loads them from
 * `wallets.json` before config or wallet commands run. Config reads the
 * default wallet from here without importing the wallet service.
 * Arrays are mutated in place (`push`, `splice`). They are not reassigned
 * after this module finishes initializing.
 * @module state/accounts
 */

import { getWalletJSON } from '../utils/storage.js';

/**
 * Every account: imported, generated, HD, and node-managed.
 * @type {Array<Object>}
 */
export let allAccounts = getWalletJSON();

/**
 * Regular accounts only (entries with no mnemonic phrase).
 * @type {Array<Object>}
 */
export let accounts = [];

/**
 * HD accounts only (entries that store a mnemonic phrase).
 * @type {Array<Object>}
 */
export let hdAccounts = [];

/**
 * Split a wallet list into regular accounts and HD accounts.
 * An entry is HD when it has a `phrase` property.
 * @param {Array<Object>} allAccArr - Combined wallet list.
 * @returns {{memAccArr: Array<Object>, memHDAccArr: Array<Object>}}
 */
export function updateAccountMemory(allAccArr) {
    let memAccArr = [];
    let memHDAccArr = [];
    for(let i = 0; i < allAccArr.length; i++) {
        if(allAccArr[i].phrase) {
            memHDAccArr.push(allAccArr[i])
        } else {
            memAccArr.push(allAccArr[i]);
        }
    }
    return {
        memAccArr,
        memHDAccArr
    }
}

const { memAccArr, memHDAccArr } = updateAccountMemory(allAccounts);
accounts = memAccArr;
hdAccounts = memHDAccArr;

/**
 * Replace the in-memory wallet lists with `wallets.json` from the
 * current working directory. Array identities stay the same.
 * @returns {void}
 */
export function reloadAccounts() {
    const loaded = getWalletJSON();
    allAccounts.splice(0, allAccounts.length, ...loaded);
    const split = updateAccountMemory(allAccounts);
    accounts.splice(0, accounts.length, ...split.memAccArr);
    hdAccounts.splice(0, hdAccounts.length, ...split.memHDAccArr);
}
