import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../mascot/preview.html',import.meta.url),'utf8');
test('current preview offers only 2D and static reference styles without experimental puppet downloads',()=>{
 assert.deepEqual([...html.matchAll(/data-style="([^"]+)"/g)].map(match=>match[1]),['2d','3d-reference']);
 assert.doesNotMatch(html,/id="cyberVabes|id="styleCyber|src="[^"]*cyber/);
 assert.match(html,/id="referenceFamily"/);
 assert.match(html,/id="mainTeamGrid"/);assert.match(html,/id="reserveTeamGrid"/);
});
test('archived puppet and retirement note remain present',()=>{
 const files=['../../brand/agents/retired-cyber-vabes-v01/cyber-home.js','../mascot/cyber/vabes/vabes-puppet.js','../../Obsidian/60 Wiki/Юмор/Кибер-Vabes — несостоявшийся живой герой.md'];
 for(const file of files)assert.ok(fs.existsSync(new URL(file,import.meta.url)),file);
});

test('retired standalone entry redirects to supported heroes without loading the puppet',()=>{
 const legacy=fs.readFileSync(new URL('../mascot/cyber-stage.html',import.meta.url),'utf8');
 assert.match(legacy,/url=\/mascot\/preview\?skin=2d/);
 assert.doesNotMatch(legacy,/<script|vabes-puppet|cyber-stage\.js/);
 assert.match(html,/data-reference-family="robots"/);
 assert.match(html,/data-reference-family="aliens"/);
 assert.match(html,/data-reference-family="monsters"/);
});
