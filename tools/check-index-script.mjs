import fs from 'fs';
const h = fs.readFileSync('app/index.html', 'utf8');
const start = h.indexOf('<script>\nconst TOKEN=');
const end = h.lastIndexOf('</script>');
const body = h.slice(start + '<script>'.length, end);
try {
  new Function(body.replace(/^const TOKEN='[^']*';/, "const TOKEN='x';"));
  console.log('parse OK', body.length);
} catch (e) {
  console.error('parse FAIL:', e.message);
  const m = e.message.match(/position (\d+)/);
  if (m) {
    const pos = +m[1];
    console.error('context:', body.slice(Math.max(0, pos - 80), pos + 80));
  }
}
