import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, unlink, symlink, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { loadProjectMaterials } from './project-materials-source.mjs';
import { projectMaterialsView } from './project-materials-catalog.mjs';

// The actual guard is currently untracked in primary, so the fixture imports it read-only.
const guardPath=process.env.VABES_PROJECT_GUARD || fileURLToPath(new URL('../../../../app/lib/project-workspace-file-guard.mjs',import.meta.url));
const {listMcpWorkspaceFiles,readMcpWorkspaceText}=await import(pathToFileURL(guardPath).href);
const scope=(projectId,workspaceRoot,role='project')=>({projectId,workspaceRoot,role,authorized:true});
const load=(projectId,workspaceRoot,role='project')=>loadProjectMaterials({requestProject:projectId,scope:scope(projectId,workspaceRoot,role),listWorkspaceFiles:listMcpWorkspaceFiles});
async function fixture(fn){const root=await mkdtemp(path.join(os.tmpdir(),'vabes-materials-'));try{return await fn(root)}finally{await rm(root,{recursive:true,force:true})}}
async function file(root,folder,name,text='fixture'){const dir=path.join(root,...folder.split('/'));await mkdir(dir,{recursive:true});await writeFile(path.join(dir,name),text)}

test('real guard lists two projects separately and feeds real records to the presentation projection',async()=>fixture(async root=>{
 const a=path.join(root,'alpha'),b=path.join(root,'beta');await mkdir(a);await mkdir(b);
 await file(a,'knowledge/prompts','alpha.md');await file(a,'knowledge/skills','guide.txt');await file(b,'knowledge/prompts','beta.md');await file(b,'knowledge/repos','source.md');
 const A=await load('alpha',a),B=await load('beta',b);
 assert.equal(A.snapshot.state,'ready');assert.equal(B.snapshot.state,'ready');
 assert.deepEqual(A.snapshot.items.map(x=>x.title).sort(),['alpha.md','guide.txt']);assert.deepEqual(B.snapshot.items.map(x=>x.title).sort(),['beta.md','source.md']);
 assert.deepEqual(projectMaterialsView({projectId:'alpha',snapshot:A.snapshot,query:'guide'}).items.map(x=>x.title),['guide.txt']);
 assert.equal(projectMaterialsView({projectId:'beta',snapshot:A.snapshot}).state,'unavailable');
 assert.equal(JSON.stringify(A.snapshot).includes('beta.md'),false);assert.equal(JSON.stringify(A.snapshot).includes(a),false);
 const row=A.snapshot.items.find(x=>x.title==='alpha.md');assert.deepEqual(A.references.get(row.openId),{projectId:'alpha',path:'knowledge/prompts/alpha.md'});assert.equal(B.references.has(row.openId),false);
}));

test('owner-only folder is never listed for project role, then shown only by authorized explicit owner view',async()=>fixture(async root=>{
 await file(root,'knowledge/prompts','public.md');await file(root,'knowledge/owner-prompts','owner.md');const seen=[];
 const spy=async (request,options)=>{seen.push(request.path);return listMcpWorkspaceFiles(request,options)};
 const p=await loadProjectMaterials({requestProject:'alpha',scope:scope('alpha',root),listWorkspaceFiles:spy});
 assert.equal(seen.includes('knowledge/owner-prompts'),false);assert.equal(JSON.stringify(p.snapshot).includes('owner.md'),false);
 const o=await load('alpha',root,'owner');assert.equal(o.snapshot.items.some(x=>x.category==='owner-prompts'),true);
 assert.equal(projectMaterialsView({projectId:'alpha',snapshot:o.snapshot}).items.some(x=>x.category==='owner-prompts'),false);
 assert.equal(projectMaterialsView({projectId:'alpha',snapshot:o.snapshot,includeOwner:true}).items.some(x=>x.category==='owner-prompts'),true);
}));

test('missing category folders are empty only when the bound workspace is available',async()=>fixture(async root=>{
 const empty=await load('alpha',root);assert.equal(empty.snapshot.state,'ready');assert.equal(projectMaterialsView({projectId:'alpha',snapshot:empty.snapshot}).state,'empty');
 const gone=await load('alpha',path.join(root,'absent'));assert.equal(gone.snapshot.state,'unavailable');assert.equal(gone.snapshot.items.length,0);
}));

test('unauthorized, mismatched or failed listing returns no records or references',async()=>fixture(async root=>{
 const no=await loadProjectMaterials({requestProject:'beta',scope:scope('alpha',root),listWorkspaceFiles:listMcpWorkspaceFiles});assert.equal(no.snapshot.state,'unavailable');assert.equal(no.references.size,0);
 const denied=await loadProjectMaterials({requestProject:'alpha',scope:{...scope('alpha',root),authorized:false},listWorkspaceFiles:listMcpWorkspaceFiles});assert.equal(denied.snapshot.state,'unavailable');
 const fails=async(req,opts)=>{if(req.path==='knowledge/skills')throw Object.assign(new Error('denied'),{code:'invalid-path'});return listMcpWorkspaceFiles(req,opts)};
 await file(root,'knowledge/prompts','visible.md');const partial=await loadProjectMaterials({requestProject:'alpha',scope:scope('alpha',root),listWorkspaceFiles:fails});assert.equal(partial.snapshot.state,'unavailable');assert.deepEqual(partial.snapshot.items,[]);assert.equal(partial.references.size,0);
}));

test('guard excludes hidden and sensitive names; unsupported files and directories are never document references',async()=>fixture(async root=>{
 await file(root,'knowledge/prompts','readme.md');await file(root,'knowledge/prompts','secret.txt');await file(root,'knowledge/prompts','.env');await file(root,'knowledge/prompts','archive.zip');await mkdir(path.join(root,'knowledge','prompts','nested'));
 const result=await load('alpha',root);assert.deepEqual(result.snapshot.items.map(x=>x.title),['readme.md']);
 for(const item of result.snapshot.items)assert.match(item.openId,/^doc:[a-f0-9]{64}$/);
}));

test('truncated or foreign guard results fail closed',async()=>fixture(async root=>{
 for(const fake of [async()=>({project:'alpha',path:'',entries:[],truncated:true}),async()=>({project:'beta',path:'',entries:[],truncated:false})]){
  const res=await loadProjectMaterials({requestProject:'alpha',scope:scope('alpha',root),listWorkspaceFiles:fake});assert.equal(res.snapshot.state,'unavailable');assert.equal(res.references.size,0);
 }
}));

test('viewer must recheck the project and file when resolving the server-side handle',async()=>fixture(async root=>{
 await file(root,'knowledge/prompts','note.md','safe fixture');
 const result=await load('alpha',root), record=result.snapshot.items[0], ref=result.references.get(record.openId);
 const env={VABES_MCP_WORKSPACE_PROJECT:'alpha',VABES_MCP_ALLOWED_PROJECTS:'alpha',VABES_MCP_KNOWLEDGE_ROOT:root};
 const opened=await readMcpWorkspaceText({project:'alpha',path:ref.path},{env});assert.equal(opened.text,'safe fixture');
 await assert.rejects(readMcpWorkspaceText({project:'beta',path:ref.path},{env}),/project-not-allowed/);
 await unlink(path.join(root,'knowledge','prompts','note.md'));
 await assert.rejects(readMcpWorkspaceText({project:'alpha',path:ref.path},{env}),/not-found/);
}));

test('existing guard refuses a junction escaping the project knowledge folder',async()=>fixture(async root=>{
 const project=path.join(root,'alpha'),external=path.join(root,'outside');await mkdir(path.join(project,'knowledge'),{recursive:true});await mkdir(external);await writeFile(path.join(external,'foreign.md'),'outside fixture');
 await symlink(external,path.join(project,'knowledge','prompts'),process.platform==='win32'?'junction':'dir');
 const result=await load('alpha',project);assert.equal(result.snapshot.state,'unavailable');assert.deepEqual(result.snapshot.items,[]);assert.equal(result.references.size,0);
}));

test('test guard is the pinned read-only source',async()=>{
 const bytes=await readFile(guardPath);assert.equal(createHash('sha256').update(bytes).digest('hex'),'098be4347da82145861187fa4a6b558ff9ba0af15d1a2261a8a423c4b35f7913');
});
