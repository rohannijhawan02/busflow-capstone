from __future__ import annotations

import numpy as np
import pytest
import torch

from bus_counter.density_training import (
    build_density_model,
    extract_density_peaks,
    make_density_map,
    load_yolo_boxes,
    prepare_density_image,
    density_content_bounds,
)


def test_build_density_model():
    model_bn = build_density_model(use_batchnorm=True)
    model_no_bn = build_density_model(use_batchnorm=False)

    dummy = torch.randn(2, 3, 128, 128)
    out_bn = model_bn(dummy)
    out_no_bn = model_no_bn(dummy)

    # Output stride 4 => 128 / 4 = 32
    assert out_bn.shape == (2, 1, 32, 32)
    assert out_no_bn.shape == (2, 1, 32, 32)


def test_make_density_map():
    centers = [(50.0, 50.0), (100.0, 100.0)]
    density = make_density_map(200, 200, centers, sigma=4.0, output_stride=4)

    assert density.shape == (50, 50)
    # Integral should equal number of centers
    assert np.isclose(density.sum(), 2.0, atol=1e-2)


def test_density_border_heads_keep_individual_mass():
    density = make_density_map(200, 200, [(0, 0), (199.9, 199.9), (100, 100)])
    assert density.sum() == pytest.approx(3.0)
    assert density[:20, :20].sum() == pytest.approx(1.0)
    # The distant center's finite Gaussian tail also overlaps this region.
    assert density[-20:, -20:].sum() == pytest.approx(1.0, abs=2e-6)


def test_density_invalid_center_is_not_silently_redistributed():
    with pytest.raises(ValueError, match="outside image"):
        make_density_map(200, 200, [(100, 100), (200, 100)])


def test_missing_density_annotation_is_not_an_empty_scene(tmp_path):
    with pytest.raises(FileNotFoundError):
        load_yolo_boxes(tmp_path/'missing.txt',640,480)
    empty=tmp_path/'empty.txt'
    empty.write_text('')
    assert load_yolo_boxes(empty,640,480)==[]


def test_other_class_is_not_treated_as_a_head(tmp_path):
    label=tmp_path/'label.txt'
    label.write_text('1 0.5 0.5 0.2 0.2')
    with pytest.raises(ValueError,match='Invalid head annotation'):
        load_yolo_boxes(label,640,480)


def test_letterbox_density_labels_preserve_mass_and_exclude_padding():
    image=np.zeros((108,192,3),dtype=np.uint8)
    resized,points,box=prepare_density_image(image,[(0,0),(191,107),(96,54)],(384,384),'letterbox')
    assert resized.shape==(384,384,3)
    assert box==(0,84,384,300)
    assert points[2]==(192,192)
    density=make_density_map(384,384,points,valid_box=box)
    x1,y1,x2,y2=density_content_bounds((384,384),(96,96),box)
    assert density.sum()==pytest.approx(3)
    assert density[y1:y2,x1:x2].sum()==pytest.approx(3)
    assert density[:y1].sum()==0
    assert density[y2:].sum()==0
    from bus_counter.models import DensityHeadEngine
    engine=DensityHeadEngine.__new__(DensityHeadEngine)
    engine.input_size=384
    engine.resize_mode='letterbox'
    engine._is_onnx=False
    engine.model=lambda image:torch.from_numpy(density[None,None])
    recovered=engine.estimate_density(np.zeros((108,192,3),dtype=np.uint8))
    assert recovered.shape==(108,192)
    assert recovered.sum()==pytest.approx(3)


def test_softplus_density_has_gradient_at_negative_logits():
    model = build_density_model(output_activation="softplus")
    torch.nn.init.zeros_(model[-2].weight)
    torch.nn.init.constant_(model[-2].bias, -7)
    output = model(torch.zeros(2, 3, 64, 64))
    output.sum().backward()
    assert torch.all(output > 0)
    assert model[-2].bias.grad.item() > 0


def test_extract_density_peaks():
    heatmap = np.zeros((100, 100), dtype=np.float32)
    # Place two distinct Gaussian peaks
    heatmap[30, 30] = 10.0
    heatmap[70, 70] = 8.0

    peaks = extract_density_peaks(heatmap, threshold=0.1, min_distance=10, box_size=(40, 40))
    assert len(peaks) == 2
    # Check centroid locations near (30,30) and (70,70)
    c1 = ((peaks[0][0] + peaks[0][2]) / 2, (peaks[0][1] + peaks[0][3]) / 2)
    c2 = ((peaks[1][0] + peaks[1][2]) / 2, (peaks[1][1] + peaks[1][3]) / 2)
    centroids = {c1, c2}
    assert (30.0, 30.0) in centroids
    assert (70.0, 70.0) in centroids


def test_yolo_density_dataset_loading(tmp_path):
    from PIL import Image
    from bus_counter.density_training import YoloDensityDataset

    img_dir = tmp_path / "images" / "train"
    lbl_dir = tmp_path / "labels" / "train"
    img_dir.mkdir(parents=True)
    lbl_dir.mkdir(parents=True)

    img = Image.new("RGB", (640, 480), color=(100, 100, 100))
    img.save(img_dir / "sample1.jpg")

    # One centered box in YOLO format (0.5, 0.5, 0.2, 0.2)
    (lbl_dir / "sample1.txt").write_text("0 0.5 0.5 0.2 0.2\n", encoding="utf-8")

    ds = YoloDensityDataset(tmp_path, split="train", image_size=(128, 128), output_stride=4)
    assert len(ds.torch_dataset) == 1

    img_t, density_t, count_t = ds.torch_dataset[0]
    assert img_t.shape == (3, 128, 128)
    assert density_t.shape == (1, 32, 32)
    assert count_t.item() == 1.0
    assert np.isclose(density_t.sum().item(), 1.0, atol=1e-2)


@pytest.mark.parametrize('architecture',['pyramid_yolo','pyramid_yolo_neck'])
def test_pyramid_density_checkpoint_is_self_contained_and_encoder_stays_frozen(tmp_path,architecture):
    from bus_counter.density_training import load_density_checkpoint
    torch.set_num_threads(4)
    model=build_density_model(architecture=architecture,output_activation='softplus')
    model.train()
    assert not model.encoder.training
    assert all(not p.requires_grad for p in model.encoder.parameters())
    image=torch.randn(1,3,64,64)
    model.eval()
    expected=model(image)
    assert expected.shape==(1,1,16,16)
    path=tmp_path/'density.pt'
    torch.save(dict(model_state=model.state_dict(),architecture=architecture,output_activation='softplus'),path)
    loaded,_=load_density_checkpoint(path)
    assert torch.allclose(loaded(image),expected)
