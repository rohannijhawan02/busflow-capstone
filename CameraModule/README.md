# Bus Door Person Counter

Real-time person entry/exit counter for a bus door camera. It uses OpenCV for webcam capture/display and Ultralytics YOLO with ByteTrack IDs for person detection and tracking.

## Setup

```powershell
cd CameraModule
python -m pip install -r requirements.txt
```

If ML packages fail on Python 3.13, install Python 3.11 or 3.12 and create a virtual environment with that version.

## Run

```powershell
python main.py
```

Optional overrides:

```powershell
python main.py --source 0 --model yolov8n.pt --conf 0.4
```

Run on a video file at the video's original playback speed:

```powershell
python main.py --source video5.mp4
```

For videos, the app keeps real-time speed by skipping late frames if detection is slower than the video FPS. To force every frame to be processed, even if playback slows down:

```powershell
python main.py --source video5.mp4 --no-realtime
```

Quick camera/model test without opening the live UI:

```powershell
python main.py --self-test
```

## Controls

- Left-click and drag on the video: draw your own counting boundary
- `q`: quit
- `r`: reset entry/exit/inside counts
- `f`: flip entry direction
- `s`: save the drawn boundary and direction to `config.yaml`
- Up/down arrow: move the boundary

Edit `config.yaml` to tune the camera source, confidence, counting line, and entry direction.

For an overhead camera, draw the boundary across the bus door opening. The yellow arrow points toward the side that counts as entry. Press `f` if entry and exit are reversed.

## Accuracy tips for overhead footage

Draw the boundary only across the physical door opening, not across the whole frame. The app now counts only crossings that happen over that drawn segment, which avoids counting people moving elsewhere in the bus.

For best counting accuracy on recorded footage, use:

```powershell
python main.py --source video5.mp4 --no-realtime
```

Realtime mode may skip frames to keep the video speed original, which is smoother to watch but can miss or merge crossings on crowded doorway footage.
