/**
 * @fileoverview Load a user command module from anywhere on disk.
 * @description JavaScript is imported directly. TypeScript is imported
 * natively when the running Node can strip types, and otherwise compiled
 * with `typescript` into a cache folder next to the source so local
 * imports and that folder's `node_modules` still resolve.
 * @module loadUserModule
 */

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const JS_EXT = new Set(['.js', '.mjs', '.cjs']);
const TS_EXT = new Set(['.ts', '.mts', '.cts', '.tsx']);

/**
 * Import a user module and return its command function.
 * Accepts a default export, or a function named `command` or `run`
 * (including those sitting on a CommonJS `module.exports` object).
 * @param {string} modulePath - Absolute or relative path to a JS or TS file.
 * @returns {Promise<Function>}
 * @throws {Error} When the file is missing, the extension is unsupported,
 *   the file does not export a function, or a TypeScript compile fails.
 */
export async function loadUserModule(modulePath) {
  const abs = path.resolve(modulePath);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error(`Module not found: ${abs}`);
  }

  const ext = path.extname(abs).toLowerCase();
  let imported;

  if (JS_EXT.has(ext)) {
    imported = await importFile(abs);
  } else if (TS_EXT.has(ext)) {
    imported = await importTypeScript(abs);
  } else {
    throw new Error(
      `Unsupported module type "${ext}". Use .js, .mjs, .cjs, .ts, .mts, .cts, or .tsx.`
    );
  }

  return pickFunction(imported, abs);
}

/**
 * Import a file URL, bypassing the module cache when the file changes.
 * @param {string} abs
 * @returns {Promise<Object>}
 */
async function importFile(abs) {
  const href = pathToFileURL(abs).href;
  const version = fs.statSync(abs).mtimeMs;
  try {
    return await import(`${href}?v=${version}`);
  } catch (err) {
    if (err?.code === 'ERR_UNSUPPORTED_RESOLVE_REQUEST' || err?.code === 'ERR_INVALID_URL') {
      return import(href);
    }
    throw err;
  }
}

/**
 * Load a TypeScript file.
 * Native type-stripping keeps resolution next to the source. Older Node
 * versions get a transpile into `<dir>/.ethershell-cache/`.
 * @param {string} abs
 * @returns {Promise<Object>}
 */
async function importTypeScript(abs) {
  try {
    return await importFile(abs);
  } catch (err) {
    if (!isTypeScriptUnsupported(err)) throw err;
  }

  const compiled = await compileTypeScript(abs);
  return importFile(compiled);
}

/**
 * True when Node rejected the file because it cannot load TypeScript.
 * @param {Error} err
 * @returns {boolean}
 */
function isTypeScriptUnsupported(err) {
  return err?.code === 'ERR_UNKNOWN_FILE_EXTENSION'
    || err?.code === 'ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING'
    || /unknown file extension|experimental-strip-types|typescript/i.test(err?.message ?? '');
}

/**
 * Transpile one TypeScript file to ESM JavaScript beside the source.
 * @param {string} abs
 * @returns {Promise<string>} Absolute path of the emitted file.
 */
async function compileTypeScript(abs) {
  let ts;
  try {
    ts = (await import('typescript')).default ?? await import('typescript');
  } catch {
    throw new Error(
      'This Node version cannot import TypeScript directly, and the `typescript` package is not installed. Install it next to EtherShell, or compile the module to JavaScript.'
    );
  }

  const source = fs.readFileSync(abs, 'utf8');
  const js = ts.transpileModule(source, {
    fileName: abs,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      esModuleInterop: true,
      jsx: ts.JsxEmit.Preserve,
      sourceMap: false,
    },
  }).outputText;

  const outDir = path.join(path.dirname(abs), '.ethershell-cache');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${path.basename(abs, path.extname(abs))}.mjs`);
  fs.writeFileSync(outFile, js);
  return outFile;
}

/**
 * Pick the callable export from a module namespace.
 * @param {Object} mod
 * @param {string} abs
 * @returns {Function}
 */
function pickFunction(mod, abs) {
  const exported = mod?.default ?? mod;
  const fn = [exported, mod?.command, mod?.run, exported?.command, exported?.run]
    .find((value) => typeof value === 'function');

  if (!fn) {
    throw new Error(
      `${abs} must export a function (default export, or a function named "command" or "run").`
    );
  }
  return fn;
}
