from __future__ import annotations

import argparse
import json
import urllib.request
from pathlib import Path


ZENODO_API = "https://zenodo.org/api/records/815657"
DEFAULT_FILES = ["README.txt", "groundtruth.tar.xz", "Still.tar.xz", "P1E_S1.tar.xz", "P1L_S1.tar.xz"]


def main() -> int:
    parser = argparse.ArgumentParser(description="Download ChokePoint from Zenodo")
    parser.add_argument("--output-dir", default="data/raw/chokepoint")
    parser.add_argument("--all", action="store_true", help="Download every ChokePoint archive, about 10-11 GB")
    parser.add_argument("--files", nargs="*", default=None, help="Specific Zenodo file keys to download")
    args = parser.parse_args()

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    with urllib.request.urlopen(ZENODO_API, timeout=60) as response:
        record = json.load(response)

    files = record.get("files", [])
    selected = {item["key"]: item for item in files}
    wanted = list(selected) if args.all else (args.files or DEFAULT_FILES)

    for key in wanted:
        if key not in selected:
            raise KeyError(f"ChokePoint file not found on Zenodo: {key}")
        target = output_dir / key
        size = int(selected[key].get("size", 0))
        if target.exists() and target.stat().st_size == size:
            print(f"[OK] {target}")
            continue
        url = selected[key]["links"]["self"]
        print(f"[DOWNLOAD] {key} -> {target}")
        urllib.request.urlretrieve(url, target)
        print(f"[DONE] {target} bytes={target.stat().st_size}")

    status = {
        "source": ZENODO_API,
        "downloaded_files": wanted,
        "full_dataset": bool(args.all),
    }
    (output_dir / "DOWNLOAD_STATUS.json").write_text(json.dumps(status, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
