/**
 * @fileoverview Load a user command module from anywhere on disk.
 * @description JavaScript is imported directly. TypeScript is imported
 * natively when the running Node can strip types, and otherwise compiled
 * with `typescript` into a cache folder next to the source so local
 * imports and that folder's `node_modules` still resolve.
 *
 * Bare imports (for example `ethers`) that cannot be resolved from the
 * user module's own folder are rewritten to the copy EtherShell already
 * depends on. Relative imports are rewritten to absolute file URLs so the
 * rewritten module can live in a cache folder without breaking them.
 * @module loadUserModule
 */

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const JS_EXT = new Set(['.js', '.mjs', '.cjs']);
const TS_EXT = new Set(['.ts', '.mts', '.cts', '.tsx']);

/**
 * Packages EtherShell itself depends on and that a user module may import
 * without having them installed next to the module.
 * Resolution still tries the module's own folder first; this list is only
 * the fallback.
 * @type {Set<string>}
 */
const PROVIDED_PACKAGES = new Set(['ethers', 'semver', 'solc', 'typescript']);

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
    throw new Error(`❌ Module not found: ${abs}`);
  }

  const ext = path.extname(abs).toLowerCase();
  let imported;

  if (JS_EXT.has(ext)) {
    assertJsModuleKind(abs);
    imported = await importFile(abs);
  } else if (TS_EXT.has(ext)) {
    imported = await importTypeScript(abs);
  } else {
    throw new Error(
      `❌ Unsupported module type "${ext}". Use .js, .mjs, .cjs, .ts, .mts, .cts, or .tsx.`
    );
  }

  return pickFunction(imported, abs);
}

/**
 * A `.js` file is ESM only when the nearest package.json says so.
 * Importing ESM syntax without that setting makes Node throw a syntax
 * error large enough to leave the shell. Refuse it first, with a short message.
 * `.mjs` is always ESM. `.cjs` is always CommonJS.
 * @param {string} abs
 * @returns {void}
 */
function assertJsModuleKind(abs) {
  if (path.extname(abs).toLowerCase() !== '.js') return;

  const source = fs.readFileSync(abs, 'utf8');
  if (!looksLikeEsm(source)) return;

  const pkg = nearestPackage(path.dirname(abs));
  if (pkg?.type === 'module') return;

  const where = pkg?.file
    ? `${pkg.file} does not set "type": "module"`
    : 'no package.json on the way up sets "type": "module"';
  throw new Error(
    `❌ Cannot load ${abs}. This file uses import/export, but ${where}. Add "type": "module" to that package.json, or rename the file to .mjs.`
  );
}

/**
 * True when the source has a top-level import or export.
 * @param {string} source
 * @returns {boolean}
 */
function looksLikeEsm(source) {
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
  return /^\s*(import|export)\s/m.test(stripped);
}

/**
 * Nearest package.json, walking up from `startDir`.
 * @param {string} startDir
 * @returns {{ type?: string, file: string }|null}
 */
function nearestPackage(startDir) {
  let dir = startDir;
  for (;;) {
    const file = path.join(dir, 'package.json');
    if (fs.existsSync(file)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
        return { type: pkg.type, file };
      } catch {
        return { file };
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Keep a loader failure to one short line. Node's own message can include
 * the source of an unrelated file and is large enough to drop the shell.
 * @param {Error} err
 * @param {string} abs
 * @returns {Error}
 */
function friendlyLoadError(err, abs) {
  const raw = String(err?.message || err).split('\n')[0].slice(0, 240);
  if (
    err?.code === 'ERR_REQUIRE_ESM'
    || /type.: .module.|Failed to load the ES module|Unexpected token/i.test(raw)
  ) {
    return new Error(
      `❌ Cannot load ${abs} as an ES module. Set "type": "module" in the nearest package.json, or rename the file to .mjs.`
    );
  }
  return new Error(`❌ Could not load ${abs}: ${raw}`);
}

/**
 * Import a file URL, bypassing the module cache when the file changes.
 * If a bare package cannot be found next to the user file, rewrite the
 * imports to use EtherShell's own copies and import the rewritten module.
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
    if (err?.code === 'ERR_MODULE_NOT_FOUND') {
      return importRewritten(abs, err);
    }
    throw friendlyLoadError(err, abs);
  }
}

/**
 * Rewrite bare and relative imports, write the result next to the source,
 * and import it. Relative imports are turned into absolute file URLs so
 * the cache folder does not change their meaning.
 * @param {string} abs
 * @param {Error} originalError
 * @returns {Promise<Object>}
 */
async function importRewritten(abs, originalError) {
  const source = fs.readFileSync(abs, 'utf8');
  const rewritten = await rewriteImports(source, path.dirname(abs));

  if (rewritten === source) {
    throw friendlyLoadError(originalError, abs);
  }

  const outDir = path.join(path.dirname(abs), '.ethershell-cache');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${path.basename(abs, path.extname(abs))}.mjs`);
  fs.writeFileSync(outFile, rewritten);

  const href = pathToFileURL(outFile).href;
  const version = Date.now();
  try {
    return await import(`${href}?v=${version}`);
  } catch (err) {
    throw new Error(
      `❌ Could not load ${abs} after rewriting imports.\n${err.message}\n` +
      `Tip: for TypeScript, make sure the file compiles and that relative imports point to files Node can load (.js/.mjs).`
    );
  }
}

/**
 * Replace import specifiers that the user module cannot resolve on its own.
 * - Relative specifiers become absolute file URLs (so the cache folder is safe).
 * - Bare specifiers that EtherShell can resolve become the absolute URL of
 *   that package. Everything else is left unchanged.
 * @param {string} source
 * @param {string} sourceDir
 * @returns {Promise<string>}
 */
async function rewriteImports(source, sourceDir) {
  const specifiers = collectSpecifiers(source);
  if (specifiers.length === 0) return source;

  const replacements = new Map();

  for (const spec of specifiers) {
    if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('file:')) {
      const abs = spec.startsWith('file:')
        ? spec
        : pathToFileURL(path.resolve(sourceDir, spec)).href;
      replacements.set(spec, abs);
      continue;
    }

    const root = packageRoot(spec);
    if (!PROVIDED_PACKAGES.has(root)) continue;

    try {
      const resolved = await import.meta.resolve(spec);
      replacements.set(spec, resolved);
    } catch {
      // Leave the specifier; the original error will surface if needed.
    }
  }

  if (replacements.size === 0) return source;

  return source.replace(
    /(from\s+|import\s*\(\s*)(['"])([^'"]+)\2/g,
    (match, prefix, quote, spec) => {
      const next = replacements.get(spec);
      return next ? `${prefix}${quote}${next}${quote}` : match;
    }
  );
}

/**
 * Specifiers that appear in static or dynamic imports.
 * @param {string} source
 * @returns {string[]}
 */
function collectSpecifiers(source) {
  const found = new Set();
  const re = /(?:from\s+|import\s*\(\s*)(['"])([^'"]+)\1/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    found.add(m[2]);
  }
  return [...found];
}

/**
 * Root package name of a bare specifier (`ethers`, `@scope/pkg`).
 * @param {string} spec
 * @returns {string}
 */
function packageRoot(spec) {
  if (spec.startsWith('@')) {
    const parts = spec.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : spec;
  }
  return spec.split('/')[0];
}

/**
 * Load a TypeScript file.
 * Native type-stripping keeps resolution next to the source. Older Node
 * versions get a transpile into `<dir>/.ethershell-cache/`.
 * @param {string} abs
 * @returns {Promise<Object>}
 */
async function importTypeScript(abs) {
  // Prefer native type-stripping when it works.
  // Any failure (missing package, unsupported extension, syntax after rewrite, etc.)
  // falls back to a full transpile so the rewrite logic always sees clean JavaScript.
  try {
    return await importFile(abs);
  } catch (err) {
    if (isTypeScriptUnsupported(err) || err?.code === 'ERR_MODULE_NOT_FOUND' || /Could not load .* after rewriting/i.test(err?.message || '')) {
      // fall through to compile
    } else {
      throw err;
    }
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
      '❌ This Node version cannot import TypeScript directly, and the `typescript` package is not installed. Install it next to EtherShell, or compile the module to JavaScript.'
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
      `❌ ${abs} must export a function (default export, or a function named "command" or "run").`
    );
  }
  return fn;
}
