/**
 * @fileoverview Shell help and about commands.
 * @description `help` lists the built-in commands. `about` introduces
 * EtherShell and its creator. Links are OSC 8 hyperlinks so a supporting
 * terminal (Windows Terminal, iTerm2, GNOME Terminal) opens them on click.
 * @module help
 */

const RESET = '\u001b[0m';
const BOLD = '\u001b[1m';
const CYAN = '\u001b[36m';
const DIM = '\u001b[2m';

/**
 * Wrap a URL so the terminal treats `label` as a clickable link.
 * The label is still printed as plain text in terminals that ignore OSC 8.
 * @param {string} url
 * @param {string} [label]
 * @returns {string}
 */
function link(url, label = url) {
    return `\u001b]8;;${url}\u0007${label}\u001b]8;;\u0007`;
}

/**
 * Print one titled group of `command — description` rows.
 * @param {string} title
 * @param {Array<[string, string]>} rows
 * @returns {void}
 */
function section(title, rows) {
    const width = Math.max(...rows.map(([command]) => command.length));
    console.log(`\n${BOLD}${CYAN}${title}${RESET}`);
    for (const [command, description] of rows) {
        console.log(`  ${command.padEnd(width)}  ${DIM}${description}${RESET}`);
    }
}

/**
 * Print the built-in command guide.
 * @returns {void}
 * @example
 * help();
 */
export function help() {
    console.log(`${BOLD}EtherShell${RESET} — interactive console for Solidity`);
    console.log('Type a command, then its arguments. Quotes are only needed when a value has spaces.');
    console.log(`Arrays and objects need parentheses: ${BOLD}build(path, ['Token'])${RESET}`);
    console.log(`Story and contact: ${BOLD}about${RESET}    User commands: ${BOLD}cmds${RESET}`);

    section('Network', [
        ['chain <url>', 'Connect to a network and save the endpoint'],
        ['chainInfo', 'Current URL, name, and chain id'],
        ['defaultChain', 'Built-in local RPC URL (http://127.0.0.1:8545)'],
    ]);

    section('Compiler', [
        ['compiler', 'Default compiler, version pool, and overrides'],
        ['compUpdate <version>', 'Download a compiler, add it, and make it default'],
        ['compAdd <version> [...]', 'Add compilers to the pool'],
        ['compRemove <version>', 'Remove a compiler from the pool'],
        ['compOverride <file> [version]', 'Pin a file to a compiler; omit the version to clear'],
        ['compEvm [name]', 'Set or view the EVM target; "default" clears it'],
        ['compOpts <gasOpt> <viaIR> [runs]', 'Optimizer, viaIR, and optimizer runs'],
        ['compInfo', 'Compiler configuration'],
        ['compPath <path>', 'Build output directory'],
        ['build [path]', 'Compile Solidity files (default ./contracts)'],
        ['flatten <path> [output]', 'Flatten a file and its imports'],
        ['clean [path]', 'Delete the build directory (default ./build)'],
    ]);

    section('Wallets', [
        ['newWallet [count]', 'Generate random wallets (default 1)'],
        ['addWallet <privateKey>', 'Import a wallet from a private key'],
        ['newHDWallet [count]', 'Create a new HD wallet (default 10 accounts)'],
        ['addHDWallet <mnemonic> [count]', 'Import an HD mnemonic (quote the phrase)'],
        ['connectWallet [count]', 'Accounts of the connected local node'],
        ['wallets', 'Regular imported and generated accounts'],
        ['hdWallets', 'HD accounts'],
        ['allWallets', 'Every account'],
        ['walletInfo <index|address>', 'Balance, nonce, and wallet details'],
        ['changeDefWallet <index|address|key>', 'Set the default wallet'],
        ['defWallet', 'The default wallet'],
        ['depContOf <index|address>', 'Contracts recorded for a wallet'],
        ['removeWallet [index|address|mnemonic]', 'Delete wallets; no argument deletes all'],
    ]);

    section('Contracts', [
        ['deploy <name> [args] [wallet] [url] [abi] [bytecode]', 'Deploy and register a contract'],
        ['addContract <name> <address> [wallet] [abi] [url]', 'Register an already deployed contract'],
        ['contracts [index|address|name]', 'List the registry, or one contract'],
        ['restoreContract', 'Re-attach every stored contract on this network'],
        ['removeContract [index|indices]', 'Delete registry records; no argument deletes all'],
    ]);

    section('Config', [
        ['configInfo', 'The saved configuration'],
    ]);

    section('Directory', [
        ['where', 'Print the working directory'],
        ['cd <path>', 'Change the working directory'],
        ['ls [path]', 'List a directory, folders first'],
        ['pushd [path]', 'Save the directory and enter another'],
        ['popd', 'Return to the saved directory'],
    ]);

    section('Your commands', [
        ['addCmd <name> <path> <description>', 'Add a JS or TS command for every project'],
        ['cmds', 'List your commands'],
        ['removeCmd <name>', 'Remove a command you added'],
    ]);

    section('Shell', [
        ['help', 'This guide'],
        ['about', 'What EtherShell is, and who built it'],
        ['exit', 'Leave EtherShell'],
    ]);

    console.log('');
}

/**
 * Introduce EtherShell and its creator.
 * Links are clickable in terminals that support OSC 8.
 * @returns {void}
 * @example
 * about();
 */
export function about() {
    const project = 'https://github.com/AlirezaEthDev/EtherShell';
    const npm = 'https://www.npmjs.com/package/ethershell';
    const email = 'alirezaethdev@gmail.com';
    const linkedin = 'https://www.linkedin.com/in/alireza-kiakojouri/';
    const x = 'https://x.com/AlirezaEthDev';

    console.log(`
${BOLD}🐚 EtherShell${RESET}
An interactive Node.js console for Solidity smart contract development.

${BOLD}💡 The Birth of Idea${RESET}
The idea for EtherShell emerged from a real project, where existing consoles such as Hardhat and Foundry were cumbersome for interacting with contracts.
The Hardhat console requires writing scripts. The user has to write code in it, define the contract, and implement ethers or viem commands. To test even a single function, they must do all of this. If that one function is refactored or modified, everything has to be done again from scratch! But does a project have only one function? Ah, what a nightmare!! In Foundry, the \`cast call\` command needs no script, but each time the user must enter the contract address, the full function signature, the arguments, and the RPC URL in a long, unfriendly format. A real project involves far more than one function, so this process becomes repetitive and slow with every retest. The command's structure is such that retyping it in the console is error-prone. Both of these problems slow down development and can introduce errors into tests.
In projects like this, which ate up his time, Alireza Kiakojouri said to himself, "I wish these consoles could figure out on their own which contract and which function I want to call!" At that moment, the idea for EtherShell was born!

${BOLD}📦 Project Link${RESET}
${link(project)}

${BOLD}📦 NPM Link${RESET}
${link(npm)}

${BOLD}📬 Contact${RESET}
✉️  E-mail: ${link(`mailto:${email}`, email)}
💼 LinkedIn: ${link(linkedin)}
𝕏  X: ${link(x)}
`);
}