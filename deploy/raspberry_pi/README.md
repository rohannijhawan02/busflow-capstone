# Bus Passenger Counter for Raspberry Pi

This package runs the v6 overhead head detector and directional passenger counter on the CPU. It includes the 416 × 416 ONNX model, runtime source, an offline Python wheelhouse, a deployment profile, and a camera-free smoke test. See [training and validation](TRAINING_AND_VALIDATION.md) for the model selection and field acceptance checks.

## Install

Use a Raspberry Pi 4 or 5 with **Raspberry Pi OS Lite Trixie (64-bit)** and the OS default Python 3.13. Flash the OS using Raspberry Pi Imager. Copy the ZIP to the Pi by USB or `scp` and open a terminal. The OS and any missing OS packages are installed separately. [Raspberry Pi OS downloads](https://www.raspberrypi.com/software/operating-systems/)

```bash
uname -m               # aarch64
python3 --version      # Python 3.13.x
sudo apt install python3-venv unzip libgomp1 libstdc++6
unzip bus-counter-raspberry-pi.zip
cd bus-counter-raspberry-pi
bash setup.sh
```

APT may need network access if those OS packages are missing. Once they are present, `setup.sh` verifies the included SHA-256 manifest and installs the Python dependencies from the ZIP without a network connection. Expect `Smoke test OK`, with 12 generated video frames and zero crossings. Running `bash setup.sh` again checks and reinstalls the same versions.

### Raspberry Pi CSI camera

If using a ribbon-connected camera, use these setup steps in the extracted folder. `rpicam-hello --list-cameras` can confirm the sensor if the `rpicam` tools are installed. [Official Picamera2 installation](https://www.raspberrypi.com/documentation/accessories/camera-software.html)

```bash
sudo apt install --no-install-recommends python3-picamera2
bash setup.sh --csi
```

## Check the camera and calibrate the doorway

Mount the camera in its final overhead position. Use `0` for the first USB camera, `1` for another device if necessary, or `csi:0` for the first Raspberry Pi camera. Request a capture mode your camera supports. The following starts at 1280 × 720 and 15 FPS. Read the frame size printed by self-test because a USB camera may negotiate a different mode.

```bash
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --self-test --snapshot output/doorway.jpg
cp configs/raspberry_pi.toml configs/camera.toml
nano configs/camera.toml
```

Open `output/doorway.jpg` in an image viewer with a pixel coordinate readout. In the copied TOML, set `frame_width` and `frame_height` to the actual snapshot dimensions. Set `zone_x1`, `zone_y1`, `zone_x2`, and `zone_y2` in source-image pixels to bound the strip that passenger heads cross at the doorway. Choose `interior_side` (`above`, `below`, `left`, or `right`) relative to that strip. Set `zone_angle` in degrees if the gate needs rotation. Save the file and keep `require_frame_size = true` so a camera mode change fails visibly instead of shifting the gate. Recalibrate after moving the camera or changing its resolution or crop.

## Run live or replay a recording

```bash
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --config configs/camera.toml --events-csv output/first-run.csv
```

Replace `--source 0` with `--source csi:0` for CSI. Use Ctrl-C to finish. The program writes JSON to stdout, with interval deltas, cumulative totals, and current occupancy. Use `--initial-occupancy N` if the bus is already occupied. Counts and track history start fresh at launch. Choose a fresh CSV output path per session because an existing CSV at that path will be overwritten.

```bash
bash run.sh --source /path/to/door-test.mp4 --config configs/camera.toml \
  --events-csv output/replay.csv --output-video output/replay.mp4 --no-realtime
```

The replay must match the calibrated resolution and view. The supplied reference config uses the workspace's original `CameraModule/video5.mp4` geometry at 1920 × 1080. If you transfer that clip separately, run it without a `--config` override and expect six entries and zero exits. The Pi runtime uses headless OpenCV. Exporting `--output-video` gives you a review overlay you can open on a desktop.

For MQTT on a local broker, set `mqtt_host`, `mqtt_port`, and `mqtt_topic` in your copied config, or pass `--mqtt-host`, `--mqtt-port`, and `--mqtt-topic`. Startup falls back to stdout if the broker is unavailable.

## First hardware acceptance

1. Do a short empty-door run, a known boarding, an alighting, and a U-turn. Expect 0, +1 IN, +1 OUT, and 0 events respectively. Review the CSV and adjust the gate or camera placement before testing crowds.
2. Validate a labeled run on the mounted camera with several people, close spacing, and the lighting expected in service. Compare each event with the manually counted direction and order.
3. Run a timed live check. Add `--max-frames 300` to the live command and read `end_to_end_fps`. Compare against the camera's capture mode. If the Pi falls behind, try a supported lower capture rate or tune `inference_threads` in your camera config, then repeat the crossing checks. Review any exported overlay in a separate run to measure headless throughput without recording overhead.

## Model provenance

The detector was fine-tuned from Ultralytics YOLOv8n and exported at ONNX opset 20. The upstream AGPL-3.0 license is included in `ULTRALYTICS-LICENSE.txt`. Included Python wheels retain their upstream notices. [Ultralytics YOLOv8](https://docs.ultralytics.com/models/yolov8)
