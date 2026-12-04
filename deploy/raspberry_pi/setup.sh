#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

venv_args=()
if [[ ${1:-} == --csi && $# == 1 ]]; then
    venv_args+=(--system-site-packages)
elif (( $# != 0 )); then
    echo "Usage: bash setup.sh [--csi]" >&2
    exit 2
fi

if [[ $(uname -m) != aarch64 ]] || ! python3 -c 'import sys, sysconfig; sys.exit(not (sys.version_info[:2] == (3, 13) and not sysconfig.get_config_var("Py_GIL_DISABLED")))'; then
    echo "Use Raspberry Pi OS Trixie (64-bit) with its default Python 3.13." >&2
    exit 1
fi

sha256sum --check --quiet SHA256SUMS
if ! python3 -m venv "${venv_args[@]}" .venv; then
    echo "Install python3-venv with apt, then rerun setup." >&2
    exit 1
fi
.venv/bin/python -m pip --disable-pip-version-check install --no-index --only-binary=:all: \
    --ignore-installed --find-links wheels --require-hashes -r requirements.txt
.venv/bin/python smoke_check.py
if (( ${#venv_args[@]} )); then
    .venv/bin/python -c 'from picamera2 import Picamera2; print("Picamera2 import OK")'
fi
