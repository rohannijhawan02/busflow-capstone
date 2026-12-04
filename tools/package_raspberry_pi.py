"""Build the Raspberry Pi Trixie ARM64 deployment ZIP from local artifacts."""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DEPLOY = ROOT / "deploy" / "raspberry_pi"
FOLDER = "bus-counter-raspberry-pi"
RUNTIME_MODULES = (
    "__init__", "cache", "capture", "cli", "config", "counting", "density",
    "density_training", "fusion", "models", "pipeline", "preprocess", "schemas",
    "telemetry", "tracking", "visualization",
)


def add_file(archive: ZipFile, source: Path, name: str, data: bytes) -> None:
    info = ZipInfo(f"{FOLDER}/{name}")
    info.create_system = 3
    info.external_attr = (0o100755 if name.endswith(".sh") else 0o100644) << 16
    info.compress_type = ZIP_STORED if source.suffix == ".whl" else ZIP_DEFLATED
    archive.writestr(info, data)


def build(wheelhouse: Path, output: Path) -> None:
    assets = {f"bus_counter/{name}.py": ROOT / "bus_counter" / f"{name}.py" for name in RUNTIME_MODULES}
    deploy_files = ("README.md", "TRAINING_AND_VALIDATION.md", "setup.sh", "run.sh",
                    "smoke_check.py", "ULTRALYTICS-LICENSE.txt")
    assets.update({name: DEPLOY / name for name in deploy_files})
    assets["configs/raspberry_pi.toml"] = ROOT / "configs" / "raspberry_pi.toml"
    model = ROOT / "models" / "head_detector_candidate_v6.onnx"
    assets["models/head_detector_v6.onnx"] = model
    requirements = []
    for requirement in (DEPLOY / "requirements.in").read_text(encoding="utf-8").splitlines():
        package, version = requirement.split("==")
        prefix = f"{package.replace('-', '_')}-{version}-"
        matches = [wheel for wheel in wheelhouse.glob(f"{prefix}*.whl")
                   if wheel.name.endswith("-none-any.whl") or "aarch64" in wheel.name]
        if len(matches) != 1:
            raise ValueError(f"Expected one ARM64-compatible wheel for {requirement} in {wheelhouse}")
        wheel = matches[0]
        assets[f"wheels/{wheel.name}"] = wheel
        with wheel.open("rb") as stream:
            requirements.append(f"{requirement} --hash=sha256:{hashlib.file_digest(stream, 'sha256').hexdigest()}")

    for source in assets.values():
        if not source.is_file() or not source.stat().st_size:
            raise FileNotFoundError(f"Missing or empty deployment asset: {source}")

    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".tmp.zip")
    manifest = []
    try:
        with ZipFile(temporary, "w", compression=ZIP_DEFLATED) as archive:
            for name, source in sorted(assets.items()):
                data = source.read_bytes()
                if source.suffix == ".sh":
                    data = data.replace(b"\r\n", b"\n")
                add_file(archive, source, name, data)
                manifest.append(f"{hashlib.sha256(data).hexdigest()}  {name}")
            lock = ("\n".join(requirements) + "\n").encode()
            archive.writestr(f"{FOLDER}/requirements.txt", lock)
            manifest.append(f"{hashlib.sha256(lock).hexdigest()}  requirements.txt")
            archive.writestr(f"{FOLDER}/SHA256SUMS", "\n".join(manifest) + "\n")
        with ZipFile(temporary) as archive:
            if broken := archive.testzip():
                raise ValueError(f"Bad ZIP entry: {broken}")
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"{output.resolve()} ({output.stat().st_size / 1024**2:.1f} MiB)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wheelhouse", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / f"{FOLDER}.zip")
    arguments = parser.parse_args()
    build(arguments.wheelhouse, arguments.output)
