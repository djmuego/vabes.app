import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadHashedAssetManifest } from '../app/lib/hashed-assets.mjs';

// Replace only the Home source block; preserve every other shared embedded module.
const root = fileURLToPath(new URL('../', import.meta.url));
const target = path.join(root, 'app/index.html');
const nodeExe = 'D:\\project\\tools\\node\\node-v24.20.0-win-x64\\node.exe';
const shipVariants = ['01-classic', '02-sealed', '03-compact', '04-honeycomb', '05-flagship'];
const SHIP_ASSET_REL = 'home-ship-art.js';
const SHIP_SCRIPT_MARKER = '<!-- VABES_HOME_SHIP_ART_ASSET -->';
const CONSOLE_ASSET_REL = 'home-console-art.js';
const CONSOLE_SCRIPT_MARKER = '<!-- VABES_HOME_CONSOLE_ART_ASSET -->';
const LUNA_SCENE_ASSET_REL = 'home-luna-scene-runtime.js';
const LUNA_SCENE_SCRIPT_MARKER = '<!-- VABES_HOME_LUNA_SCENE_ASSET -->';
const pythonExe = 'python';

const sources = ['app/project-icons.js', 'app/provider-logos.js', 'app/home-layout-presets.js', 'app/home-ship-model.js', 'app/home-layout.js', 'app/home-ships.js', 'app/home-sphere.js', 'app/home-energy-pipeline.js', 'app/home-galaxy.js', 'app/home-console.js', 'app/home-agent-skeleton.js', 'app/home-agent-menu.js', 'app/home-assistants.js', 'app/home-fleet.js', 'app/home-routing.js', 'app/home-route-geometry.js', 'app/home-map-actions.js', 'app/home-map-zoom.js', 'app/home-map-scenes.js', 'app/home-connections.js', 'app/home-default-mesh.js', 'app/home-link-path.js', 'app/home-link-anim.js', 'app/home-reserves.js', 'app/home-boat-visits.js', 'app/home-crew-motion.js', 'app/home-four-perches-ui.js', 'app/home-owl-idle-scheduler.js', 'app/home-atom-motif.js', 'app/flow-home.js'].map(file => fs.readFileSync(path.join(root, file), 'utf8').trim());

export function buildHomeShipArtJs() {
  const payload = Object.fromEntries(shipVariants.map(id => [id, 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(root, 'brand/mascot/ship-hulls-v06', id + '-opaque.svg'), 'utf8').replace(/\s+xlink:href="[^"]*"/g, '')).toString('base64')]));
  return `globalThis.VabesShipArt=Object.freeze(${JSON.stringify(payload)});\n`;
}

function refreshManifest() {
  const run = spawnSync(nodeExe, [path.join(root, 'tools/build-assets.mjs')], { cwd: root, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(run.stderr || run.stdout || 'build-assets failed');
}

function shipArtAssetUrl() {
  const manifest = loadHashedAssetManifest(path.join(root, 'app'));
  const pair = Object.entries(manifest.entries || {}).find(([, v]) => v.path === SHIP_ASSET_REL);
  if (!pair) throw new Error('manifest missing home-ship-art.js');
  return `/assets/${pair[0]}`;
}

function writeShipArtAsset() {
  const assetPath = path.join(root, 'app/assets', SHIP_ASSET_REL);
  fs.mkdirSync(path.dirname(assetPath), { recursive: true });
  fs.writeFileSync(assetPath, buildHomeShipArtJs(), 'utf8');
  refreshManifest();
  return shipArtAssetUrl();
}

function injectShipArtScript(html, url) {
  const tag = `${SHIP_SCRIPT_MARKER}\n<script src="${url}"></script>`;
  if (html.includes(SHIP_SCRIPT_MARKER)) return html.replace(/<!-- VABES_HOME_SHIP_ART_ASSET -->[\s\S]*?<\/script>\s*/, `${tag}\n`);
  const anchor = html.match(/<script>\s*\r?\nglobalThis\.VabesOwlAudioAssets/);
  if (!anchor || anchor.index == null) throw new Error('Owl audio script anchor missing');
  return `${html.slice(0, anchor.index)}${tag}\n${html.slice(anchor.index)}`;
}

function stripLegacyInlineShipArt(html) {
  return html.replace(/\r?\nglobalThis\.VabesShipArt=Object\.freeze\(\{[\s\S]*?\}\);\r?\n/, '\n');
}

function runConsoleArtBuild() {
  const run = spawnSync(pythonExe, [path.join(root, 'tools/build-home-console-art.py')], { cwd: root, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(run.stderr || run.stdout || 'build-home-console-art failed');
}

export function buildHomeConsoleArtJs() {
  runConsoleArtBuild();
  return fs.readFileSync(path.join(root, 'app/assets', CONSOLE_ASSET_REL), 'utf8');
}

function consoleArtAssetUrl() {
  const manifest = loadHashedAssetManifest(path.join(root, 'app'));
  const pair = Object.entries(manifest.entries || {}).find(([, v]) => v.path === CONSOLE_ASSET_REL);
  if (!pair) throw new Error('manifest missing home-console-art.js');
  return `/assets/${pair[0]}`;
}

function writeConsoleArtAsset() {
  runConsoleArtBuild();
  refreshManifest();
  return consoleArtAssetUrl();
}

function injectConsoleArtScript(html, url) {
  const tag = `${CONSOLE_SCRIPT_MARKER}\n<script src="${url}"></script>`;
  if (html.includes(CONSOLE_SCRIPT_MARKER)) return html.replace(/<!-- VABES_HOME_CONSOLE_ART_ASSET -->[\s\S]*?<\/script>\s*/, `${tag}\n`);
  const markerIdx = html.indexOf(SHIP_SCRIPT_MARKER);
  if (markerIdx < 0) throw new Error('ship art marker missing');
  const closeIdx = html.indexOf('</script>', markerIdx);
  if (closeIdx < 0) throw new Error('ship art script tag incomplete');
  const after = closeIdx + '</script>'.length;
  return `${html.slice(0, after)}\n${tag}\n${html.slice(after)}`;
}

function stripLegacyInlineConsoleArt(html) {
  return html.replace(/\r?\n\s*globalThis\.VabesConsoleArt\s*=\s*Object\.freeze\([\s\S]*?\}\);\r?\n/, '\n');
}

export function buildHomeLunaSceneJs() {
  const legacy = path.join(root, 'app/home-luna-scene-runtime.js');
  const asset = path.join(root, 'app/assets', LUNA_SCENE_ASSET_REL);
  if (fs.existsSync(asset)) return fs.readFileSync(asset, 'utf8');
  if (fs.existsSync(legacy)) return fs.readFileSync(legacy, 'utf8');
  throw new Error('home-luna-scene-runtime missing');
}

function lunaSceneAssetUrl() {
  const manifest = loadHashedAssetManifest(path.join(root, 'app'));
  const pair = Object.entries(manifest.entries || {}).find(([, v]) => v.path === LUNA_SCENE_ASSET_REL);
  if (!pair) throw new Error('manifest missing home-luna-scene-runtime.js');
  return `/assets/${pair[0]}`;
}

function writeLunaSceneAsset() {
  const assetPath = path.join(root, 'app/assets', LUNA_SCENE_ASSET_REL);
  fs.mkdirSync(path.dirname(assetPath), { recursive: true });
  fs.writeFileSync(assetPath, buildHomeLunaSceneJs(), 'utf8');
  refreshManifest();
  return lunaSceneAssetUrl();
}

function injectLunaSceneScript(html, url) {
  const tag = `${LUNA_SCENE_SCRIPT_MARKER}\n<script src="${url}"></script>`;
  if (html.includes(LUNA_SCENE_SCRIPT_MARKER)) return html.replace(/<!-- VABES_HOME_LUNA_SCENE_ASSET -->[\s\S]*?<\/script>\s*/, `${tag}\n`);
  const markerIdx = html.indexOf(CONSOLE_SCRIPT_MARKER);
  if (markerIdx < 0) throw new Error('console art marker missing');
  const closeIdx = html.indexOf('</script>', markerIdx);
  if (closeIdx < 0) throw new Error('console art script tag incomplete');
  const after = closeIdx + '</script>'.length;
  return `${html.slice(0, after)}\n${tag}\n${html.slice(after)}`;
}

const start = '/* VABES_HOME_CONSOLE_START */';
const end = '/* VABES_HOME_CONSOLE_END */';

function buildEmbeddedHomePage(source) {
  const withoutBundle = source.replace(/\/\* VABES_HOME_CONSOLE_START \*\/[\s\S]*?\/\* VABES_HOME_CONSOLE_END \*\/\r?\n?/g, '');
  const pattern = /\/\* Read-only home flow\. The host owns navigation; no network or process actions\. \*\/[\s\S]*?globalThis\.VabesFlowHome = Object\.freeze\(\{derive, mount\}\);\s*\}\)\(\);/g;
  const matches = [...withoutBundle.matchAll(pattern)];
  if (matches.length !== 1) throw new Error('Expected one existing embedded Home implementation');
  const bundle = `${start}\n${sources.slice(0, -1).join('\n')}\n${end}\n`;
  let output = withoutBundle.replace(pattern, () => bundle + sources.at(-1));
  output = stripLegacyInlineShipArt(output);
  output = stripLegacyInlineConsoleArt(output);
  const shipUrl = writeShipArtAsset();
  output = injectShipArtScript(output, shipUrl);
  const consoleUrl = writeConsoleArtAsset();
  output = injectConsoleArtScript(output, consoleUrl);
  const lunaUrl = writeLunaSceneAsset();
  output = injectLunaSceneScript(output, lunaUrl);
  for (const match of output.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type\s*=\s*["']?(?:module|application\/json)\b/i.test(match[1])) continue;
    new vm.Script(match[2], { filename: 'home-embedded.js' });
  }
  new vm.Script(fs.readFileSync(path.join(root, 'app/assets', SHIP_ASSET_REL), 'utf8'), { filename: SHIP_ASSET_REL });
  new vm.Script(fs.readFileSync(path.join(root, 'app/assets', CONSOLE_ASSET_REL), 'utf8'), { filename: CONSOLE_ASSET_REL });
  new vm.Script(fs.readFileSync(path.join(root, 'app/assets', LUNA_SCENE_ASSET_REL), 'utf8'), { filename: LUNA_SCENE_ASSET_REL });
  return output;
}

const isCli = path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url);
if (isCli) {
  const source = fs.readFileSync(target, 'utf8');
  const output = buildEmbeddedHomePage(source);
  const outputArg = process.argv.indexOf('--output');
  if (outputArg >= 0) {
    const destination = path.resolve(root, process.argv[outputArg + 1] || '.tmp/ship-map-qa/index-source.html');
    if (!destination.startsWith(path.join(root, '.tmp') + path.sep)) throw new Error('QA output must stay within project .tmp');
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, output);
    console.log(JSON.stringify({ prepared: destination, liveHTMLChanged: false }));
  } else if (process.argv.includes('--check')) {
    if (output !== source) throw new Error('Embedded console or Home differs from released source');
    console.log('Console and Home match released sources; unrelated modules are preserved.');
  } else {
    const backup = path.join(root, '.tmp/console-integration-qa/index-before-console.html');
    if (!fs.existsSync(backup)) { fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.writeFileSync(backup, source); }
    if (fs.readFileSync(target, 'utf8') !== source) throw new Error('Concurrent index change detected; retry with fresh sources instead of overwriting');
    fs.writeFileSync(target, output);
    console.log(JSON.stringify({ updated: 'app/index.html', modules: sources.length, bytes: Buffer.byteLength(output), serverRestart: false }));
  }
}