/**
 * @fileoverview Solidity compiler management and contract compilation
 * @description Manages Solidity compiler versions, compilation settings, and
 * provides functions to compile smart contracts with customizable options.
 * @module build
 */

import path from 'path';
import { check, collectSolFiles } from '../utils/dir.js';
import { 
  build, 
  getSolc,
  resolveVersion,
  EVM_VERSIONS,
  compilersDir
} from '../utils/builder.js';
import fs from 'fs';
import { 
  generateAllTypes,
} from '../utils/typeGenerator.js';
import { 
  configPath,
  configFile,
  compConfig
} from './configSync.js';

const save = () => fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
const shortOf = (v) => v.match(/^v(\d+\.\d+\.\d+)/)[1];

export function setEvmVersion(name) {
  const c = configFile.compiler;
  if (name === undefined) return c.evmVersion ?? 'default (per compiler)';
  if (name === 'default' || name === null) c.evmVersion = null;
  else {
    const canon = EVM_VERSIONS.find((v) => v.toLowerCase() === String(name).toLowerCase());
    if (!canon) { console.error(`\u{1F6A8} Unknown EVM version. Use one of: ${EVM_VERSIONS.join(', ')}`); return; }
    c.evmVersion = canon;
  }
  save();
  console.log(`⚙️  evmVersion: ${c.evmVersion ?? 'default (per compiler)'}`);
}

/**
 * Update the Solidity compiler to a specific version
 * @async
 * @param {string} version - Solidity version (e.g., 'v0.8.20+commit.a1b79de6')
 * @returns {Promise<void>}
 * @throws {Error} If the specified version cannot be loaded
 * @example
 * await updateCompiler('v0.8.20+commit.a1b79de6');
 */
export async function updateCompiler(version) {
  try {
      const full = await resolveVersion(version);
      await getSolc(full);                       // download + verify it loads
      const c = configFile.compiler;
      c.version = full;
      if (!c.versions.includes(full)) c.versions.push(full);
      save();
      console.log(`\u{2714} Default compiler: ${shortOf(full)}`);
  } catch (err) { console.error(`\u{1F6A8} ${err.message}`); }
}

/** Add one or more compilers to the pool and download them now */
export async function addCompiler(...versions) {
  for (const v of versions) {
    try {
      const full = await resolveVersion(v);
      await getSolc(full);
      if (!configFile.compiler.versions.includes(full)) configFile.compiler.versions.push(full);
      console.log(`\u{2714} Added solc ${shortOf(full)}`);
    } catch (err) { console.error(`\u{1F6A8} ${err.message}`); }
  }
  save();
}

export function removeCompiler(version) {
  const s = String(version).replace(/^v/, '');
  const c = configFile.compiler;
  const removed = [];
  const seen = [...(c.versions || [])];
  if (c.version) seen.push(c.version);
  for (const full of seen) {
    if (shortOf(full) === s && !removed.includes(full)) removed.push(full);
  }
  c.versions = (c.versions || []).filter((v) => shortOf(v) !== s);
  if (c.version && shortOf(c.version) === s) c.version = c.versions[0] ?? c.version;
  save();
  const stillUsed = new Set(c.versions);
  if (c.version) stillUsed.add(c.version);
  for (const full of removed) {
    if (stillUsed.has(full)) continue;
    for (const ext of ['.cjs', '.js']) {
      const file = path.resolve(compilersDir, `soljson-${full}${ext}`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  }
}

/** Force a version for one file; call with no version to clear it */
export async function compOverride(file, version) {
  const key = path.relative(process.cwd(), path.resolve(file)).split(path.sep).join('/');
  if (!version) delete configFile.compiler.overrides[key];
  else configFile.compiler.overrides[key] = await resolveVersion(version);
  save();
}

/**
 * Get the current compiler version
 * @returns {string} Current Solidity compiler version string
 * @example
 * const version = currentCompiler(); // Returns: "0.8.20+commit.a1b79de6.Emscripten.clang"
 */
export function currentCompiler() {
  const c = configFile.compiler;
  return { default: shortOf(c.version), versions: c.versions.map(shortOf), overrides: c.overrides };
}

/**
 * Configure compiler optimization options
 * @param {boolean} gasOptimizer - Enable or disable gas optimization
 * @param {boolean} viaIR - Enable or disable IR-based code generation
 * @param {number} [optimizerRuns=200] - Number of times the optimizer should run
 * @returns {Object|null} Updated compiler configuration or null on error
 * @throws {Error} If parameters are invalid
 * @example
 * compilerOptions(true, false, 1000);
 */
export function compilerOptions(gasOptimizer, viaIR, optimizerRuns = 200) {
  try {
    // Validate input parameters
    if (typeof gasOptimizer !== 'boolean') {
        throw new Error('Gas optimizer parameter must be a boolean');
    }
    if (typeof viaIR !== 'boolean') {
        throw new Error('ViaIR parameter must be a boolean');
    }
    if (typeof optimizerRuns !== 'number' || optimizerRuns < 1) {
        throw new Error('Optimizer runs must be a positive number');
    }

    // Update global configuration
    compConfig.optimizer = gasOptimizer;
    compConfig.viaIR = viaIR;
    compConfig.optimizerRuns = optimizerRuns;

    // Update config file
    configFile.compiler.optimizer = compConfig.optimizer;
    configFile.compiler.viaIR = compConfig.viaIR;
    configFile.compiler.optimizerRuns = compConfig.optimizerRuns;
    fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));

    // Provide user feedback
    console.log('\u{2714} Compiler options updated:');
    console.log(`  ⛽ Gas Optimizer: ${compConfig.optimizer ? 'Enabled' : 'Disabled'}`);
    console.log(`  🔀 ViaIR: ${compConfig.viaIR ? 'Enabled' : 'Disabled'}`);
    if (compConfig.optimizer) {
        console.log(`  🔁 Optimizer Runs: ${compConfig.optimizerRuns}`);
    }

  } catch (error) {
      console.error(`\u{1F6A8} Error setting compiler options: ${error.message}`);
      return null;
  }
}

/**
 * Get current compiler options
 * @returns {Object} Copy of current compiler configuration
 * @example
 * const opts = getCompilerOptions();
 */
export function getCompilerOptions() {
  return { ...configFile.compiler };
}

/**
 * Persist a hand-edited `compiler.version` into `compiler.versions`.
 * Build already uses that field. Without this, the pool never records it.
 */
async function rememberConfiguredCompiler() {
  const c = configFile.compiler;
  if (!c?.version) return;
  const full = await resolveVersion(c.version);
  if (!Array.isArray(c.versions)) c.versions = [];
  let changed = false;
  if (c.version !== full) {
    c.version = full;
    changed = true;
  }
  if (!c.versions.includes(full)) {
    c.versions.push(full);
    changed = true;
  }
  if (changed) save();
}

/**
 * Compile Solidity smart contract(s)
 * @param {string} [fullPath] - Path to a contract file or directory.
 *   With no path, a Foundry project (foundry.toml) compiles `./src`
 *   and every other project compiles `./contracts`.
 * @param {Array<string>} [selectedContracts] - Array of specific contract names to compile
 * @param {string} [buildPath] - Output directory for compiled artifacts. Defaults to './build'
 * @returns {void}
 * @throws {Error} If no contracts found or compilation fails
 * @example
 * compile(); // Compile all contracts in './contracts'
 * compile('./contracts/MyToken.sol'); // Compile specific file
 * compile('./contracts', ['MyToken'], './output'); // Compile specific contracts to custom path
 */
export async function compile(fullPath, selectedContracts, buildPath){
  try{
    await rememberConfiguredCompiler();
    // Set default path if buildPath is undefined
    if(!buildPath){
      buildPath = compConfig.compilePath;
      [buildPath].forEach(check);
    }

    let fileExt;
    if(!fullPath) {
      // Foundry keeps sources in src/. Hardhat and everything else use contracts/.
      const foundry = fs.existsSync(path.resolve('.', 'foundry.toml'));
      const sourceDir = foundry ? 'src' : 'contracts';
      console.info(`📂 Compiling ${sourceDir}`);
      fullPath = path.resolve('.', sourceDir);
    } else {
      fileExt = path.extname(fullPath);
    }

    if(!fileExt){
      const solFiles = collectSolFiles(fullPath);
      
      if(!solFiles.length){
        throw 'There is no smart contract in the directory!';
      } else {
        for(let i = 0; i < solFiles.length; i++){
          await build(solFiles[i], selectedContracts, buildPath);
        }
        console.log(`\u{2714}  Contracts compiled into ${path.resolve(buildPath)}`);
      }
    } else {
      await build(fullPath, selectedContracts, buildPath);
      console.log(`\u{2714}  Contract compiled into ${path.resolve(buildPath)}`);
    }

////////////////////
  // Generate aggregated ABI after compilation
  const abisDir = path.join(buildPath, 'abis');
  const aggregatedAbiPath = path.join(abisDir, 'aggregated.abi.json');

  if (fs.existsSync(abisDir)) {
    const files = fs.readdirSync(abisDir)
      .filter((f) => f.endsWith('.abi.json') && f !== 'aggregated.abi.json');

    const aggregated = {};

    for (const file of files) {
      const contractName = file.replace(/\.abi\.json$/, '');
      const filePath = path.join(abisDir, file);

      try {
        const abi = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        if (Array.isArray(abi)) {
          aggregated[contractName] = abi;
        } else {
          console.warn(`\u{2622}  ABI file ${file} is not an array, skipping from aggregation`);
        }
      } catch (error) {
        console.warn(`\u{2622}  Failed to read ABI file ${file}: ${error.message}`);
      }
    }

    fs.writeFileSync(
      aggregatedAbiPath,
      JSON.stringify(aggregated, null, 2)
    );

    console.log(`📦 Aggregated ABI generated at ${path.resolve(aggregatedAbiPath)}`);
  } else {
    console.warn('\u{2622}  No ABI directory found, aggregated ABI not generated.');
  }

  // Generate aggregated bytecode after compilation
  generateAggregatedBytecodes(buildPath);
////////////////////

  // Generate TypeScript types
  const typesOutputPath = path.join(buildPath, 'types');
  generateAllTypes(buildPath, typesOutputPath);
  console.log(`📘 TypeScript types generated in ${path.resolve(typesOutputPath)}`);
  } catch(err){
      console.error(`\u{1F6A8} ${formatBuildError(err)}`);
  }
}

/**
 * Turn a thrown compiler value into text.
 * solc errors are objects; stringifying one prints "[object Object]".
 * @param {*} err
 * @returns {string}
 */
function formatBuildError(err) {
  if (Array.isArray(err)) {
    return err.map(formatBuildError).filter(Boolean).join('\n\n');
  }
  if (err && typeof err === 'object') {
    if (typeof err.formattedMessage === 'string' && err.formattedMessage.trim()) {
      return err.formattedMessage.trim();
    }
    if (typeof err.message === 'string' && err.message.trim()) {
      return err.message.trim();
    }
    try {
      return JSON.stringify(err, null, 2);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

/**
 * Changes the default path to generate build files there
 * @param {string} newPath - The new path to build
 */
export function changeCompPath(newPath) {
  compConfig.compilePath = newPath;
  configFile.compiler.compilePath = compConfig.compilePath;
  fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
}

/**
 * Flatten a Solidity contract and its imports into a single file.
 *
 * @param {string} fullPath - Path to the root .sol file.
 * @param {string} [outFile] - Optional path for the flattened output file.
 *                             Defaults to `<dir>/<name>.flattened.sol`.
 */
export function flatten(fullPath, outFile) {
  if (!fullPath) {
    throw new Error('flatten(): fullPath to the root Solidity file is required.');
  }

  const entryPath = path.resolve(fullPath);
  if (!fs.existsSync(entryPath)) {
    throw new Error(`flatten(): entry file does not exist: ${entryPath}`);
  }

  const visited = new Set();
  const pieces = [];

  let pragmaLine = null;
  let hasSpdx = false;

  function processFile(absPath, logicalName) {
    if (visited.has(absPath)) return;
    visited.add(absPath);

    const raw = fs.readFileSync(absPath, 'utf8');

    const lines = raw.split(/\r?\n/);

    // Capture pragma and SPDX once from the entry or first file
    for (const line of lines) {
      const trimmed = line.trim();
      if (!pragmaLine && trimmed.startsWith('pragma solidity')) {
        pragmaLine = trimmed.replace(/[; ]+$/, ';');
      }
      if (!hasSpdx && trimmed.startsWith('// SPDX-License-Identifier:')) {
        hasSpdx = true;
      }
    }

    const imports = parseImports(raw);
    for (const importPath of imports) {
      const resolved = resolveImportPath(importPath, path.dirname(absPath));
      processFile(resolved, importPath);
    }

    // Strip SPDX, pragma, and import lines from the body
    const body = lines
      .filter((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('// SPDX-License-Identifier:')) return false;
        if (trimmed.startsWith('pragma solidity')) return false;
        if (trimmed.startsWith('import ')) return false;
        return true;
      })
      .join('\n');

    pieces.push(`\n\n// File: ${logicalName}\n\n${body}\n`);
  }

  const logicalName = path.basename(entryPath);
  processFile(entryPath, logicalName);

  let header = '';
  if (hasSpdx) {
    // Multiple different licenses may be mixed; explicit about it
    header += '// SPDX-License-Identifier: MIXED\n';
  }
  if (pragmaLine) {
    header += `${pragmaLine}\n\n`;
  }

  const flattened = `${header}${pieces.join('')}`;

  const defaultOut =
    outFile ||
    path.join(
      path.dirname(entryPath),
      `${path.basename(entryPath, '.sol')}.flattened.sol`,
    );

  fs.writeFileSync(defaultOut, flattened);
  console.log(`📄 Flattened contract written to ${path.resolve(defaultOut)}`);
}

/*============================= HELPER ==============================*/
// --- FLATTENING UTILITIES ---

function resolveImportPath(importPath, fromDir) {
  // Solidity imports use '/'. Normalize so Windows-style paths resolve on WSL.
  importPath = String(importPath).replace(/\\/g, '/');

  if (importPath.startsWith('./') || importPath.startsWith('../')) {
    return path.resolve(fromDir, importPath);
  }
  // Node-style imports from node_modules
  return path.resolve(process.cwd(), 'node_modules', importPath);
}

function parseImports(content) {
  const imports = [];
  const importRegex =
    /import\s+(?:(?:["']([^"']+)["'])|(?:.*?\sfrom\s+["']([^"']+)["']))\s*;/g;
  let match;
  while ((match = importRegex.exec(content))) {
    const importPath = (match[1] || match[2]).replace(/\\/g, '/');
    if (importPath) imports.push(importPath);
  }
  return imports;
}

/**
 * Merge individual JSON-encoded .bin files into one
 * contract-name-to-bytecode JSON object.
 *
 * Reads all .bin files currently present in the bytecode directory,
 * including artifacts from previous compilations.
 *
 * @param {string} buildPath - Compilation output directory
 * @returns {string|null} Aggregated file path, or null if the directory is missing
 * @throws {Error} If a bytecode file cannot be read or is not a JSON string
 */
function generateAggregatedBytecodes(buildPath) {
  const bytecodeDir = path.join(buildPath, 'bytecode');
  const aggregatedBytecodePath = path.join(
    bytecodeDir,
    'aggregated.bytecode.json'
  );

  if (!fs.existsSync(bytecodeDir)) {
    console.warn(
      '\u{2622}  No bytecode directory found, aggregated bytecode not generated.'
    );
    return null;
  }

  const files = fs.readdirSync(bytecodeDir, { withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && entry.name.endsWith('.bin')
    )
    .map((entry) => entry.name)
    .sort();

  const aggregated = Object.create(null);

  for (const file of files) {
    const contractName = file.replace(/\.bin$/, '');
    const filePath = path.join(bytecodeDir, file);

    // builder.js saves .bin files using JSON.stringify(...).
    const bytecode = JSON.parse(
      fs.readFileSync(filePath, 'utf8')
    );

    if (typeof bytecode !== 'string') {
      throw new TypeError(
        `Invalid bytecode in ${filePath}: expected a JSON string`
      );
    }

    // Preserve the compiler output exactly, including empty bytecode
    // and any library-linking placeholders.
    aggregated[contractName] = bytecode;
  }

  fs.writeFileSync(
    aggregatedBytecodePath,
    JSON.stringify(aggregated, null, 2),
    'utf8'
  );

  console.log(
    `📦 Aggregated bytecode generated at ${path.resolve(aggregatedBytecodePath)}`
  );

  return aggregatedBytecodePath;
}
