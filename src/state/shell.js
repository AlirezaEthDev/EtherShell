/**
 * @fileoverview Live binding to the REPL server.
 * @description Contract commands register deployed instances on
 * `r.context`. Importing that server from `bin/cli.js` cycled back into
 * the services the CLI loads. The CLI attaches the server here once,
 * before it accepts input. Function bodies still use `r.context`.
 * @module state/shell
 */

/**
 * Active REPL server. `undefined` until {@link attachShell} runs.
 * @type {import('repl').REPLServer|undefined}
 */
export let r;

/**
 * Publish the REPL server to the rest of the process.
 * Call this once, immediately after `repl.start`, and before any command runs.
 * @param {import('repl').REPLServer} replServer
 * @returns {void}
 */
export function attachShell(replServer) {
  r = replServer;
}
