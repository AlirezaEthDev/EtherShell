<p align="center">
  <img src="logo/Silver-with-text.png" alt="The logo of EtherShell" width="300">
</p>

<h1 align="center">🚀 BUILD A MORE OPEN WORLD 🚀</h1>
<h1 align="center">Interactive Solidity Smart Contract Console</h1>

Interactive Node.js console for Solidity smart contract development. Write, compile, deploy, and manage smart contracts directly from the shell with an intuitive, Solidity-focused developer experience.

<div align="center">

<table>
  <tr>
    <td align="center" width="200">
      <a href="https://ethershell.dev">
        <br>📘<br><b>Document</b><br><sub>Read the full docs</sub><br><br>
      </a>
    </td>
    <td align="center" width="200">
      <a href="https://ethershell.dev/#tutorial">
        <br>🧭<br><b>Walkthrough</b><br><sub>Quick tutorial</sub><br><br>
      </a>
    </td>
    <td align="center" width="200">
      <a href="https://ethershell.dev/#trouble">
        <br>🛠️<br><b>Troubleshooting</b><br><sub>Fix common issues</sub><br><br>
      </a>
    </td>
  </tr>
  <tr>
    <td align="center" width="200">
      <a href="#community">
        <br>💬<br><b>Community</b><br><sub>Join the conversation</sub><br><br>
      </a>
    </td>
    <td align="center" width="200">
      <a href="https://ethershell.dev/#about">
        <br>ℹ️<br><b>About</b><br><sub>Creator & contact</sub><br><br>
      </a>
    </td>
    <td align="center" width="200">
      <a href="https://etherscan.io/address/0xe4616582fb2966Ea9e0Aa054A95A2F6EA59357aC">
        <br>💖<br><b>Donate</b><br><sub>Thank you</sub><br><br>
      </a>
    </td>
  </tr>
</table>

</div>

**Perfect for:**
- Smart contract developers who want a fast, interactive workflow
- Rapid prototyping and testing of Solidity contracts
- Learning Solidity development
- DeFi protocol development and testing
- Quick contract interactions and deployments

## 📑 Table of Contents

- [✨ Features](#-features)
- [🚀 Quick Start](#-quick-start)
  - [Installation](#installation)
  - [Basic Usage](#basic-usage)
- [🎯 Complete Usage Example](#-complete-usage-example)
- [🛠️ Setup for Development](#setup-for-development)
  - [Prerequisites](#prerequisites)
  - [Project Structure](#project-structure)
- [🔒 Security Warnings](#-security-warnings)
- [📖 API Documentation](#-api-documentation)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [💬 Support & Community](#-support--community)
  - [Community](#community)

## ✨ Features

- **Interactive REPL Shell** – A Node.js REPL with shell-style commands (`build ./contracts`, `deploy MyToken`) and a custom evaluator that automatically awaits Promise results, so you never type `await`.
- **Solidity Compilation** – Compile contracts with a compiler pool, per-file version overrides, an EVM target, and configurable optimization and `viaIR` options. Compiler settings are saved in `config.json` and loaded again on the next start.
- **Smart Contract Deployment** – Deploy contracts to any EVM network using ethers v6.
- **Contract Registry** – List, add, and remove deployed contracts; records are stored in `./ethershell/contracts.json`.
- **Wallet Management** – Create, import, and manage wallets (regular and HD wallets, plus node-managed accounts derived from the public local-node mnemonic), and look up the contracts each wallet deployed.
- **Multi‑Network Support** – Switch between blockchain networks with persistent provider configuration.
- **Contract Proxy Wrapper** – Enhanced contract interaction with a proxy that supports `from`, `value`, gas options, EIP‑1559 fields, and custom data. State-changing calls return the receipt with decoded `eventValues`.
- **ABI & Bytecode Generation** – Organized artifacts (`artifacts`, `abis`, `bytecode`, `metadata`, `standard-json`) plus aggregated ABI and bytecode files.
- **Contract Flattening** – Merge a Solidity entry file and its local or `node_modules` imports into one verifiable `.sol` file.
- **Node Signer Integration** – Derive the well-known Hardhat/Anvil accounts, store their keys locally as `node-managed`, and sign with them.
- **TypeScript Code Generation** – Auto‑generate TypeScript types from ABIs into a `types/` directory under the build path.
- **Gas Optimization Controls** – Configure optimizer enable flag, runs, and `viaIR`.
- **Move between projects** – Switch the working directory, and the project EtherShell is using, with `pwd`, `cd`, `ls`, `pushd`, and `popd` without leaving the shell. `ls` hides names that start with `.` unless you pass `-force`.
- **Help and about** – `help` lists the commands. `about` introduces EtherShell, with clickable links and a donation address.
- **Add your own commands** – `addCmd` loads a JavaScript or TypeScript module from anywhere on disk and keeps it for every project.
- **Persistent Configuration** – Store provider, default wallet, compiler settings, wallets, and contracts in the `./ethershell` directory. Downloaded compilers are cached in `./ethershell/compilers`.
- **Comprehensive JSDoc** – Rich JSDoc comments for IDE autocompletion and type hints throughout the codebase.

## 🚀 Quick Start

### Installation

```bash
# Install globally:
npm i -g ethershell

# Start EtherShell in the root directory of your project:
ethershell

# or

npx ethershell
```

Run the CLI in your project root so EtherShell can find `./contracts` and write `./ethershell` and `./build` data next to your project files.

### Basic Usage

```bash
# Start the console in the root directory of your project:
ethershell

# You should see:
# EtherShell>
```

Commands are typed like shell commands: the command name followed by space-separated arguments.

```text
EtherShell> rpc http://127.0.0.1:8545
EtherShell> build ./contracts/MyToken.sol
EtherShell> contracts
```

- Optional arguments are shown in `[brackets]` throughout this guide. To skip an optional argument that sits before one you do need, type `undefined`.
- Paths, names, addresses, and URLs need no quotes. Numbers, `true`, `false`, `null`, and `undefined` are passed as literals.
- `removeWallet`, `rmWallet`, `removeContract`, and `rmContract` are the only commands that turn several bare numbers into one array (`removeContract 1 2` becomes `removeContract([1, 2])`). Every other command that wants an array needs the array written with parentheses, for example `walletInfo([0, 1])`.
- Type `exit` to leave the shell.

## 🎯 Complete Usage Example

```text
// 1. Connect to network
EtherShell> rpc http://127.0.0.1:8545

// 2. Create wallets
EtherShell> newWallet 2

// 3. View wallets
EtherShell> wallets

// 4. Configure compiler
EtherShell> compOpts true false 1000

// 5. Flatten dependencies into one file (optional)
EtherShell> flatten ./contracts/MyToken.sol

// 6. Compile contracts
EtherShell> build

// 7. Deploy contract (constructor takes the initial supply)
EtherShell> deploy MyToken [1000000]

// 8. Interact with contract (contract methods use parentheses)
EtherShell> MyToken.balanceOf('0x...')

// 9. Transfer tokens with custom options
EtherShell> MyToken.transfer('0x...', 100, {
  gasLimit: 100000,
  maxFeePerGas: 50000000000n
})

// 10. Check balance again
EtherShell> MyToken.balanceOf('0x...')

// 11. View all contracts
EtherShell> contracts
```

Compiler settings saved in `config.json` are already loaded on the next start. You do not have to run `compOpts` again unless you want to change them. Contract names from the previous session are not put back on the shell. Add a saved address again with `addContract`.

```text
EtherShell> rpcInfo
EtherShell> defWallet
EtherShell> compInfo
EtherShell> addContract MyToken 0x... 0 ./build/abis/MyToken.abi.json
EtherShell> MyToken.balanceOf('0x...')
```

<a id="setup-for-development"></a>

## 🛠️ Setup for Development

### Prerequisites

- Node.js 18+
- npm or yarn
- Basic Solidity knowledge

### Project Structure

```text
ethershell/
├── bin/
│   └── cli.js                  # REPL entry point and command registration
├── src/
│   ├── state/                  # Live data. These modules do not import services
│   │   ├── accounts.js         # allAccounts, accounts, hdAccounts
│   │   ├── shell.js            # REPL handle used by services
│   │   └── walletContracts.js  # wallet address -> deployed contracts
│   ├── services/               # One module per shell command group
│   │   ├── addContracts.js     # deploy, add, remove
│   │   ├── build.js            # Compiler pool, EVM target, build, flatten
│   │   ├── configSync.js       # Load and save config.json, provider, compiler options
│   │   ├── contracts.js        # contracts lookup
│   │   ├── directory.js        # pwd, cd, ls, pushd, popd
│   │   ├── files.js            # clean
│   │   ├── help.js             # help, about
│   │   ├── network.js          # rpc, rpcInfo, defaultRpc
│   │   ├── userCommands.js     # addCmd, cmds, removeCmd
│   │   └── wallet.js           # Wallet commands
│   └── utils/
│       ├── accounter.js        # Delete accounts, read balance and nonce, set the default
│       ├── banner.js           # Startup logo
│       ├── builder.js          # solc Standard JSON, version download, pragma selection
│       ├── commandParser.js    # Rewrites typed commands into JavaScript calls
│       ├── compilerVersion.js  # Turn a solc version string into a loadable id
│       ├── contractProxy.js    # Contract proxy with transaction options
│       ├── dir.js              # Collect .sol files and resolve imports
│       ├── event.js            # Decode events from a receipt
│       ├── paths.js            # Paths under ./ethershell
│       ├── replHelper.js       # Async REPL eval
│       ├── serialize.js        # BigInt serialization for JSON
│       ├── storage.js          # Read and write the JSON state files
│       └── typeGenerator.js    # TypeScript types from ABIs
├── contracts/                  # Your Solidity contracts
├── build/                      # Compiled artifacts and types (output)
├── ethershell/                 # Persistent config, wallets, compilers, contract records
└── package.json
```

`configSync.js` loads `config.json` when the process starts, including compiler settings you edited in the file. Services talk to the REPL through `state/shell.js` instead of importing `bin/cli.js`, so the command modules do not form an import cycle.

`./ethershell` contains `config.json`, `wallets.json`, `contracts.json`, `wallet2contract.json`, `build.json`, and `compilers/`.

## 🔒 Security Warnings

☢️ **IMPORTANT SECURITY NOTES:**

1. Never use generated accounts on mainnet – they are for development and testing only.
2. Keep private keys secret – `wallets.json` and `config.json` store private keys (and HD mnemonics) in plain text, so do not commit them. `connectWallet` writes the public Hardhat/Anvil mnemonic and its derived keys into the same file.
3. Use testnets (e.g. Sepolia) for experimentation before going to mainnet.
4. Always audit and review your contracts before production deployments.

Add to your `.gitignore`:

```bash
.env
node_modules/
build/
ethershell/
*.log
```

This prevents accidental commits of compiled artifacts, downloaded compilers, and local wallet/config state.

## 📖 API Documentation

The source code uses detailed JSDoc comments:

- `@fileoverview` – file purpose and module description
- `@param` – parameter types and descriptions
- `@returns` – return types
- `@throws` – error conditions
- `@example` – usage samples

You can generate static docs with JSDoc if desired:

```bash
npm install -g jsdoc
jsdoc src/ -r -d docs/
```

## 🤝 Contributing

Contributions are welcome:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes.
4. Push to your branch.
5. Open a Pull Request.

## 📄 License

This project is licensed under the MIT License.

## 💬 Support & Community

### Community

**Website:**
[https://ethershell.dev](https://ethershell.dev)

**GitHub Discussions:**
[https://github.com/AlirezaEthDev/EtherShell/discussions](https://github.com/AlirezaEthDev/EtherShell/discussions)

**Discord:**
[https://discord.gg/7968VAKQ3M](https://discord.gg/7968VAKQ3M)

**YouTube:**
[https://www.youtube.com/@EtherShell-Official](https://www.youtube.com/@EtherShell-Official)

---

**Made with ❤️ for Solidity developers.**

Happy hacking! 🚀
