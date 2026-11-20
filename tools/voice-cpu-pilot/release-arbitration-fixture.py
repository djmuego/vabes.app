"""Independent full-page voice arbitration; transport, microphone and audio are fake."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy
from urllib.parse import urlsplit


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--nav-root', type=Path, required=True)
    parser.add_argument('--html', type=Path, required=True)
    parser.add_argument('--sha256', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--assets', type=Path)
    parser.add_argument('--assets-manifest', type=Path)
    parser.add_argument('--assets-sha256')
    parser.add_argument('--expected-adapter', choices=['absent', 'present'], required=True)
    parser.add_argument('--widths', nargs='+', type=int, default=[768, 820])
    parser.add_argument('--nav-flags', nargs='+', type=int, default=[0, 1], choices=[0, 1])
    args = parser.parse_args()
    if sha(args.html) != args.sha256:
        parser.error('Immutable HTML pin mismatch')
    args.out.mkdir(parents=True, exist_ok=True)
    own = Path(__file__).resolve().parent
    prior = runpy.run_path(str(own / 'message-project-nav-fixture.py'))
    nav = runpy.run_path(str(args.nav_root / 'tools/project-nav-1120-fixture.py'))
    origin = nav['origin']
    script = (own / 'release-arbitration-scenarios.js').read_text(encoding='utf-8')
    served = {}
    pinned_assets = {}
    if args.assets:
        if not args.assets_manifest or sha(args.assets_manifest) != args.assets_sha256:
            parser.error('Asset manifest requires matching immutable SHA256')
        for asset in json.loads(args.assets_manifest.read_text(encoding='utf-8-sig'))['assets']:
            path = args.assets / asset['url'].lstrip('/')
            if sha(path) != asset['sha256']:
                parser.error('Asset pin mismatch: ' + asset['url'])
            pinned_assets[asset['url']] = (path, asset['sha256'])

    class Fixture(nav['Fixture']):
        def __init__(self):
            super().__init__(args.html.read_text(encoding='utf-8').replace('__TOKEN__', 'fixture-token'))
            self.blocked = []
            self.paid = []
            self.transports = []

        def serve(self, route):
            request = route.request
            url = urlsplit(request.url)
            if not request.url.startswith(origin + '/'):
                self.blocked.append(request.url)
                return route.abort()
            path = url.path
            if path in pinned_assets:
                target, expected_sha = pinned_assets[path]
                if sha(target) != expected_sha:
                    raise RuntimeError('Asset changed during replay: ' + path)
                served[str(target)] = expected_sha
                if path.endswith('.wav'):
                    return route.fulfill(body=path.rsplit('/', 1)[-1], content_type='audio/wav')
                return route.fulfill(path=str(target), content_type='text/javascript')
            if path in ['/voice-cpu-pilot/message-playback.mjs', '/voice-cpu-pilot/client.mjs']:
                target = own / path.rsplit('/', 1)[-1]
                served[str(target)] = sha(target)
                return route.fulfill(path=str(target), content_type='text/javascript')
            if path == '/api/tts':
                self.transports.append(dict(path=path, body=request.post_data_json))
                return route.fulfill(body=b'fixture-wav', content_type='audio/wav')
            if path == '/api/owl' and request.method == 'POST':
                body = request.post_data_json
                if body.get('op') == 'status':
                    self.transports.append(dict(path=path, op='status'))
                    return route.fulfill(json={'ok': True, 'owl': {'workspace': nav['base']['WORKSPACE'],
                        'voice': {'provider': 'browser', 'speakReplies': True, 'volume': 0.5}, 'eleven': {'configured': False}}})
                if body.get('op') == 'tts':
                    self.paid.append(body)
                    return route.abort()
            return super().serve(route)

    rows = []
    cases = ['adapter-source', 'bridge-navigation', 'local-to-call-late-success',
             'local-to-call-late-error', 'message-cue-priority', 'dual-client-priority']
    with nav['base']['sync_playwright']() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            for width in args.widths:
                for flag in args.nav_flags:
                    for case in cases:
                        fixture = Fixture()
                        context = browser.new_context(viewport={'width': width, 'height': 960}, reduced_motion='reduce')
                        init = '(' + prior['INIT'].replace('__NAV__', str(flag)) + ')();'
                        context.add_init_script('if(window===window.top){localStorage.clear();' + init + '(' + script + ')({phase:"init"});}')
                        context.route('**/*', fixture.serve)
                        page = context.new_page()
                        page.set_default_timeout(15000)
                        page.on('pageerror', lambda error: fixture.errors.append(str(error)))
                        row = dict(width=width, navV2=bool(flag), case=case, checks=[])
                        rows.append(row)
                        try:
                            page.goto(origin + '/?fixture=voice-release#project')
                            page.locator('[data-project-select="vabes"]').first.click()
                            page.locator('.ppl-shell').wait_for()
                            page.evaluate('openProjectArchitectChat()')
                            page.locator('#chatsHubHost [data-message-provider]').wait_for()
                            page.evaluate('''() => {
                              const key='vabes',thread='agent-voice-overlay';
                              lsSet(planningThreadsMetaKey(key),JSON.stringify([{id:thread,nickname:'Проверочный диалог',userCreated:true,createdAt:11}]));
                              lsSet(planningThreadMessagesKey(key,thread),JSON.stringify([{id:'voice-named',role:'assistant',text:'Проверка арбитража озвучки.',at:11}]));
                              localStorage.setItem('vabes.chats.active.v1.'+planningHistoryScope(key,thread),JSON.stringify({chatId:'voice-overlay-named',createdAt:11}));
                              renderChatsPage(true);
                            }''')
                            page.locator('.ppl-planning-chat-item[data-chats-project-key="vabes"][data-planning-chat-id="agent-voice-overlay"]').first.click()
                            page.wait_for_function('getPlanningActiveThread("vabes")==="agent-voice-overlay"')
                            if args.expected_adapter == 'present':
                                page.wait_for_function('!!globalThis.VabesChatSounds')
                                # A real browser gesture unlocks the owner's adapter. No synthetic mount.
                                page.locator('#chatsHubHost [data-message-provider]').click()
                                page.wait_for_function('arbitration.decoded.length===3 && globalThis.VabesDashboard.status.enabled')
                            row['checks'] = page.evaluate(script, {'caseName': case})
                            row['checks'].append(dict(name='no paid requests, fixture mutations or page errors',
                                **{'pass': not fixture.paid and not fixture.mutations and not fixture.errors}))
                            row.update(blockedOutsideFixture=fixture.blocked, paidRequests=fixture.paid,
                                       mutations=fixture.mutations, pageErrors=fixture.errors, transports=fixture.transports)
                            if any(not item['pass'] for item in row['checks']):
                                page.screenshot(path=str(args.out / f'{width}-{flag}-{case}.png'))
                        except Exception as error:
                            row['checks'].append({'name': 'page fixture completed', 'pass': False, 'observed': str(error)})
                            row['pageErrors'] = fixture.errors
                        finally:
                            context.close()
                            (args.out / 'result.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
                        failures = [item['name'] for item in row['checks'] if not item['pass']]
                        print(json.dumps(dict(width=width, nav=flag, case=case, checks=len(row['checks']), failures=failures)), flush=True)
        finally:
            browser.close()
    failures = [dict(width=row['width'], navV2=row['navV2'], case=row['case'], check=item['name'])
                for row in rows for item in row['checks'] if not item['pass']]
    expected = {'release event adapter mounted', 'actual microphone readiness produces one event cue',
                'event arbitration requires mounted release adapter'}
    baseline_ok = args.expected_adapter == 'absent' and len(failures) == 4 * len(args.widths) * len(args.nav_flags) and all(item['check'] in expected for item in failures)
    summary = dict(htmlSha256=sha(args.html), expectedAdapter=args.expected_adapter,
                   checks=sum(len(row['checks']) for row in rows), failures=failures,
                   expectedAbsentAdapterReproduced=baseline_ok,
                   allChecksPass=not failures, servedAssetHashes=served,
                   assetManifestSha256=args.assets_sha256,
                   fixtureSha256=sha(Path(__file__)), scenariosSha256=sha(own / 'release-arbitration-scenarios.js'))
    (args.out / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps({key: value for key, value in summary.items() if key != 'servedAssetHashes'}))
    if any(sha(path) != expected for path, expected in pinned_assets.values()):
        raise RuntimeError('Asset changed after replay')
    if sha(args.html) != args.sha256 or (failures and not baseline_ok):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
