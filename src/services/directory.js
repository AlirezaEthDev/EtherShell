/**
 * @fileoverview Working-directory commands for the shell.
 * @description `cd`, `where`, `ls`, `pushd`, and `popd`. The directory
 * stack lasts for the current process only and is not written to disk.
 * After a successful `cd`, `pushd`, or `popd`, `./ethershell` in the new
 * directory is loaded, so wallets, config, and contracts follow the project.
 * @module directory
 */

import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { reloadConfig } from './configSync.js';
import { reloadAccounts } from '../state/accounts.js';
import { contracts, reloadContracts } from './addContracts.js';
import { reloadW2C } from '../state/walletContracts.js';
import { r } from '../state/shell.js';

/**
 * Drop REPL bindings for contract names from the project we just left.
 * Command functions are left in place.
 * @param {string[]} names
 * @returns {void}
 */
function unbindProjectContracts(names) {
    if (!r?.context) return;
    for (const name of names) {
        const current = r.context[name];
        if (current !== undefined && typeof current !== 'function') {
            delete r.context[name];
        }
    }
}

/**
 * Reload wallets, config, the contract registry, and the wallet map
 * from `./ethershell` in the current working directory.
 * @returns {void}
 */
function syncProject() {
    const previousNames = contracts
        .map((record) => record?.name)
        .filter(Boolean);
    try {
        reloadAccounts();
        reloadConfig();
        reloadContracts();
        reloadW2C();
        unbindProjectContracts(previousNames);
        console.info(`🔄 Project synced: ${process.cwd()}`);
    } catch (error) {
        console.error(`\u{1F6A8} Could not sync project at ${process.cwd()}: ${error.message}`);
    }
}

/**
 * Change the process working directory.
 * Prints usage or the error instead of throwing.
 * @param {string} directory - Path to enter, relative or absolute.
 * @returns {void}
 */
export function changeDir(directory) {
    if (typeof directory !== 'string' || directory.trim() === '') {
        console.log('💡 Usage: cd path/to/directory');
        return;
    }

    try {
        process.chdir(directory);
        console.log(`📁 Current directory: ${process.cwd()}`);
        syncProject();
    } catch (error) {
        console.error(`\u{1F6A8} Cannot change directory: ${error.message}`);
    }
}

/**
 * Print the process working directory.
 * @returns {void}
 */
export function currentDir() {
    console.log(`📁 ${process.cwd()}`);
}

/**
 * Print directory entries, directories first, then files, each group sorted.
 * A directory name is printed with a trailing slash. A symlink is marked.
 * Names that start with `.` are hidden unless `-force` is passed.
 * `-hidden` lists only those names (`ls -force -hidden`).
 * Prints usage or the error instead of throwing.
 * @param {...string} args - Optional path and the flags `-force` and `-hidden`, in any order.
 * @returns {void}
 */
export function listDir(...args) {
    let directory = '.';
    let showHidden = false;
    let onlyHidden = false;

    if (args.length > 0) {
        const paths = [];
        for (const arg of args) {
            if (typeof arg !== 'string' || arg.trim() === '') {
                console.log('💡 Usage: ls [path] [-force] [-hidden]');
                return;
            }
            if (arg === '-force') showHidden = true;
            else if (arg === '-hidden') onlyHidden = true;
            else paths.push(arg);
        }
        if (paths.length > 1) {
            console.log('💡 Usage: ls [path] [-force] [-hidden]');
            return;
        }
        if (paths.length === 1) directory = paths[0];
    }

    try {
        const target = resolve(directory);
        const entries = readdirSync(target, { withFileTypes: true })
            .filter((entry) => {
                const hidden = entry.name.startsWith('.');
                if (onlyHidden) return hidden;
                if (!showHidden && hidden) return false;
                return true;
            });

        // Show directories first, then sort entries alphabetically.
        entries.sort((a, b) => {
            const directoryOrder =
                Number(b.isDirectory()) - Number(a.isDirectory());

            return directoryOrder || a.name.localeCompare(b.name);
        });

        console.log(`📂 Contents of: ${target}`);

        if (entries.length === 0) {
            console.log('📭 (empty directory)');
            return;
        }

        for (const entry of entries) {
            const suffix = entry.isDirectory()
                ? '/'
                : entry.isSymbolicLink()
                    ? ' -> [symlink]'
                    : '';

            console.log(`${entry.name}${suffix}`);
        }
    } catch (error) {
        console.error(`\u{1F6A8} Cannot list directory: ${error.message}`);
    }
}

/**
 * Saved directories, most recent first.
 * The current directory is read from process.cwd() rather than stored,
 * so cd() continues to work correctly alongside pushd()/popd().
 *
 * This stack exists only for the current EtherShell session.
 */
const directoryStack = [];

/**
 * Print the directory stack, with the current directory first.
 * JSON quoting makes paths containing spaces easier to distinguish.
 */
function printDirectoryStack() {
    console.log(
        [process.cwd(), ...directoryStack]
            .map(directory => JSON.stringify(directory))
            .join(' ')
    );
}

/**
 * Save the current directory and change to another directory.
 * With no argument, swap the current directory with the most
 * recently saved directory.
 *
 * @param {string} [directory] - Directory to enter. Omit to swap with the
 *   most recently saved directory.
 * @returns {void}
 */
export function pushd(directory) {
    if (
        directory !== undefined &&
        (typeof directory !== 'string' || directory.trim() === '')
    ) {
        console.log('💡 Usage: pushd or pushd path/to/directory');
        return;
    }

    try {
        const current = process.cwd();

        if (directory === undefined) {
            if (directoryStack.length === 0) {
                console.error('\u{1F6A8} pushd: no other directory');
                return;
            }

            // Change directory first; preserve the stack if it fails.
            process.chdir(directoryStack[0]);
            directoryStack[0] = current;
        } else {
            const target = resolve(directory);

            // Save the old directory only after a successful change.
            process.chdir(target);
            directoryStack.unshift(current);
        }

        printDirectoryStack();
        syncProject();
    } catch (error) {
        console.error(`\u{1F6A8} pushd: ${error.message}`);
    }
}

/**
 * Return to the most recently saved directory and drop it from the stack.
 * Prints an error when the stack is empty or the directory cannot be entered.
 * @returns {void}
 */
export function popd() {
    if (directoryStack.length === 0) {
        console.error('\u{1F6A8} popd: directory stack empty');
        return;
    }

    try {
        // Remove the saved directory only after a successful change.
        process.chdir(directoryStack[0]);
        directoryStack.shift();

        printDirectoryStack();
        syncProject();
    } catch (error) {
        console.error(`\u{1F6A8} popd: ${error.message}`);
    }
}