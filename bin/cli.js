#!/usr/bin/env node

/**
 * @fileoverview EtherShell REPL entry point.
 * @description Prints the package version for `--version` / `-v` and exits.
 * Otherwise starts the interactive shell, attaches it for service code,
 * and binds every command on `context`. Command bodies live in services.
 * This module must not be imported by services.
 * @module cli
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packagePath = join(dirname(fileURLToPath(import.meta.url)), '../package.json');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
const args = process.argv.slice(2);

if (args.includes('--version') || args.includes('-v')) {
    console.log(packageJson.version);
    process.exit(0);
}

const repl = (await import('repl')).default;
const util = await import('util');
const { customEval } = await import('../src/utils/replHelper.js');
const { transformBareCommand } = await import('../src/utils/commandParser.js');
const { attachShell } = await import('../src/state/shell.js');
const {
    updateCompiler,
    currentCompiler,
    compilerOptions,
    getCompilerOptions,
    compile,
    changeCompPath,
    flatten,
    addCompiler,
    removeCompiler,
    compOverride,
    setEvmVersion
} = await import('../src/services/build.js');
const { set, get, getDefault } = await import('../src/services/network.js');
const { deleteDirectory } = await import('../src/services/files.js');
const {
    addAccounts,
    getAccounts,
    createAccounts,
    deleteAccount,
    createHD,
    getHDAccounts,
    addHD,
    getAllAccounts,
    connectWallet,
    getWalletInfo,
    changeDefaultAccount,
    contractOf
} = await import('../src/services/wallet.js');
const { deploy, addContract, restoreContract, deleteContract } = await import('../src/services/addContracts.js');
const { getContracts } = await import('../src/services/contracts.js');
const { getConfigInfo, getDefaultAccount } = await import('../src/services/configSync.js');
const { addCmd, cmds, removeCmd, loadUserCommands } = await import('../src/services/userCommands.js');
const {
    changeDir,
    currentDir,
    listDir,
    pushd,
    popd
} = await import('../src/services/directory.js');
const { printBanner } = await import('../src/utils/banner.js');
const { help, about } = await import('../src/services/help.js');

printBanner();

/**
 * REPL instance for EtherShell interactive environment
 * @type {repl.REPLServer}
 * @description Creates and configures the REPL server with custom evaluation
 * and output formatting
 */
export const r = repl.start({
    prompt: 'EtherShell> ',
    ignoreUndefined: true,
    eval: (input, replContext, filename, callback) => {
        const transformedInput = transformBareCommand(input, r.context);
        customEval(transformedInput, replContext, filename, callback);
    },
    writer: output => {
        return util.inspect(output, { colors: true, depth: null });
    }
});

// Services reach the shell through this binding instead of importing cli.js.
attachShell(r);

// Network commands
r.context.rpc = set;
r.context.rpcInfo = get;
r.context.defaultRpc = getDefault;

// Compile commands
r.context.compiler = currentCompiler;
r.context.compUpdate = updateCompiler;
r.context.compAdd = addCompiler;
r.context.compRemove = removeCompiler;
r.context.compOverride = compOverride;
r.context.compInfo = getCompilerOptions;
r.context.compEvm = setEvmVersion;
r.context.compOpts = compilerOptions;
r.context.compPath = changeCompPath;
r.context.build = compile;
r.context.flatten = flatten;

// Config commands
r.context.configInfo = getConfigInfo;
r.context.changeDefWallet = changeDefaultAccount;
r.context.defWallet = getDefaultAccount;

// Clean build folder
r.context.clean = deleteDirectory;

// Set wallet
r.context.addWallet = addAccounts;
r.context.addHDWallet = addHD;
r.context.newWallet = createAccounts;
r.context.newHDWallet = createHD;
r.context.removeWallet = deleteAccount;
r.context.rmWallet = deleteAccount;
r.context.connectWallet = connectWallet;
r.context.connWallet = connectWallet;

// View wallets
r.context.wallets = getAccounts;
r.context.allWallets = getAllAccounts;
r.context.hdWallets = getHDAccounts;
r.context.walletInfo = getWalletInfo;
r.context.depContOf = contractOf;

// Add contract
r.context.deploy = deploy;
r.context.addContract = addContract;

// Contract
r.context.contracts = getContracts;
r.context.restoreContract = restoreContract;
r.context.rsContract = restoreContract;
r.context.removeContract = deleteContract;
r.context.rmContract = deleteContract;

// Directory
r.context.where = currentDir;
r.context.cd = changeDir;
r.context.ls = listDir;
r.context.pushd = pushd;
r.context.popd = popd;

// User commands (saved in the home directory, shared by every project)
r.context.addCmd = addCmd;
r.context.cmds = cmds;
r.context.removeCmd = removeCmd;
r.context.rmCmd = removeCmd;
await loadUserCommands();

// Guide
r.context.help = help;
r.context.about = about;

// Exit EtherShell
r.context.exit = () => {
    console.log(`Goodbye \u{1F44B}`);
    r.close();
};
r.context.q = () => {
    console.log(`Goodbye \u{1F44B}`);
    r.close();
};
