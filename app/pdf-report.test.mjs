import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createPdfReport, selectReportData, safeReportText, normalizeReportPeriod } from './pdf-report.mjs';
import { createTelegramSettings } from './telegram-settings.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.tmp');
fs.mkdirSync(ROOT, { recursive: true });
const PYTHON = [process.env.VABES_TEST_PYTHON, path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'python', 'python.exe'), 'python'].filter(Boolean).find(executable => spawnSync(executable, ['-c', 'import pypdf'], { windowsHide: true, timeout: 5000, stdio: 'ignore' }).status === 0);
const TOKEN = '123456789:OFFLINE_PDF_TEST_TOKEN_ABCDEFGHIJKLMN';
const NOW = Date.parse('2026-11-02T00:00:00Z');
const PROJECTS = [{ key: 'alpha', name: 'Личный кабинет / Account' }, { key: 'beta', name: 'Рабочий пульт / Control room' }];
const extraction = filename => JSON.parse(execFileSync(PYTHON, ['-c', "import sys,json;from pypdf import PdfReader;sys.stdout.reconfigure(encoding='utf-8');r=PdfReader(sys.argv[1]);print(json.dumps({'pages':len(r.pages),'text':'\\n'.join(p.extract_text() for p in r.pages)},ensure_ascii=False))", filename], { encoding: 'utf8', windowsHide: true, maxBuffer: 16*1024*1024 }));

function serviceFixture(t) {
  const dir = fs.mkdtempSync(path.join(ROOT, 'pdf-telegram-test-'));
  t.after(() => { assert.ok(path.resolve(dir).startsWith(ROOT+path.sep)); fs.rmSync(dir, { recursive: true, force: true }); });
  const f = { dir, file: path.join(dir,'settings.json'), stateFile: path.join(dir,'state.json'), requests: [], reports: [], events: [], clock: NOW, response: null };
  f.pdf = async options => { f.reports.push(options); return { buffer: Buffer.from('%PDF-1.4\nOffline transport fixture\n%%EOF'), filename: 'vabes-report-2026-11-01.pdf', caption: 'Отчёт Vabes / Project report' }; };
  f.open = () => createTelegramSettings({ file: f.file, stateFile: f.stateFile, getProjects: () => PROJECTS, getEvents: options => { f.eventOptions=options;return f.events; }, getPdfReport: options => f.pdf(options), now: () => f.clock, fetchImpl: async (url, options) => {
    const method = new URL(url).pathname.split('/').at(-1); f.requests.push({ method, options });
    if (f.response) return f.response(method, options, url);
    const result = method==='getMe'?{id:123456789,is_bot:true,username:'OfflineBot'}:method==='getChat'?{id:-1001234567890,type:'channel',title:'Offline'}:method==='getChatMember'?{status:'administrator',can_post_messages:true}:{message_id:1};
    return {ok:true,status:200,json:async()=>({ok:true,result})};
  } });
  f.service=f.open();f.service.configure({token:TOKEN,chatId:'@offline_channel'});
  return f;
}

test('PDF export keeps registry display name in selected project roster', async () => {
  const renamed = [{ key: 'pulsatoria', name: 'Катюша Help (edited)' }];
  const events = [{ key: 'pulsatoria', t: NOW, type: 'RELEASE', ru: 'Smoke', text: 'ok' }];
  const selected = selectReportData({ events, projects: renamed, project: 'pulsatoria', day: '2026-11-02', now: NOW });
  assert.equal(selected.projects[0].name, 'Катюша Help (edited)');
  const result = await createPdfReport({ ...selected, days: 1, now: NOW, language: 'ru' });
  assert.equal(result.report.projectKeys[0], 'pulsatoria');
  assert.ok(result.buffer.length > 1000);
});

test('canonical selection keeps project/day/period/timezone filters and optional shared owner notes', () => {
  const events = [
    {key:'alpha',t:Date.parse('2026-10-31T17:00:00Z'),type:'RELEASE'},
    {key:'beta',t:Date.parse('2026-11-01T16:59:59Z'),type:'IMPLEMENT'},
    {key:'beta',t:Date.parse('2026-11-01T17:00:00Z'),type:'REVIEW'},
    {key:'owner',t:Date.parse('2026-11-01T00:00:00Z'),type:'OWNER'},
  ];
  const selected=selectReportData({events,projects:PROJECTS,project:'beta',day:'2026-11-01',timeZone:'Asia/Bangkok',now:NOW});
  assert.deepEqual(selected.events.map(x=>x.type),['OWNER','IMPLEMENT']);assert.deepEqual(selected.projects.map(x=>x.key),['beta']);
  assert.equal(selected.start,selected.end);assert.equal(selected.counts.events,2);
  assert.deepEqual(selectReportData({events,projects:PROJECTS,project:'beta',day:'2026-11-01',includeOwner:false,now:NOW}).events.map(x=>x.type),['IMPLEMENT']);
  assert.throws(()=>selectReportData({projects:PROJECTS,project:'missing'}));
  assert.throws(()=>selectReportData({projects:PROJECTS,day:'2026-02-30'}));
});

test('arbitrary inclusive historical dates override presets/day, validate real calendars/order/span and export timestamp', async () => {
  const events=[{key:'alpha',t:Date.parse('2020-02-28T17:00:00Z'),type:'RELEASE',text:'Leap day at the inclusive start'},{key:'alpha',t:Date.parse('2020-03-01T16:59:59Z'),type:'REVIEW',text:'Inclusive end'},{key:'alpha',t:Date.parse('2020-03-01T17:00:00Z'),type:'IMPLEMENT',text:'Outside'}];
  const selection=selectReportData({events,projects:PROJECTS,from:'2020-02-29',to:'2020-03-01',days:1,day:'2026-11-01',timeZone:'Asia/Bangkok',now:NOW});
  assert.deepEqual(selection.events.map(x=>x.type),['RELEASE','REVIEW']);assert.equal(selection.start,'2020-02-29');assert.equal(selection.end,'2020-03-01');
  assert.equal(normalizeReportPeriod({from:'2020-01-01',to:'2020-12-31'}).span,366);
  for(const range of [{from:'2020-01-01'},{to:'2020-01-01'},{from:'',to:''},{from:'2020-02-30',to:'2020-03-01'},{from:'2020-03-02',to:'2020-03-01'},{from:'2020-01-01',to:'2021-01-01'}])assert.throws(()=>normalizeReportPeriod(range),e=>e.code==='invalid-report-range');
  const result=await createPdfReport({events,projects:PROJECTS,from:'2020-02-29',to:'2020-03-01',timeZone:'Asia/Bangkok',now:NOW});
  assert.equal(result.report.exportedAt,new Date(NOW).toISOString());assert.match(result.filename,/2020-02-29--2020-03-01.*export-20261102-000000Z\.pdf$/);
});

test('real RU/EN PDF embeds Cyrillic, paginates long tasks and preserves trailing content beyond3900 characters', { skip: !PYTHON && 'Optional Python/pypdf unavailable' }, async () => {
  const phrase='Проверили кириллицу, переносы длинных задач и понятный результат для владельца. ';
  const events=Array.from({length:26},(_,i)=>({key:i<13?'alpha':'beta',t:Date.parse('2026-11-01T01:00:00Z')+i*60_000,type:['RELEASE','REVIEW','IMPLEMENT','BLOCKED'][i%4],item:'TEST-'+String(i+1).padStart(3,'0'),ru:i===25?'ФИНАЛЬНАЯ ЗАДАЧА - НЕ ОБРЕЗАНО':'Проверка проекта и русской типографики',text:phrase.repeat(i===6?40:3)+(i===25?' КОНЕЦ ПОЛНОГО ОТЧЁТА':'')+(i===2?' '+TOKEN:''),vendor:'codex',model:'test-model',lane:'Тестовый агент'}));
  events.push({key:'owner',t:Date.parse('2026-11-01T08:00:00Z'),type:'OWNER',text:'Общая запись владельца: пример фильтра.'});
  for(const language of ['ru','en']) {
    const result=await createPdfReport({events,projects:PROJECTS,days:1,day:'2026-11-01',language,now:NOW,sample:true});
    assert.equal(result.buffer.subarray(0,5).toString(),'%PDF-');assert(result.pageCount>=5);assert(result.buffer.length>20000);
    const file=path.join(ROOT,`pdf-report-${language}.pdf`);fs.writeFileSync(file,result.buffer);
    const read=extraction(file);assert.equal(read.pages,result.pageCount);assert(read.text.includes('КОНЕЦ ПОЛНОГО ОТЧЁТА'));assert(read.text.includes('ФИНАЛЬНАЯ ЗАДАЧА'));
    assert(read.text.includes('Личный кабинет'));assert(!read.text.includes(TOKEN));assert(read.text.includes('[SECRET]'));assert(!read.text.includes('\uFFFD'));
    assert(read.text.includes(language==='ru'?'Отчёт по проектам':'Project report'));assert(read.text.includes(`${language==='ru'?'Страница':'Page'} ${read.pages} / ${read.pages}`));
  }
});

test('manual send uses multipart PDF MIME/header/filename and forwards reporting-window filters', async t => {
  const f=serviceFixture(t);
  assert.equal(await f.service.sendReport({days:7,project:'beta',day:'2026-11-01',timeZone:'Asia/Bangkok',language:'en'}),true);
  assert.equal(f.requests.length,1);assert.equal(f.requests[0].method,'sendDocument');
  const request=f.requests[0].options;assert(request.body instanceof FormData);assert.equal(request.headers,undefined);
  const file=request.body.get('document');assert.equal(file.type,'application/pdf');assert(file.name.endsWith('.pdf'));assert.equal(Buffer.from(await file.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  assert.equal(request.body.get('chat_id'),'@offline_channel');assert.equal(f.reports[0].days,7);assert.equal(f.reports[0].project,'beta');assert.equal(f.reports[0].day,'2026-11-01');assert.equal(f.reports[0].language,'en');assert.equal(f.reports[0].includeOwner,true);
  assert.equal(f.service.publicStatus().reportFormat,'pdf');assert(!JSON.stringify(f.service.publicStatus()).includes(TOKEN));
  assert.equal(f.service.configure({token:''}).ok,true);assert.equal(JSON.parse(fs.readFileSync(f.file)).token,TOKEN);
});

test('manual Telegram forwards custom from/to and timezone without converting it to a current-day preset', async t => {
  const f=serviceFixture(t);await f.service.sendReport({from:'2020-02-29',to:'2020-03-01',project:'beta',timeZone:'America/New_York',language:'en'});
  assert.equal(f.eventOptions.from,'2020-02-29');assert.equal(f.eventOptions.to,'2020-03-01');assert.equal(f.eventOptions.timeZone,'America/New_York');
  assert.equal(f.reports[0].from,'2020-02-29');assert.equal(f.reports[0].to,'2020-03-01');assert.equal(f.reports[0].project,'beta');assert.equal(f.requests[0].method,'sendDocument');
});

test('manual compact seven-day Telegram report keeps selected-project and no-owner scope', async t => {
  const f=serviceFixture(t);
  await f.service.sendReport({days:7,compact:true,project:'beta'});
  assert.equal(f.requests[0].method,'sendDocument');
  assert.equal(f.reports[0].days,7);
  assert.equal(f.reports[0].compact,true);
  assert.equal(f.reports[0].includeOwner,false);
  assert.deepEqual(f.reports[0].projects.map(project=>project.key),['beta']);
});

test('history range reads all available fake log data and returns matching day keys, not only the current tail', () => {
  const source=fs.readFileSync(new URL('./monitor.mjs',import.meta.url),'utf8'),start=source.indexOf('function history('),end=source.indexOf('const USEFUL =',start);let bytes;
  const ctx={cfg:{projects:{alpha:{name:'Alpha',statusFile:'fixture-status'}},lanes:[{key:'alpha',n:1,dir:'fixture',project:'Alpha',lane:'Agent',vendor:'codex'}]},path,RU:{},WAIT:{},readJson:()=>({}),parseLog:(lane,size)=>{bytes=size;return {iters:[{t:Date.parse('2020-02-28T17:00:00Z'),type:'RELEASE',item:'A'},{t:Date.parse('2020-03-01T17:00:00Z'),type:'REVIEW',item:'B'}]}},decorate:(key,item)=>item,itemRefs:key=>({k:key}),readJournal:()=>[],mainMergeEvents:()=>[],normalizeReportPeriod};
  vm.createContext(ctx);vm.runInContext(source.slice(start,end)+";this.result=history(1,{from:'2020-02-29',to:'2020-03-01',timeZone:'Asia/Bangkok'});",ctx);
  assert.equal(bytes,Number.MAX_SAFE_INTEGER);assert.equal(ctx.result.events.length,1);assert.equal(ctx.result.events[0].date,'2020-02-29');assert.deepEqual(Array.from(ctx.result.days),['2020-02-29','2020-03-01']);
});

test('PDF export route requires header auth and rejects bad dates before data reads; no server or socket is started', async () => {
  const source=fs.readFileSync(new URL('./monitor.mjs',import.meta.url),'utf8');const sendJsonStart=source.indexOf('function sendJson('),owlStart=source.indexOf('// ---------- сова'),serverStart=source.indexOf('const server = http.createServer'),serverEnd=source.indexOf("server.on('error'",serverStart);let handle,reads=0;
  const noop=()=>false,ctx={http:{createServer:fn=>{handle=fn;return {}}},TOKEN:'session-fixture',PORT:7090,RESTART_LEDGER:'fixture-restarts.jsonl',statusCache:{get:()=>({body:{}})},loopLag:{snapshot:()=>({})},authorizeLocalRequest:()=>({ok:false}),URL,CHAT_IMAGE_PATHS:new Set(),cfg:{projects:{}},here:'',normalizeReportPeriod,history:(days,options)=>{normalizeReportPeriod(options);reads++;return {events:[]}},tgProjects:()=>PROJECTS,createPdfReport:async options=>({buffer:Buffer.from('%PDF-1.4\nfixture'),filename:'vabes-report-test.pdf'}),compactWeeklyReport:()=>({}),compactReportMarkdown:()=> '# weekly report',dayReport:()=> '# daily report',mdToHtml:md=>`<h1>${md}</h1>`,serveHashedAsset:noop,pageHtmlCache:{get:()=>({body:'<html></html>',etag:'"fixture-page"'})},serveMascotRequest:noop,audioGallery:{handle:noop},serveDashboardBrowserModule:noop,handleHubRoute:noop,handlePlanningChatState:async()=>{},handleMonitorPowerPolicyApi:async()=>{},powerPolicy:{},conversationApiEnabled:()=>false,CONV_API_PATHS:[],handleConversationApi:async()=>{},owlBrain:{settings:()=>({})},vabesMcpHost:null,handleChatApi:async()=>{},handleMcpApi:async()=>{},handleStackLibraryApi:async()=>{},handleDiagnosticsApi:noop,slog:()=>{}};
  const loopback={host:'127.0.0.1:7090',origin:'http://127.0.0.1:7090'};
  const authStub=`function hostAllowed(){return true;}function denyUnlessTokenRoute(req,res){if(req.headers['x-loops-token']!==TOKEN){res.writeHead(403);res.end('forbidden');return false;}const o=req.headers.origin;if(o==='https://evil.test'){res.writeHead(403);res.end('forbidden');return false;}return true;}`;
  vm.createContext(ctx);vm.runInContext(source.slice(sendJsonStart,owlStart)+'\n'+authStub+'\n'+source.slice(serverStart,serverEnd),ctx);
  const call=(url,headers={})=>new Promise(resolve=>{let code,outputHeaders={};handle({method:'GET',url,headers:{...loopback,...headers}},{writeHead:(c,h)=>{code=c;outputHeaders={...outputHeaders,...h}},setHeader:(k,v)=>outputHeaders[k]=v,end:body=>resolve({code,headers:outputHeaders,body})})});
  assert.equal((await call('/api/report.pdf?from=2020-01-01&to=2020-01-02')).code,403);assert.equal(reads,0);
  assert.equal((await call('/api/report.pdf?from=2020-01-01&to=2020-01-02',{'x-loops-token':'session-fixture',origin:'https://evil.test'})).code,403);
  const bad=await call('/api/report.pdf?from=2020-01-02&to=2020-01-01',{'x-loops-token':'session-fixture'});assert.equal(bad.code,400);assert.equal(JSON.parse(bad.body).errorCode,'invalid-report-range');assert.equal(reads,0);
  const ok=await call('/api/report.pdf?from=2020-01-01&to=2020-01-02&project=alpha&language=en',{'x-loops-token':'session-fixture'});assert.equal(ok.code,200);assert.equal(ok.headers['content-type'],'application/pdf');assert.match(ok.headers['content-disposition'],/attachment/);assert.equal(reads,1);
  const weekly=await call('/report?days=7');assert.equal(weekly.code,200);assert.match(weekly.body,/weekly report/);assert.match(weekly.body,/Отправить 7 дней в Telegram/);assert.match(weekly.body,/← Назад/);
  const daily=await call('/report');assert.equal(daily.code,200);assert.match(daily.body,/daily report/);
});

test('daily default is PDF with selected projects, previous day and successful-send dedup', async t => {
  const f=serviceFixture(t);await f.service.verify();f.service.configure({enabled:true,projectMode:'selected',projects:['beta']});f.requests=[];
  assert.equal((await f.service.tick()).sent,true);assert.equal(f.requests[0].method,'sendDocument');assert.equal(f.reports[0].day,'2026-11-01');assert.deepEqual(f.reports[0].projects.map(x=>x.key),['beta']);assert.equal(f.reports[0].includeOwner,false);
  assert.equal((await f.open().tick()).skipped,'already-sent');assert.equal(f.requests.length,1);
});

test('disabling during async PDF generation cancels delivery and never falls back to text', async t => {
  const f=serviceFixture(t);await f.service.verify();f.service.configure({enabled:true});f.requests=[];
  let resolve;f.pdf=()=>new Promise(done=>{resolve=done});const pending=f.service.tick();
  await Promise.resolve();f.service.configure({enabled:false});resolve({buffer:Buffer.from('%PDF-1.4\nfixture'),filename:'fixture.pdf'});
  assert.equal((await pending).skipped,'settings-changed');assert.equal(f.requests.length,0);
});

test('document names/captions are sanitized and upload errors never expose token URLs', async t => {
  const f=serviceFixture(t);const pdf={buffer:Buffer.from('%PDF-1.4\nfixture'),filename:'../../unsafe\r\nname.pdf',caption:'token '+TOKEN};
  await f.service.sendDocument(pdf);const form=f.requests.at(-1).options.body;assert(!/[\\/\r\n]/.test(form.get('document').name));assert(!form.get('caption').includes(TOKEN));
  f.response=(method,options,url)=>{throw new Error(url)};
  await assert.rejects(f.service.sendDocument(pdf),error=>error.code==='network-error'&&!error.message.includes(TOKEN));
  assert(!fs.readFileSync(f.stateFile,'utf8').includes(TOKEN));assert(!JSON.stringify(f.service.publicStatus()).includes('api.telegram.org/bot'));
});

test('invalid generated PDF is reported without sending or marking the day delivered', async t => {
  const f=serviceFixture(t);await f.service.verify();f.service.configure({enabled:true});f.requests=[];f.pdf=async()=>({buffer:Buffer.from('not-pdf'),filename:'bad.pdf'});
  assert.equal((await f.service.tick()).errorCode,'report-error');assert.equal(f.requests.length,0);assert.equal(f.service.publicStatus().lastReportDay,null);
  assert.equal(safeReportText('Привет — Hello '+TOKEN),'Привет - Hello [SECRET]');
});
