import { spawn } from 'node:child_process';

export function badSpawn(userPath) {
  return spawn('cmd.exe', ['/c', userPath], { shell: true, windowsHide: true });
}