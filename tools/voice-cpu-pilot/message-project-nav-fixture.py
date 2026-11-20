"""Exercise the pinned full project page plus voice handoff; all audio/providers are mocks."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy
from urllib.parse import urlsplit

INIT = r"""() => {
localStorage.setItem('tb6.ui.projectNavV2', '__NAV__');
localStorage.setItem('tb6.chats.project.key', 'vabes');
localStorage.setItem('tb6.chats.nav.focus', 'project');
for(const key of ['vabes','pulsatoria']){
 localStorage.setItem('tb6.project.planning.thread.active.'+key,'project-architect');
 localStorage.setItem('tb6.project.planning.msgs.'+key+'.project-architect',JSON.stringify([{id:'voice-'+key,role:'assistant',text:'Проверка озвучки '+key+'.',at:1}]));
}
globalThis.fixtureAudio=[];globalThis.fixtureRevoked=[];globalThis.fixtureBrowserSpeech=0;
globalThis.Audio=class {
 constructor(src){this.src=src;this.initialSrc=src;this.id=fixtureAudio.length;this.paused=false;fixtureAudio.push(this);}
 play(){this.onplaying?.();return Promise.resolve();}pause(){this.paused=true;}
 removeAttribute(){}load(){}addEventListener(){}removeEventListener(){}
};
const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{fixtureRevoked.push(url);revoke(url);};
speechSynthesis.speak=()=>{fixtureBrowserSpeech++;};
globalThis.fixtureHold=false;globalThis.fixturePending=[];
const request=globalThis.fetch.bind(globalThis);
globalThis.fetch=(path,options)=>{
 if(path==='/api/tts'&&fixtureHold)return new Promise(resolve=>fixturePending.push({signal:options.signal,release:(status=200)=>resolve(new Response(new Uint8Array(100),{status,headers:{'content-type':'audio/wav'}}))}));
 return request(path,options);
};
}"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--nav-root', type=Path, required=True)
    cli.add_argument('--stage', type=Path, required=True)
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--variant', choices=['standalone', 'combined', 'composed'])
    cli.add_argument('--lifecycle-only', action='store_true', help='Strict direct-address/Back/architect/cancel checks for both layout flag states')
    cli.add_argument('--report-lifecycle', action='store_true', help='Add Forward and report modal open/close/history checks; requires --lifecycle-only')
    cli.add_argument('--overlay-only', action='store_true', help='Local-only report/settings/late-old-synthesis composition acceptance')
    cli.add_argument('--settings-back-only', action='store_true', help='Local-only named Back and pending synthesis versus explicit Architect replay')
    cli.add_argument('--widths', nargs='+', type=int, default=[820])
    cli.add_argument('--nav-flags', nargs='+', type=int, choices=[0, 1], default=[0, 1])
    cli.add_argument('--html', type=Path, help='Already voice-staged owner revision for a minimal lifecycle recheck')
    cli.add_argument('--sha256', help='Required exact HTML hash with --html')
    args = cli.parse_args()
    if (args.report_lifecycle or args.overlay_only or args.settings_back_only) and not args.lifecycle_only:
        cli.error('Focused lifecycle options require --lifecycle-only')
    local_only = args.overlay_only or args.settings_back_only
    if args.html:
        if not args.lifecycle_only or not args.sha256 or hashlib.sha256(args.html.read_bytes()).hexdigest() != args.sha256:
            cli.error('--html requires --lifecycle-only and a matching --sha256')
    args.out.mkdir(parents=True, exist_ok=True)
    nav = runpy.run_path(str(args.nav_root / 'tools/project-nav-1120-fixture.py'))
    own = Path(__file__).resolve().parent
    origin = nav['origin']

    class Fixture(nav['Fixture']):
        def __init__(self, html):
            super().__init__(html.replace('__TOKEN__', 'fixture-token'))
            self.voice = []
            self.external = []
            self.unavailable = False
            self.forbidden_paid = []

        def serve(self, route):
            url = urlsplit(route.request.url)
            if not route.request.url.startswith(origin + '/'):
                self.external.append(route.request.url)
                return route.abort()
            if url.path in ['/voice-cpu-pilot/message-playback.mjs', '/voice-cpu-pilot/client.mjs']:
                return route.fulfill(path=str(own / url.path.rsplit('/', 1)[-1]), content_type='text/javascript; charset=utf-8')
            if url.path == '/api/tts':
                self.voice.append({'path': url.path, 'body': route.request.post_data_json})
                return route.fulfill(status=503 if self.unavailable else 200, body=b'fixture-wav', content_type='audio/wav')
            if url.path == '/api/owl' and route.request.method == 'POST':
                body = route.request.post_data_json
                if body.get('op') == 'status':
                    return route.fulfill(json={'ok': True, 'owl': {'workspace': nav['base']['WORKSPACE'], 'voice': {'provider': 'auto'}, 'eleven': {'configured': True}}})
                if body.get('op') == 'tts':
                    if local_only:
                        self.forbidden_paid.append(body)
                        return route.abort()
                    self.voice.append({'path': url.path, 'body': body})
                    return route.fulfill(body=b'fixture-mp3', content_type='audio/mpeg')
            return super().serve(route)

    results = []
    with nav['base']['sync_playwright']() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            runs = [(args.variant, 820, True)] if args.variant else [('standalone', 1440, True), ('combined', 820, True), ('standalone', 1440, False)]
            if args.lifecycle_only:
                runs = [(args.variant or 'composed', width, bool(flag)) for width in args.widths for flag in args.nav_flags]
            for variant, width, enabled in runs:
                html_path = args.html or args.stage / (variant + '.voice.html')
                fixture = Fixture(html_path.read_text(encoding='utf-8'))
                context = browser.new_context(viewport={'width': width, 'height': 960}, reduced_motion='reduce')
                init_script = '(' + INIT.replace('__NAV__', '1' if enabled else '0') + ')()'
                # Same-origin report/settings frames must not reset the top-level synthetic chat store.
                context.add_init_script('if(window===window.top){localStorage.clear();' + init_script + '}' if args.lifecycle_only else init_script)
                context.route('**/*', fixture.serve)
                page = context.new_page()
                page.set_default_timeout(15000)
                page.on('pageerror', lambda error: fixture.errors.append(str(error)))
                row = {'variant': variant, 'width': width, 'navV2': enabled, 'htmlSha256': hashlib.sha256(html_path.read_bytes()).hexdigest(), 'checks': []}
                if args.report_lifecycle or args.overlay_only:
                    row['reportInvocation'] = 'Existing REPORT_VIEW.open API; visible tablet entry is a separate owner gate'
                results.append(row)

                def check(name, condition):
                    row['checks'].append({'name': name, 'pass': bool(condition)})
                    assert condition, name

                def open_chat(key='vabes'):
                    page.evaluate('(key)=>setSec("chats",key)', key)
                    page.locator('#chatsHubHost [data-message-provider]').wait_for()
                    page.wait_for_function('(key)=>chatsHubProjectKey()===key && getPlanningActiveThread(key)==="project-architect"', arg=key)

                def play():
                    before = page.evaluate('fixtureAudio.length')
                    page.locator('#chatsHubHost [data-chat-act="listen"]').first.click()
                    page.wait_for_function('(n)=>fixtureAudio.length>n && CHAT_MESSAGE_AUDIO.playback.state==="playing"', arg=before)
                    return page.evaluate('fixtureAudio.at(-1).id')

                def stopped(audio):
                    page.wait_for_function('(id)=>fixtureAudio[id].paused && CHAT_MESSAGE_SPEECH===null', arg=audio)
                    return page.evaluate('(id)=>fixtureAudio[id].paused', audio)

                try:
                    if args.lifecycle_only:
                        cases = ['direct-address-local', 'back-explicit-elevenlabs', 'sidebar-project-architect', 'interrupted-local-generation']
                        if args.report_lifecycle:
                            cases += ['forward-address-local', 'report-open-close-local', 'forward-report-local', 'report-pending-generation']
                        if args.overlay_only:
                            cases = ['report-open-close-local', 'forward-report-local', 'voice-settings-return', 'voice-settings-back', 'late-old-project-generation']
                        if args.settings_back_only:
                            cases = ['voice-settings-back', 'pending-settings-back-success', 'pending-settings-back-error', 'pending-explicit-architect']
                        for case in cases:
                            page.goto(origin + '/?fixture=voice-lifecycle&case=' + case + '#project')
                            page.locator('[data-project-select="vabes"]').first.click()
                            page.locator('.ppl-shell').wait_for()
                            page.evaluate('openProjectArchitectChat()')
                            select = page.locator('#chatsHubHost [data-message-provider]')
                            select.wait_for()
                            settings_case = case in ['voice-settings-return', 'voice-settings-back', 'pending-settings-back-success', 'pending-settings-back-error', 'pending-explicit-architect']
                            if settings_case:
                                page.evaluate('''() => {
                                  const key='vabes',thread='agent-voice-overlay';
                                  lsSet(planningThreadsMetaKey(key),JSON.stringify([{id:thread,nickname:'Проверочный диалог',userCreated:true,createdAt:11}]));
                                  lsSet(planningThreadMessagesKey(key,thread),JSON.stringify([{id:'voice-named',role:'assistant',text:'Проверка возврата в именованный диалог.',at:11}]));
                                  localStorage.setItem('vabes.chats.active.v1.'+planningHistoryScope(key,thread),JSON.stringify({chatId:'voice-overlay-named',createdAt:11}));
                                  renderChatsPage(true);
                                }''')
                                page.locator('.ppl-planning-chat-item[data-chats-project-key="vabes"][data-planning-chat-id="agent-voice-overlay"]').first.click()
                                page.wait_for_function('getPlanningActiveThread("vabes")==="agent-voice-overlay"')
                                assert page.evaluate('loadPlanningThreadsMeta("vabes").some(thread=>thread.id==="agent-voice-overlay" && thread.userCreated)'), 'Named fixture thread must survive production normalization'
                            default_local = select.input_value() == 'local'
                            report_case = case in ['report-open-close-local', 'forward-report-local', 'report-pending-generation']
                            report = page.locator('#vabesReportView')

                            def open_report():
                                # Exercise the real report API with its existing trigger. Tablet entry visibility is a separate owner gate.
                                page.evaluate('REPORT_VIEW.open(document.getElementById("repBtn"))')
                                report.frame_locator('iframe').get_by_role('heading', name='Локальный отчёт').wait_for()

                            if case == 'forward-address-local':
                                page.evaluate('location.hash="project:vabes:overview"')
                                page.wait_for_function('SEC==="project"')
                                page.go_back()
                                page.wait_for_function('SEC==="chats"')
                                select.wait_for()
                            elif case == 'forward-report-local':
                                open_report()
                                report.get_by_role('button', name='Назад').click()
                                report.wait_for(state='hidden')
                            return_context = page.evaluate('({hash:location.hash,project:chatsHubProjectKey(),thread:getPlanningActiveThread(chatsHubProjectKey())})')
                            voice_before = len(fixture.voice)
                            if case in ['late-old-project-generation', 'pending-settings-back-success', 'pending-settings-back-error', 'pending-explicit-architect']:
                                page.evaluate('''() => {
                                  fixtureHold=true;globalThis.fixtureSpeaks=[];
                                  const audio=getChatMessageAudio(),speak=audio.speak.bind(audio);
                                  audio.speak=(...args)=>{const promise=speak(...args);fixtureSpeaks.push(promise);return promise;};
                                }''')
                                page.locator('#chatsHubHost [data-chat-act="listen"]').first.click()
                                page.wait_for_function('fixturePending.length===1')
                                page.evaluate('globalThis.fixtureOldSpeech=CHAT_MESSAGE_SPEECH')
                                expected_project = 'pulsatoria' if case == 'late-old-project-generation' else 'vabes'
                                expected_thread = 'agent-voice-overlay' if case.startswith('pending-settings-back') else 'project-architect'
                                if case == 'late-old-project-generation':
                                    page.locator('[data-chats-project-key="pulsatoria"][data-planning-chat-id="project-architect"]').first.click()
                                    page.wait_for_function('chatsHubProjectKey()==="pulsatoria"')
                                else:
                                    page.evaluate('location.hash="settings"')
                                    page.wait_for_function('SEC==="settings"')
                                    page.evaluate('openSettingsPage("voice")')
                                    page.locator('#settings-panel-voice').wait_for()
                                    if case == 'pending-explicit-architect':
                                        page.evaluate('openProjectWorkspace("vabes","overview")')
                                        page.wait_for_function('SEC==="project" && PROJECT_FOCUS_KEY==="vabes"')
                                        page.evaluate('openProjectArchitectChat()')
                                    else:
                                        page.go_back()
                                    page.wait_for_function('SEC==="chats"')
                                    select.wait_for()
                                old_aborted = page.evaluate('fixturePending[0].signal.aborted')
                                returned = page.evaluate('({project:chatsHubProjectKey(),thread:getPlanningActiveThread(chatsHubProjectKey()),identity:chatsVoiceChatIdentity(),silent:CHAT_MESSAGE_SPEECH===null})')
                                identity_matches = not case.startswith('pending-settings-back') or returned['identity'] == page.evaluate('JSON.stringify([planningHistoryScope("vabes","agent-voice-overlay"),11,"voice-overlay-named"])')
                                page.evaluate('fixtureHold=false')
                                new_audio = play()
                                page.evaluate('globalThis.fixtureNewSpeech=CHAT_MESSAGE_SPEECH')
                                before_late = page.evaluate('fixtureAudio.length')
                                old_response_status = 503 if case == 'pending-settings-back-error' else 200
                                page.evaluate('async(status)=>{fixturePending[0].release(status);await fixtureSpeaks[0];await new Promise(resolve=>setTimeout(resolve,0));}', old_response_status)
                                observed = page.evaluate('(id)=>({newAudioStillPlaying:!fixtureAudio[id].paused,newTicketPreserved:CHAT_MESSAGE_SPEECH===fixtureNewSpeech,newButtonPressed:fixtureNewSpeech.button.getAttribute("aria-pressed")==="true",state:CHAT_MESSAGE_AUDIO.playback.state,project:chatsHubProjectKey(),provider:CHAT_MESSAGE_AUDIO.provider})', new_audio)
                                observed.update(oldAborted=old_aborted, oldResponseStatus=old_response_status, oldButtonReleased=page.evaluate('fixtureOldSpeech.button.getAttribute("aria-pressed")==="false"'), noLateAudio=page.evaluate('fixtureAudio.length') == before_late, returned=returned, expectedProject=expected_project, expectedThread=expected_thread, namedIdentityMatches=identity_matches)
                                paths = [item['path'] for item in fixture.voice[voice_before:]]
                                passed = default_local and old_aborted and observed['oldButtonReleased'] and observed['noLateAudio'] and observed['newAudioStillPlaying'] and observed['newTicketPreserved'] and observed['newButtonPressed'] and observed['state'] == 'playing' and observed['project'] == expected_project and returned['thread'] == expected_thread and returned['silent'] and identity_matches and observed['provider'] == 'local' and paths == ['/api/tts']
                                row['checks'].append({'name': case, 'pass': passed, 'defaultLocal': default_local, 'mockSynthesisPaths': paths, 'observed': observed})
                                print(f'width={width} navV2={int(enabled)} {case}: {"PASS" if passed else "FAIL"}', flush=True)
                                page.evaluate('stopChatMessageSpeech()')
                                continue
                            selection_quiet = True
                            if case == 'back-explicit-elevenlabs':
                                select.select_option('elevenlabs')
                                selection_quiet = len(fixture.voice) == voice_before
                            pending = case in ['interrupted-local-generation', 'report-pending-generation']
                            audio_before = page.evaluate('fixtureAudio.length')
                            if pending:
                                page.evaluate('fixtureHold=true')
                                page.locator('#chatsHubHost [data-chat-act="listen"]').first.click()
                                page.wait_for_function('fixturePending.length===1')
                                audio = None
                            else:
                                audio = play()
                            if settings_case:
                                if case == 'voice-settings-back':
                                    # An address navigation creates history; openSettingsPage itself replaces the current entry.
                                    page.evaluate('location.hash="settings"')
                                    page.wait_for_function('SEC==="settings"')
                                page.evaluate('openSettingsPage("voice")')
                                page.locator('#settings-panel-voice').wait_for()
                            elif case == 'back-explicit-elevenlabs':
                                page.go_back()
                                page.wait_for_function('SEC==="project"')
                            elif case == 'forward-address-local':
                                page.go_forward()
                                page.wait_for_function('SEC==="project"')
                            elif case == 'forward-report-local':
                                page.go_forward()
                                report.frame_locator('iframe').get_by_role('heading', name='Локальный отчёт').wait_for()
                            elif report_case:
                                open_report()
                            elif case == 'sidebar-project-architect':
                                page.locator('[data-chats-project-key="pulsatoria"][data-planning-chat-id="project-architect"]').first.click()
                                page.wait_for_function('chatsHubProjectKey()==="pulsatoria" && getPlanningActiveThread("pulsatoria")==="project-architect"')
                            else:
                                page.evaluate('location.hash="project:pulsatoria:overview"')
                                page.wait_for_function('SEC==="project"')
                            if pending:
                                observed = page.evaluate('({aborted:fixturePending[0].signal.aborted,ticketCleared:CHAT_MESSAGE_SPEECH===null})')
                                page.evaluate('fixturePending[0].release();fixtureHold=false')
                                page.wait_for_function('CHAT_MESSAGE_AUDIO.playback.state!=="preparing"')
                                observed['lateAudio'] = page.evaluate('fixtureAudio.length') != audio_before
                                canceled = observed['aborted'] and observed['ticketCleared'] and not observed['lateAudio']
                            else:
                                observed = page.evaluate('(id)=>({paused:fixtureAudio[id].paused,ticketCleared:CHAT_MESSAGE_SPEECH===null,urlRevoked:fixtureRevoked.includes(fixtureAudio[id].initialSrc),section:SEC,project:chatsHubProjectKey(),thread:getPlanningActiveThread(chatsHubProjectKey()),hash:location.hash})', audio)
                                canceled = observed['paused'] and observed['ticketCleared'] and observed['urlRevoked']
                            if settings_case:
                                observed['voiceSettingsVisible'] = page.locator('#settings-panel-voice').is_visible()
                                if case == 'voice-settings-back':
                                    page.go_back()
                                else:
                                    page.evaluate('setSec("chats")')
                                page.wait_for_function('SEC==="chats"')
                                select.wait_for()
                                observed['returned'] = page.evaluate('({project:chatsHubProjectKey(),thread:getPlanningActiveThread(chatsHubProjectKey()),identity:chatsVoiceChatIdentity(),silent:CHAT_MESSAGE_SPEECH===null,provider:CHAT_MESSAGE_AUDIO.provider})')
                                expected_identity = page.evaluate('JSON.stringify([planningHistoryScope("vabes","agent-voice-overlay"),11,"voice-overlay-named"])')
                                returned = observed['returned']
                                canceled = canceled and observed['voiceSettingsVisible'] and returned['project'] == 'vabes' and returned['thread'] == 'agent-voice-overlay' and returned['identity'] == expected_identity and returned['silent'] and returned['provider'] == 'local'
                            if report_case:
                                observed['reportOpen'] = report.is_visible()
                                if case == 'forward-report-local':
                                    page.go_back()
                                else:
                                    report.get_by_role('button', name='Назад').click()
                                report.wait_for(state='hidden')
                                observed['returnContextRestored'] = page.evaluate('({hash:location.hash,project:chatsHubProjectKey(),thread:getPlanningActiveThread(chatsHubProjectKey())})') == return_context
                                observed['closeKeepsSilent'] = page.evaluate('CHAT_MESSAGE_SPEECH===null && fixtureAudio.every(audio=>audio.paused)')
                                observed['closeCreatesNoAudio'] = page.evaluate('fixtureAudio.length') == audio_before + (0 if pending else 1)
                                canceled = canceled and all(observed[key] for key in ['reportOpen', 'returnContextRestored', 'closeKeepsSilent', 'closeCreatesNoAudio'])
                            paths = [item['path'] for item in fixture.voice[voice_before:]]
                            expected_paths = [] if pending else ['/api/owl'] if case == 'back-explicit-elevenlabs' else ['/api/tts']
                            passed = canceled and default_local and selection_quiet and paths == expected_paths and page.evaluate('fixtureBrowserSpeech===0') and len(context.pages) == 1
                            row['checks'].append({'name': case, 'pass': passed, 'defaultLocal': default_local, 'selectionSendsNoTts': selection_quiet, 'mockSynthesisPaths': paths, 'observed': observed})
                            print(f'width={width} navV2={int(enabled)} {case}: {"PASS" if passed else "FAIL"}', flush=True)
                            page.evaluate('stopChatMessageSpeech()')
                        check('no browser speech', page.evaluate('fixtureBrowserSpeech') == 0)
                        check('no fixture mutations or page errors', not fixture.mutations and not fixture.errors)
                        if local_only:
                            check('no paid synthesis attempts', not fixture.forbidden_paid and all(item['path'] == '/api/tts' for item in fixture.voice))
                        row.update(voiceRequests=fixture.voice, forbiddenPaidAttempts=fixture.forbidden_paid, blockedOutsideFixture=fixture.external, pageErrors=fixture.errors, mutations=fixture.mutations)
                        continue
                    page.goto(origin + ('/?fixture=voice-nav#project:vabes:planning' if enabled else '/?fixture=voice-nav#project'))
                    if not enabled:
                        page.locator('[data-project-select="vabes"]').first.click()
                    page.locator('.ppl-shell').wait_for()
                    if enabled:
                        page.locator('[data-project-open-chats]').click()
                    else:
                        open_chat()
                    select = page.locator('#chatsHubHost [data-message-provider]')
                    check('default local', select.input_value() == 'local')
                    audio = play()
                    if not enabled:
                        page.evaluate('location.hash="project:pulsatoria"')
                        page.wait_for_function('SEC==="project"')
                        row['legacyRepro'] = page.evaluate('(id)=>({paused:fixtureAudio[id].paused,active:!!CHAT_MESSAGE_SPEECH,section:SEC})', audio)
                        page.evaluate('location.hash="chats"')
                        page.wait_for_function('SEC==="chats"')
                        row['legacyReturn'] = page.evaluate('({section:SEC,bodyChats:document.body.classList.contains("dashboard-sec-chats"),bodyProject:document.body.classList.contains("dashboard-sec-project")})')
                        page.evaluate('stopChatMessageSpeech()')
                        check('no paid fallback in legacy repro', all(item['path'] == '/api/tts' for item in fixture.voice))
                    else:
                        page.go_back()
                        page.locator('.ppl-workspace-panel[data-project-part="planning"]').wait_for()
                        check('Back cancels local audio', stopped(audio))
                        page.go_forward()
                        select.wait_for()
                        audio = play()
                        page.evaluate('location.hash="project:pulsatoria:overview"')
                        page.wait_for_function('PROJECT_FOCUS_KEY==="pulsatoria" && SEC==="project"')
                        check('direct hash to another project cancels', stopped(audio))
                        page.locator('[data-project-open-chats]').click()
                        page.wait_for_function('chatsHubProjectKey()==="pulsatoria" && getPlanningActiveThread("pulsatoria")==="project-architect"')
                        check('explicit architect beats saved return ticket', page.evaluate('CHAT_MESSAGE_RETURN===null'))
                        audio = play()
                        page.evaluate('location.hash="chats:vabes"')
                        page.wait_for_function('chatsHubProjectKey()==="vabes"')
                        check('same-section different architect hash cancels', stopped(audio))
                        audio = play()
                        page.locator('[data-chats-project-key="pulsatoria"][data-planning-chat-id="project-architect"]').first.click()
                        page.wait_for_function('chatsHubProjectKey()==="pulsatoria" && getPlanningActiveThread("pulsatoria")==="project-architect"')
                        check('actual sidebar architect selection cancels', stopped(audio))
                        check('all default requests local', all(item['path'] == '/api/tts' for item in fixture.voice))
                        before = len(fixture.voice)
                        select.select_option('elevenlabs')
                        check('selecting paid makes no TTS request', len(fixture.voice) == before)
                        audio = play()
                        check('explicit paid uses only existing paid TTS', len(fixture.voice) == before + 1 and fixture.voice[-1]['path'] == '/api/owl')
                        page.go_back()
                        check('Back cancels explicitly selected paid audio', stopped(audio))
                        select.wait_for()
                        select.select_option('local')
                        page.evaluate('fixtureHold=true')
                        before_audio = page.evaluate('fixtureAudio.length')
                        page.locator('#chatsHubHost [data-chat-act="listen"]').first.click()
                        page.wait_for_function('fixturePending.length===1')
                        page.evaluate('location.hash="project:vabes:overview"')
                        page.wait_for_function('SEC==="project" && fixturePending[0].signal.aborted')
                        page.evaluate('fixturePending[0].release();fixtureHold=false')
                        page.wait_for_function('CHAT_MESSAGE_SPEECH===null')
                        check('navigation aborts pending local generation and discards late output', page.evaluate('fixtureAudio.length') == before_audio)
                        page.locator('[data-project-open-chats]').click()
                        select.wait_for()
                        fixture.unavailable = True
                        before = len(fixture.voice)
                        page.locator('#chatsHubHost [data-chat-act="listen"]').first.click()
                        page.wait_for_function('CHAT_MESSAGE_AUDIO.playback.state==="error" && CHAT_MESSAGE_SPEECH===null')
                        check('unavailable local stays local with one request', select.input_value() == 'local' and len(fixture.voice) == before + 1 and fixture.voice[-1]['path'] == '/api/tts')
                        page.evaluate('location.hash="project:vabes:overview"')
                        page.locator('.ppl-shell--nav-v2').wait_for()
                        check('project menu retains five visible groups', page.locator('[data-project-nav-v2-section]').count() == 5)
                        page.locator('[data-project-open-chats]').click()
                        select.wait_for()
                    check('no browser speech', page.evaluate('fixtureBrowserSpeech') == 0)
                    check('no fixture mutations or page errors', not fixture.mutations and not fixture.errors)
                    row.update(voiceRequests=fixture.voice, blockedOutsideFixture=fixture.external, pageErrors=fixture.errors, mutations=fixture.mutations)
                    page.screenshot(path=str(args.out / f'{variant}-{width}-{enabled}.png'), animations='disabled')
                except Exception as error:
                    row['error'] = str(error)
                    row['pageErrors'] = fixture.errors
                    row['state'] = page.evaluate('({section:typeof SEC==="undefined"?null:SEC,hash:location.hash,audios:(globalThis.fixtureAudio||[]).map(a=>({id:a.id,paused:a.paused})),playback:typeof CHAT_MESSAGE_AUDIO==="undefined"?null:CHAT_MESSAGE_AUDIO?.playback})')
                    page.screenshot(path=str(args.out / 'failure.png'), animations='disabled')
                    raise
                finally:
                    (args.out / 'result.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
                    context.close()
        finally:
            browser.close()
    print(json.dumps({'runs': len(results), 'checks': sum(len(row['checks']) for row in results), 'allRecordedChecksPass': all(item['pass'] for row in results for item in row['checks'])}))
    if args.lifecycle_only and any(not item['pass'] for row in results for item in row['checks']):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
