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
        ['rpc <url>', 'Connect to a network and save the endpoint'],
        ['rpcInfo', 'Current URL, name, and chain id'],
        ['defaultRpc', 'Built-in local RPC URL (http://127.0.0.1:8545)'],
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
        ['build [path]', 'Compile Solidity (./contracts, or Foundry src)'],
        ['flatten <path> [output]', 'Flatten a file and its imports'],
        ['clean [path]', 'Delete the build directory (default ./build)'],
    ]);

    section('Wallets', [
        ['newWallet [count]', 'Generate random wallets (default 1)'],
        ['addWallet <privateKey>', 'Import a wallet from a private key'],
        ['newHDWallet [count]', 'Create a new HD wallet (default 10 accounts)'],
        ['addHDWallet <mnemonic> [count]', 'Import an HD mnemonic (quote the phrase)'],
        ['connectWallet [count]', 'Local-node accounts (alias: conWallet)'],
        ['wallets', 'Regular imported and generated accounts'],
        ['hdWallets', 'HD accounts'],
        ['allWallets', 'Every account'],
        ['walletInfo <index|address>', 'Balance, nonce, and wallet details'],
        ['changeDefWallet <index|address|key>', 'Set the default wallet'],
        ['defWallet', 'The default wallet'],
        ['depContOf <index|address>', 'Contracts recorded for a wallet'],
        ['removeWallet [index|address|mnemonic]', 'Delete wallets (alias: rmWallet)'],
    ]);

    section('Contracts', [
        ['deploy <name> [args] [wallet] [url] [abi] [bytecode]', 'Deploy and register a contract'],
        ['addContract <name> <address> [wallet] [abi] [url]', 'Register an already deployed contract'],
        ['contracts [index|address|name]', 'List the registry, or one contract'],
        ['restoreContract', 'Re-attach stored contracts (alias: rsContract)'],
        ['removeContract [index|indices]', 'Delete registry records (alias: rmContract)'],
    ]);

    section('Config', [
        ['configInfo', 'The saved configuration'],
    ]);

    section('Directory', [
        ['where', 'Print the working directory'],
        ['cd <path>', 'Change directory and load that project'],
        ['ls [path] [-force] [-hidden]', 'List a directory. -force includes hidden names. -hidden lists only those'],
        ['pushd [path]', 'Save the directory, enter another, and load that project'],
        ['popd', 'Return to the saved directory and load that project'],
    ]);

    section('Your commands', [
        ['addCmd <name> <path> <description>', 'Add a JS or TS command for every project'],
        ['cmds', 'List your commands'],
        ['removeCmd [name]', 'Remove one command, or all of them when no name is given. Alias: rmCmd'],
    ]);

    section('Shell', [
        ['help', 'This guide'],
        ['about', 'What EtherShell is, and who built it'],
        ['exit', 'Leave EtherShell'],
    ]);

    console.log('');
}

/**
 * Visible width of a string. ANSI color and OSC 8 link codes take no columns.
 * Most emoji take two columns.
 * @param {string} text
 * @returns {number}
 */
function visibleWidth(text) {
    const plain = String(text)
        .replace(/\u001b\]8;;.*?\u0007/g, '')
        .replace(/\u001b\[[0-9;]*m/g, '');
    let width = 0;
    for (const char of plain) {
        const code = char.codePointAt(0);
        width += code > 0x1F000 || (code >= 0x2600 && code <= 0x27BF) || code === 0x2764 ? 2 : 1;
    }
    return width;
}

/**
 * Wrap plain text to `width` columns, breaking on spaces.
 * @param {string} text
 * @param {number} width
 * @returns {string[]}
 */
function wrap(text, width) {
    const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (visibleWidth(next) > width && line) {
            lines.push(line);
            line = word;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines;
}

/**
 * Print one titled box. Every box uses the same outer width.
 * @param {string} title
 * @param {string[]} lines - Already wrapped, may contain ANSI / OSC 8.
 * @param {number} inner
 * @returns {void}
 */
function box(title, lines, inner) {
    const label = ` ${title} `;
    const bar = '─'.repeat(Math.max(0, inner - visibleWidth(label)));
    console.log(`┌${BOLD}${CYAN}${label}${RESET}${bar}┐`);
    for (const line of lines) {
        const pad = ' '.repeat(Math.max(0, inner - visibleWidth(line)));
        console.log(`│${line}${pad}│`);
    }
    console.log(`└${'─'.repeat(inner)}┘`);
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
    const discussions = 'https://github.com/AlirezaEthDev/EtherShell/discussions';
    const discord = 'https://discord.gg/BVmphsKRP';
    const youtube = 'https://www.youtube.com/@EtherShell-Official';
    const donate = '0xe4616582fb2966Ea9e0Aa054A95A2F6EA59357aC';

    const columns = process.stdout.columns || 80;
    const inner = Math.min(76, Math.max(68, columns - 2));

    box('About', [
        `${BOLD}🐚 EtherShell${RESET}`,
        ...wrap(
            'An interactive Node.js console for Solidity smart contract development. Write, compile, deploy, and manage smart contracts directly from the shell with an intuitive, Solidity-focused developer experience.',
            inner
        ),
        '',
        `${BOLD}💡 The Birth of Idea${RESET}`,
        ...wrap(
            'The idea for EtherShell emerged from a real project, where existing consoles such as Hardhat and Foundry were cumbersome for interacting with contracts. Hardhat\'s console requires writing a script each time: you define the contract and write ethers or viem commands, even to test one function. If that function changes, you have to redo it all. But does a project have only one function? Ah, what a nightmare!! Foundry\'s cast call needs no script, but every call needs the contract address, the full function signature, the arguments, and the RPC URL. What a badly designed command to live with in a real project! Both of these problems slow down development and can introduce errors into tests. In projects like this, which ate up his time, Alireza Kiakojouri said to himself, "I wish these consoles could figure out on their own which contract and which function I want to call!" At that moment, the idea for EtherShell was born!',
            inner
        ),
    ], inner);

    box('Links', [
        `📦 GitHub  ${link(project)}`,
        `📦 npm     ${link(npm)}`,
    ], inner);

    box('Communities', [
        `💬 GitHub Discussions  ${link(discussions)}`,
        `🎮 Discord             ${link(discord)}`,
        `▶️ YouTube             ${link(youtube)}`,
    ], inner);

    box('Contact', [
        `✉️ E-mail    ${link(`mailto:${email}`, email)}`,
        `💼 LinkedIn  ${link(linkedin)}`,
        `𝕏  X         ${link(x)}`,
    ], inner);

    box('Donate', [
        `Address  ${donate}`,
        `Any coin, any chain — thank you ❤️`,
    ], inner);
}

