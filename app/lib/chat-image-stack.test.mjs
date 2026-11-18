import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { Readable } from 'node:stream';
import { pngChunk, validateImage, IMAGE_LIMITS } from './chat-image-png.mjs';
import { createChatImageService, IMAGE_RETENTION } from './chat-image-store.mjs';
import { createCodexImageExecutor, codexImageCommand } from './chat-image-executor.mjs';
import { createChatImageAuthorizer } from './chat-image-authorizer.mjs';
import { createChatImageApi } from './chat-image-api.mjs';
import { imageCapability, mergeImageMessages } from './chat-image-contract.mjs';

function png(width = 8, height = 4, { filter = 0, metadata = false } = {}) {
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height, 127); for (let y = 0; y < height; y++) raw[y * (width * 4 + 1)] = filter;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), pngChunk('IHDR', header), ...(metadata ? [pngChunk('tEXt', Buffer.from('note\0private-url'))] : []), pngChunk('IDAT', deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}
const attachment = bytes => ({ mime: 'image/png', base64: bytes.toString('base64') });
async function fixture(t, overrides = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-capture-test-'));
  t.after(async () => { if (path.dirname(root) === os.tmpdir() && path.basename(root).startsWith('vabes-capture-test-')) await fs.rm(root, { recursive: true, force: true }); });
  const destination = { project: 'demo', thread: 'architect', chatId: randomUUID(), architect: 'ada', channel: 'codex', model: 'fixture-vision', revision: 'r1' };
  const authorization = { allowed: true, destination, root, gate: { allowed: true, route: 'subscription-cli' },
    connection: { channel: 'codex', model: destination.model, enabled: true, provider: 'openai', billing: 'subscription-cli', authMode: 'chatgpt', inputModalities: ['text','image'], imageFlag: true, ephemeralFlag: true, executable: path.join(root, 'fake-codex.exe') } };
  let calls = 0;
  const dependencies = { authorizeDestination: async dest => dest.project === 'demo' ? { ...authorization, destination: dest } : { allowed: false },
    maskText: text => String(text).replace(/fixture-secret/g, '[redacted]'), executor: async input => { calls++; assert.equal((await fs.readFile(input.imagePath)).subarray(1,4).toString(), 'PNG'); return { ok: true, reply: 'Visible synthetic region.' }; }, ...overrides };
  const service = createChatImageService(dependencies);
  const body = { requestId: randomUUID(), destination, comment: '', context: { section: 'chats' }, image: attachment(png()) };
  return { root, authorization, destination, dependencies, service, body, calls: () => calls };
}
test('PNG validation decodes scanlines, strips metadata, rejects corrupt/animated/oversized input', () => {
  const valid = validateImage(attachment(png(8, 4, { metadata: true }))); assert.equal(valid.width, 8); assert.equal(valid.height, 4); assert.equal(valid.bytes.includes(Buffer.from('private-url')), false);
  const corrupt = png(); corrupt[corrupt.length - 2] ^= 1;
  for (const image of [attachment(corrupt), attachment(png().subarray(0, -1)), attachment(Buffer.concat([png(), Buffer.from('x')])), attachment(png(8,4,{filter:5})), { mime:'image/jpeg', base64:png().toString('base64') }, { mime:'image/png', base64:'@@@@' }]) assert.throws(() => validateImage(image));
  const large = png(4097, 1); assert.throws(() => validateImage(attachment(large)), /image-dimensions/);
  assert.throws(() => validateImage({ mime:'image/png', base64:'A'.repeat(4 * Math.ceil(IMAGE_LIMITS.bytes / 3) + 4) }), /image-too-large/);
  const header = png().subarray(0,33); const animated = Buffer.concat([header, pngChunk('acTL', Buffer.alloc(8)), png().subarray(33)]);
  assert.throws(() => validateImage(attachment(animated)), /unsupported-image/);
});
test('empty comment is one image message; replay/restart return identical acknowledged IDs', async t => {
  const f = await fixture(t), first = await f.service.send(f.body);
  assert.equal(first.status, 200); assert.equal(first.body.message.kind, 'image'); assert.equal(first.body.message.text, ''); assert.equal(f.calls(), 1);
  const again = await createChatImageService(f.dependencies).send(f.body); assert.deepEqual(again, first); assert.equal(f.calls(), 1);
  const history = await f.service.list(f.destination); assert.equal(history.length, 1);
  assert.equal(mergeImageMessages([first.body.message], history).filter(row => row.role === 'user').length, 1);
  assert.deepEqual(await f.service.content(f.destination, f.body.requestId), validateImage(f.body.image).bytes);
});
test('image history merges in timestamp order with existing numeric chat timestamps', () => {
  const time = Date.parse('2026-11-10T00:00:00Z');
  const image = { id: 'image-fixture', kind: 'image', at: new Date(time + 1000).toISOString() };
  const merged = mergeImageMessages([{ id: 'after', at: time + 2000 }, image, { id: 'before', at: time }], [{ message: image }]);
  assert.deepEqual(merged.map(row => row.id), ['before', 'image-fixture', 'after']);
});

test('comment and image stay combined; stored receipts contain no base64 or raw secret', async t => {
  const f = await fixture(t); f.body.comment = 'Please inspect fixture-secret';
  const result = await f.service.send(f.body); assert.equal(result.body.message.text, 'Please inspect [redacted]');
  const raw = await fs.readFile(path.join(f.root,'.dispatch/chats/image-requests', f.body.requestId, 'record.json'), 'utf8');
  assert.equal(raw.includes('fixture-secret'), false); assert.equal(raw.includes(f.body.image.base64), false);
  assert.equal((await f.service.list(f.destination)).length, 1);
});
test('concurrent clicks/instances dispatch once; changed payload with same ID conflicts', async t => {
  let release, calls = 0; const waiting = new Promise(resolve => { release = resolve; });
  const f = await fixture(t, { executor: async () => { calls++; await waiting; return { ok:true, reply:'ok' }; } });
  const first = f.service.send(f.body);
  while (!calls) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal((await createChatImageService(f.dependencies).send(f.body)).status, 202);
  await assert.rejects(f.service.send({ ...f.body, comment:'different' }), /request-conflict/);
  release(); await first; assert.equal(calls, 1);
});
test('unknown provider outcome survives restart and never runs a second executor', async t => {
  let calls = 0; const f = await fixture(t, { executor: async () => { calls++; throw new Error('lost acknowledgement'); } });
  const result = await f.service.send(f.body); assert.equal(result.body.state, 'unknown'); assert.equal(result.body.message.deliveryState,'unknown');
  assert.equal((await createChatImageService(f.dependencies).send(f.body)).status, 202); assert.equal(calls, 1);
});
test('unsupported/unknown modality, route, model or billing cannot dispatch or switch provider', async t => {
  const f = await fixture(t);
  for (const change of [{channel:'cursor'}, {inputModalities:['text']}, {inputModalities:undefined}, {model:'other'}, {billing:'api'}, {authMode:'api'}, {provider:'custom'}, {imageFlag:false}]) {
    const auth = { ...f.authorization, connection: { ...f.authorization.connection, ...change } };
    assert.equal(imageCapability(auth, f.destination).supported, false);
    const svc = createChatImageService({ ...f.dependencies, authorizeDestination: async () => auth });
    await assert.rejects(svc.send({ ...f.body, requestId:randomUUID() }), /image-input-unsupported/);
  }
  assert.equal(f.calls(), 0);
});
test('changed destination and cross-project reads fail; route revision changes preserve chat history', async t => {
  const f = await fixture(t); await f.service.send(f.body);
  await assert.rejects(f.service.content({ ...f.destination, chatId:randomUUID() }, f.body.requestId), /request-scope-mismatch/);
  await assert.rejects(f.service.send({ ...f.body, destination:{ ...f.destination, project:'another' } }), /destination-changed/);
  assert.equal((await f.service.list({ ...f.destination, model:'new-model', revision:'r2' })).length, 1);
  const changed = createChatImageService({ ...f.dependencies, authorizeDestination: async (dest, { operation }) => ({ ...f.authorization, allowed:operation !== 'dispatch', destination:dest }) });
  const out = await changed.send({ ...f.body, requestId:randomUUID() }); assert.equal(out.body.state, 'rejected'); assert.equal(f.calls(), 1);
});
test('retention deletes cropped bytes but keeps idempotency receipts', async t => {
  let now = Date.now(); const f = await fixture(t, { now: () => now }); await f.service.send(f.body);
  now += IMAGE_RETENTION.maxAgeMs + 1;
  const history = await f.service.list(f.destination); assert.equal(history[0].message.attachment.expired, true);
  await assert.rejects(fs.stat(path.join(f.root,'.dispatch/chats/image-requests',f.body.requestId,'image.png')), /ENOENT/);
  await assert.rejects(f.service.content(f.destination,f.body.requestId), /image-expired/);
  assert.equal((await f.service.send(f.body)).body.state, 'delivered'); assert.equal(f.calls(), 1);
});
test('storage rejects junction/symlink escape from the registered project', async t => {
  const f = await fixture(t), outside = path.join(f.root, 'outside'); await fs.mkdir(outside);
  await fs.symlink(outside, path.join(f.root,'.dispatch'), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(f.service.send(f.body), /invalid-storage-scope/); assert.equal(f.calls(), 0);
});
test('real Codex image argument reaches fake native executor as PNG bytes under pinned scope', async t => {
  const f = await fixture(t); let imageCalls = 0;
  const executor = createCodexImageExecutor({ resolveCommand: async () => ({ command:'fixture-codex', prefix:[] }), exec: async (command,args,options) => {
    if (args[0] === 'login') return { ok:true, stderr:'Logged in using ChatGPT' };
    imageCalls++; assert.equal(command,'fixture-codex'); assert.equal(args[args.indexOf('--model')+1], f.destination.model);
    assert.equal(options.env.VABES_MCP_ALLOWED_PROJECTS,'demo'); assert.equal(options.shell,false); assert.equal(options.windowsHide,true);
    assert.equal(options.env.OPENAI_API_KEY,undefined); assert.ok(args.includes('--ephemeral')); assert.ok(!args.join(' ').includes('bypass'));
    const file = args[args.indexOf('--image')+1]; assert.deepEqual(await fs.readFile(file), validateImage(f.body.image).bytes);
    assert.equal(options.input.includes(file),false); assert.ok(options.input.includes(f.destination.chatId));
    await fs.writeFile(args[args.indexOf('--output-last-message')+1], 'I received the actual synthetic image.'); return { ok:true };
  } });
  const service = createChatImageService({ ...f.dependencies, executor });
  assert.equal((await service.send(f.body)).body.ok,true); assert.equal(imageCalls,1);
});
test('Codex refuses API authentication without altering credentials or starting a job', async t => {
  const f = await fixture(t); let calls = 0;
  const executor = createCodexImageExecutor({ resolveCommand: async () => ({command:'fixture',prefix:[]}), exec: async (_, args) => { calls++; assert.deepEqual(args,['login','status']); return {ok:true,stdout:'Logged in using an API key'}; } });
  const result = await createChatImageService({...f.dependencies,executor}).send(f.body); assert.equal(result.body.state,'rejected'); assert.equal(calls,1);
});
test('Codex Windows npm launcher resolves its native binary without a command shell or child wrapper', async t => {
  const f = await fixture(t), base = path.join(f.root,'node_modules/@openai/codex');
  const triple = (process.arch === 'x64' ? 'x86_64' : 'aarch64') + '-pc-windows-msvc';
  const native = path.join(base,'vendor',triple,'bin/codex.exe');
  await fs.mkdir(path.dirname(native),{recursive:true}); await fs.mkdir(path.join(base,'bin'),{recursive:true});
  await fs.writeFile(native,'synthetic executable; never run'); await fs.writeFile(path.join(base,'bin/codex.js'),'synthetic launcher; never run');
  assert.deepEqual(await codexImageCommand(path.join(f.root,'codex.cmd')),{command:native,prefix:[]});
});
test('authorizer requires registered project, exact active named chat and server-selected route', async t => {
  const f=await fixture(t); let gates=0;
  const named={...f.destination,active:true,messages:[]};
  const authorize=createChatImageAuthorizer({projects:{demo:{folder:f.root}},resolveNamedChat:async()=>named,
    resolveConnection:async()=>({...f.authorization.connection,revision:'r1',licenseActive:true}),subscriptionGate:async()=>{gates++;return f.authorization.gate;}});
  assert.equal((await authorize(f.destination,{operation:'send'})).allowed,true);assert.equal(gates,1);
  for(const patch of [{project:'unknown'},{chatId:randomUUID()},{architect:'another'},{model:'another'},{revision:'r2'}]) assert.equal((await authorize({...f.destination,...patch},{operation:'send'})).allowed,false);
  named.active=false;assert.equal((await authorize(f.destination,{operation:'send'})).allowed,false);
  assert.equal((await authorize(f.destination,{operation:'read'})).allowed,true);
});
async function httpCall(handler, { method='GET', url='/api/chat-image', body, headers={} }={}) {
  const request = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]);
  request.method=method; request.url=url; request.headers={host:'127.0.0.1:7090',origin:'http://127.0.0.1:7090','x-loops-token':'fixture','content-type':'application/json',...headers};
  let status, content, responseHeaders;
  const response={writeHead(code,h){status=code;responseHeaders=h;this.headersSent=true;},end(value){content=value;}};
  await handler(request,response); return {status,body:responseHeaders?.['content-type']?.startsWith('application/json')?JSON.parse(content):content};
}
test('API enforces exact host/origin/token and bounded JSON without logging payloads', async t => {
  const f=await fixture(t), handler=createChatImageApi({token:'fixture',service:f.service});
  for (const headers of [{origin:'https://evil.test'},{origin:'http://127.0.0.1:9999'},{host:'evil.test:7090'},{'x-loops-token':'wrong'},{origin:''}]) assert.equal((await httpCall(handler,{method:'POST',body:f.body,headers})).status,403);
  assert.equal((await httpCall(handler,{method:'POST',body:'{' })).status,400);
  assert.equal((await httpCall(handler,{method:'POST',body:f.body,headers:{'content-type':'image/png'}})).status,415);
  assert.equal((await httpCall(handler,{method:'POST',body:f.body,headers:{'content-length':'99999999'}})).status,413);
  const success=await httpCall(handler,{method:'POST',body:f.body}); assert.equal(success.status,200);
  const query=new URLSearchParams({destination:JSON.stringify(f.destination),id:f.body.requestId});
  assert.equal((await httpCall(handler,{url:'/api/chat-image?'+query})).body.message.id,success.body.message.id);
  assert.deepEqual((await httpCall(handler,{url:'/api/chat-image/content?'+query})).body,validateImage(f.body.image).bytes);
});
