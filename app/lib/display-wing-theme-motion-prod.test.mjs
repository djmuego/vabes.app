import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const themeMotionPath = path.join(root, 'app/mascot/theme-motion.js');
const deliveryPath = path.join(root, 'app/mascot-delivery.mjs');

test('theme-motion attach wires VabesDisplayWingBind on hologram renderer', () => {
  const src = fs.readFileSync(themeMotionPath, 'utf8');
  assert.match(src, /VabesDisplayWingBind/);
  assert.match(src, /attachDisplayWingProductionBinding/);
  assert.match(src, /detachDisplayWing/);
});

test('mascot delivery serves display-wing-bind before theme-motion scripts', () => {
  const src = fs.readFileSync(deliveryPath, 'utf8');
  assert.match(src, /display-wing-bind\.js/);
  const scripts = src.match(/SCRIPT_NAMES\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(scripts);
  const block = scripts[1];
  const bindIdx = block.indexOf('display-wing-bind.js');
  const motionIdx = block.indexOf('theme-motion.js');
  assert.ok(bindIdx >= 0 && motionIdx >= 0 && bindIdx < motionIdx);
});
