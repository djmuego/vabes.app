import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function embedBatchControlsInHtml(html, runtimeJs) {
  const tag = '<script src="batch-controls-runtime.js"></script>';
  const embed = `<script>\n/* Embedded by tools/embed-batch-controls-index.mjs — do not edit by hand. */\n${runtimeJs.trim()}\n</script>`;
  if (html.includes(tag)) return html.replace(tag, embed);
  if (html.includes('globalThis.VabesBatchControls')) return html;
  return html.replace('const BATCH_UI=(()=>{', `${embed}\nconst BATCH_UI=(()=>{`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const indexPath = path.join(root, 'app', 'index.html');
  const runtimePath = path.join(root, 'app', 'batch-controls-runtime.js');
  const html = embedBatchControlsInHtml(fs.readFileSync(indexPath, 'utf8'), fs.readFileSync(runtimePath, 'utf8'));
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Embedded batch-controls runtime in', indexPath);
}
