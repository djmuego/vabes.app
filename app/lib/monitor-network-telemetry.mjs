import { execFile as nodeExecFile } from 'node:child_process';

const SIGNAL_LINE = /^\s*(?:Signal|Сигнал)\s*:\s*(\d{1,3})\s*%\s*$/im;

export function parseWifiSignal(output) {
  if (!output) return null;
  const readings = typeof output === 'string'
    ? [output]
    : [new TextDecoder('utf-8').decode(output), new TextDecoder('ibm866').decode(output)];
  for (const text of readings) {
    const match = text.match(SIGNAL_LINE);
    if (!match) continue;
    const value = Number(match[1]);
    if (value > 0 && value <= 100) return value;
  }
  return null;
}

export function createWifiSignalTelemetry({ execFile = nodeExecFile, platform = process.platform, intervalMs = 30000 } = {}) {
  let signalPercent = null;
  let pending = false;
  let timer = null;
  const refresh = () => {
    if (platform !== 'win32' || pending) return;
    pending = true;
    try {
      execFile('netsh.exe', ['wlan', 'show', 'interfaces'], { windowsHide: true, timeout: 3000, maxBuffer: 32768, encoding: 'buffer' }, (error, stdout) => {
        pending = false;
        signalPercent = error ? null : parseWifiSignal(stdout);
      });
    } catch {
      pending = false;
      signalPercent = null;
    }
  };
  return {
    start() {
      if (platform !== 'win32' || timer) return;
      refresh();
      timer = setInterval(refresh, intervalMs);
      timer.unref?.();
    },
    refresh,
    snapshot() { return signalPercent === null ? null : { signalPercent }; },
    stop() { if (timer) clearInterval(timer); timer = null; },
  };
}
