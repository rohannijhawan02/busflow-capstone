from __future__ import annotations

import sys
from dataclasses import dataclass


@dataclass(frozen=True)
class CameraSettings:
    size: tuple[int, int] | None = None
    fps: int | None = None


def is_live_source(source: str | int) -> bool:
    return isinstance(source, int) or source.startswith("csi:")


def open_capture(cv2, source: str | int, settings: CameraSettings):
    if isinstance(source, str) and is_live_source(source):
        return _CsiCapture(cv2, int(source.removeprefix("csi:")), settings)

    if isinstance(source, int) and sys.platform == "win32":
        capture = cv2.VideoCapture(source, cv2.CAP_DSHOW)
        if not capture.isOpened():
            capture.release()
            capture = cv2.VideoCapture(source)
    else:
        capture = cv2.VideoCapture(source)

    if not capture.isOpened():
        capture.release()
        raise RuntimeError(f"Could not open video source: {source}")
    if isinstance(source, int):
        capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        if settings.size:
            width, height = settings.size
            capture.set(cv2.CAP_PROP_FRAME_WIDTH, width)
            capture.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
        if settings.fps:
            capture.set(cv2.CAP_PROP_FPS, settings.fps)
    return capture


class _CsiCapture:
    def __init__(self, cv2, index: int, settings: CameraSettings):
        try:
            from picamera2 import Picamera2
        except ImportError as exc:
            raise RuntimeError("CSI requires python3-picamera2 and a venv with system packages") from exc

        self.cv2 = cv2
        self.fps = settings.fps or 15
        self.camera = Picamera2(index)
        try:
            config = self.camera.create_video_configuration(
                main={"size": settings.size or (1280, 720), "format": "RGB888"},
                controls={"FrameRate": self.fps},
                queue=False,
            )
            self.camera.configure(config)
            self.camera.start()
        except BaseException:
            self.camera.close()
            raise

    def read(self):
        # Picamera2's RGB888 produces BGR byte order for OpenCV.
        frame = self.camera.capture_array("main")
        return frame is not None, frame

    def get(self, prop: int) -> float:
        return float(self.fps) if prop == self.cv2.CAP_PROP_FPS else 0.0

    def release(self) -> None:
        self.camera.close()
