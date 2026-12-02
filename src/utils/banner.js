/**
 * @fileoverview Startup banner for the EtherShell REPL.
 * @description Draws the logo, scaled to the current terminal, in the top
 * half of the screen. The wordmark and the lines under it are real text so
 * they stay sharp on PowerShell, Windows Terminal, and Linux terminals.
 * Truecolor is used when stdout is a TTY. `NO_COLOR` or a pipe falls back
 * to plain text.
 * @module banner
 */

import { logoMark } from './logoMark.js';

const RESET = '\x1b[0m';
const MARK = Buffer.from(logoMark.b64, 'base64');

/**
 * Visible columns of a string. ANSI sequences and variation selectors
 * take no columns. Emoji used by the banner take two.
 * @param {string} text
 * @returns {number}
 */
function displayWidth(text) {
  const plain = text.replace(/\x1b\[[0-9;]*m/g, '');
  let width = 0;
  for (const ch of plain) {
    const cp = ch.codePointAt(0);
    if (cp === 0xfe0f || cp === 0x200d) continue;
    if (cp >= 0x1f300 || (cp >= 0x2600 && cp <= 0x27bf)) width += 2;
    else width += 1;
  }
  return width;
}

/**
 * @param {string} text
 * @param {number} cols
 * @returns {string}
 */
function center(text, cols) {
  const pad = Math.max(0, Math.floor((cols - displayWidth(text)) / 2));
  return ' '.repeat(pad) + text;
}

/**
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {boolean} bold
 * @returns {(text: string) => string}
 */
function paint(r, g, b, bold) {
  const open = `${bold ? '\x1b[1m' : ''}\x1b[38;2;${r};${g};${b}m`;
  return (text) => open + text + RESET;
}

/**
 * Average a source rectangle down to one destination pixel.
 * @param {number} dx
 * @param {number} dy
 * @param {number} dw
 * @param {number} dh
 * @returns {number[]}
 */
function pixel(dx, dy, dw, dh) {
  const sw = logoMark.w;
  const sh = logoMark.h;
  const x0 = Math.floor(dx * sw / dw);
  const x1 = Math.min(sw, Math.ceil((dx + 1) * sw / dw));
  const y0 = Math.floor(dy * sh / dh);
  const y1 = Math.min(sh, Math.ceil((dy + 1) * sh / dh));
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * sw + x) * 3;
      r += MARK[i];
      g += MARK[i + 1];
      b += MARK[i + 2];
      n++;
    }
  }
  if (!n) return [31, 31, 31];
  return [r / n | 0, g / n | 0, b / n | 0];
}

/**
 * Half-block rendering of the mark. One row is two pixels (`▀`).
 * Width and height are capped by the caller.
 * @param {number} maxCols
 * @param {number} maxRows
 * @param {boolean} color
 * @returns {string[]}
 */
function renderMark(maxCols, maxRows, color) {
  if (!color || maxCols < 10 || maxRows < 3) return [];

  const sw = logoMark.w;
  const sh = logoMark.h;
  const scale = Math.min(maxCols / sw, (maxRows * 2) / sh);
  let dw = Math.max(1, Math.floor(sw * scale));
  let dh = Math.max(2, Math.floor(sh * scale));
  if (dh % 2) dh -= 1;
  if (dw < 8 || dh < 4) return [];

  const lines = [];
  for (let row = 0; row < dh; row += 2) {
    let line = '';
    let runTop = null;
    let runBot = null;
    let run = 0;

    const flush = () => {
      if (!run) return;
      const [tr, tg, tb] = runTop;
      const [br, bg, bb] = runBot;
      line += `\x1b[38;2;${tr};${tg};${tb}m\x1b[48;2;${br};${bg};${bb}m${'▀'.repeat(run)}${RESET}`;
      run = 0;
    };

    for (let x = 0; x < dw; x++) {
      const top = pixel(x, row, dw, dh);
      const bot = pixel(x, row + 1, dw, dh);
      if (run && top[0] === runTop[0] && top[1] === runTop[1] && top[2] === runTop[2]
        && bot[0] === runBot[0] && bot[1] === runBot[1] && bot[2] === runBot[2]) {
        run++;
      } else {
        flush();
        runTop = top;
        runBot = bot;
        run = 1;
      }
    }
    flush();
    lines.push(center(line, maxCols + 2));
  }
  return lines;
}

/**
 * Split a phrase on spaces so each piece fits the terminal.
 * @param {string} text
 * @param {number} cols
 * @returns {string[]}
 */
function wrap(text, cols) {
  if (displayWidth(text) <= cols) return [text];
  const lines = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? `${current} ${word}` : word;
    if (displayWidth(next) <= cols) current = next;
    else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [text];
}

/**
 * Lines of the startup banner. The whole block is at most half the screen,
 * and it is centered in that top half.
 * @param {number} cols - Terminal width.
 * @param {number} rows - Terminal height.
 * @param {{color?: boolean}} [options]
 * @returns {string[]}
 */
export function bannerLines(cols, rows, options = {}) {
  const width = Math.max(20, cols || 80);
  const height = Math.max(8, rows || 24);
  const color = options.color !== false;
  const budget = Math.max(4, Math.floor(height / 2));

  const silver = paint(236, 240, 245, true);
  const shadow = paint(88, 94, 108, false);
  const sloganC = paint(255, 255, 255, true);
  const madeC = paint(210, 214, 220, false);
  const devC = paint(168, 176, 188, false);

  const name = 'EtherShell';
  const phrases = [
    name,
    '🚀 BUILD A MORE OPEN WORLD 🚀',
    'Made with ❤️ for Solidity developers',
    '🛠️  Dev by Alireza Kiakojouri (@AlirezaEthDev)',
  ];
  const wrapped = phrases.flatMap((line) => wrap(line, width));
  const texts = wrapped.length > budget ? wrapped.slice(0, budget) : wrapped;

  let room = budget - texts.length;
  let withShadow = false;
  let gap = false;
  if (room >= 8) {
    withShadow = true;
    room -= 1;
  }
  if (room >= 6) {
    gap = true;
    room -= 1;
  }

  const art = renderMark(width - 2, Math.max(0, room), color);
  const namePad = Math.max(0, Math.floor((width - name.length) / 2));
  const body = [];

  if (art.length) body.push(...art);
  if (gap && art.length) body.push('');
  if (withShadow && color && texts[0] === name) {
    body.push(' '.repeat(Math.min(namePad + 1, Math.max(0, width - name.length))) + shadow(name));
  }

  const style = {
    [name]: silver,
    '🚀 BUILD A MORE OPEN WORLD 🚀': sloganC,
    'Made with ❤️ for Solidity developers': madeC,
  };
  for (const line of texts) {
    if (line === name) {
      body.push(' '.repeat(namePad) + (color ? silver(name) : name));
      continue;
    }
    const painter = color ? (style[line] || devC) : null;
    body.push(center(painter ? painter(line) : line, width));
  }

  const fitted = body.slice(0, budget);
  const pad = Math.max(0, Math.floor((budget - fitted.length) / 2));
  return [...Array(pad).fill(''), ...fitted].slice(0, budget);
}

/**
 * Print the banner to stdout. Safe to call before the REPL starts.
 * @returns {void}
 */
export function printBanner() {
  const cols = process.stdout.columns || 80;
  const rows = process.stdout.rows || 24;
  const color = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  const lines = bannerLines(cols, rows, { color });
  process.stdout.write(lines.join('\n') + '\n');
}
