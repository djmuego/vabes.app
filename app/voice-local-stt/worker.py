"""Offline PCM16 recognition worker for Vabes Chats.

Protocol: newline-delimited JSON on stdin/stdout. The parent process owns the
microphone and passes 16 kHz mono PCM16 frames; this process never opens a mic,
network connection, project file, or provider account.
"""

import argparse
import base64
import binascii
import json
import sys
from pathlib import Path

MAX_LINE_BYTES = 180_000
MAX_PCM_BYTES = 64_000


def emit(kind: str, **fields: object) -> None:
    sys.stdout.write(json.dumps({"type": kind, **fields}, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    args = parser.parse_args()
    model_path = Path(args.model)
    if not model_path.is_dir() or not (model_path / "am" / "final.mdl").is_file():
        emit("error", code="model-missing")
        return 2
    try:
        import vosk

        model = vosk.Model(str(model_path))
        recognizer = vosk.KaldiRecognizer(model, 16000)
        recognizer.SetWords(True)
    except ImportError:
        emit("error", code="vosk-unavailable")
        return 2
    except Exception:
        emit("error", code="model-load-failed")
        return 2

    emit("ready", sampleRate=16000, format="pcm16le", channels=1)
    while True:
        line = sys.stdin.buffer.readline(MAX_LINE_BYTES + 1)
        if not line:
            return 0
        if len(line) > MAX_LINE_BYTES:
            emit("error", code="frame-too-large")
            return 2
        try:
            message = json.loads(line)
        except (UnicodeDecodeError, json.JSONDecodeError):
            emit("error", code="invalid-message")
            continue
        operation = message.get("op") if isinstance(message, dict) else None
        if operation == "stop":
            return 0
        if operation == "end":
            result = json.loads(recognizer.FinalResult())
            emit("final", text=str(result.get("text") or "").strip())
            return 0
        if operation != "chunk" or not isinstance(message.get("pcm"), str):
            emit("error", code="invalid-operation")
            continue
        try:
            pcm = base64.b64decode(message["pcm"], validate=True)
        except (ValueError, binascii.Error):
            emit("error", code="invalid-pcm")
            continue
        if not pcm or len(pcm) > MAX_PCM_BYTES or len(pcm) % 2:
            emit("error", code="invalid-pcm-size")
            continue
        if recognizer.AcceptWaveform(pcm):
            result = json.loads(recognizer.Result())
            emit("final", text=str(result.get("text") or "").strip())
        else:
            result = json.loads(recognizer.PartialResult())
            emit("partial", text=str(result.get("partial") or "").strip())


if __name__ == "__main__":
    raise SystemExit(main())
