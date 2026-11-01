import type { MicInputClass } from '@luna/contracts';

/**
 * Which microphone to open, and what kind of thing it is.
 *
 * Why this module exists. `getUserMedia({audio: true})` does NOT give you the microphone the
 * operating system calls its default — it gives you whatever the browser ranks first, and the
 * browser keeps its own ranking. On the M4 that ranking was
 * `["Микрофон (<the owner's iPhone>)", "Микрофон MacBook Air (Built-in)"]`, so Luna listened
 * to a phone in another room while macOS's own default input was the built-in microphone.
 * Nothing in the app read the device name, so the only visible symptom was silence (M-010,
 * M-016). The whole point here is to stop asking for "the microphone" and start asking for a
 * specific one, by name, with a reason.
 *
 * Classification is by label because the web gives nothing else: `MediaDeviceInfo` is
 * `{deviceId, kind, label, groupId}` — no transport, no "is virtual" flag. That makes the
 * patterns below a heuristic, not a guarantee, and nothing irreversible may depend on them:
 * they decide what we PREFER and what we WARN about, never what the owner is allowed to pick.
 */

/**
 * Label patterns per class, lowercased. One place, so the list can grow without hunting
 * through the code — the spec (docs/tasks/MIC-INPUT-PLAN.md §4) asks for exactly that.
 *
 * Order matters: a label is tested against `continuity`, then `virtual`, then `built-in`.
 * "iPhone Microphone" has to land in `continuity` before anything else looks at it.
 */
export const MIC_LABEL_PATTERNS: Readonly<Record<Exclude<MicInputClass, 'other'>, readonly string[]>> = {
  // macOS Continuity: the mic of an iPhone/iPad standing nearby. Labelled after the device,
  // so the only stable part is the model word.
  continuity: ['iphone', 'ipad', 'continuity'],
  // Conferencing apps and software loopbacks. Each of these installs an input device that is
  // frequently ranked first by the browser and is silent unless that app is driving it.
  virtual: [
    'zoomaudiodevice',
    'zoom audio',
    'microsoft teams audio',
    'teams audio',
    'discord',
    'nvidia broadcast',
    'blackhole',
    'loopback',
    'soundflower',
    'vb-audio',
    'vb-cable',
    'cable input',
    'voicemeeter',
    'obs virtual',
    'elgato virtual',
    'virtual audio',
    'virtual microphone',
  ],
  // The one actually wired into the machine. macOS says "Built-in"/"MacBook"; a Russian macOS
  // says «Встроенный микрофон»; Windows says "Microphone Array" / "Realtek" / "Internal".
  'built-in': [
    'built-in',
    'builtin',
    'macbook',
    'встроен',
    'microphone array',
    'realtek',
    'internal microphone',
    'internal mic',
  ],
} as const;

/** The class of an input, from its label alone. Empty label → `other`: we genuinely do not know. */
export function classifyMicLabel(label: string): MicInputClass {
  const text = label.trim().toLowerCase();
  if (text === '') {
    return 'other';
  }
  if (MIC_LABEL_PATTERNS.continuity.some((pattern) => text.includes(pattern))) {
    return 'continuity';
  }
  if (MIC_LABEL_PATTERNS.virtual.some((pattern) => text.includes(pattern))) {
    return 'virtual';
  }
  if (MIC_LABEL_PATTERNS['built-in'].some((pattern) => text.includes(pattern))) {
    return 'built-in';
  }
  return 'other';
}

export interface MicDevice {
  deviceId: string;
  label: string;
  inputClass: MicInputClass;
}

/** Audio inputs, classified. Labels are empty until the owner has granted the microphone once. */
export function classifyDevices(devices: readonly MediaDeviceInfo[]): MicDevice[] {
  return devices
    .filter((d) => d.kind === 'audioinput')
    // Chrome also lists a synthetic "default" entry that mirrors another device. Keeping it
    // would offer the owner the same microphone twice, and picking it by id would hand the
    // choice back to the browser — which is the bug this module exists to avoid.
    .filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d) => ({ deviceId: d.deviceId, label: d.label, inputClass: classifyMicLabel(d.label) }));
}

/**
 * The input to open, given everything available and what the owner chose before.
 *
 * Order: the owner's choice if it is still there → a built-in input → nothing (let the browser
 * decide, and say so). The middle step is the fix for M-016: without it the browser's own
 * first choice wins, and on a Mac that is the iPhone.
 *
 * `null` is a real answer, not a failure: it means "open the default and report the class you
 * actually got". The caller must not invent a device in that case.
 */
export function pickMicDevice(devices: readonly MicDevice[], preferred: PreferredMic | null): MicDevice | null {
  if (preferred) {
    const sameId = devices.find((d) => d.deviceId === preferred.deviceId);
    if (sameId) {
      return sameId;
    }
    // deviceIds are salted per browser profile and per origin, so they change when the profile
    // is reset while the device stays the same. Matching the stored label rescues the choice
    // instead of silently falling back to something else.
    const sameLabel = devices.find((d) => d.label !== '' && d.label === preferred.label);
    if (sameLabel) {
      return sameLabel;
    }
  }
  return devices.find((d) => d.inputClass === 'built-in') ?? null;
}

export interface PreferredMic {
  deviceId: string;
  label: string;
}

// localStorage, not owner-settings.json: this is a per-machine, per-browser-profile choice —
// the same owner on another machine has different devices and different ids. Settings that
// belong to the owner rather than the machine go through settings.set (see
// docs/tasks/MIC-INPUT-PLAN.md §2; the Settings screen is ЧАТ 1's, not this task's).
const PREFERRED_MIC_KEY = 'luna.mic.preferred';

export type MicStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * localStorage when there is one. There is not always one: the screens are also rendered with
 * renderToStaticMarkup (no DOM at all), and a bare `localStorage` reference would throw
 * ReferenceError there — before any try/catch in the function body could help.
 */
export function defaultMicStorage(): MicStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // private mode can throw on the access itself
  }
}

/** The owner's stored choice, or null. Never throws: storage can be disabled or full. */
export function getPreferredMic(storage: MicStorage | null = defaultMicStorage()): PreferredMic | null {
  if (!storage) {
    return null;
  }
  let raw: string | null;
  try {
    raw = storage.getItem(PREFERRED_MIC_KEY);
  } catch {
    return null; // Safari in private mode throws on access, not on write
  }
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const { deviceId, label } = parsed as Partial<PreferredMic>;
    return typeof deviceId === 'string' && typeof label === 'string' ? { deviceId, label } : null;
  } catch {
    return null; // someone else's value under our key, or a truncated write
  }
}

/** Stores the owner's choice. `null` clears it, meaning "decide for me again". */
export function setPreferredMic(choice: PreferredMic | null, storage: MicStorage | null = defaultMicStorage()): void {
  if (!storage) {
    return;
  }
  try {
    if (choice === null) {
      storage.removeItem(PREFERRED_MIC_KEY);
      return;
    }
    storage.setItem(PREFERRED_MIC_KEY, JSON.stringify({ deviceId: choice.deviceId, label: choice.label }));
  } catch {
    // A choice we could not store still applies to this session — the caller already has it.
  }
}

/**
 * Audio inputs with real labels, asking for the microphone once if that is what it takes.
 *
 * Browsers hide device labels until a page has been granted the microphone at least once, so
 * a device list fetched too early is a list of blanks. When that happens this opens a stream
 * purely to lift the veil and stops it immediately — it captures nothing and keeps nothing.
 *
 * It lives here and NOT in micStream.startMicStream on purpose: that function must stay the
 * single place that captures voice (see its own header), and one of its tests pins the number
 * of getUserMedia calls it makes at exactly one.
 */
export async function listMicDevices(
  media: Pick<MediaDevices, 'enumerateDevices' | 'getUserMedia'> = navigator.mediaDevices,
): Promise<MicDevice[]> {
  const first = classifyDevices(await media.enumerateDevices());
  const haveLabels = first.some((d) => d.label !== '');
  if (haveLabels || first.length === 0) {
    return first;
  }
  const stream = await media.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) {
    track.stop();
  }
  return classifyDevices(await media.enumerateDevices());
}
