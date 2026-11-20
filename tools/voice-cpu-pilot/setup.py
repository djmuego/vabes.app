"""Explicit online setup. Never imported by the runtime."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.request
import venv


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--accept-downloads-and-licenses", action="store_true")
    args = parser.parse_args()
    if not args.accept_downloads_and_licenses:
        parser.error("Read README.md and upstream-lock.json, then explicitly accept setup.")
    source = Path(__file__).resolve().parent
    root = args.root.resolve()
    repo = source.parents[1]
    if root == repo or repo in root.parents or any((p / '.git').exists() for p in [root, *root.parents]):
        parser.error("Setup directory must be outside every Git checkout.")
    if sys.platform != "win32" or sys.version_info[:2] != (3, 12):
        parser.error("This reviewed dependency lock targets Windows x64 / Python 3.12.")
    root.mkdir(parents=True, exist_ok=True)
    lock = json.loads((source / "upstream-lock.json").read_text("utf-8"))
    venv_dir = root / "venv"
    if not (venv_dir / "Scripts/python.exe").exists():
        venv.create(venv_dir, with_pip=True)
    python = venv_dir / "Scripts/python.exe"
    subprocess.run([str(python), "-m", "pip", "install", "--disable-pip-version-check",
                    "--require-hashes", "--only-binary=:all:", "-r", str(source / "requirements.lock.txt")], check=True)
    for name, suffix in [("model", ""), ("config", ".json")]:
        target = root / (lock["voice"] + ".onnx" + suffix)
        expected = lock[name]["sha256"]
        if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == expected:
            continue
        temporary = target.with_name(target.name + ".download")
        with urllib.request.urlopen(lock[name]["url"], timeout=60) as response, temporary.open("wb") as output:
            while chunk := response.read(1024 * 1024):
                output.write(chunk)
        if hashlib.sha256(temporary.read_bytes()).hexdigest() != expected:
            temporary.unlink()
            raise ValueError("Upstream checksum mismatch")
        temporary.replace(target)
    print("Setup complete; inference needs only local files. See README.md for launch commands.")


if __name__ == "__main__":
    main()
