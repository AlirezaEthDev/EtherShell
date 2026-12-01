/**
 * @fileoverview Network provider management for Ethereum connections
 * @description Manages JSON-RPC provider connections to Ethereum networks,
 * allowing users to switch between different networks and retrieve network information.
 * @module network
 */

import {
    currentUrl,
    setCurrentUrl,
    provider,
    setProvider,
    defaultUrl,
    changeProvider
} from './configSync.js';

/**
 * Set a new network provider
 * @async
 * @param {string} url - JSON-RPC endpoint URL.
 * @returns {Promise<{URL: string, name: string, chainId: bigint}|undefined>}
 *   Connected network, or `undefined` when the connection fails (the error is logged).
 * @example
 * await set('https://mainnet.infura.io/v3/YOUR-PROJECT-ID');
 */
export async function set(url){
    try{
        setProvider(url);
        setCurrentUrl(url);
        const result = await provider.getNetwork();
        const network = {
            URL: currentUrl,
            name: result.name,
            chainId: result.chainId
        }    
        changeProvider(currentUrl);
        return network;
    }catch(err){
        console.error(err);
    }
}

/**
 * Get current network information
 * @async
 * @returns {Promise<{URL: string, name: string, chainId: bigint}|undefined>}
 *   Current network, or `undefined` when the provider cannot be queried
 *   (the error is logged).
 * @example
 * await get(); // { URL: '...', name: 'mainnet', chainId: 1n }
 */
export async function get(){
    try{
        const result = await provider.getNetwork();
        const network = {
            URL: currentUrl,
            name: result.name,
            chainId: result.chainId
        }    
        return network;
    }catch(err){
        console.error(err);
    }
}

/**
 * Get the built-in default network URL.
 * This is not the saved endpoint. It is always the local-node default.
 * @returns {{URL: string}|undefined} `{ URL: defaultUrl }`, or `undefined`
 *   if reading it throws (the error is logged).
 * @example
 * getDefault(); // { URL: 'http://127.0.0.1:8545' }
 */
export function getDefault(){
    try{
        const result = {
            URL: defaultUrl
        }
        return result;
    }catch(err){
        console.error(err);
    }
}