// Reused from the owner-provided Luna source; see provenance.json.
export function computeRms(samples) {
    if (samples.length === 0) {
        return 0;
    }
    let sumOfSquares = 0;
    for (let i = 0; i < samples.length; i++) {
        sumOfSquares += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumOfSquares / samples.length);
    return Math.min(1, rms);
}
export function readRmsLevel(analyser, scratch) {
    analyser.getFloatTimeDomainData(scratch);
    return computeRms(scratch);
}
export function computeRmsInt16(samples) {
    if (samples.length === 0) {
        return 0;
    }
    let sumOfSquares = 0;
    for (let i = 0; i < samples.length; i++) {
        const normalized = samples[i] / 32768;
        sumOfSquares += normalized * normalized;
    }
    return Math.min(1, Math.sqrt(sumOfSquares / samples.length));
}
