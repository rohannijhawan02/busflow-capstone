from pathlib import Path

import pytest

from tools.prepare_detection_dataset import _copy_single_class_label


@pytest.mark.parametrize('line', ['1 .5 .5 .2 .2', '0 .5 .5 .2', '0 .5 .5 nan .2'])
def test_head_merger_rejects_unknown_class_and_broken_labels(tmp_path, line):
    source = tmp_path / 'source.txt'
    source.write_text(line)
    target = tmp_path / 'target.txt'
    with pytest.raises(ValueError):
        _copy_single_class_label(source, target)
    assert not target.exists()


def test_head_merger_requires_explicit_empty_labels(tmp_path):
    source = tmp_path / 'source.txt'
    target = tmp_path / 'target.txt'
    with pytest.raises(FileNotFoundError):
        _copy_single_class_label(source, target)
    source.write_text('')
    _copy_single_class_label(source, target)
    assert target.read_text() == ''
    source.write_text('0 .5 .5 .2 .2\n')
    _copy_single_class_label(source, target)
    assert target.read_bytes() == source.read_bytes()
