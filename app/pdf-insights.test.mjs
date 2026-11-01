import test from 'node:test';import assert from 'node:assert/strict';import {reportInsights,selectReportData}from './pdf-report.mjs';
test('executive highlights exclude opaque references; token coverage distinguishes zero from missing',()=>{
 const t=Date.parse('2026-11-01T01:00:00Z');const report=selectReportData({projects:[{key:'x'}],day:'2026-11-01',events:[{key:'x',t,type:'RELEASE',ru:'W999 GO+VISUAL when READY',tokens:null},{key:'x',t,type:'FIX',ru:'W123 Исправлена загрузка отчётов',tokens:0},{key:'x',t,type:'IMPLEMENT',ru:'Добавлен выбор громкости уведомлений',tokens:35}]});
 const x=reportInsights(report);assert.equal(x.known,2);assert.equal(x.totalTokens,35);assert.equal(x.days.size,1);assert.equal(x.highlights.length,2);assert.ok(x.highlights.every(h=>!h.includes('W123')&&!h.includes('READY')));
});
