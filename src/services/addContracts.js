/**
 * @fileoverview Contract deployment and the in-memory registry.
 * @description Deploys contracts, attaches existing ones, restores them
 * into the REPL, and deletes them. The registry array stays in this module
 * because `deleteContract` reassigns it. Listing and append live here too,
 * so nothing else has to import this module just to reach that array.
 * @module addContracts
 */

import { ethers } from 'ethers';
import fs from 'fs';
import { 
    provider,
    configFile
 } from './configSync.js';
import { allAccounts } from '../state/accounts.js';
import { r } from '../state/shell.js';
import { createContractProxy } from '../utils/contractProxy.js';
import { eventOf } from '../utils/event.js';
import { serializeBigInts } from '../utils/serialize.js';
import { buildJSONPath } from '../utils/paths.js';
import { w2cObj } from '../state/walletContracts.js';
import { 
    getContractJSON,
    updateContractJSON,
    contractsJSONPath,
    w2CJSONPath
} from '../utils/storage.js'

/**
 * In-memory contract registry, persisted to `contracts.json`.
 * This is an array of records, not an ethers `Map`.
 * It stays in this module because `deleteContract` reassigns the binding.
 * @type {Array<Object>}
 */
export let contracts = getContractJSON();

/**
 * Read every stored contract and refresh its balance from the active provider.
 * @async
 * @returns {Promise<Array<Object>>} Registry records with a live balance.
 * @example
 * const contractList = await getContArr();
 */
export async function getContArr() {
    let contractsArray = [];

    for (const x of contracts) {
        const balance = await provider.getBalance(x.address);

        contractsArray.push({
            index: x.index,
            name: x.name,
            address: x.address,
            chain: x.chain,
            chainId: x.chainId,
            deployType: x.deployType,
            balance,
            abiPath: x.abiPath
        });
    }

    return contractsArray;
}

/**
 * Append one contract record, reject a same-address same-chain duplicate,
 * stamp the proxy index, and write `contracts.json`.
 * @param {Object} contractRecord - Record to store. `index` is assigned here.
 * @param {Object} proxiedContract - Shell proxy. Receives `_contractIndex`.
 * @returns {number} Assigned zero-based registry index.
 * @throws {string} When the address is already registered on the same chain.
 */
export function appendContract(contractRecord, proxiedContract) {
    // Prepare contract record to store
    const index = contracts.length;
    const contractToStore = {index, ...contractRecord};
    // Checking duplication
    const isDuplicated = detectDupContract(contractToStore.address, contractToStore.chainId);
    if(isDuplicated.status) {
        throw `\u{1F6A8} Contracts may NOT be duplicated! You are adding contract index ${isDuplicated.index} again!`
    }
    // Store new record on contracts array
    contracts.push(contractToStore);
    // Set the index to call contract on the shell
    proxiedContract._contractIndex = index;
    // Store the new array on contracts.json instead the previous array
    updateContractJSON(contracts);
    return index;
}

/**
 * Replace the in-memory registry with the file in the current directory.
 * Called after `cd`, `pushd`, or `popd` so the shell follows the new project.
 * @returns {void}
 */
export function reloadContracts() {
    contracts = getContractJSON();
}

/**
 * Bind every stored contract on the REPL after startup.
 * The registry is already loaded from `contracts.json`. This only creates
 * the proxies and assigns them by name, so `Main.name()` works again.
 * It does not write `contracts.json` or `wallet2contract.json`.
 * A record whose ABI cannot be read is skipped.
 * @returns {Promise<void>}
 */
export async function bindStoredContracts() {
    if (!r || contracts.length === 0) return;

    let runner = provider;
    const walletIndex = configFile?.defaultWallet?.index;
    const account = Number.isInteger(walletIndex) ? allAccounts[walletIndex] : undefined;
    if (account?.privateKey) {
        runner = new ethers.Wallet(account.privateKey, provider);
    }

    for (const record of contracts) {
        try {
            if (!record?.name || !record?.address || !record?.abiPath) {
                throw new Error('stored record is incomplete');
            }
            if (!fs.existsSync(record.abiPath)) {
                throw new Error(`ABI not found at ${record.abiPath}`);
            }
            const abi = JSON.parse(fs.readFileSync(record.abiPath, 'utf8'));
            const instance = new ethers.Contract(record.address, abi, runner);
            const proxiedContract = createContractProxy(instance, provider, allAccounts);

            proxiedContract._contractIndex = record.index;
            proxiedContract._contractName = record.name;
            proxiedContract._contractChain = record.chain;
            proxiedContract._contractChainId = record.chainId;
            proxiedContract._contractDeployType = record.deployType;
            proxiedContract._contractProvider = provider;
            proxiedContract._contractABIPath = record.abiPath;

            r.context[record.name] = proxiedContract;
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error(`\u{26A0}\u{FE0F}  Could not restore ${record?.name || 'contract'}: ${message}`);
        }
    }
}

/**
 * Report whether this address is already registered on this chain.
 * @private
 * @param {string} contractAddr - Contract address to compare.
 * @param {string|bigint} chainId - Chain id to compare. Uses `==`.
 * @returns {{status: boolean, index: number}} `status` is true when a
 *   duplicate exists. `index` is that record's index, or `0` when there
 *   is no duplicate.
 */
function detectDupContract(contractAddr, chainId) {
    // Check if contract address is duplicated
    const foundDupContracts = contracts.filter(contract => contract.address == contractAddr);
    if(foundDupContracts) {
        let resultObj = {
            status: false,
            index: 0
        }
        for(let i = 0; i < foundDupContracts.length; i++) {
            // Check if the contract chain ID is duplicated
            if(foundDupContracts[i].chainId == chainId) {
                resultObj.status = true;// Duplicated
                resultObj.index = foundDupContracts[i].index;
                return resultObj;
            }
        }
        return resultObj;
    } else {
        return {
            status: false
        }
    }
}

/**
 * Deploy a new smart contract to the blockchain
 * @async
 * @param {string} contractName - Name of the contract to deploy
 * @param {Array} [args=[]] - Constructor arguments for the contract
 * @param {number} [accIndex=0] - Index of the account to deploy from
 * @param {string} [chain] - Optional custom chain URL
 * @param {string} [abiLoc] - Optional custom ABI file location
 * @param {string} [bytecodeLoc] - Optional custom bytecode file location.
 * @returns {Promise<Object>} Deployment transaction with shell fields
 *   (`ethershellIndex`, `address`, `name`, `chain`, `deployType`, and
 *   `eventValues` when the receipt has logs this ABI can parse). `data`
 *   is removed. Rejects after the error is logged.
 * @throws {Error} When the name is empty, the wallet index is out of range,
 *   artifacts cannot be read, or deployment fails.
 * @example
 * deploy('MyToken', [1000000], 0);
 */
export async function deploy(contractName, args, accIndex, chain, abiLoc, bytecodeLoc) {
    try {
        let currentProvider;
        let connectedChain;
        let wallet;

        if(!contractName) {
            throw new Error('\u{1F6A8} Contract name is empty');
        }

        const contractArgs = args || [];

        if(accIndex > allAccounts.length - 1) {
            throw new Error('\u{1F6A8} Wallet index is out of range');
        }

        if(chain) {
            currentProvider = new ethers.JsonRpcProvider(chain);
        } else {
            currentProvider = provider;
        }

        if(!accIndex && accIndex !== 0) {
            accIndex = configFile.defaultWallet.index;
        }

        wallet = new ethers.Wallet(allAccounts[accIndex].privateKey, currentProvider);
        connectedChain = await currentProvider.getNetwork();

        const buildJSON = JSON.parse(fs.readFileSync(buildJSONPath));
        const abiPath = abiLoc || buildJSON[`${contractName}_abi`];
        const bytecodePath = bytecodeLoc || buildJSON[`${contractName}_bytecode`];

        const abi  = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
        const bytecode = JSON.parse(fs.readFileSync(bytecodePath, 'utf8'));

        const factory = new ethers.ContractFactory(abi, bytecode, wallet);
        const deployTx = await factory.deploy(...contractArgs);
        await deployTx.waitForDeployment();

        // Update deployer contract list
        const contSpec = {
            address: deployTx.target,
            deployedOn: connectedChain.name,
            chainId: connectedChain.chainId,
            deployType: 'ethershell-deployed'
        }

        // Save on wallet2contract.json
        if (!Array.isArray(w2cObj[wallet.address])) {
            w2cObj[wallet.address] = [];
        }
        w2cObj[wallet.address].push(contSpec);
        fs.writeFileSync(w2CJSONPath, JSON.stringify(serializeBigInts(w2cObj), null, 2));

        // Decorate contract instance with metadata
        deployTx._contractName = contractName;
        deployTx._contractChain = connectedChain.name;
        deployTx._contractChainId = connectedChain.chainId;
        deployTx._contractDeployType = 'ethershell-deployed',
        deployTx._contractProvider = currentProvider;

        //////////////////////////////////

        // Create contract proxy
        // Get the contract instance from ethers
        const contractAbi = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
        const contractInstance = new ethers.Contract(deployTx.target, contractAbi, wallet);

        // Wrap the contract instace with proxy
        const proxiedContract = createContractProxy(contractInstance, currentProvider, allAccounts);

        proxiedContract._contractName = contractName;
        proxiedContract._contractChain = connectedChain.name;
        proxiedContract._contractChainId = connectedChain.chainId;
        proxiedContract._contractDeployType = 'ethershell-deployed';
        proxiedContract._contractProvider = currentProvider;
        proxiedContract._contractABIPath = abiPath;

        // Get the balance of the contract
        const balance = await currentProvider.getBalance(proxiedContract.target);

        // Create the contract record to store
        const contractRecord = {
            name: contractName,
            address: proxiedContract.target,
            chain: connectedChain.name,
            chainId: connectedChain.chainId,
            deployType: 'ethershell-deployed',
            balance,
            abiPath
        }
        
        // Store the contract record on shell memory (contracts array) and storage (contracts.json)
        const contractIndex = appendContract(contractRecord, proxiedContract);

        // Assign the final registry index to both instances
        deployTx._contractIndex = contractIndex;
        proxiedContract._contractIndex = contractIndex;

        // Expose the deployed contract in the interactive console
        r.context[contractName] = proxiedContract;

        ////////////////////////////////////////////

        const deployHash = deployTx.deploymentTransaction().hash;
        const tx = await currentProvider.getTransaction(deployHash);
        delete tx.data;

        // Get event values
        const tx1 = await currentProvider.getTransactionReceipt(deployHash);
        const eventValues = eventOf(contractInstance, tx1);

        // Decorate transaction object with metadata
        tx.ethershellIndex = deployTx._contractIndex;
        tx.address = deployTx.target;
        tx.name = deployTx._contractName;
        tx.chain = deployTx._contractChain;
        tx.deployType = deployTx._contractDeployType;

        if(eventValues) {
            tx.eventValues = eventValues;
        }
        
        return tx;
    } catch(err) {
        console.error(err);
        throw err;
    }
}

/**
 * Attach an already deployed contract and store it in the registry.
 * @async
 * @param {string} contractName - Name used in the REPL and in `build.json` lookups.
 * @param {string} contractAddr - Address of the deployed contract.
 * @param {number} [accIndex] - Wallet index. Defaults to the configured default wallet.
 * @param {string} abiLoc - ABI JSON path. Defaults to `${contractName}_abi` in `build.json`.
 * @param {string} [chain] - JSON-RPC URL. Defaults to the active provider.
 * @returns {Promise<Object|undefined>} Registry fields for the new contract, without the proxy.
 *   On failure the error message is printed once, without a stack trace, and the function returns.
 * @example
 * addContract('USDT', '0xdac17f958d2ee523a2206206994597c13d831ec7', 0, './abis/USDT.json');
 */
export async function addContract(contractName, contractAddr, accIndex, abiLoc, chain) {
    try {
        if (!contractAddr || !ethers.isAddress(contractAddr)) {
            throw new Error('\u{1F6A8} Contract address is missing or not a valid address.');
        }

        const currentProvider = chain ? new ethers.JsonRpcProvider(chain) : provider;
        const code = await currentProvider.getCode(contractAddr);
        if (!code || code === '0x' || code === '0x0') {
            throw new Error(`\u{1F6A8} No contract code at ${contractAddr} on this network.`);
        }

        const result = await _add(contractName, contractAddr, accIndex, abiLoc, chain);
        
        // Get the balance of the contract
        const balance = await result.provider.getBalance(result.address);

        // Create the contract record to store
        const contractRecord = {
            name: result.name,
            address: result.address,
            chain: result.chain,
            chainId: result.chainId,
            deployType: result.deployType,
            balance,
            abiPath: result.abiPath
        }

        // Store the contract record on shell memory (contracts array) and storage (contracts.json)
        result.index = appendContract(contractRecord, result.proxiedContract);

        // Destruct result to omit proxiedContract to return
        const {proxiedContract, ...rest} = result;

        return rest;
    } catch(err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(message);
    }
}

/**
 * Remove the selected contract(s) from memory, `contracts.json`,
 * and `wallet2contract.json`.
 * No argument removes every contract. Numeric `0` removes index 0.
 * @param {number|number[]} [contPointer] - One index, or several indexes.
 *   Omit to remove every contract.
 * @returns {Promise<void>}
 * @throws {string} When an index is out of range or the value is not an index.
 */
export async function deleteContract(contPointer) {
    if (!contPointer && contPointer != 0) {
        // Remove all contracts from array
        contracts = [];

        // Update contracts.json
        fs.writeFileSync(
            contractsJSONPath,
            JSON.stringify(contracts, null, 2)
        );

        // Remove all wallet-to-contract mappings
        for (const walletAddress of Object.keys(w2cObj)) {
            w2cObj[walletAddress] = [];
        }

        // Update wallet2contract.json
        fs.writeFileSync(
            w2CJSONPath,
            JSON.stringify(serializeBigInts(w2cObj), null, 2)
        );

        console.log('🗑️  All contracts removed successfully. Memory and storage updated!');
        return;
    } else if (typeof contPointer === 'number') {
        if (!(0 <= contPointer && contPointer < contracts.length)) {
            throw `\u{1F6A8} The contract index is INVALID.... Index must be between 0 and ${contracts.length - 1} `;
        }

        _deleteContract(contPointer);
    } else if (Array.isArray(contPointer)) {
        // Sort indices in descending order to avoid shifting issues
        const sortedIndices = [...contPointer].sort((a, b) => b - a);

        for (const contIndex of sortedIndices) {
            if (typeof contIndex !== 'number') {
                throw `\u{1F6A8} Only contract index is valid. Your input (${contPointer}) is NOT index`;
            }

            if (!(0 <= contIndex && contIndex < contracts.length)) {
                throw `\u{1F6A8} The contract index is INVALID.... Index must be between 0 and ${contracts.length - 1} `;
            }

            _deleteContract(contIndex);
        }
    } else {
        throw `\u{1F6A8} Only contract index or index array is valid. Your input (${contPointer}) is NOT valid`;
    }

    // Update contracts.json file
    const contractsObj = serializeBigInts(contracts);
    fs.writeFileSync(
        contractsJSONPath,
        JSON.stringify(contractsObj, null, 2)
    );

    console.log('🗑️  Contract removed successfully. Memory and storage updated!');
}

/**
 * Instantiates an existing contract and registers its proxy in the REPL.
 *
 * Resolves the provider, wallet, and ABI; creates a proxied ethers contract;
 * attaches shell metadata; and adds a contract reference to the selected
 * wallet's in-memory contract list.
 *
 * Does not append to the contract registry or write contracts.json.
 * The caller must assign the final registry index when adding a contract,
 * or restore the saved index when reinstantiating one.
 *
 * @private
 * @async
 * @param {string} contractName
 *   Name used for REPL registration and local-storage ABI lookup.
 * @param {string} contractAddr
 *   Address of the existing deployed contract.
 * @param {number} [accIndex]
 *   Wallet index. Defaults to configFile.defaultWallet.index.
 * @param {string} [abiLoc]
 *   ABI JSON file path. Defaults to the local-storage entry
 *   `${contractName}_abi`.
 * @param {string} [chain]
 *   JSON-RPC URL. Defaults to the currently configured provider.
 * @param {string} [deployType]
 *   Value stored on the wallet-to-contract record. Defaults to `pre-deployed`.
 * @returns {Promise<{
 *   index: number,
 *   name: string,
 *   address: string,
 *   chain: string,
 *   chainId: bigint,
 *   deployType: string,
 *   provider: import('ethers').JsonRpcProvider,
 *   abiPath: string,
 *   proxiedContract: import('ethers').Contract
 * }>}
 *   Contract metadata, the resolved ABI path, and the registered proxy.
 *   The returned index is provisional until the caller appends the record
 *   or restores its saved index.
 * @throws {Error}
 *   Rejects if the address is missing, the wallet or ABI cannot be loaded,
 *   provider communication fails, or contract initialization fails.
 */
async function _add(contractName, contractAddr, accIndex, abiLoc, chain, deployType) {
    let currentProvider;
    let connectedChain;
    let wallet;

    if(!contractAddr) {
        throw new Error('\u{1F6A8} Contract address may not be null or undefined!');
    }

    if(chain) {
        currentProvider = new ethers.JsonRpcProvider(chain);
    } else {
        currentProvider = provider;
    }

    if(!accIndex && accIndex !== 0) {
        accIndex = configFile.defaultWallet.index;
    }

    wallet = new ethers.Wallet(allAccounts[accIndex].privateKey, currentProvider);
    connectedChain = await currentProvider.getNetwork();

    const buildJSON = JSON.parse(fs.readFileSync(buildJSONPath));
    const abiPath = abiLoc || buildJSON[`${contractName}_abi`];
    const abi  = JSON.parse(fs.readFileSync(abiPath, 'utf8'));

    const newContract = new ethers.Contract(contractAddr, abi, wallet);

    // Create contract proxy
    // Wrap the contract instace with proxy
    const proxiedContract = createContractProxy(newContract, currentProvider, allAccounts);

    proxiedContract._contractIndex = contracts.length;
    proxiedContract._contractName = contractName;
    proxiedContract._contractChain = connectedChain.name;
    proxiedContract._contractChainId = connectedChain.chainId;
    proxiedContract._contractDeployType = 'ethershell-deployed';
    proxiedContract._contractProvider = currentProvider;
    proxiedContract._contractABIPath = abiPath;

    // Add to REPL context with proxy
    r.context[contractName] = proxiedContract;

    // Update deployer contract list
    const contSpec = {
        address: newContract.target,
        deployedOn: connectedChain.name,
        chainId: connectedChain.chainId,
        deployType: deployType || 'pre-deployed'
    }

    // Save on wallet2contract.json
    if (!Array.isArray(w2cObj[wallet.address])) {
        w2cObj[wallet.address] = [];
    }
    w2cObj[wallet.address].push(contSpec);
    fs.writeFileSync(w2CJSONPath, JSON.stringify(serializeBigInts(w2cObj), null, 2));

    // Decorate contract instance with metadata
    newContract._contractIndex = contracts.length;
    newContract._contractName = contractName;
    newContract._contractChain = connectedChain.name;
    newContract._contractChainId = connectedChain.chainId;
    newContract._contractDeployType = 'pre-deployed',
    newContract._contractProvider = currentProvider;

    // Add result
    const result = {
        index: newContract._contractIndex,
        name: newContract._contractName,
        address: newContract.target,
        chain: newContract._contractChain,
        chainId: newContract._contractChainId,
        deployType: newContract._contractDeployType,
        provider: newContract._contractProvider,
        abiPath,
        proxiedContract,
    }

    return result;
}

/**
 * Remove the selected contract from memory, contracts.json,
 * and wallet2contract.json.
 * @param {number} contPointer
 */
function _deleteContract(contPointer) {
    const removedContract = contracts[contPointer];

    // Remove the contract from contracts array
    contracts.splice(contPointer, 1);

    // Update remaining contract indexes
    for (let i = contPointer; i < contracts.length; i++) {
        contracts[i].index = i;
    }

    // Remove the contract from wallet2contract.json by address
    removeContractFromW2C(removedContract.address);
}

/**
 * Removes a contract address from every wallet entry in
 * wallet2contract.json and saves the updated file.
 * @param {string} contractAddress
 */
function removeContractFromW2C(contractAddress) {
    if (!contractAddress) {
        return;
    }

    let removed = false;

    for (const walletAddress of Object.keys(w2cObj)) {
        const walletContracts = w2cObj[walletAddress];

        if (!Array.isArray(walletContracts)) {
            continue;
        }

        const filteredContracts = walletContracts.filter(
            contract =>
                String(contract.address).toLowerCase() !==
                String(contractAddress).toLowerCase()
        );

        if (filteredContracts.length !== walletContracts.length) {
            w2cObj[walletAddress] = filteredContracts;
            removed = true;
        }
    }

    if (removed) {
        fs.writeFileSync(
            w2CJSONPath,
            JSON.stringify(serializeBigInts(w2cObj), null, 2)
        );
    }
}
