// Night conveyor helper (architect Vabes, 06.12): append exactly ONE line to the project BOARD (append-only protocol).
// Usage: node <root>/tools/night/board-append.mjs "- 2026-12-06T23:05+08:00 CLAIM <ID> <lane> ..."
import { appendFileSync, existsSync, openSync, readSync, closeSync, statSync } from 'node:fs';
const board = "D:\\project\\vabes.app\\BOARD.md";
const line = process.argv.slice(2).join(' ').replace(/[\r\n]+/g, ' ').trim();
if (!line) { console.error('board-append: empty line'); process.exit(2); }
if (!existsSync(board)) { console.error('board-append: BOARD not found: ' + board); process.exit(3); }
let lead = '';
const size = statSync(board).size;
if (size > 0) { const fd = openSync(board, 'r'); const b = Buffer.alloc(1); readSync(fd, b, 0, 1, size - 1); closeSync(fd); if (b[0] !== 0x0a) lead = '\n'; }
appendFileSync(board, lead + (line.startsWith('- ') ? line : '- ' + line) + '\n', 'utf8');
console.log('board-append: ok');
