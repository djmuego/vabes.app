/**
 * Single shipped artifact: hub/index.html (served at GET /hub/).
 * dist/index.html is a build scratch file only.
 */
const fs = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, '..', 'dist', 'index.html');
const out = path.join(__dirname, '..', '..', 'index.html');
if (!fs.existsSync(dist)) {
  console.error('Missing build output:', dist);
  process.exit(1);
}
fs.copyFileSync(dist, out);
console.log('Shipped', out);
