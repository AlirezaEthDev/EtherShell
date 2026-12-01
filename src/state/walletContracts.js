/**
 * @fileoverview Wallet-to-contract map.
 * @description `w2cObj` is keyed by deployer address. Callers mutate it
 * in place and never reassign the binding, so it can live outside the
 * contract service. That used to be exported from `contracts.js`, which
 * pulled wallet code and contract commands into a cycle.
 * @module state/walletContracts
 */

import { getW2CJSON } from '../utils/storage.js';

/**
 * Deployer address to the contract specs recorded for that wallet.
 * Empty arrays are preserved. Missing keys are created by the caller.
 * @type {Record<string, Array<{address: string, deployedOn: string, chainId: string|bigint}>>}
 */
export const w2cObj = getW2CJSON();
