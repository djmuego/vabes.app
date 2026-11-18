import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWindowsDeviceIdentityDeps } from './device-identity-windows.mjs';
import { createDeviceIdentity } from './device-identity.mjs';

test('createWindowsDeviceIdentityDeps uses injected powershell and round-trips install salt', async () => {
  const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-win-deps-'));
  const execLog = [];
  const saltVault = new Map();

  async function fakeExec(file, args) {
    execLog.push({ file, args: [...args] });
    if (file === 'powershell.exe' && args.includes('-Command')) {
      const cmd = args[args.indexOf('-Command') + 1];
      if (cmd.includes('MachineGuid')) return { stdout: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\n' };
      if (cmd.includes('Win32_DiskDrive')) return { stdout: 'disk-serial-1\n' };
    }
    if (file === 'powershell.exe' && args.includes('-File')) {
      const fileIdx = args.indexOf('-File');
      const action = args[fileIdx + 2];
      const saltPath = args[fileIdx + 3];
      if (action === 'protect') {
        const b64 = args[fileIdx + 4];
        saltVault.set(saltPath, b64);
        fs.mkdirSync(path.dirname(saltPath), { recursive: true });
        fs.writeFileSync(saltPath, 'vault', 'utf8');
        return { stdout: '' };
      }
      if (action === 'unprotect') {
        return { stdout: `${saltVault.get(saltPath) || ''}\n` };
      }
    }
    throw new Error(`unexpected exec ${file} ${args.join(' ')}`);
  }

  const deps = createWindowsDeviceIdentityDeps({ keyDir, execFile: fakeExec });
  assert.equal(await deps.readMachineGuid(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  assert.equal(await deps.readDiskSerial(), 'disk-serial-1');
  const salt1 = await deps.readOrCreateInstallSalt();
  const salt2 = await deps.readOrCreateInstallSalt();
  assert.equal(salt1, salt2);
  assert.ok(salt1.length > 8);
  assert.ok(execLog.some((e) => e.args.includes('-Command')));
  assert.ok(execLog.some((e) => e.args.includes('-File')));

  const id = createDeviceIdentity({ platform: 'win32', keyDir, ...deps });
  const script = id.getDpapiHelperScript();
  assert.match(script, /Add-Type -AssemblyName System\.Security/);

  fs.rmSync(keyDir, { recursive: true, force: true });
});