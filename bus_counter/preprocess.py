from __future__ import annotations

import numpy as np

from bus_counter.config import PreprocessConfig


class IlluminationPreprocessor:
    def __init__(self, config: PreprocessConfig):
        self.config = config
        self._gamma_lut: np.ndarray | None = None

    def apply(self, frame_bgr: np.ndarray) -> np.ndarray:
        cv2 = _cv2()
        output = frame_bgr

        if self.config.enable_clahe:
            lab = cv2.cvtColor(output, cv2.COLOR_BGR2LAB)
            lightness, a_chan, b_chan = cv2.split(lab)
            grid = (self.config.clahe_tile_grid, self.config.clahe_tile_grid)
            clahe = cv2.createCLAHE(
                clipLimit=self.config.clahe_clip_limit,
                tileGridSize=grid,
            )
            corrected = clahe.apply(lightness)
            output = cv2.cvtColor(cv2.merge((corrected, a_chan, b_chan)), cv2.COLOR_LAB2BGR)

        if abs(self.config.gamma - 1.0) > 1e-3:
            output = cv2.LUT(output, self._build_gamma_lut())

        return output

    def _build_gamma_lut(self) -> np.ndarray:
        if self._gamma_lut is not None:
            return self._gamma_lut
        inv_gamma = 1.0 / max(self.config.gamma, 1e-6)
        table = [((idx / 255.0) ** inv_gamma) * 255 for idx in range(256)]
        self._gamma_lut = np.array(table, dtype=np.uint8)
        return self._gamma_lut


def _cv2():
    try:
        import cv2
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("opencv-python is required for video preprocessing") from exc
    return cv2
