// NO-POPUP-4 acceptance (Windows only; safe: nothing it starts has a visible window). Run: node app/lib/no-popup.windows-acceptance.mjs
// A short-lived parent starts PowerShell through hiddenCmd() and exits at once, as the board does on restart.
// The PowerShell grandchild must keep running, and neither it nor a console program it starts may own a console window.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-popup-'));
const result = path.join(dir, 'result.json');
const win = `Add-Type -Namespace P -Name W -MemberDefinition '[DllImport("kernel32.dll")] public static extern System.IntPtr GetConsoleWindow();'`;
fs.writeFileSync(path.join(dir, 'nested.ps1'), `${win}\n[P.W]::GetConsoleWindow().ToInt64()\n`);
fs.writeFileSync(path.join(dir, 'child.ps1'), `param([int]$Parent)\n${win}\nStart-Sleep -Seconds 3\n` +
  `$nested = (& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File '${path.join(dir, 'nested.ps1')}' | Out-String).Trim()\n` +
  `@{ window = [P.W]::GetConsoleWindow().ToInt64(); nested = $nested; parentAlive = [bool](Get-Process -Id $Parent -ErrorAction SilentlyContinue) } | ConvertTo-Json -Compress | Set-Content -LiteralPath '${result}' -Encoding UTF8\n`);
const helper = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'hidden-cmd.mjs')).href;
const line = `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${path.join(dir, 'child.ps1')}" -Parent `;
const parent = spawn(process.execPath, ['--input-type=module', '-e',
  `import { hiddenCmd } from ${JSON.stringify(helper)}; import { spawn } from 'node:child_process'; spawn(...hiddenCmd(${JSON.stringify(line)} + process.pid)).unref(); setTimeout(() => process.exit(0), 500);`],
{ stdio: 'inherit', windowsHide: true });
await new Promise(resolve => parent.on('exit', resolve));
for (let i = 0; i < 40 && !fs.existsSync(result); i++) await new Promise(resolve => setTimeout(resolve, 500));
const r = fs.existsSync(result) ? JSON.parse(fs.readFileSync(result, 'utf8').replace(/^﻿/, '')) : { missing: true };
const pass = r.parentAlive === false && r.window === 0 && r.nested === '0';
console.log(JSON.stringify({ ...r, pass }));
fs.rmSync(dir, { recursive: true, force: true });
process.exit(pass ? 0 : 1);
