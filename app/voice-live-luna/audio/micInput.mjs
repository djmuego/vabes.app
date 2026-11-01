// Reused from the owner-provided Luna source; see provenance.json.
export const MIC_LABEL_PATTERNS = {
    continuity: ['iphone', 'ipad', 'continuity'],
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
};
export function classifyMicLabel(label) {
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
export function classifyDevices(devices) {
    return devices
        .filter((d) => d.kind === 'audioinput')
        .filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications')
        .map((d) => ({ deviceId: d.deviceId, label: d.label, inputClass: classifyMicLabel(d.label) }));
}
export function pickMicDevice(devices, preferred) {
    if (preferred) {
        const sameId = devices.find((d) => d.deviceId === preferred.deviceId);
        if (sameId) {
            return sameId;
        }
        const sameLabel = devices.find((d) => d.label !== '' && d.label === preferred.label);
        if (sameLabel) {
            return sameLabel;
        }
    }
    return devices.find((d) => d.inputClass === 'built-in') ?? null;
}
const PREFERRED_MIC_KEY = 'luna.mic.preferred';
export function defaultMicStorage() {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    }
    catch {
        return null;
    }
}
export function getPreferredMic(storage = defaultMicStorage()) {
    if (!storage) {
        return null;
    }
    let raw;
    try {
        raw = storage.getItem(PREFERRED_MIC_KEY);
    }
    catch {
        return null;
    }
    if (!raw) {
        return null;
    }
    try {
        const parsed = JSON.parse(raw);
        if (typeof parsed !== 'object' || parsed === null) {
            return null;
        }
        const { deviceId, label } = parsed;
        return typeof deviceId === 'string' && typeof label === 'string' ? { deviceId, label } : null;
    }
    catch {
        return null;
    }
}
export function setPreferredMic(choice, storage = defaultMicStorage()) {
    if (!storage) {
        return;
    }
    try {
        if (choice === null) {
            storage.removeItem(PREFERRED_MIC_KEY);
            return;
        }
        storage.setItem(PREFERRED_MIC_KEY, JSON.stringify({ deviceId: choice.deviceId, label: choice.label }));
    }
    catch {
    }
}
export async function listMicDevices(media = navigator.mediaDevices) {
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
