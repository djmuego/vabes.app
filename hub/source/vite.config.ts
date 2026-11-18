import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Appends the licence texts of every third-party package that ends up in the bundle
 * as an HTML comment, so the single-file build keeps the MIT/ISC/BSD notices with it.
 * The package list is taken from the modules Rollup actually rendered.
 */
function thirdPartyNotice(): Plugin {
  const bundled = new Set<string>();
  return {
    name: 'vabes-third-party-notice',
    apply: 'build',
    renderChunk(_code, chunk) {
      for (const id of chunk.moduleIds) {
        const path = id.replace(/\\/g, '/');
        const at = path.lastIndexOf('/node_modules/');
        if (at < 0) continue;
        const parts = path.slice(at + '/node_modules/'.length).split('/');
        bundled.add(parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0]);
      }
      return null;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const blocks = [...bundled].sort().map((name) => {
          const dir = join('node_modules', name);
          const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string; license?: string };
          const file = existsSync(dir) ? readdirSync(dir).find((f) => /^licen[cs]e(\.md|\.txt)?$/i.test(f)) : undefined;
          const text = file ? readFileSync(join(dir, file), 'utf8').trim() : '(licence text not shipped by the package)';
          return `${name}@${pkg.version} (${pkg.license ?? 'unknown'})\n${text}`;
        });
        const body = blocks.join('\n\n* * *\n\n').replace(/--/g, '- -');
        return html.replace('</body>', `<!--\nThird-party software bundled in this file:\n\n${body}\n-->\n</body>`);
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true }), thirdPartyNotice()],
  build: {
    target: 'es2020',
    sourcemap: false,
    reportCompressedSize: true,
  },
});
