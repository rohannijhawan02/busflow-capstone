"""The evaluation must report the same content count as runtime inference."""
import json
import sys

import numpy as np
import pytest
import torch
from PIL import Image

from bus_counter.density_training import build_density_model
from bus_counter.models import DensityHeadEngine
from tools import evaluate_density


def test_letterbox_evaluation_excludes_padding_and_matches_runtime(tmp_path, monkeypatch):
    image_dir=tmp_path/'images/test'
    label_dir=tmp_path/'labels/test'
    image_dir.mkdir(parents=True)
    label_dir.mkdir(parents=True)
    image=Image.new('RGB',(64,32),(20,40,60))
    image.save(image_dir/'empty.png')
    (label_dir/'empty.txt').write_text('')
    model=build_density_model()
    with torch.no_grad():
        model[-2].weight.zero_()
        model[-2].bias.fill_(1)
    checkpoint=tmp_path/'constant.pt'
    torch.save(dict(model_state=model.state_dict(),image_size=64,resize_mode='letterbox'),checkpoint)
    output=tmp_path/'metrics.json'
    monkeypatch.setattr(sys,'argv',['evaluate_density','--model',str(checkpoint),
                                  '--data-root',str(tmp_path),'--output',str(output)])
    evaluate_density.main()
    metrics=json.loads(output.read_text())
    runtime=DensityHeadEngine(checkpoint).estimate_density(np.array(image)[:,:,::-1])
    assert runtime.sum()==pytest.approx(128)
    assert metrics['predicted_sum']==pytest.approx(float(runtime.sum()))
    assert metrics['padding_mass_per_image']==pytest.approx(128)
    assert metrics['empty_mean_predicted']==pytest.approx(128)
