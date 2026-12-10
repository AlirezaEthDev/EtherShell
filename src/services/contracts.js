/**
 * @fileoverview Contract registry queries.
 * @description Looks up contracts by index, address, or name. The registry
 * array and the wallet-to-contract map are owned elsewhere. `w2cObj` is
 * re-exported so existing imports from this module keep working.
 * @module contracts
 */

import { ethers } from 'ethers';
import { getContArr } from './addContracts.js';

export { w2cObj } from '../state/walletContracts.js';

/**
 * Get contract(s) information
 * @async
 * @param {number|string|null} [contPointer] - Index, address, or name.
 *   A falsy value other than numeric `0` returns every contract.
 * @returns {Promise<Array<Object>|Object|undefined>} One record, every record,
 *   or `undefined` when nothing matches.
 * @throws {Error} When `contPointer` is not a number, address, or string.
 * @example
 * await getContracts(); // Get all contracts
 * await getContracts(0); // Get contract by index
 * await getContracts('0x1234...'); // Get contract by address
 * await getContracts('MyToken'); // Get contract by name
 */
export async function getContracts(contPointer) {
    const contArray = await getContArr();
    let result;

    if(!contPointer && contPointer != 0) {
        result = contArray;
    } else if(typeof contPointer === 'number') {
        result = contArray[contPointer];
    } else if(ethers.isAddress(contPointer)) {
        const index = contArray.findIndex(contract => contract.address == contPointer);
        result = contArray[index];
    } else if(typeof contPointer === 'string') {
        const index = contArray.findIndex(contract => contract.name == contPointer);
        result = contArray[index];
    } else {
        throw new Error('\u{1F6A8} Input is NOT valid!');
    }

    return result;
}
