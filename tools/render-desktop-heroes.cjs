const fs = require('node:fs/promises');
const path = require('node:path');
const { firefox } = require(process.env.VABES_PLAYWRIGHT_MODULE || 'playwright');
const sharp = require(process.env.VABES_SHARP_MODULE || 'sharp');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFile(path.join(root, name), 'utf8');
const frameSize = 160;
const gestureFrames = 15;
const signatures = {
  '01-vabes': 'gentle-mentor', '02-bid': 'ship-repair', '03-ada': 'working-build',
  '04-ori': 'ship-route', '05-evi': 'ship-shield', '06-sofa': 'prop-paperplane',
  '07-pip': 'twins-spar', '08-patch': 'catch', '09-adam': 'ship-tablet'
};

async function main() {
  const output = path.join(root, 'widget', 'heroes');
  const registry = JSON.parse(await read('brand/agents/team-registry-v01.json'));
  const browser = await firefox.launch({ executablePath: process.env.VABES_FIREFOX });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 480 } });
    await page.route('**/*', route => route.abort());
    await page.setContent('<vabes-owl id="brandOwl" lang="en" size="320" motion="off" sound="off" grounded></vabes-owl>');
    await page.addScriptTag({ content: 'globalThis.VabesOwlArt=' + JSON.stringify(await read('widget/owl-avatar.svg')) });
    for (const source of ['widget/vabes-owl.js', 'app/mascot/theme-art.js', 'app/mascot/theme-motion.js', 'app/mascot/team-art.js', 'app/mascot/preview-team.js']) {
      await page.addScriptTag({ content: await read(source) });
    }
    await fs.mkdir(output, { recursive: true });
    for (const hero of registry.characters) {
      const frames = await page.evaluate(({ hero, signature, count }) => {
        const lab = globalThis.VabesPreviewTeam;
        const owl = document.getElementById('brandOwl');
        if (!lab?.selectHero(hero.id)) throw Error('Missing approved rig: ' + hero.id);
        const a = lab.adapter;
        a.configure({ demo: true, ambient: false, character: 'balanced' });
        const svg = a.renderer?.svg || owl.svg;
        const snapshot = () => {
          const copy = svg.cloneNode(true);
          copy.removeAttribute('style');
          copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          return new XMLSerializer().serializeToString(copy);
        };
        const dt = 1 / 60;
        const images = [];
        let time = 10;
        const draw = (frames, moving = true) => {
          for (let i = 0; i < frames; i++) { time += dt; owl.draw(time, dt, moving); }
        };
        owl.mood = 'calm'; a.stop(); draw(25, false); images.push(snapshot());
        owl.mood = 'resting'; draw(25, false); images.push(snapshot());
        owl.mood = 'calm';
        const scene = globalThis.VabesMascotMotion.scenes.find(s => s.id === signature);
        if (!scene || !a.play(signature, { once: true })) throw Error('Missing signature ' + signature);
        const end = Math.round(scene.duration * 60);
        let advanced = 0;
        for (let n = 0; n < count; n++) {
          const next = Math.round(n / (count - 1) * end);
          draw(next - advanced); advanced = next;
          images.push(snapshot());
        }
        return images;
      }, { hero, signature: signatures[hero.id], count: gestureFrames });
      const layers = await Promise.all(frames.map(async (svg, i) => ({
        input: await sharp(Buffer.from(svg)).resize(frameSize, frameSize).png().toBuffer(),
        top: 0, left: i * frameSize
      })));
      await sharp({ create: { width: frameSize * frames.length, height: frameSize, channels: 4, background: '#00000000' } })
        .composite(layers).png().toFile(path.join(output, hero.id + '.png'));
      console.log(hero.id, frames.length);
    }
    await fs.writeFile(path.join(output, 'roster.json'), JSON.stringify(registry.characters.map(({ id, nameEn, logoOrder }) => ({ id, name: nameEn, order: logoOrder }))));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
