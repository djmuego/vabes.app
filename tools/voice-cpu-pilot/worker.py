"""Resident CPU-only stock Russian voice. stdin/stdout protocol; no runtime setup."""
import base64
import hashlib
import io
import json
import logging
import os
from pathlib import Path
import sys
import time
import wave

# Python networking and subprocesses are forbidden for the entire inference lifetime.
# This is defense in depth, not an OS sandbox for native libraries.
def offline(event, args):
    if (event.startswith("socket.") and event != "socket.gethostname") or event in ("subprocess.Popen", "os.system"):
        raise RuntimeError("local-network-disabled")


sys.addaudithook(offline)
os.environ["CUDA_VISIBLE_DEVICES"] = ""
logging.disable(logging.CRITICAL)
sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")


def emit(value):
    print(json.dumps(value, ensure_ascii=True), flush=True)


def load_voice(model):
    import onnxruntime as ort
    from piper import PiperVoice
    from piper.config import PiperConfig
    lock = json.loads(Path(__file__).with_name("upstream-lock.json").read_text("utf-8"))
    for suffix, entry in [("", "model"), (".json", "config")]:
        if hashlib.sha256(Path(str(model) + suffix).read_bytes()).hexdigest() != lock[entry]["sha256"]:
            raise ValueError("local-model-mismatch")
    config = PiperConfig.from_dict(json.loads(Path(str(model) + ".json").read_text("utf-8")))
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    opts.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    ort.disable_telemetry_events()
    session = ort.InferenceSession(str(model), sess_options=opts, providers=["CPUExecutionProvider"])
    if session.get_providers() != ["CPUExecutionProvider"]:
        raise RuntimeError("local-cpu-required")
    return PiperVoice(session=session, config=config)


def main():
    started = time.perf_counter()
    try:
        voice = load_voice(Path(sys.argv[1]))
    except Exception:
        emit({"type": "error", "code": "local-unavailable"})
        return 1
    emit({"type": "ready", "loadMs": round((time.perf_counter() - started) * 1000, 2),
          "providers": voice.session.get_providers(), "threads": 2})
    while True:
        line = sys.stdin.readline(8193)
        if not line:
            return 0
        try:
            if len(line) > 8192:
                return 1
            request = json.loads(line)
            text = request["text"]
            if not isinstance(text, str) or not text.strip() or len(text) > 420:
                raise ValueError("invalid-text")
            output = io.BytesIO()
            started = time.perf_counter()
            with wave.open(output, "wb") as wav:
                voice.synthesize_wav(text, wav)
            audio = output.getvalue()
            if len(audio) > 8 * 1024 * 1024 or len(audio) <= 44:
                raise ValueError("invalid-audio")
            emit({"type": "audio", "id": request["id"], "wav": base64.b64encode(audio).decode("ascii"),
                  "synthesisMs": round((time.perf_counter() - started) * 1000, 2)})
        except Exception:
            emit({"type": "error", "code": "local-synthesis-failed"})


if __name__ == "__main__":
    raise SystemExit(main())
