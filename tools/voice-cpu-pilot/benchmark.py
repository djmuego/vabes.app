"""Explicit real-model benchmark. Writes synthetic audio outside Git only."""
import argparse
import base64
import io
import json
from pathlib import Path
import statistics
import subprocess
import sys
import threading
import time
import wave
import psutil

PASSAGES = [
    "Сегодня спокойный день. Мы проверяем, как звучит русский текст.",
    "Встреча начнётся в 14:30, а в списке осталось 12 задач. После короткой паузы можно продолжить работу.",
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    output = args.output.resolve()
    if any((p / '.git').exists() for p in [output, *output.parents]):
        parser.error("Output must be outside Git checkouts")
    output.mkdir(parents=True, exist_ok=True)
    worker = Path(__file__).with_name("worker.py")
    started = time.perf_counter()
    process = subprocess.Popen([sys.executable, "-I", "-u", str(worker), str(args.model)],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               text=True, encoding="utf-8", creationflags=subprocess.CREATE_NO_WINDOW)
    observed = psutil.Process(process.pid)
    def processes():
        return [observed, *observed.children(recursive=True)]
    def cpu_total():
        return sum(p.cpu_times().user + p.cpu_times().system for p in processes())
    peak = [0]
    stopped = threading.Event()
    def sample():
        while not stopped.wait(0.02):
            try:
                peak[0] = max(peak[0], sum(p.memory_info().rss for p in processes()))
            except psutil.Error:
                break
    sampler = threading.Thread(target=sample, daemon=True)
    sampler.start()
    watchdog = threading.Timer(90, process.kill)
    watchdog.start()
    try:
        ready = json.loads(process.stdout.readline())
        if ready.get("type") != "ready":
            raise RuntimeError("Model failed to become ready")
        cold = (time.perf_counter() - started) * 1000
        rows = []
        for index in range(12):
            text = PASSAGES[index % 2]
            cpu_before = cpu_total()
            started = time.perf_counter()
            process.stdin.write(json.dumps({"id": index, "text": text}, ensure_ascii=False) + "\n")
            process.stdin.flush()
            result = json.loads(process.stdout.readline())
            elapsed = (time.perf_counter() - started) * 1000
            data = base64.b64decode(result["wav"])
            with wave.open(io.BytesIO(data), "rb") as wav:
                duration = wav.getnframes() / wav.getframerate()
            cpu_ms = (cpu_total() - cpu_before) * 1000
            rows.append({"passage": index % 2, "firstAudioMs": round(elapsed, 2), "audioSeconds": round(duration, 3),
                         "cpuMs": round(cpu_ms, 2), "rtf": round(elapsed / 1000 / duration, 4)})
            if index < 2:
                (output / f"denis-{index + 1}.wav").write_bytes(data)
        # Cancel actual long synthesis by terminating only this benchmark's child.
        process.stdin.write(json.dumps({"id": 99, "text": (PASSAGES[1] + " ") * 4}, ensure_ascii=False) + "\n")
        process.stdin.flush()
        time.sleep(0.05)
        cancel_at = time.perf_counter()
        children = observed.children(recursive=True)
        process.kill()
        process.wait(timeout=5)
        _, alive = psutil.wait_procs(children, timeout=5)
        if alive:
            for child in alive:
                child.kill()
            raise RuntimeError("Launcher did not terminate its worker; cancellation failed")
        cancel_ms = (time.perf_counter() - cancel_at) * 1000
        report = {"engine": "piper-tts 1.8.0", "voice": "ru_RU-denis-medium", "providers": ready["providers"],
                  "threads": ready["threads"], "coldReadyMs": round(cold, 2), "workerLoadMs": ready["loadMs"],
                  "runs": rows, "medianWarmFirstAudioMs": round(statistics.median(r["firstAudioMs"] for r in rows[2:]), 2),
                  "sampledPeakTreeRssMiB": round(peak[0] / 1024 / 1024, 2), "cancelProcessTreeExitMs": round(cancel_ms, 2),
                  "workerChildrenAfterCancel": len(alive),
                  "offline": "Python socket/process audit deny active before importing ONNX/Piper; native OS network isolation not claimed",
                  "measurementBoundary": "WAV returned over stdio, before browser decoding/audio device; full bounded chunk, not streaming PCM",
                  "passages": PASSAGES}
        (output / "measurements.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", "utf-8")
        print(json.dumps({k:v for k,v in report.items() if k not in ['runs','passages']}, ensure_ascii=True))
    finally:
        watchdog.cancel(); stopped.set()
        if process.poll() is None:
            process.kill(); process.wait(timeout=5)


if __name__ == "__main__":
    main()
