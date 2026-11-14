import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { attachMascotThemes, serveMascotRequest } from './mascot-delivery.mjs';
import { createMascotPreviewServer } from '../tools/preview-mascot-themes.mjs';

function fixture(t) {
  const prefix = path.join(os.tmpdir(), 'vabes-mascot-delivery-');
  const projectRoot = fs.mkdtempSync(prefix);
  const write = (name, bytes) => { const file = path.join(projectRoot, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); };
  write('app/mascot/theme-art.js', 'globalThis.fixtureArt = true;');
  write('app/mascot/preview.html', '<!doctype html><html lang="ru">Сова</html>');
  write('widget/owl-art.js', 'globalThis.fixtureNatural = true;');
  write('private.txt', 'must never be served');
  t.after(() => {
    const resolved = path.resolve(projectRoot);
    assert.ok(resolved.startsWith(path.resolve(prefix)) && path.dirname(resolved) === path.resolve(os.tmpdir()));
    fs.rmSync(resolved, { recursive: true });
  });
  return { projectRoot, write };
}
function response() {
  return { ended: false, writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.ended = true; this.body = body; } };
}
function request(projectRoot, url, method = 'GET') {
  const res = response();
  const handled = serveMascotRequest({ url, method }, res, { projectRoot });
  return { ...res, handled };
}

test('injection is ordered and idempotent and preserves dashboard source', () => {
  const source = '<!doctype html><body><script>window.ownerChanges = 1;</script></body></html>';
  const result = attachMascotThemes(source);
  assert.equal(attachMascotThemes(result), result);
  assert.ok(result.includes('<script>window.ownerChanges = 1;</script>'));
  const paths = [...result.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(paths, ['/mascot/display-wing-bind.js', '/mascot/theme-art.js', '/mascot/theme-motion.js', '/mascot/activity-state.js', '/mascot/theme-settings.js']);
  assert.ok(result.indexOf('/mascot/theme-settings.js') < result.indexOf('</body>'));
  assert.equal((attachMascotThemes('<div>fragment</div>').match(/VABES_MASCOT_THEMES/g) || []).length, 1);
});

test('exact script paths and preview alias support query strings and HEAD metadata', t => {
  const f = fixture(t);
  const get = request(f.projectRoot, '/mascot/theme-art.js?v=1');
  assert.equal(get.handled, true); assert.equal(get.code, 200);
  assert.equal(get.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(get.headers['x-content-type-options'], 'nosniff');
  assert.equal(get.headers['cross-origin-resource-policy'], 'same-origin');
  assert.equal(get.headers['cache-control'], 'no-cache');
  assert.equal(get.headers['content-length'], String(get.body.length));
  const head = request(f.projectRoot, '/mascot/theme-art.js', 'HEAD');
  assert.equal(head.code, 200); assert.equal(head.body, undefined); assert.deepEqual(head.headers, get.headers);
  assert.deepEqual(request(f.projectRoot, '/mascot/preview').body, request(f.projectRoot, '/mascot/preview.html').body);
  assert.equal(request(f.projectRoot, '/mascot/natural-art.js').code, 200);
});

test('Vabes MCP brand icon is served from the exact asset path', t => {
  const f = fixture(t);
  f.write('hub/mcp/assets/icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const icon = request(f.projectRoot, '/mascot/vabes-mcp.svg');
  assert.equal(icon.code, 200);
  assert.equal(icon.headers['content-type'], 'image/svg+xml');
  assert.match(icon.body.toString(), /^<svg/);
});

test('only the ten icon IDs at two exact sizes are exposed', t => {
  const f = fixture(t);
  const ids = ['planning', 'analysis', 'coding', 'architecture', 'testing', 'debugging', 'review', 'documentation', 'waiting', 'owner-decision'];
  for (const id of ids) for (const size of [96, 192]) {
    const bytes = Buffer.from('fixture-' + id + '-' + size);
    f.write('brand/mascot/activity-icons-v01/runtime/' + id + '-' + size + '.webp', bytes);
    const result = request(f.projectRoot, '/mascot/icons/' + id + '-' + size + '.webp');
    assert.equal(result.code, 200); assert.deepEqual(result.body, bytes); assert.equal(result.headers['content-type'], 'image/webp');
  }
  for (const url of ['/mascot/icons/planning-256.webp', '/mascot/icons/secret-96.webp', '/mascot/icons/planning.png', '/mascot/icons/planning-96.webp/extra']) assert.equal(request(f.projectRoot, url).code, 404);
});

test('traversal and encoded paths are rejected without exposing project files', t => {
  const f = fixture(t);
  for (const url of ['/mascot/../private.txt', '/mascot/./theme-art.js', '/mascot/%2e%2e/private.txt', '/mascot/%252e%252e/private.txt', '/mascot/%74heme-art.js', '/mascot/..\\private.txt', '/mascot//theme-art.js']) {
    const result = request(f.projectRoot, url);
    assert.equal(result.handled, true, url); assert.equal(result.code, 400, url); assert.equal(result.body, undefined, url);
  }
  assert.equal(request(f.projectRoot, '/mascot/private.txt').code, 404);
});

test('missing resources fail closed with no body or filesystem details', t => {
  const f = fixture(t);
  for (const method of ['GET', 'HEAD']) {
    const result = request(f.projectRoot, '/mascot/theme-motion.js', method);
    assert.equal(result.code, 404); assert.equal(result.headers['content-length'], '0'); assert.equal(result.body, undefined);
  }
});

test('unrelated routes and non-read methods stay with the caller', t => {
  const f = fixture(t);
  for (const url of ['/api/status', '/api/control', '/', '/mascot-other/theme-art.js']) { const result = request(f.projectRoot, url); assert.equal(result.handled, false); assert.equal(result.ended, false); assert.equal(result.code, undefined); }
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) { const result = request(f.projectRoot, '/mascot/theme-art.js', method); assert.equal(result.handled, false); assert.equal(result.ended, false); }
});

test('isolated preview server has no monitor status or control routes', async t => {
  const server = createMascotPreviewServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); assert.equal(address.address, '127.0.0.1');
  for (const [url, method] of [['/api/status', 'GET'], ['/api/control', 'POST'], ['/api/owl', 'POST'], ['/mascot/theme-art.js', 'POST']]) {
    const result = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: address.port, path: url, method }, res => { const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({ code: res.statusCode, bytes: Buffer.concat(chunks).length })); });
      req.on('error', reject); req.end();
    });
    assert.deepEqual(result, { code: 404, bytes: 0 });
  }
});


test('nine-hero preview serves only exact selected references and isolated modules', t => {
 const f=fixture(t);
 for(const name of ['team-art.js','preview-team.js']){f.write('app/mascot/'+name,'/* isolated preview */');assert.equal(request(f.projectRoot,'/mascot/'+name).code,200);}
 const ids=['01-vabes','02-bid','03-ada','04-ori','05-evi','06-sofa','07-pip','08-patch','09-adam'];
 for(const id of ids)for(const view of ['master','turnaround']){
  const name=(id==='01-vabes'||id==='09-adam')?view+'.png':id==='03-ada'&&view==='master'?'master-transparent-v2.png':view+'-transparent.png';
  const content='selected:'+id+':'+view;f.write('brand/agents/chibi-team-v01/'+id+'/'+name,content);
  const r=request(f.projectRoot,'/mascot/team/refs/'+id+'/'+view+'.png');assert.equal(r.code,200);assert.equal(r.headers['content-type'],'image/png');assert.equal(r.body.toString(),content);
 }
 for(const url of ['/mascot/team/refs/09-other/master.png','/mascot/team/refs/03-ada/master-transparent.png','/mascot/team/refs/03-ada/provenance.json','/mascot/team/refs/01-vabes/model.glb'])assert.equal(request(f.projectRoot,url).code,404);
});

test('cyber vabes live hero assets are served only from the allowlisted folder', t => {
  const f = fixture(t);
  f.write('app/mascot/cyber/vabes/rig.json', '{"parts":{}}');
  f.write('app/mascot/cyber/vabes/vabes-puppet.js', 'globalThis.VabesPuppet = {};');
  const part = Buffer.from('webp-part');
  f.write('app/mascot/cyber/vabes/parts/head.webp', part);
  assert.equal(request(f.projectRoot, '/mascot/cyber/vabes/rig.json').code, 200);
  assert.equal(request(f.projectRoot, '/mascot/cyber/vabes/vabes-puppet.js').code, 200);
  assert.deepEqual(request(f.projectRoot, '/mascot/cyber/vabes/parts/head.webp').body, part);
  assert.equal(request(f.projectRoot, '/mascot/cyber/vabes/secret.js').code, 404);
  assert.equal(request(f.projectRoot, '/mascot/cyber/vabes/parts/head.png').code, 404);
});
