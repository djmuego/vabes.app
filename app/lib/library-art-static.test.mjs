import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveLibraryArt } from './library-art-static.mjs';

const appDir = fileURLToPath(new URL('../', import.meta.url));
const names = ['empty-library.webp','cover-guides.webp','cover-practice.webp'];
function response() { return {status:null, headers:null, body:null, writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}}; }

test('three exact art routes return their bytes and correct metadata', async () => {
  for (const name of names) {
    const expected = await readFile(path.join(appDir,'assets','library-ux-1119',name));
    const res = response();
    assert.equal(serveLibraryArt({url:`/assets/library-ux-1119/${name}?fixture=1`,method:'GET'},res,appDir),true);
    assert.equal(res.status,200); assert.equal(res.headers['content-type'],'image/webp');
    assert.equal(Number(res.headers['content-length']),expected.length); assert.deepEqual(res.body,expected);
    const head=response(); serveLibraryArt({url:`/assets/library-ux-1119/${name}`,method:'HEAD'},head,appDir);
    assert.equal(head.status,200); assert.equal(head.body,undefined);
  }
});

test('unknown, malformed, other and disallowed routes are refused', () => {
  for (const [url,method,status] of [
    ['/assets/library-ux-1119/unknown.webp','GET',404],
    ['/assets/library-ux-1119/category-icons.svg','GET',404],
    ['/assets/library-ux-1119/%63over-guides.webp','GET',400],
    ['/assets/library-ux-1119/../cover-guides.webp','GET',400],
    ['/assets/library-ux-1119/cover-guides.webp','POST',405],
  ]) { const res=response(); assert.equal(serveLibraryArt({url,method},res,appDir),true);assert.equal(res.status,status,url); }
  const other=response();assert.equal(serveLibraryArt({url:'/assets/other.webp',method:'GET'},other,appDir),false);assert.equal(other.status,null);
});

test('missing asset returns 404 and never falls back to project files', async () => {
  const dir=await mkdtemp(path.join(os.tmpdir(),'vabes-art-fixture-'));
  try {const res=response();assert.equal(serveLibraryArt({url:'/assets/library-ux-1119/empty-library.webp',method:'GET'},res,dir),true);assert.equal(res.status,404);}
  finally {await rm(dir,{recursive:true,force:true});}
});

test('loopback HTTP returns all three illustrations and refuses unknown path', async () => {
  const server=createServer((req,res)=>{if(!serveLibraryArt(req,res,appDir)){res.writeHead(404);res.end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  try {for(const name of names){const res=await fetch(`http://127.0.0.1:${server.address().port}/assets/library-ux-1119/${name}`);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/webp');assert.deepEqual(Buffer.from(await res.arrayBuffer()),await readFile(path.join(appDir,'assets','library-ux-1119',name)));}const absent=await fetch(`http://127.0.0.1:${server.address().port}/assets/library-ux-1119/nope.webp`);assert.equal(absent.status,404);}
  finally {await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});
