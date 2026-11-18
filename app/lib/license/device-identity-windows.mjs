import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { createDeviceIdentity } from './device-identity.mjs';

const execFileAsync = promisify(execFile);

/**
 * @param {{ keyDir: string, execFile?: typeof execFileAsync }} opts
 */
export function createWindowsDeviceIdentityDeps({ keyDir, execFile: run = execFileAsync }) {
  const saltPath = path.join(keyDir, 'install-salt.dpapi');

  async function runPs(command) {
    const { stdout } = await run('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
      '-ExecutionPolicy', 'Bypass', '-Command', command,
    ], { windowsHide: true, maxBuffer: 1024 * 1024 });
    return String(stdout || '').trim();
  }

  async function runDpapi(cmd) {
    fs.mkdirSync(keyDir, { recursive: true });
    const scriptPath = path.join(keyDir, 'dpapi-helper.ps1');
    const script = createDeviceIdentity({ keyDir }).getDpapiHelperScript();
    if (!fs.existsSync(scriptPath)) fs.writeFileSync(scriptPath, script, 'utf8');
    const args = [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
      '-ExecutionPolicy', 'Bypass', '-File', scriptPath, cmd.action, cmd.path,
    ];
    if (cmd.payloadB64) args.push(cmd.payloadB64);
    const { stdout } = await run('powershell.exe', args, { windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    const text = String(stdout || '').trim();
    return text || undefined;
  }

  return {
    readMachineGuid: () => runPs("(Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Cryptography' -Name MachineGuid).MachineGuid"),
    readDiskSerial: async () => {
      const serial = await runPs(
        "$d=Get-CimInstance Win32_DiskDrive|Select-Object -First 1 -ExpandProperty SerialNumber; if($d){$d.Trim()}else{''}",
      );
      return serial || 'unknown-disk';
    },
    readOrCreateInstallSalt: async () => {
      fs.mkdirSync(keyDir, { recursive: true });
      if (fs.existsSync(saltPath)) {
        const b64 = await runDpapi({ action: 'unprotect', path: saltPath });
        return Buffer.from(String(b64), 'base64').toString('utf8');
      }
      const salt = crypto.randomBytes(24).toString('base64url');
      await runDpapi({
        action: 'protect',
        path: saltPath,
        payloadB64: Buffer.from(salt, 'utf8').toString('base64'),
      });
      return salt;
    },
    runDpapi,
  };
}