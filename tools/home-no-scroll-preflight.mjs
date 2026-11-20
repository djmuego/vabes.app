import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const selected = {
  manifest: 'c2c4a9a210352670c857d1f16c60e8680c27ddbec8654fc8da24ee00d49171fb',
  html: 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad',
  navigation: '134ba890f4d6f95bbb95b2d46080f173284f5ae0',
};

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sha256 = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const supplied = value => typeof value === 'string' && value.trim().length > 0;

function matchesNavigation(html) {
  return [
    /<a\b[^>]*\bid="brandHome"[^>]*\bhref="#project"/,
    /<button\b[^>]*\bid="navHome"[^>]*\bdata-nav-aliases="home,project"/,
    /if\(s==='home'\|\|s==='hub'\)return 'project'/,
    /function goDashboardHome\(\)\{restoreProjectFocusFromStore\(\);setSec\('project'\);\}/,
    /<button\b[^>]*\bid="navHub"[^>]*\bdata-hub-link\b/,
    /function openHubGalaxy\(\)\{location\.assign\('\/galaxy\/'\);\}/,
  ].every(check => check.test(html));
}

function isDisposableOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) &&
      Boolean(url.port) && url.port !== '7090' && value === url.origin;
  } catch {
    return false;
  }
}

async function main() {
  const [manifestPath, handoffPath] = process.argv.slice(2);
  if (!manifestPath) throw new Error('Usage: node tools/home-no-scroll-preflight.mjs <selected-build.json> [handoff.json]');

  const manifestBytes = await readFile(manifestPath);
  const manifest = JSON.parse(manifestBytes);
  const htmlEntry = manifest.files?.find(file => file.path === 'payload/app/index.html');
  const html = await readFile(resolve(dirname(manifestPath), 'payload/app/index.html'));
  if (hash(manifestBytes) !== selected.manifest || manifest.html !== selected.html ||
      htmlEntry?.sha256 !== selected.html || hash(html) !== selected.html ||
      manifest.navigationRevision !== selected.navigation) {
    throw new Error('Selected project manifest, HTML or navigation revision differs from approved evidence.');
  }
  if (!matchesNavigation(html.toString('utf8'))) throw new Error('Selected Home/Projects route evidence differs.');

  const handoff = handoffPath ? JSON.parse(await readFile(handoffPath, 'utf8')) : {};
  const producer = handoff.hubProducer ?? {};
  const install = handoff.installOwner ?? {};
  const missing = [];
  if (!sha256(producer.hubSha256) || producer.route !== '/galaxy/' || !supplied(producer.approvalRef)) {
    missing.push('Hub producer: approved /galaxy/ payload hash and approval reference');
  }
  if (!sha256(producer.crewManifestSha256) || !supplied(producer.crewFamily) ||
      !sha256(producer.hubSha256) || producer.crewHubSha256 !== producer.hubSha256) {
    missing.push('Hub producer: approved crew manifest hash/family bound to that Hub hash');
  }
  if (!sha256(install.platformManifestSha256) || install.selectedManifestSha256 !== selected.manifest ||
      !sha256(producer.hubSha256) || install.hubSha256 !== producer.hubSha256 ||
      !supplied(install.compositionRef) || !supplied(install.approvalRef)) {
    missing.push('Install owner: approved full platform composition binding the selected shell and Hub payload');
  }
  if (!isDisposableOrigin(install.origin) || !supplied(install.buildIdentityRef) ||
      !supplied(install.syntheticFixtureRef)) {
    missing.push('Install owner: approved disposable loopback origin, build identity and synthetic fixture');
  }

  console.log(JSON.stringify({
    projectEvidence: 'PASS',
    homeRoute: '#project',
    legacyAlias: '#home',
    explicitHubRoute: '/galaxy/',
    handoff: missing.length ? 'MISSING_INPUTS' : 'DECLARATIONS_PRESENT',
    browserAcceptance: 'NOT_RUN',
    missing,
  }, null, 2));

  if (missing.length) process.exitCode = 2;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
