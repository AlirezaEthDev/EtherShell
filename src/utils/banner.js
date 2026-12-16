/**
 * @fileoverview Startup banner for the EtherShell REPL.
 * @description Draws the logo mark and the wordmark in the top half of the
 * terminal. A terminal cell is about twice as tall as it is wide, so each
 * cell is one pixel wide and two pixels tall (`▀` / `▄`). That keeps the
 * picture the same shape as the image. Transparent pixels are not painted.
 * @module banner
 */

import { logoMark } from './logoMark.js';
import { wordMark } from './wordMark.js';

const RESET = '\x1b[0m';
const LOGO = Buffer.from(logoMark.b64, 'base64');
const WORD = Buffer.from(wordMark.b64, 'base64');

/**
 * Wrap text in an OSC 8 terminal hyperlink.
 * @param {string} text
 * @param {string} url
 * @returns {string}
 */
function link(text, url) {
  return `\x1b]8;;${url}\x1b\\${text}\x1b]8;;\x1b\\`;
}

/**
 * Visible columns of a string. ANSI sequences and variation selectors
 * take no columns. Emoji used by the banner take two.
 * @param {string} text
 * @returns {number}
 */
function displayWidth(text) {
  const plain = text
    .replace(/\x1b\]8;;[^\x1b\x07]*(?:\x1b\\|\x07)/g, '')
    .replace(/\x1b\[[0-9;]*m/g, '');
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
 * One destination pixel, or null when it is transparent.
 * @param {Buffer} buf
 * @param {number} sw
 * @param {number} sh
 * @param {number} dx
 * @param {number} dy
 * @param {number} dw
 * @param {number} dh
 * @returns {number[]|null}
 */
function pixel(buf, sw, sh, dx, dy, dw, dh) {
  const x0 = Math.floor(dx * sw / dw);
  const x1 = Math.min(sw, Math.ceil((dx + 1) * sw / dw));
  const y0 = Math.floor(dy * sh / dh);
  const y1 = Math.min(sh, Math.ceil((dy + 1) * sh / dh));
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * sw + x) * 4;
      const alpha = buf[i + 3];
      if (!alpha) continue;
      r += buf[i] * alpha;
      g += buf[i + 1] * alpha;
      b += buf[i + 2] * alpha;
      a += alpha;
    }
  }
  if (a < 40 * Math.max(1, (x1 - x0) * (y1 - y0)) * 0.35) return null;
  return [r / a | 0, g / a | 0, b / a | 0];
}

/**
 * Draw an RGBA image with half-blocks. One cell is one pixel wide and two
 * tall, which matches a normal terminal cell, so the picture is not stretched.
 * A background color is set only when both halves of the cell are opaque.
 * @param {Buffer} buf
 * @param {number} sw
 * @param {number} sh
 * @param {number} maxCols
 * @param {number} maxRows
 * @param {number} cols
 * @returns {string[]}
 */
function renderImage(buf, sw, sh, maxCols, maxRows, cols) {
  if (maxCols < 4 || maxRows < 1) return [];

  const scale = Math.min(maxCols / sw, (maxRows * 2) / sh);
  const dw = Math.max(1, Math.floor(sw * scale));
  let dh = Math.max(2, Math.floor(sh * scale));
  if (dh % 2) dh -= 1;
  if (dw < 4 || dh < 2) return [];

  const lines = [];
  for (let y = 0; y < dh; y += 2) {
    let line = '';
    let runKey = '';
    let run = '';
    let runCount = 0;

    const flush = () => {
      if (!runCount) return;
      line += runKey + run.repeat(runCount) + (runKey ? RESET : '');
      runCount = 0;
    };

    for (let x = 0; x < dw; x++) {
      const top = pixel(buf, sw, sh, x, y, dw, dh);
      const bot = pixel(buf, sw, sh, x, y + 1, dw, dh);
      let key = '';
      let glyph = ' ';
      if (top && bot) {
        key = `\x1b[38;2;${top[0]};${top[1]};${top[2]}m\x1b[48;2;${bot[0]};${bot[1]};${bot[2]}m`;
        glyph = '▀';
      } else if (top) {
        key = `\x1b[38;2;${top[0]};${top[1]};${top[2]}m`;
        glyph = '▀';
      } else if (bot) {
        key = `\x1b[38;2;${bot[0]};${bot[1]};${bot[2]}m`;
        glyph = '▄';
      }
      if (runCount && key === runKey && glyph === run) runCount++;
      else {
        flush();
        runKey = key;
        run = glyph;
        runCount = 1;
      }
    }
    flush();
    lines.push(center(line, cols));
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
 * Lines of the startup banner. The logo and the wordmark grow with the
 * terminal. The wordmark is kept tall enough that the letters stay readable.
 * @param {number} cols
 * @param {number} rows
 * @param {{color?: boolean}} [options]
 * @returns {string[]}
 */
export function bannerLines(cols, rows, options = {}) {
  const width = Math.max(20, cols || 80);
  const height = Math.max(8, rows || 24);
  const color = options.color !== false;

  const sloganC = paint(255, 255, 255, true);
  const madeC = paint(210, 214, 220, false);
  const devC = paint(168, 176, 188, false);
  const handle = color
    ? link('@AlirezaEthDev', 'https://github.com/AlirezaEthDev')
    : '@AlirezaEthDev';

  const phrases = [
    ['🚀 BUILD A MORE OPEN WORLD 🚀', sloganC],
    ['Made with ❤️ for Solidity developers', madeC],
    [`🛠️  Dev by Alireza Kiakojouri (${handle})`, devC],
  ];
  const texts = phrases.flatMap(([line, painter]) => (
    wrap(line, width).map((part) => center(color ? painter(part) : part, width))
  ));
  const shown = texts.slice(0, Math.min(texts.length, 3));

  // The mark stays at the source ratio against a 76% word. The painted
  // word is wider than that so the gaps in "ther" and between the two
  // "l"s stay open.
  const logoBasis = Math.max(28, Math.floor((width - 4) * 0.76));
  const wordMax = Math.min(width - 2, Math.max(40, Math.floor((width - 2) * 0.98)));
  const ratio = logoMark.w / wordMark.w;

  let wordCols = wordMax;
  let wordRows = Math.floor(wordCols * wordMark.h / wordMark.w / 2);
  let logoCols = Math.max(10, Math.round(logoBasis * ratio));
  let logoRows = Math.floor(logoCols * logoMark.h / logoMark.w / 2);

  const credits = shown.length;
  const budget = Math.min(height - 4, Math.max(logoRows + wordRows + credits + 2, Math.floor(height * 0.72)));
  const gaps = 2;
  const fit = budget - credits - gaps;
  if (wordRows + logoRows > fit && wordRows + logoRows > 0) {
    const scale = fit / (wordRows + logoRows);
    wordCols = Math.max(36, Math.floor(wordCols * scale));
    wordRows = Math.max(4, Math.floor(wordCols * wordMark.h / wordMark.w / 2));
    logoCols = Math.max(10, Math.round(logoBasis * ratio * scale));
    logoRows = Math.max(4, Math.floor(logoCols * logoMark.h / logoMark.w / 2));
  }
  if (!color) {
    wordRows = 0;
    logoRows = 0;
  }

  const body = [];
  if (logoRows >= 4) {
    body.push(...renderImage(LOGO, logoMark.w, logoMark.h, logoCols, logoRows, width));
  }
  if (body.length && wordRows >= 3) body.push('');
  if (wordRows >= 3) {
    body.push(...renderImage(WORD, wordMark.w, wordMark.h, wordCols, wordRows, width));
  }
  if (body.length) body.push('');
  body.push(...shown);

  const fitted = body.slice(0, budget);
  const pad = Math.max(0, Math.floor((Math.min(budget, height) - fitted.length) / 3));
  return [...Array(pad).fill(''), ...fitted];
}

/**
 * Print the banner to stdout. Safe to call before the REPL starts.
 * @returns {void}
 */
export function printBanner() {
  const cols = process.stdout.columns || 80;
  const rows = process.stdout.rows || 24;
  const color = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  process.stdout.write(bannerLines(cols, rows, { color }).join('\n') + '\n');
}