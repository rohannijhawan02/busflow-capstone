import pytest
import torch
from PIL import Image

from bus_counter.density_losses import bayesian_density_loss, collate_density_points
from bus_counter.density_training import YoloDensityDataset


def test_bayesian_loss_distinguishes_correct_count_from_background_mass():
    points = [torch.tensor([[6., 6.], [22., 22.]])]
    correct = torch.zeros(1, 1, 8, 8)
    correct[0, 0, 1, 1] = correct[0, 0, 5, 5] = 1
    background = torch.zeros_like(correct)
    background[0, 0, 0, 7] = 2
    good = bayesian_density_loss(correct, points, [None], (32, 32), sigma=1, background_ratio=.5)
    bad = bayesian_density_loss(background, points, [None], (32, 32), sigma=1, background_ratio=.5)
    assert correct.sum() == background.sum() == 2
    assert good.item() < 1e-4
    assert bad.item() > 3.9
    # Overlapping labels remain two people; assignments divide their mass.
    coincident = torch.zeros_like(correct)
    coincident[0, 0, 1, 1] = 2
    assert bayesian_density_loss(coincident, [torch.tensor([[6., 6.], [6., 6.]])],
                                 [None], (32, 32), 1, .5).item() < 1e-4


def test_bayesian_empty_and_letterbox_background_have_training_gradients():
    density = torch.full((1, 1, 8, 8), .1, requires_grad=True)
    loss = bayesian_density_loss(density, [torch.empty(0, 2)], [None], (32, 32))
    assert loss.item() == pytest.approx(6.4)
    loss.backward()
    assert torch.all(density.grad == 1)
    # Head locations cannot absorb a false prediction in letterbox padding.
    padded = torch.zeros(1, 1, 8, 8, requires_grad=True)
    with torch.no_grad():
        padded[0, 0, 0, 1] = 1
    loss = bayesian_density_loss(padded, [torch.tensor([[6., 14.]])],
                                [(0, 8, 32, 24)], (32, 32), 1, .5)
    assert loss.item() == pytest.approx(2)
    loss.backward()
    assert padded.grad[0, 0, 0, 1] == 1


def test_density_point_labels_use_same_letterbox_transform_as_rgb(tmp_path):
    (tmp_path / 'images/train').mkdir(parents=True)
    (tmp_path / 'labels/train').mkdir(parents=True)
    Image.new('RGB', (64, 32)).save(tmp_path / 'images/train/head.jpg')
    Image.new('RGB', (64, 32)).save(tmp_path / 'images/train/empty.jpg')
    (tmp_path / 'labels/train/head.txt').write_text('0 .5 .25 .1 .1\n')
    (tmp_path / 'labels/train/empty.txt').write_text('')
    dataset = YoloDensityDataset(tmp_path, image_size=(64, 64),
                                 resize_mode='letterbox', return_points=True).torch_dataset
    batch = collate_density_points([dataset[0], dataset[1]])
    assert batch[2].tolist() == [0, 1]
    assert batch[3][0].shape == (0, 2)
    assert batch[3][1].tolist() == [[32, 24]]
    assert batch[4] == [(0, 16, 64, 48)] * 2
    assert batch[1].sum().item() == pytest.approx(1)
