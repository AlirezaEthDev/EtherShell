<p align="center">
  <img src="logo/for-README.png" alt="The logo of EtherShell" width="300">
</p>

<h1 align="center">🚀 BUILD A MORE OPEN WORLD 🚀</h1>
<h1 align="center">Interactive Solidity Smart Contract Console</h1>
<h3 align="center">⚠️ WARNING: This package is in ALPHA testing, NOT production ready ⚠️</h3>

An interactive Node.js console for Solidity smart contract development. Write, compile, deploy, and manage smart contracts directly from the shell with an intuitive, Solidity-focused developer experience.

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
- [📖 Step‑by‑Step Guide](#-stepbystep-guide)
  - [1. Network Configuration](#1-network-configuration)
  - [2. Wallet Management](#2-wallet-management)
    - [Create New Wallets](#create-new-wallets)
    - [Import Existing Wallets](#import-existing-wallets)
    - [HD Wallet Management](#hd-wallet-management)
    - [Connect to Node‑Managed Accounts](#connect-to-nodemanaged-accounts)
    - [View Wallets](#view-wallets)
    - [Default Wallet](#default-wallet)
    - [Delete Wallets](#delete-wallets)
  - [3. Solidity Compilation](#3-solidity-compilation)
    - [Configure Compiler](#configure-compiler)
    - [Compile Contracts](#compile-contracts)
    - [Flatten Contracts](#flatten-contracts)
    - [Compiler Output Structure](#compiler-output-structure)
  - [4. Smart Contract Deployment](#4-smart-contract-deployment)
    - [Deploy New Contracts](#deploy-new-contracts)
    - [Add Existing Contracts](#add-existing-contracts)
    - [Restore Stored Contracts](#restore-stored-contracts)
    - [Remove Contracts](#remove-contracts)
    - [Find Contracts Deployed by a Wallet](#find-contracts-deployed-by-a-wallet)
  - [5. Contract Interaction](#5-contract-interaction)
    - [View Contracts](#view-contracts)
    - [Call Contract Functions](#call-contract-functions)
  - [6. Directory Navigation](#6-directory-navigation)
  - [7. Help, About, and Your Commands](#7-help-about-and-your-commands)
  - [8. Exit EtherShell](#8-exit-ethershell)
- [🎯 Complete Usage Example](#-complete-usage-example)
- [📋 Command Reference](#-command-reference)
  - [Network Commands](#network-commands)
  - [Wallet Commands](#wallet-commands)
  - [Compiler Commands](#compiler-commands)
  - [Contract Commands](#contract-commands)
  - [Shell Commands](#shell-commands)
- [🛠️ Setup for Development](#setup-for-development)
  - [Prerequisites](#prerequisites)
  - [Project Structure](#project-structure)
- [📚 Example Contracts](#-example-contracts)
  - [Simple ERC20‑Style Token](#simple-erc20style-token)
  - [Deployment Example](#deployment-example)
- [⚙️ Configuration](#configuration)
  - [Persistent Storage](#persistent-storage)
  - [Configuration File Example](#configuration-file-example)
- [🔒 Security Warnings](#-security-warnings)
- [🐛 Troubleshooting](#-troubleshooting)
- [📖 API Documentation](#-api-documentation)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [💬 Support & Community](#-support--community)

## ✨ Features

- **Interactive REPL Shell** – A Node.js REPL with shell-style commands (`build ./contracts`, `deploy MyToken`) and a custom evaluator that automatically awaits Promise results, so you never type `await`.
- **Solidity Compilation** – Compile contracts with a compiler pool, per-file version overrides, an EVM target, and configurable optimization and `viaIR` options. Compiler settings are saved in `config.json` and loaded again on the next start.
- **Smart Contract Deployment** – Deploy contracts to any EVM network using ethers v6.
- **Contract Registry** – List, add, restore, and remove deployed contracts; records are stored in `./ethershell/contracts.json`.
- **Contract Restoration** – Recreate previously deployed or added contract proxies in a new session with `restoreContract`.
- **Wallet Management** – Create, import, and manage wallets (regular and HD wallets, plus node-managed accounts derived from the public local-node mnemonic), and look up the contracts each wallet deployed.
- **Multi‑Network Support** – Switch between blockchain networks with persistent provider configuration.
- **Contract Proxy Wrapper** – Enhanced contract interaction with a proxy that supports `from`, `value`, gas options, EIP‑1559 fields, and custom data. State-changing calls return the receipt with decoded `eventValues`.
- **ABI & Bytecode Generation** – Organized artifacts (`artifacts`, `abis`, `bytecode`, `metadata`, `standard-json`) plus aggregated ABI and bytecode files.
- **Contract Flattening** – Merge a Solidity entry file and its local or `node_modules` imports into one verifiable `.sol` file.
- **Node Signer Integration** – Derive the well-known Hardhat/Anvil accounts, store their keys locally as `node-managed`, and sign with them.
- **TypeScript Code Generation** – Auto‑generate TypeScript types from ABIs into a `types/` directory under the build path.
- **Gas Optimization Controls** – Configure optimizer enable flag, runs, and `viaIR`.
- **Built-in Directory Commands** – Move around the file system with `where`, `cd`, `ls`, `pushd`, and `popd` without leaving the shell. `ls` hides names that start with `.` unless you pass `-force`.
- **Help and about** – `help` lists the commands. `about` introduces EtherShell, with clickable links and a donation address.
- **Your own commands** – `addCmd` loads a JavaScript or TypeScript module from anywhere on disk and keeps it for every project.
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

## 📖 Step‑by‑Step Guide

### 1. Network Configuration

First, connect to a blockchain network.

```text
// View current network
EtherShell> rpcInfo
{ URL: 'http://127.0.0.1:8545', name: 'unknown', chainId: 1337n }

// Switch to a different network
EtherShell> rpc https://sepolia.infura.io/v3/YOUR-PROJECT-ID
{ URL: 'https://sepolia.infura.io/v3/...', name: 'sepolia', chainId: 11155111n }

// Get default network info
EtherShell> defaultRpc
{ URL: 'http://127.0.0.1:8545' }
```

Internally, `rpc` updates the in‑memory provider and saves the selected endpoint to `./ethershell/config.json` so it persists between sessions.

`defaultRpc` always returns the built-in local URL (`http://127.0.0.1:8545`). It is not the endpoint saved in `config.json`. Use `rpcInfo` for the endpoint this session is actually using.

URLs that contain `=` (for example `?key=abc`) cannot be typed this way, because a line containing `=` is run as plain JavaScript. For such an endpoint, use `rpc('https://rpc.example/?key=abc')`.

### 2. Wallet Management

#### Create New Wallets

```text
// Create a single random wallet
EtherShell> newWallet
⚠️  The generated accounts are NOT safe. Do NOT use them on mainnet!
[
  {
    index: 0,
    address: '0x1234...5678',
    privateKey: '0xabcd...ef01',
    type: 'user-generated'
  }
]

// Create 5 new wallets at once
EtherShell> newWallet 5
⚠️  The generated accounts are NOT safe. Do NOT use them on mainnet!
[
  { index: 0, address: '0x...', ... },
  { index: 1, address: '0x...', ... },
  // ... 5 wallets total
]
```

`newWallet` persists wallets into `./ethershell/wallets.json`. Each call returns only the wallets it just created.

`newWallet`, `newHDWallet`, and `addHDWallet` do **not** change the default wallet. See [Default Wallet](#default-wallet).

#### Import Existing Wallets

```text
// Import a single private key
EtherShell> addWallet 0xYourPrivateKeyHere
```

EtherShell detects duplicate wallets by private key and throws if you attempt to re‑add an existing key. To import several keys in one command, pass them as a JavaScript array of strings: `addWallet(['0xPrivateKey1...', '0xPrivateKey2...'])`.

Imported keys are stored with `type: 'user-imported'`.

#### HD Wallet Management

```text
// Create new HD wallet (10 derived accounts)
EtherShell> newHDWallet
⚠️  The generated accounts are NOT safe. Do NOT use them on mainnet!
[
  { index: 0, address: '0x...', phrase: '...', path: "m/44'/60'/0'/0/0/0", ... },
  { index: 1, address: '0x...', phrase: '...', path: "m/44'/60'/0'/0/0/1", ... },
  // ... 10 accounts
]

// Create 5 derived accounts from a new random mnemonic
EtherShell> newHDWallet 5

// View all HD wallets
EtherShell> hdWallets
⚠️  The generated accounts are NOT safe. Do NOT use them on mainnet!
[ ... ]
```

`newHDWallet` makes a fresh random mnemonic and derives its accounts from that new root. Those accounts are separate from any mnemonic you import yourself. Each HD account record holds `index`, `address`, `phrase`, `privateKey`, `type` (`user-generated`), `path`, and `depth`.

To import an HD wallet from a known mnemonic, the phrase has to be written as a quoted string, so use parentheses: `addHDWallet('word word word ... (12 or 24 words)', 10)`. The second argument is the number of accounts to derive (default 10). The phrase is trimmed and extra spaces are collapsed, then accounts are derived on the standard path `m/44'/60'/0'/0/i` used by MetaMask, Hardhat, and Anvil. Importing the same mnemonic twice throws an error. Imported HD accounts are stored with `type: 'user-imported'` and show up in `hdWallets`.

#### Connect to Node‑Managed Accounts

```text
// For Hardhat, Anvil, or other local nodes that use the public dev mnemonic
EtherShell> connectWallet
// Short name
EtherShell> connWallet

// Derive only the first 5 accounts
EtherShell> connectWallet 5
EtherShell> connWallet 5
```

`connWallet` is the short name for `connectWallet`.

Local nodes do not hand out private keys over JSON-RPC. `connectWallet` derives accounts from the public Hardhat/Anvil mnemonic (`test test test test test test test test test test test junk`) on `m/44'/60'/0'/0/i`, stores the keys, and marks them `type: 'node-managed'`. Because the keys are stored, these accounts can sign `deploy`, `addContract`, `restoreContract`, and `{ from }`. They are still development keys. Do not use them on mainnet.

When `count` is omitted, EtherShell asks the node how many accounts it exposes and derives that many (Hardhat usually reports 20, Anvil 10). If the node cannot be asked, it derives 10. If the node is up but its first account is not the one this mnemonic produces, EtherShell prints a warning: the node was probably started with a different phrase. Import that phrase with `addHDWallet` instead.

Importing this mnemonic twice throws, the same as any other HD import.

#### View Wallets

```text
// View regular (imported/generated) accounts
EtherShell> wallets

// View all accounts (regular + HD + node-managed)
EtherShell> allWallets

// View wallet details with balance and nonce
EtherShell> walletInfo 0
// or by address
EtherShell> walletInfo 0x1234...5678

// Several wallets, lowest index first
EtherShell> walletInfo([0, 2, 1])
```

`walletInfo` returns `index`, `address`, `privateKey`, `type`, `nonce`, and `balance` (plus `phrase`, `path`, and `depth` for HD accounts). It needs an index, an address, or an array of indices. An empty call is an error. An array is returned from the lowest index to the highest, and it has to be written with parentheses. Address lookups compare the text exactly, so type the address in the same form that `wallets` prints (checksummed).

#### Default Wallet

The default wallet is the account EtherShell signs with when `deploy`, `addContract`, and `restoreContract` do not name another wallet. It is separate from the wallet list: creating or importing a wallet does not change it.

```text
// View the default wallet
EtherShell> defWallet

// Change the default account by index
EtherShell> changeDefWallet 0

// or by address
EtherShell> changeDefWallet 0x1234...5678

// or import a private key and set it as default in one command
EtherShell> changeDefWallet 0xPrivateKeyHere
```

At startup EtherShell keeps `defaultWallet` from `config.json` when that record has an address. If no default is saved and at least one wallet is already stored, the wallet at index `0` becomes the default.

Address lookups compare the text exactly, so type the address in the same form that `wallets` prints (checksummed). `changeDefWallet <index>` and `changeDefWallet <address>` save the default wallet to `config.json`. Index `0` is a real wallet, not "no argument". A private key passed to `changeDefWallet` becomes the default wallet for the session and is kept in memory, but this command does not write it to `wallets.json`; use `addWallet` to store it. A key that is already stored is rejected as a duplicate.

#### Delete Wallets

```text
// Delete by index (0 deletes only the first wallet)
EtherShell> removeWallet 0
// Short name
EtherShell> rmWallet 0

// Delete by address
EtherShell> removeWallet 0x1234...5678
EtherShell> rmWallet 0x1234...5678

// Delete several wallets by index
EtherShell> removeWallet 2 3
EtherShell> rmWallet 2 3

// Delete ALL wallets
EtherShell> removeWallet
EtherShell> rmWallet
```

`rmWallet` is the short name for `removeWallet`. Both commands do the same thing.

Deletion updates the in‑memory arrays, re-numbers the remaining wallets so indices stay consecutive, removes that wallet's contract list from `wallet2contract.json`, and rewrites `./ethershell/wallets.json`. If the removed wallet is the default one, the default entry in `config.json` is cleared. Run `allWallets` again before using indices after a deletion.

> **Warning:** `removeWallet` or `rmWallet` with no argument deletes every wallet. `removeWallet 0` deletes only index 0.

To delete all accounts derived from a mnemonic, write the phrase as a quoted string: `removeWallet('word word word ...')`.

### 3. Solidity Compilation

#### Configure Compiler

```text
// View the default compiler, the pool, and per-file overrides
EtherShell> compiler
{ default: '0.8.29', versions: [ '0.8.29' ], overrides: {} }

// Download a version, make it the default, and add it to the pool
EtherShell> compUpdate 0.8.20
✅ Default compiler: 0.8.20

// Add more compilers without changing the default
EtherShell> compAdd 0.8.26 0.8.29
✅ Added solc 0.8.26
✅ Added solc 0.8.29

// Drop one version from the pool
EtherShell> compRemove 0.8.26

// Pin one file to a compiler. Call again with no version to clear the pin.
EtherShell> compOverride ./contracts/Legacy.sol 0.8.20
EtherShell> compOverride ./contracts/Legacy.sol

// EVM target. No argument prints the current value.
// 'default' (or null) lets each compiler use its own default.
EtherShell> compEvm cancun
⚙️  evmVersion: cancun
EtherShell> compEvm
cancun
EtherShell> compEvm default
⚙️  evmVersion: default (per compiler)

// Configure compilation options: gasOptimizer, viaIR, optimizerRuns
EtherShell> compOpts true false 1000
✅ Compiler options updated:
  Gas Optimizer: Enabled
  ViaIR: Disabled
  Optimizer Runs: 1000

// Get current compiler options
EtherShell> compInfo
{
  version: 'v0.8.20+commit.a1b79de6',
  versions: [ 'v0.8.20+commit.a1b79de6', 'v0.8.29+commit.ab55807c' ],
  overrides: { 'contracts/Legacy.sol': 'v0.8.20+commit.a1b79de6' },
  evmVersion: null,
  optimizer: true,
  viaIR: false,
  optimizerRuns: 1000,
  compilePath: './build'
}

// Get current config info
EtherShell> configInfo

// Change build output path
EtherShell> compPath ./custom-build
```

`compUpdate` and `compAdd` accept a short version (`0.8.29`) or a full solc id (`v0.8.29+commit.ab55807c`). The first use of a version downloads `soljson` into `./ethershell/compilers`. Later sessions read it from disk.

`build` picks a compiler from the pool that satisfies every `pragma solidity` in the file and its imports, and that can emit the selected `evmVersion`. The default version wins when it qualifies. Otherwise the newest qualifying version is used. A file listed in `overrides` always uses that compiler. If nothing qualifies, the error names the pool and tells you to `compAdd` a version that does.

`compEvm` accepts `homestead`, `tangerineWhistle`, `spuriousDragon`, `byzantium`, `constantinople`, `petersburg`, `istanbul`, `berlin`, `london`, `paris`, `shanghai`, `cancun`, `prague`, `osaka`, and `amsterdam`. Names are case-insensitive. Some names need a new enough solc (`cancun` needs 0.8.24 or newer, `prague` 0.8.27, `osaka` 0.8.29). With no `evmVersion` set, each compiler uses its own default.

`compOpts` requires both flags to be `true` or `false`; `optimizerRuns` defaults to `200` and must be a positive number. The "Optimizer Runs" line is printed only when the optimizer is enabled.

Every compiler command writes `./ethershell/config.json`. The next session reads it back, including a file you edited by hand while EtherShell was closed:

- `compiler.version` — default compiler
- `compiler.versions` — the pool
- `compiler.overrides` — per-file pins, keyed by a project-relative path using `/`
- `compiler.evmVersion` — EVM target, or `null` for each compiler's default
- `compiler.optimizer`, `viaIR`, `optimizerRuns`
- `compiler.compilePath`

A missing file, or a missing field, falls back to the bundled solc, optimizer off, `viaIR` off, 200 runs, and `./build`. The solc binary itself is still loaded the first time a build needs that version, not at startup. Editing `config.json` while a session is already open does not change that session. Restart EtherShell to load the file.

#### Compile Contracts

```text
// Compile all .sol files in ./contracts directory
EtherShell> build
✅ Contracts compiled into /path/to/build
📦 Aggregated ABI generated at /path/to/build/abis/aggregated.abi.json
📦 Aggregated bytecode generated at /path/to/build/bytecode/aggregated.bytecode.json
📘 TypeScript types generated in /path/to/build/types

// Compile a specific contract file
EtherShell> build ./contracts/MyToken.sol
✅ Contract compiled into /path/to/build
...

// Compile every .sol file under a directory
EtherShell> build ./contracts/tokens

// path, contract names to keep, and output directory.
// The name list is an array, so this form uses parentheses.
EtherShell> build('./contracts/MyToken.sol', ['MyToken', 'OtherContract'], './custom-build')

// Clean build directory
EtherShell> clean
🗑️  Directory deleted successfully

// Clean a different directory
EtherShell> clean ./custom-build
```

`build [path] [contracts] [output]` takes a file or a directory (default `./contracts`), an optional array of contract names to keep, and an optional output directory (default: the current build path, `./build`). A path with a file extension is compiled as one file; any other path is searched recursively for `.sol` files.

Selecting contracts by name needs a quoted array, so write it with parentheses: `build('./contracts/MyToken.sol', ['MyToken', 'OtherContract'], './custom-build')`.

Besides the files in `build/`, every compilation records the ABI and bytecode location of each contract in `./ethershell/build.json`. `deploy` and `addContract` use this file to find a contract's ABI by name.

`clean` deletes `./build` unless you pass another path. It does not follow the build path set by `compPath`, and it does not touch `./ethershell/build.json` or `./ethershell/compilers`.

#### Flatten Contracts

`flatten` combines a root Solidity file with its imported dependencies into a single file. It supports relative imports and package imports from `node_modules`, such as OpenZeppelin contracts.

```text
// Flatten a contract into <contract-name>.flattened.sol
EtherShell> flatten ./contracts/MyToken.sol
📄 Flattened contract written to /path/to/contracts/MyToken.flattened.sol

// Flatten into a custom output file
EtherShell> flatten ./contracts/MyToken.sol ./output/MyToken.flat.sol
📄 Flattened contract written to /path/to/output/MyToken.flat.sol
```

The generated file contains a single `// SPDX-License-Identifier: MIXED` line when any source file declares a license, and a single `pragma solidity` statement (the first one found, normally the entry file's), followed by the dependency and entry-file source in dependency order. The output directory must already exist. Review the result before verification or deployment, especially when imported files use different licenses.

#### Compiler Output Structure

```text
build/
├── artifacts/           # Complete contract data with metadata
├── abis/                # Contract ABIs (<Name>.abi.json) + aggregated.abi.json
├── bytecode/            # Contract bytecode (<Name>.bin) + aggregated.bytecode.json
├── metadata/            # Contract metadata (<Name>.metadata.json)
├── standard-json/       # Per‑entry solc standard JSON inputs (<File>.standard-input.json)
└── types/               # Auto-generated TypeScript types
```

- `abis/aggregated.abi.json` is an object that maps each contract name to its ABI array.
- `bytecode/aggregated.bytecode.json` maps each contract name to its bytecode string. Both aggregated files are rebuilt from every file currently in their folders, including output from earlier compilations.
- TypeScript types are generated by scanning `build/abis` and writing `.ts` files plus an `index.ts` barrel export. The aggregated ABI file is skipped.

### 4. Smart Contract Deployment

#### Deploy New Contracts

```text
// Deploy a contract without constructor arguments, using the default wallet
// Usage: deploy <contractName> [args] [walletIndex] [chainURL] [abiLocation] [bytecodeLocation]
EtherShell> deploy Counter
{
  hash: '0x123abc...',
  from: '0x1234...5678',
  to: null,
  ...                               // other transaction fields
  ethershellIndex: 0,
  address: '0xabcd...ef01',
  name: 'Counter',
  chain: 'sepolia',
  deployType: 'ethershell-deployed',
  eventValues: []
}

// Deploy with constructor arguments (numbers) and the default wallet
EtherShell> deploy MyToken [1000000]
{ ... }

// Deploy with constructor arguments and a non-default wallet (wallet index 0)
EtherShell> deploy MyToken [1000000] 0
{ ... }

// Deploy to a custom chain
EtherShell> deploy MyToken [1000000] 0 http://127.0.0.1:9545

// No constructor arguments, default wallet, custom chain
EtherShell> deploy Counter [] undefined http://127.0.0.1:9545
```

After a successful deployment, the contract is available in the shell as a variable named after the contract (for example `MyToken`), and its record is saved in `./ethershell/contracts.json`. The returned object is the deployment transaction with the EtherShell fields `ethershellIndex`, `address`, `name`, `chain`, `deployType`, and decoded `eventValues` added. `deployType` is `ethershell-deployed`.

ABIs and bytecode are resolved from the paths stored in `./ethershell/build.json` by `build`, unless you pass `abiLocation` and `bytecodeLocation`. The wallet must have a private key. `node-managed` accounts from `connectWallet` do, because they are derived from the public dev mnemonic.

When `walletIndex` is omitted, the default wallet's index is used. Index `0` selects the first wallet. It does not mean "use the default".

Constructor arguments typed on the command line must be numbers or booleans. For string arguments, write the arguments as quoted JavaScript with parentheses: `deploy('MyToken', ['MyTokenName', 'MTK', 1000000], 0)`.

#### Add Existing Contracts

```text
// Add an already-deployed contract
// Usage: addContract <contractName> <contractAddress> [walletIndex] [abiPath] [chainURL]
EtherShell> addContract USDT 0xdAC17F958D2ee523a2206206994597C13D831ec7 0 ./build/abis/USDT.abi.json
{
  index: 1,
  name: 'USDT',
  address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
  chain: 'mainnet',
  chainId: 1n,
  deployType: 'pre-deployed',
  provider: JsonRpcProvider { ... },
  abiPath: './build/abis/USDT.abi.json'
}

// Now you can interact with it:
EtherShell> USDT.balanceOf('0x1234...5678')
1000000000000000000n
```

If you omit `walletIndex`, the default wallet is used. If you omit `abiPath`, EtherShell looks up `<contractName>_abi` in `./ethershell/build.json`, so the contract must have been compiled in this project. Adding the same address on the same chain twice throws an error. `deployType` for this command is `pre-deployed`.

All added/deployed contracts are also stored in `./ethershell/contracts.json`.

#### Restore Stored Contracts

Use `restoreContract` (short name `rsContract`) after restarting EtherShell to make previously deployed or added contracts available by name again. It takes no arguments and recreates contract proxies from the saved names, addresses, and ABI paths in the contract registry loaded from `./ethershell/contracts.json` at startup. It does not compile or redeploy contracts, send transactions, or restore on-chain state. Each proxy keeps the index and `deployType` saved on its record.

Start EtherShell from the same project root, then confirm the network and select an existing wallet with a private key before restoring:

```text
// Connect to the network where the stored contracts are deployed
// Skip this if the saved RPC endpoint already points to the correct network
EtherShell> rpc http://127.0.0.1:8545

// Select an existing wallet
// Replace 0 with the appropriate wallet index
EtherShell> changeDefWallet 0

// Restore all registered contracts into the current session
EtherShell> restoreContract
// Short name
EtherShell> rsContract
Stored contracts instantiating ...
All stored contracts instantiated!

// A stored contract named MyToken is now available again
EtherShell> MyToken.balanceOf('0x1234...5678')
```

**Requirements and behavior:**

- Keep `./ethershell/contracts.json` and the ABI files referenced by its entries. Relative ABI paths are resolved from the current working directory; if you delete or move build artifacts, restore the ABI files at their recorded paths before running the command.
- Every restored contract uses the current default wallet. The selected account must have a private key. Accounts created by `connectWallet` qualify, because their keys are stored. A node that was started with a different mnemonic does not: those `node-managed` keys will not match it.
- **All contracts are attached to the currently selected network.** The command does not switch networks using the stored `chain` or `chainId`, validate them against the active network, or recover a custom RPC URL previously passed to `deploy` or `addContract`. Use this bulk command only when the stored contracts belong to the active network; for a mixed-network registry, attach contracts individually with `addContract <name> <address> <walletIndex> <abiPath> <chainURL>` instead.
- The command restores all registry entries; it has no contract-name, wallet-index, or network arguments. If the registry is empty it returns `The storage is empty!`. On success, it prints the messages shown above rather than returning a contract list. Use `contracts` to inspect the registry.
- Restoration uses the registry already loaded in memory. If you manually edit `contracts.json` while EtherShell is running, restart the console to load those changes. The same is true of a hand-edited `config.json`.
- Run it once when resuming a session. Repeating it recreates the named proxies and appends contract references to the default wallet's in-memory contract list, but does not add duplicate entries to `contracts.json`. Each run also records the contract again under the wallet in `wallet2contract.json`, so `depContOf` can list a contract more than once. If an entry fails to restore, the command stops at that error; contracts restored before the error remain available.

#### Remove Contracts

```text
// Remove one contract record by index, including index 0
EtherShell> removeContract 0
// Short name
EtherShell> rmContract 0

// Remove several records
EtherShell> removeContract 1 2
EtherShell> rmContract 1 2

// Remove ALL contract records
EtherShell> removeContract
EtherShell> rmContract
```

`rmContract` is the short name for `removeContract`. Both commands do the same thing.

`removeContract` deletes the selected records from memory, from `./ethershell/contracts.json`, and from `./ethershell/wallet2contract.json`, then re-numbers the remaining records. It accepts only registry indices (use `contracts` to see them), not names or addresses. Several indices can be typed as separate numbers (`removeContract 1 2`) or as one array (`removeContract([0, 2])`). Indices are removed from highest to lowest so earlier deletions do not shift the ones still to come. It does not remove the contract variable (for example `MyToken`) from the running shell; restart EtherShell to clear it.

> **Warning:** `removeContract` or `rmContract` with no argument removes every record. `removeContract 0` removes only the record at index 0.

#### Find Contracts Deployed by a Wallet

```text
// By wallet index
EtherShell> depContOf 0
[
  { address: '0xabcd...ef01', deployedOn: 'sepolia', chainId: '11155111' }
]

// By wallet address (case-insensitive)
EtherShell> depContOf 0x1234...5678
```

`depContOf` reads `./ethershell/wallet2contract.json`, which `deploy`, `addContract`, and `restoreContract` update. It throws if the index is out of range or the address was never imported.

### 5. Contract Interaction

#### View Contracts

```text
// Get all deployed/added contracts
EtherShell> contracts
[
  {
    index: 0,
    name: 'MyToken',
    address: '0xabcd...ef01',
    chain: 'sepolia',
    chainId: 11155111n,
    deployType: 'ethershell-deployed',
    balance: 0n,
    abiPath: './build/abis/MyToken.abi.json'
  },
  {
    index: 1,
    name: 'USDT',
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    chain: 'mainnet',
    chainId: 1n,
    deployType: 'pre-deployed',
    balance: 0n,
    abiPath: './build/abis/USDT.abi.json'
  }
]

// Get contract by index
EtherShell> contracts 0

// Get contract by address
EtherShell> contracts 0xabcd...ef01

// Get contract by name
EtherShell> contracts MyToken
```

`contracts` reads enriched contract information, including the live `balance` from the currently selected network. A lookup that finds nothing returns `undefined`. Address lookups compare the text exactly, so use the address as it is stored in the registry. Index `0` returns the first record. It does not mean "list everything".

#### Call Contract Functions

Deployed and added contracts are variables in the shell. Their methods are ordinary JavaScript functions, so unlike the shell commands above they are called with parentheses and quoted arguments.

```text
// Your deployed contracts are available as variables
EtherShell> MyToken
Contract { ... }

// Read-only functions
EtherShell> MyToken.name()
"MyTokenName"

EtherShell> MyToken.totalSupply()
1000000n

// State-changing functions
EtherShell> MyToken.transfer('0xRecipientAddress', 100)
ContractTransactionReceipt { ..., eventValues: [ { name: 'Transfer', values: [...] } ] }

// Call with advanced transaction options
EtherShell> MyToken.transfer('0xRecipientAddress', 100, {
  from: '0xSenderAddress',              // Switch signer (must be a stored wallet)
  value: 10000000000000n,               // Send ETH (payable)
  gasLimit: 500000,
  maxFeePerGas: 100000000000n,
  maxPriorityFeePerGas: 2000000000n,
  nonce: 42,
  chainId: 1
})
```

The shell waits for Promises automatically, so do not type `await`. A state-changing call waits until the transaction is mined and returns the receipt with an extra `eventValues` array that holds the decoded events (`name` and `values`) emitted by your contract.

**Contract Proxy Options include:**

- `from`: change signer. The address must belong to a stored wallet, including a `node-managed` account from `connectWallet`, because signing uses that wallet's private key.
- `value`: ETH value for payable functions
- `gasLimit` or `gas`
- `gasPrice`
- `maxFeePerGas`, `maxPriorityFeePerGas`
- `nonce`
- `chainId`
- `accessList`
- `type`
- `customData` for special networks (e.g., zkSync)

The `data` option is ignored with a warning, because calldata is encoded automatically from the function call.

### 6. Directory Navigation

EtherShell includes small shell-style commands for moving around the file system.

| Command                | Description                                                              |
|------------------------|--------------------------------------------------------------------------|
| `where`                | Print the current working directory                                      |
| `cd <path>`            | Change the current directory and print the new location                  |
| `ls [path] [-force] [-hidden]` | List a directory: folders first (with a trailing `/`), then files, sorted by name. Names starting with `.` are hidden unless `-force` is set. `-hidden` lists only those names |
| `pushd [path]`         | Save the current directory on a stack and move to `path`. With no argument it swaps with the most recently saved directory |
| `popd`                 | Return to the most recently saved directory and remove it from the stack |

```text
EtherShell> where
/home/me/my-project
EtherShell> pushd ./contracts
"/home/me/my-project/contracts" "/home/me/my-project"
EtherShell> ls
Contents of: /home/me/my-project/contracts
tokens/
MyToken.sol

// Include names that start with `.` (folders, then files)
EtherShell> ls -force
.git/
.env
tokens/
MyToken.sol

// Only names that start with `.`
EtherShell> ls -force -hidden
.git/
.env
EtherShell> popd
"/home/me/my-project"
```

`ls` with no flags skips names that start with `.`. `ls -force` lists those names together with the rest. `ls -force -hidden` lists only the names that start with `.`. The path and the flags can be written in either order, for example `ls ./contracts -force`.

`pushd` and `popd` print the stack with the current directory first. The stack lives only for the current session. A path that contains spaces needs quotes, so write it with parentheses, for example `cd('../my project')`.

> **Important:** EtherShell finds its data with relative paths such as `./ethershell`, `./contracts`, and `./build`, and those paths follow the current directory. Use these commands to look around, then return to the project root (for example with `popd`) before you run commands that read or write project data, such as `build`, `deploy`, `newWallet`, or `restoreContract`.

### 7. Help, About, and Your Commands

```text
EtherShell> help
EtherShell> about
```

`help` prints every built-in command, grouped by network, compiler, wallets, contracts, directory, your commands, and the shell. `about` prints what EtherShell is, the GitHub and npm links, contact, and the donation address. The links are clickable in Windows Terminal, iTerm2, and GNOME Terminal.

A command EtherShell does not have can be added from a JavaScript or TypeScript file anywhere on disk. The same command is then available in every project.

```text
EtherShell> addCmd gasNow D:/cmds/gasNow.ts Print the current gas price
✅ Command gasNow added for every project.
📄 Module: D:\cmds\gasNow.ts

EtherShell> cmds
EtherShell> removeCmd gasNow
// Short name
EtherShell> rmCmd gasNow
🗑️  Command gasNow removed.
```

`rmCmd` is the short name for `removeCmd`.

The file must export a function as `default`, `command`, or `run`. The name cannot match a built-in command. Saved commands live in `~/.ethershell/commands.json`, not in the project `./ethershell` folder.

### 8. Exit EtherShell

```text
EtherShell> exit
// Short name
EtherShell> q
👋 Goodbye 👋
```

`q` is the short name for `exit`. Both close the shell.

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

To resume working with the same contracts after restarting EtherShell in this project, check the network and default wallet, then restore the saved contract proxies. Compiler settings saved in `config.json` are already loaded; you do not have to run `compOpts` again unless you want to change them.

```text
EtherShell> rpcInfo
EtherShell> defWallet
EtherShell> compInfo
EtherShell> restoreContract
EtherShell> MyToken.balanceOf('0x...')
```

See [Restore Stored Contracts](#restore-stored-contracts) for prerequisites and network limitations.

## 📋 Command Reference

Arguments in `<angle brackets>` are required and arguments in `[square brackets]` are optional. Type the command name followed by the arguments, separated by spaces, without parentheses.

### Network Commands

| Command          | Description                         |
|------------------|-------------------------------------|
| `rpc <url>`      | Connect to a network and save the endpoint |
| `rpcInfo`        | Current URL, name, and chain id     |
| `defaultRpc`     | Built-in local URL, not the saved endpoint |

### Wallet Commands

| Command                              | Description                                              |
|--------------------------------------|----------------------------------------------------------|
| `newWallet [count]`                  | Create random wallets. Does not change the default wallet |
| `addWallet <privateKey>`             | Import a wallet from a private key                       |
| `newHDWallet [count]`                | Create an HD wallet with a new random mnemonic (default 10) |
| `addHDWallet <phrase> [count]`       | Import an HD wallet from a mnemonic. The phrase is quoted, so use parentheses |
| `connectWallet [count]`              | Derive local-node accounts. Alias: `connWallet`          |
| `wallets`                            | View regular accounts                                    |
| `hdWallets`                          | View HD accounts                                         |
| `allWallets`                         | View all accounts                                        |
| `walletInfo <index, address, or [indices]>` | Get wallet details (balance, nonce). An array needs parentheses |
| `defWallet`                          | Show the default wallet                                  |
| `changeDefWallet <index, address, or privateKey>` | Set the default wallet                      |
| `removeWallet [index, address, or several indices]` | Delete account(s). Alias: `rmWallet`. No argument deletes all |

`addHDWallet(phrase, [count])` and `removeWallet('<mnemonic>')` take a quoted mnemonic, so they are written with parentheses.

### Compiler Commands

| Command                                  | Description                                            |
|------------------------------------------|--------------------------------------------------------|
| `compiler`                               | Default version, the version pool, and per-file overrides |
| `compUpdate <version>`                   | Download a compiler, make it the default, and add it to the pool |
| `compAdd <version> [...]`                | Download compilers into the pool without changing the default |
| `compRemove <version>`                   | Remove a compiler from the pool                        |
| `compOverride <file> [version]`          | Pin a file to a compiler, or clear the pin             |
| `compEvm [name]`                         | Show or set the EVM target. `default` clears it        |
| `compOpts <gasOpt> <viaIR> [runs]`       | Configure optimizer and viaIR, e.g. `compOpts true false 1000` |
| `compInfo`                               | Get current compiler configuration                     |
| `configInfo`                             | Get full configuration object                          |
| `compPath <newPath>`                     | Change build output path                               |
| `build [path] [names] [output]`          | Compile contracts. Default path is `./contracts`. A name list is an array, so write `build(path, ['Name'], output)` |
| `clean [path]`                           | Delete build directory (default `./build`)             |
| `flatten <path> [output]`                | Flatten a Solidity file and its imports into one file  |

Selecting contracts by name for `build` uses a quoted array: `build(path, ['Name'], output)`.

### Contract Commands

| Command                                                                   | Description                                   |
|---------------------------------------------------------------------------|-----------------------------------------------|
| `deploy <name> [args] [index] [chainURL] [abiLocation] [bytecodeLocation]` | Deploy new contract (`args` as numbers, e.g. `[1000000]`). `deployType` is `ethershell-deployed` |
| `addContract <name> <address> [index] [abiPath] [chainURL]`               | Add existing contract. `deployType` is `pre-deployed` |
| `restoreContract`                                                         | Restore stored proxies. Alias: `rsContract`               |
| `removeContract [index or several indices]`                               | Remove records. Alias: `rmContract`. No argument removes all |
| `contracts [index, address, or name]`                                     | List contracts or get one                     |
| `depContOf <index or address>`                                            | List contracts recorded for a wallet          |

### Shell Commands

| Command          | Description                                      |
|------------------|--------------------------------------------------|
| `where`          | Print the current directory                      |
| `cd <path>`      | Change the current directory                     |
| `ls [path] [-force] [-hidden]` | List a directory. `-force` includes names starting with `.`. `-hidden` lists only those |
| `pushd [path]`   | Save the current directory and move to `path`    |
| `popd`           | Return to the most recently saved directory      |
| `help`           | List the built-in commands                       |
| `about`          | What EtherShell is, and who built it             |
| `addCmd <name> <path> <description>` | Add a JS or TS command for every project |
| `cmds`           | List commands you added                          |
| `removeCmd <name>` | Remove a command you added. Alias: `rmCmd`       |
| `exit`           | Close EtherShell. Alias: `q`                     |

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
│   │   ├── addContracts.js     # deploy, add, restore, remove
│   │   ├── build.js            # Compiler pool, EVM target, build, flatten
│   │   ├── configSync.js       # Load and save config.json, provider, compiler options
│   │   ├── contracts.js        # contracts lookup
│   │   ├── directory.js        # where, cd, ls, pushd, popd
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

`./ethershell` contains `config.json`, `wallets.json`, `contracts.json`, `wallet2contract.json`, `build.json`, and `compilers/`, described in [Persistent Storage](#persistent-storage).

## 📚 Example Contracts

### Simple ERC20‑Style Token

You can keep the existing sample token or plug in OpenZeppelin contracts; EtherShell will handle `@openzeppelin/...` imports as long as they are installed in `node_modules`.

### Deployment Example

```javascript
// 1. Compile
EtherShell> build ./contracts/MyToken.sol

// 2. Deploy
EtherShell> deploy MyToken

// 3. Interact
EtherShell> MyToken.balanceOf('0x...')

// 4. Transfer
EtherShell> MyToken.transfer('0x...', 100)
```

<a id="configuration"></a>

## ⚙️ Configuration

### Persistent Storage

EtherShell stores runtime data under the `./ethershell` directory in your project root.

```text
ethershell/
├── config.json              # Network endpoint, default wallet, and compiler settings
├── wallets.json             # Imported, generated, HD, and node-managed wallets
├── contracts.json           # Registered contracts and metadata
├── wallet2contract.json     # Contracts recorded per wallet (used by depContOf)
├── build.json               # ABI and bytecode paths per compiled contract
└── compilers/               # Downloaded solc builds (soljson-v0.8.xx+commit.*.cjs)
```

Configuration is updated automatically as you change network, compiler options, default wallet, deploy contracts, or add existing contracts. At startup EtherShell reloads the network endpoint, the default wallet, the compiler settings (version, pool, overrides, EVM target, optimizer, `viaIR`, runs, and build path), the wallet list, and the contract records. A compiler binary is downloaded into `compilers/` the first time a build needs that version.

Hand-edited JSON is read on the next start. It is not re-read while a session is already running.

### Configuration File Example

```json
{
  "providerEndpoint": "http://127.0.0.1:8545",
  "defaultWallet": {
    "index": 0,
    "address": "0x...",
    "privateKey": "0x...",
    "type": "user-generated"
  },
  "compiler": {
    "version": "v0.8.29+commit.ab55807c",
    "versions": [
      "v0.8.29+commit.ab55807c"
    ],
    "overrides": {},
    "evmVersion": null,
    "optimizer": false,
    "viaIR": false,
    "optimizerRuns": 200,
    "compilePath": "./build"
  }
}
```

The default wallet entry is a copy of the wallet record, so `config.json` can contain a private key. `evmVersion: null` means each compiler uses its own default. `overrides` maps a project-relative Solidity path to a full compiler id, for example `{ "contracts/Legacy.sol": "v0.8.20+commit.a1b79de6" }`.

## 🔒 Security Warnings

⚠️ **IMPORTANT SECURITY NOTES:**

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

## 🐛 Troubleshooting

**Issue: `Error: Cannot find module 'ethers'`**

```bash
Solution: npm install
```

**Issue: `SyntaxError` after typing a command**

- A line that contains `(` or `=` is run as plain JavaScript instead of as a shell command, so a URL such as `?key=abc` cannot be typed after `rpc`. Write it as a call: `rpc('https://rpc.example/?key=abc')`.
- Quoted arguments, arrays of strings, and paths that contain spaces cannot be typed in the command form. Write those commands as calls with parentheses, for example `addHDWallet('word word ...', 5)`.
- Several bare numbers become one array only for `removeWallet`, `rmWallet`, `removeContract`, and `rmContract`. For `walletInfo`, write `walletInfo([0, 1])`.
- Contract methods are not shell commands. Write `MyToken.name()`, not `MyToken.name`.
- Do not type `await`; the shell awaits Promise results itself, and the keyword causes a `SyntaxError`.

**Issue: `Cannot connect to network`**

- Check the RPC URL passed to `rpc`.
- Verify the network (Hardhat, Ganache, etc.) is running.
- For public RPCs, check your internet connection and provider limits.

**Issue: `Insufficient balance for gas`**

- Ensure the selected wallet has enough ETH for gas.
- Use testnet faucets when working on Sepolia or other testnets.

**Issue: `Contract not found in build artifacts`**

- Run `build` first.
- Check that contract names match exactly.
- Verify `.sol` files exist under `./contracts`.

**Issue: `No configured compiler satisfies the pragmas`**

- The pool does not contain a solc that matches the file's `pragma solidity`, or the compilers that match cannot emit the selected `evmVersion`.
- Add a suitable version with `compAdd` or `compUpdate`.
- Or clear a too-new EVM target with `compEvm default`.
- A pin from `compOverride` is used even when it does not match the pragma. If that solc cannot emit the EVM target, the error names the minimum solc for that target.

**Issue: compiler options I typed into `config.json` did not apply**

- EtherShell reads `config.json` when the process starts. Restart the shell after editing the file.
- Check `compInfo`. `version`, `versions`, `overrides`, `evmVersion`, `optimizer`, `viaIR`, `optimizerRuns`, and `compilePath` all come from that file.
- The binary for `version` is downloaded on the first `build` that needs it, into `./ethershell/compilers`.

**Issue: stored contract variables are unavailable after restarting EtherShell**

- Start EtherShell from the same project root so it loads the correct `./ethershell/contracts.json`.
- Confirm the correct network with `rpcInfo` and select a wallet with a private key using `changeDefWallet <index>`.
- Run `restoreContract` before calling stored contracts by name.
- If restoration fails, check that the saved ABI paths still point to readable, valid ABI JSON files and that the RPC endpoint is reachable. After fixing an ABI path in `contracts.json`, restart EtherShell before retrying.
- If a local development chain was reset, restoring proxies does not bring back its deployed code or state; redeploy the contracts and use the new addresses.

**Issue: errors about `./ethershell/...` files after using `cd`**

- EtherShell reads and writes its data relative to the current directory. Return to the project root with `popd` (or `cd`) before running `build`, `deploy`, wallet, or contract commands.

**Issue: `TypeScript types not generated`**

- Ensure compilation succeeded.
- Confirm ABI files exist under `build/abis`.
- Check console output for errors thrown by `generateAllTypes()`.

**Issue: `connectWallet` warns that the node does not manage these accounts**

- The node is up, but it was not started with the public Hardhat/Anvil mnemonic.
- Import the mnemonic the node was actually started with: `addHDWallet('word word ...', 10)`.
- Do not send transactions from the `node-managed` accounts in that case. Their keys do not match the node.

**Issue: error about `{ from }`**

- `from` has to be the address of a wallet stored in this session, because the proxy signs with that wallet's private key.
- Import or generate the wallet first, or derive the local-node accounts with `connectWallet` when the node uses the public dev mnemonic.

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

This project is licensed under the BUSL‑1.1 License – see the `LICENSE` file for details.

## 💬 Support & Community

- Issues: GitHub Issues
- Questions: GitHub Discussions
- Docs: This README and `ethershell-website.html`

---

**Made with ❤️ for Solidity developers.**

Happy hacking! 🚀
