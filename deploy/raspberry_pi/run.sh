#!/usr/bin/env bash
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
if [[ ! -x "$root/.venv/bin/python" ]]; then
    echo "Run bash setup.sh inside $root first." >&2
    exit 1
fi
if [[ ! -s "$root/models/head_detector_v6.onnx" ]]; then
    echo "The bundled detector is missing. Re-extract the ZIP." >&2
    exit 1
fi
export OPENCV_FOR_THREADS_NUM="${OPENCV_FOR_THREADS_NUM:-1}"
export PYTHONUNBUFFERED=1
export PYTHONPATH="$root${PYTHONPATH:+:$PYTHONPATH}"
exec "$root/.venv/bin/python" -P -m bus_counter.cli run \
    --config "$root/configs/raspberry_pi.toml" --model "$root/models/head_detector_v6.onnx" "$@"
