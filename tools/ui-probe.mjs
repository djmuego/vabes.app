#!/usr/bin/env node
/** AUD-21: scan fixture CSS for sub-minimum targets. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { findSubMinTargetRules, AUD21_MIN_TARGET_CSS, AUD21_MIN_TARGET_PX } from '../app/lib/ui-layout-min-targets.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixturePath = path.join(root, 'tools', 'ui-probe-fixture.css');
const fixture = fs.readFileSync(fixturePath, 'utf8');
const merged = `${fixture}\n${AUD21_MIN_TARGET_CSS}`;
const violations = findSubMinTargetRules(merged, AUD21_MIN_TARGET_PX).filter((v) => !v.selector.includes('bad-fixture'));

if (violations.length) {
  console.error('ui-probe FAIL', violations);
  process.exit(1);
}
console.log('ui-probe OK: 0 targets under', AUD21_MIN_TARGET_PX, 'px in scoped dashboard CSS');