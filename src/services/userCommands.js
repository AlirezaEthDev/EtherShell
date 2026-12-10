/**
 * @fileoverview User-defined shell commands.
 * @description Commands the user adds are stored under their home directory,
 * not in the project `./ethershell` folder, so the same commands are available
 * in every project. The module file itself can live anywhere on disk.
 * @module userCommands
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { r } from '../state/shell.js';
import { loadUserModule } from '../utils/loadUserModule.js';

/**
 * Built-in EtherShell command names. A user command may not reuse one.
 * @type {Set<string>}
 */
const BUILTIN_COMMANDS = new Set([
  'rpc', 'rpcInfo', 'defaultRpc',
  'compiler', 'compUpdate', 'compAdd', 'compRemove', 'compOverride',
  'compInfo', 'compEvm', 'compOpts', 'compPath', 'build', 'flatten',
  'configInfo', 'changeDefWallet', 'defWallet',
  'clean',
  'addWallet', 'addHDWallet', 'newWallet', 'newHDWallet', 'removeWallet', 'rmWallet', 'connectWallet', 'conWallet',
  'wallets', 'allWallets', 'hdWallets', 'walletInfo', 'depContOf',
  'deploy', 'addContract', 'contracts', 'restoreContract', 'rsContract', 'removeContract', 'rmContract',
  'where', 'cd', 'ls', 'pushd', 'popd', 'exit',
  'help', 'about',
  'addCmd', 'cmds', 'removeCmd', 'rmCmd',
]);

/**
 * Registry file shared by every project of this user.
 * @returns {string}
 */
function registryPath() {
  return path.join(os.homedir(), '.ethershell', 'commands.json');
}

/**
 * @returns {Array<{name: string, modulePath: string, description: string}>}
 */
function readRegistry() {
  const file = registryPath();
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(parsed)) {
    throw new Error(`\u{1F6A8} ${file} is not a command list.`);
  }
  return parsed;
}

/**
 * @param {Array<{name: string, modulePath: string, description: string}>} records
 * @returns {void}
 */
function writeRegistry(records) {
  const file = registryPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(records, null, 2));
}

/**
 * A command name the shell can call, and that is not already taken.
 * @param {string} name
 * @returns {void}
 */
function assertFreeName(name) {
  if (typeof name !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(name)) {
    throw new Error(
      `\u{1F6A8} Command name "${name}" is not valid. Use a JavaScript identifier such as gasNow.`
    );
  }
  if (BUILTIN_COMMANDS.has(name) || (r?.context && r.context[name] !== undefined)) {
    throw new Error(`\u{1F6A8} Command "${name}" already exists in EtherShell. Choose another name.`);
  }
  if (readRegistry().some((record) => record.name === name)) {
    throw new Error(`\u{1F6A8} Command "${name}" is already defined. Remove it with removeCmd ${name} first.`);
  }
}

/**
 * Put one saved command on the REPL context.
 * @param {{name: string}} record
 * @param {Function} fn
 * @returns {void}
 */
function bind(record, fn) {
  r.context[record.name] = fn;
}

/**
 * Define a command from a JavaScript or TypeScript module.
 * The file is stored by its absolute path and loaded in later sessions too.
 * Words after the path are joined into the description, so quotes are optional.
 * The module must export a function as `default`, `command`, or `run`.
 * @param {string} name - New command name. Must not match a built-in or an existing user command.
 * @param {string} modulePath - Path to the module. Absolute, or relative to the current directory.
 * @param {...string} descriptionParts - What the command does. At least one word.
 * @returns {Promise<{name: string, modulePath: string, description: string}>}
 * @throws {Error} When the name is taken, the file is missing, or it exports no function.
 * @example
 * await addCmd('gasNow', 'D:/cmds/gasNow.ts', 'Print the current gas price');
 */
export async function addCmd(name, modulePath, ...descriptionParts) {
  if (!modulePath) {
    throw new Error('\u{1F6A8} Usage: addCmd <name> <modulePath> <description>');
  }
  const description = descriptionParts.map(String).join(' ').trim();
  if (!description) {
    throw new Error('\u{1F6A8} Usage: addCmd <name> <modulePath> <description>');
  }

  assertFreeName(name);

  const abs = path.resolve(String(modulePath));
  let fn;
  try {
    fn = await loadUserModule(abs);
  } catch (err) {
    const message = String(err?.message || err).split('\n')[0];
    console.error(message.startsWith('\u{1F6A8}') ? message : `\u{1F6A8} ${message}`);
    return;
  }
  const record = { name, modulePath: abs, description };
  const records = readRegistry();
  records.push(record);
  writeRegistry(records);
  bind(record, fn);

  console.log(`\u{2714} Command ${name} added for every project.`);
  console.log(`📄 Module: ${abs}`);
  return record;
}

/**
 * User commands saved for this account, in every project.
 * @returns {Array<{name: string, modulePath: string, description: string}>}
 * @example
 * cmds();
 */
export function cmds() {
  const records = readRegistry();
  if (records.length === 0) {
    console.info('ℹ️  No user commands. Add one with: addCmd <name> <modulePath> <description>');
  }
  return records;
}

/**
 * Remove a user command, or every user command when no name is given.
 * Does not delete the module files. `rmCmd` is the same command.
 * @param {string} [name]
 * @returns {Array<{name: string, modulePath: string, description: string}>} The commands that remain.
 * @throws {Error} When a name is given and no user command has that name.
 * @example
 * removeCmd('gasNow');
 * removeCmd(); // remove every user command
 */
export function removeCmd(name) {
  const records = readRegistry();

  if (name === undefined || name === null || name === '') {
    if (records.length === 0) {
      console.info('ℹ️  No user commands to remove.');
      return records;
    }
    if (r?.context) {
      for (const record of records) delete r.context[record.name];
    }
    writeRegistry([]);
    console.log(`🗑️  Removed ${records.length} user command${records.length === 1 ? '' : 's'}.`);
    return [];
  }

  const next = records.filter((record) => record.name !== name);
  if (next.length === records.length) {
    throw new Error(`\u{1F6A8} No user command named "${name}".`);
  }
  writeRegistry(next);
  if (r?.context) delete r.context[name];
  console.log(`🗑️  Command ${name} removed.`);
  return next;
}

/**
 * Load every saved user command onto the current REPL.
 * A module that fails to load is reported and skipped.
 * Call this once after the built-in commands are registered.
 * @returns {Promise<void>}
 */
export async function loadUserCommands() {
  let records;
  try {
    records = readRegistry();
  } catch (err) {
    console.error(`\u{1F6A8} Could not read ${registryPath()}: ${err.message}`);
    return;
  }

  for (const record of records) {
    try {
      if (BUILTIN_COMMANDS.has(record.name) || r.context[record.name] !== undefined) {
        console.error(`\u{2622}  User command "${record.name}" clashes with an existing command and was not loaded.`);
        continue;
      }
      bind(record, await loadUserModule(record.modulePath));
    } catch (err) {
      console.error(`\u{1F6A8} Could not load user command ${record.name} (${record.modulePath}): ${err.message}`);
    }
  }
}
