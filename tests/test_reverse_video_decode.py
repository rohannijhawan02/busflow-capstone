import cv2
import numpy as np
import pytest

from tools.audit_temporal_density import decoded_frames


@pytest.mark.parametrize('reverse', [False, True])
def test_block_decoder_preserves_source_indices_and_rgb_across_partial_last_block(tmp_path, reverse):
    video = tmp_path / 'indexed.avi'
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*'MJPG'), 25, (40, 40))
    for index in range(7):
        writer.write(np.full((40, 40, 3), index * 30, dtype=np.uint8))
    writer.release()
    capture = cv2.VideoCapture(str(video))
    try:
        rows = list(decoded_frames(capture, 7, reverse=reverse, block_size=3))
    finally:
        capture.release()
    assert [index for index, _ in rows] == list(range(6, -1, -1) if reverse else range(7))
    for index, frame in rows:
        assert abs(float(frame.mean()) - index * 30) < 3
