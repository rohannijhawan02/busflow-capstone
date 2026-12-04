from __future__ import annotations

from pathlib import Path

try:
    import tomllib
except ModuleNotFoundError:  # pragma: no cover
    import tomli as tomllib  # type: ignore


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "configs" / "datasets.toml"


def main() -> int:
    with MANIFEST.open("rb") as fh:
        manifest = tomllib.load(fh)

    missing = []
    present = []
    for dataset in manifest["datasets"]:
        path = ROOT / dataset["path"]
        record = (dataset["key"], dataset["module"], path)
        if path.exists() and any(path.iterdir()):
            present.append(record)
        else:
            missing.append(record)

    print("Dataset verification")
    print("====================")
    for key, module, path in present:
        print(f"[OK]      {key:32s} {module:10s} {path}")
    for key, module, path in missing:
        print(f"[MISSING] {key:32s} {module:10s} {path}")

    if missing:
        print()
        print("Manual download is required for missing datasets before training.")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
