#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT_RE = /usage limit|hit your .+ limit|limit reached|try again at/i;
const LOGIN_RE = /Failed to authenticate|login .+ expired|reached its time limit|Please run \/login|not logged in/i;
const NETWORK_RE = /Connection lost|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|getaddrinfo|\[unavailable\]/i;

/**
 * @param {string} text
 * @returns {'limit'|'login'|'network'|'none'}
 */
export function classifyLogText(text) {
  let body = text;
  const marker = 'You are ONE iteration';
  const first = body.indexOf(marker);
  if (first >= 0) {
    const second = body.indexOf(marker, first + marker.length);
    if (second >= 0) body = body.slice(second);
  }
  const tail = body.slice(-16000);
  if (LIMIT_RE.test(tail)) return 'limit';
  if (LOGIN_RE.test(tail)) return 'login';
  if (NETWORK_RE.test(tail)) return 'network';
  return 'none';
}

function main() {
  const logPath = process.argv[2];
  if (!logPath) {
    process.stderr.write('usage: node loop-classify.mjs <iteration-log>\n');
    process.exit(2);
  }
  let text;
  try {
    text = fs.readFileSync(logPath, 'utf8');
  } catch {
    process.stderr.write('unreadable log\n');
    process.exit(2);
  }
  process.stdout.write(`${classifyLogText(text)}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}