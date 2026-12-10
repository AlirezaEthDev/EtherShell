/**
 * @fileoverview Load a user command module from anywhere on disk.
 * @description JavaScript is imported directly. TypeScript is compiled
 * into `<dir>/.ethershell-cache/` so local imports still resolve from the
 * original source file, not from the cache folder. Imported TypeScript
 * files are compiled the same way.
 *
 * Bare imports (for example `ethers`) that cannot be resolved from the
 * user module's own folder are rewritten to the copy EtherShell already
 * depends on. Relative imports are rewritten to absolute file URLs.
 * @module loadUserModule
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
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

/** @type {import('typescript')|null} */
let typescriptMod = null;

/** @type {Set<string>} Files currently being compiled, to break import cycles. */
const compiling = new Set();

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
    throw new Error(`🚨 Module not found: ${abs}`);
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
      `🚨 Unsupported module type "${ext}". Use .js, .mjs, .cjs, .ts, .mts, .cts, or .tsx.`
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
    `🚨 Cannot load ${abs}. This file uses import/export, but ${where}. Add "type": "module" to that package.json, or rename the file to .mjs.`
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
      `🚨 Cannot load ${abs} as an ES module. Set "type": "module" in the nearest package.json, or rename the file to .mjs.`
    );
  }
  return new Error(`🚨 Could not load ${abs}: ${raw}`);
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
  const fromDir = sourceDirOf(abs);
  const rewritten = await rewriteImports(source, fromDir);

  if (rewritten === source) {
    throw friendlyLoadError(originalError, abs);
  }

  const outFile = path.join(
    path.dirname(abs),
    '.ethershell-cache',
    `${path.basename(abs, path.extname(abs))}.mjs`
  );
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, rewritten);

  const href = pathToFileURL(outFile).href;
  const version = Date.now();
  try {
    return await import(`${href}?v=${version}`);
  } catch (err) {
    const detail = String(err?.message || err).split('\n')[0].slice(0, 240);
    throw new Error(`🚨 Could not load ${abs} after rewriting imports: ${detail}`);
  }
}

/**
 * Directory whose relative imports a file was written against.
 * A file that already lives in `.ethershell-cache` was emitted for the
 * directory above that cache.
 * @param {string} abs
 * @returns {string}
 */
function sourceDirOf(abs) {
  const dir = path.dirname(abs);
  return path.basename(dir) === '.ethershell-cache' ? path.dirname(dir) : dir;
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
    if (spec.startsWith('.') || spec.startsWith('/')) {
      const resolved = resolveLocalModule(sourceDir, spec);
      const target = resolved || path.resolve(sourceDir, spec);
      replacements.set(spec, pathToFileURL(target).href);
      continue;
    }

    if (spec.startsWith('file:') || spec.startsWith('node:')) continue;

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
  return applySpecifierReplacements(source, replacements);
}

/**
 * Specifiers that appear in static or dynamic imports.
 * @param {string} source
 * @returns {string[]}
 */
function collectSpecifiers(source) {
  const found = new Set();
  const re = /(?:\bfrom\s+|import\s*\(\s*|import\s+)(['"])([^'"]+)\1/g;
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
 * Load a TypeScript file by compiling it, and every TypeScript file it
 * imports, from the original source directory.
 * @param {string} abs
 * @returns {Promise<Object>}
 */
async function importTypeScript(abs) {
  const compiled = await compileTypeScriptModule(abs);
  const href = pathToFileURL(compiled).href;
  const version = fs.statSync(compiled).mtimeMs;
  try {
    return await import(`${href}?v=${version}`);
  } catch (err) {
    throw friendlyLoadError(err, abs);
  }
}

/**
 * Transpile one TypeScript file and rewrite its imports.
 * @param {string} abs
 * @returns {Promise<string>} Absolute path of the emitted file.
 */
async function compileTypeScriptModule(abs) {
  const outFile = cachePathFor(abs);
  if (compiling.has(abs)) return outFile;

  compiling.add(abs);
  try {
    const js = await transpileToJavaScript(abs);
    const rewritten = await rewriteCompiledImports(js, abs);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, rewritten);
    return outFile;
  } finally {
    compiling.delete(abs);
  }
}

/**
 * Cache file for a source file: `<dir>/.ethershell-cache/<name>.mjs`.
 * @param {string} abs
 * @returns {string}
 */
function cachePathFor(abs) {
  return path.join(
    path.dirname(abs),
    '.ethershell-cache',
    `${path.basename(abs, path.extname(abs))}.mjs`
  );
}

/**
 * Transpile one TypeScript file to ESM JavaScript text.
 * @param {string} abs
 * @returns {Promise<string>}
 */
async function transpileToJavaScript(abs) {
  const ts = await getTypeScript(abs);
  const source = fs.readFileSync(abs, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: abs,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      esModuleInterop: true,
      jsx: ts.JsxEmit.Preserve,
      sourceMap: false,
    },
  });

  const errors = (result.diagnostics || []).filter(
    (d) => d.category === ts.DiagnosticCategory.Error
  );
  if (errors.length > 0) {
    const text = errors.slice(0, 4).map((d) => {
      const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
      const at = d.file && typeof d.start === 'number'
        ? d.file.getLineAndCharacterOfPosition(d.start)
        : null;
      return at ? `line ${at.line + 1}: ${msg}` : msg;
    }).join('\n');
    throw new Error(`🚨 TypeScript error in ${abs}:\n${text}`);
  }

  return result.outputText;
}

/**
 * Load `typescript` from EtherShell, or from the user project if needed.
 * @param {string} fromFile
 * @returns {Promise<import('typescript')>}
 */
async function getTypeScript(fromFile) {
  if (typescriptMod) return typescriptMod;

  try {
    const mod = await import('typescript');
    typescriptMod = mod.default ?? mod;
    return typescriptMod;
  } catch {
    // Try the project that owns the user file.
  }

  try {
    const href = await import.meta.resolve('typescript', pathToFileURL(fromFile).href);
    const mod = await import(href);
    typescriptMod = mod.default ?? mod;
    return typescriptMod;
  } catch {
    throw new Error(
      '🚨 The `typescript` package is not installed. Install it next to EtherShell, or compile the module to JavaScript.'
    );
  }
}

/**
 * Rewrite imports in already-transpiled JavaScript.
 * Relative specifiers are resolved from the original source file and, when
 * they point at TypeScript, compiled first. Bare specifiers are resolved
 * from that same file, then from EtherShell's own packages.
 * @param {string} source
 * @param {string} fromFile
 * @returns {Promise<string>}
 */
async function rewriteCompiledImports(source, fromFile) {
  const fromDir = path.dirname(fromFile);
  const specifiers = collectSpecifiers(source);
  if (specifiers.length === 0) return source;

  const replacements = new Map();

  for (const spec of specifiers) {
    if (spec.startsWith('.') || spec.startsWith('/')) {
      const resolved = resolveLocalModule(fromDir, spec);
      if (!resolved) {
        throw new Error(
          `🚨 Cannot resolve "${spec}" from ${fromFile}. Check that the file exists (extensionless imports try .ts and .js).`
        );
      }
      const ext = path.extname(resolved).toLowerCase();
      const target = TS_EXT.has(ext)
        ? await compileTypeScriptModule(resolved)
        : resolved;
      replacements.set(spec, pathToFileURL(target).href);
      continue;
    }

    if (spec.startsWith('file:') || spec.startsWith('node:')) continue;

    const resolvedBare = await resolveBare(spec, fromFile);
    if (resolvedBare) replacements.set(spec, resolvedBare);
  }

  if (replacements.size === 0) return source;
  return applySpecifierReplacements(source, replacements);
}

/**
 * Resolve a bare specifier from the user file, then from EtherShell.
 * `createRequire` follows the CommonJS `exports` condition, which is not
 * what a normal `import` uses. Prefer the package `import` condition so a
 * command loads the same build as running the file directly.
 * @param {string} spec
 * @param {string} fromFile
 * @returns {Promise<string|null>}
 */
async function resolveBare(spec, fromFile) {
  try {
    return resolveEsmSpecifier(spec, fromFile);
  } catch {
    if (!PROVIDED_PACKAGES.has(packageRoot(spec))) return null;
    try {
      return await import.meta.resolve(spec);
    } catch {
      return null;
    }
  }
}

/**
 * Resolve a bare specifier the way an ESM import from `fromFile` would.
 * @param {string} spec
 * @param {string} fromFile
 * @returns {string} file URL
 */
function resolveEsmSpecifier(spec, fromFile) {
  const req = createRequire(fromFile);
  const cjsEntry = req.resolve(spec);
  const pkgJson = findPackageJson(path.dirname(cjsEntry), packageRoot(spec));
  if (!pkgJson) return pathToFileURL(cjsEntry).href;

  const pkg = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
  const root = packageRoot(spec);
  const sub = spec === root ? '.' : `./${spec.slice(root.length + 1)}`;
  const target = pickExport(pkg.exports?.[sub] ?? (sub === '.' ? pkg.module : null));

  if (!target) return pathToFileURL(cjsEntry).href;
  return pathToFileURL(path.resolve(path.dirname(pkgJson), target)).href;
}

/**
 * package.json that owns `startDir`, walking up until the package name matches.
 * @param {string} startDir
 * @param {string} name
 * @returns {string|null}
 */
function findPackageJson(startDir, name) {
  let dir = startDir;
  for (;;) {
    const file = path.join(dir, 'package.json');
    if (fs.existsSync(file)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (!name || pkg.name === name) return file;
      } catch {
        return file;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Pick the ESM file from a package.json `exports` entry.
 * @param {unknown} entry
 * @returns {string|null}
 */
function pickExport(entry) {
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (typeof entry !== 'object') return null;
  if (entry.import) return pickExport(entry.import);
  if (entry.default) return pickExport(entry.default);
  return null;
}

/**
 * Turn a relative specifier into a real file next to `fromDir`.
 * Extensionless specifiers try `.ts`, `.js`, and `index.*`.
 * A `.js` specifier whose file is missing also tries the `.ts` source.
 * @param {string} fromDir
 * @param {string} spec
 * @returns {string|null}
 */
function resolveLocalModule(fromDir, spec) {
  const base = path.resolve(fromDir, spec);
  const ext = path.extname(base).toLowerCase();
  /** @type {string[]} */
  const candidates = [];

  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
    const tsExt = ext === '.mjs' ? '.mts' : ext === '.cjs' ? '.cts' : '.ts';
    candidates.push(base, base.slice(0, -ext.length) + tsExt, base.slice(0, -ext.length) + '.tsx');
  } else if (TS_EXT.has(ext) || ext === '.json') {
    candidates.push(base);
  } else {
    for (const e of ['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.json']) {
      candidates.push(base + e);
    }
    for (const e of ['.ts', '.tsx', '.js', '.mjs', '.cjs']) {
      candidates.push(path.join(base, `index${e}`));
    }
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/**
 * @param {string} source
 * @param {Map<string, string>} replacements
 * @returns {string}
 */
function applySpecifierReplacements(source, replacements) {
  return source.replace(
    /(from\s+|import\s*\(\s*|import\s+)(['"])([^'"]+)\2/g,
    (match, prefix, quote, spec) => {
      const next = replacements.get(spec);
      return next ? `${prefix}${quote}${next}${quote}` : match;
    }
  );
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
      `🚨 ${abs} must export a function (default export, or a function named "command" or "run").`
    );
  }
  return fn;
}
