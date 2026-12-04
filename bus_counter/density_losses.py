"""Point supervision for density, following Ma et al., ICCV 2019, Eqs. 8–14.

https://openaccess.thecvf.com/content_ICCV_2019/papers/Ma_Bayesian_Loss_for_Crowd_Count_Estimation_With_Point_Supervision_ICCV_2019_paper.pdf
This implements the published background likelihood (Eq. 14). The authors'
repository uses a different background-distance expression. No repository
source code is imported or required at training or inference time.
"""
from __future__ import annotations

import math

import torch

from bus_counter.density_training import density_content_bounds


def bayesian_density_loss(predictions, points, content_boxes, image_size,
                          sigma=8.0, background_ratio=0.15):
    """Assign density to each labeled head (target 1) and background (target 0).

    Points and sigma use input-image pixels. Predictions contain mass per
    output cell. Letterbox padding contributes only to the background penalty.
    Empty images penalize their entire predicted mass. Point labels are needed
    only during training; the saved network still consumes RGB alone.
    """
    if (not math.isfinite(sigma) or sigma <= 0 or
            not math.isfinite(background_ratio) or background_ratio <= 0):
        raise ValueError('Bayesian sigma and background ratio must be positive and finite')
    if predictions.ndim != 4 or predictions.shape[1] != 1:
        raise ValueError('Expected density shape Bx1xHxW')
    if len(points) != len(predictions) or len(content_boxes) != len(predictions):
        raise ValueError('Every density image requires points and a content box')
    image_w, image_h = image_size
    map_h, map_w = predictions.shape[-2:]
    losses = []
    for density, centers, content_box in zip(predictions[:, 0], points, content_boxes):
        centers = torch.as_tensor(centers, device=density.device,
                                  dtype=density.dtype).reshape(-1, 2)
        if not torch.isfinite(centers).all() or (len(centers) and (
                (centers < 0).any() or (centers[:, 0] >= image_w).any() or
                (centers[:, 1] >= image_h).any())):
            raise ValueError('Head points must be finite and inside the input image')
        if not len(centers):
            losses.append(density.sum())
            continue
        left, top, right, bottom = density_content_bounds(
            image_size, (map_w, map_h), content_box)
        if right <= left or bottom <= top:
            raise ValueError('Density content has no complete output cells')
        with torch.no_grad():
            xs = (torch.arange(left, right, device=density.device,
                               dtype=density.dtype) + 0.5) * image_w / map_w
            ys = (torch.arange(top, bottom, device=density.device,
                               dtype=density.dtype) + 0.5) * image_h / map_h
            yy, xx = torch.meshgrid(ys, xs, indexing='ij')
            locations = torch.stack((xx.flatten(), yy.flatten()), dim=1)
            squared_distances = (centers[:, None] - locations[None]).square().sum(-1)
            nearest_distance = squared_distances.min(dim=0).values.sqrt()
            if content_box is None:
                short_side = min(image_w, image_h)
            else:
                short_side = min(content_box[2] - content_box[0],
                                 content_box[3] - content_box[1])
            background_distance = (background_ratio * short_side - nearest_distance).square()
            logits = -torch.cat((squared_distances, background_distance[None]), dim=0) / (2 * sigma**2)
            assignments = logits.softmax(dim=0)
        content_mass = density[top:bottom, left:right].flatten()
        assigned_counts = assignments @ content_mass
        foreground_error = (assigned_counts[:-1] - 1).abs().sum()
        padding_mass = density.sum() - content_mass.sum()
        losses.append(foreground_error + assigned_counts[-1] + padding_mass)
    return torch.stack(losses).mean()


def collate_density_points(batch):
    """Keep variable-length point labels while stacking images and maps."""
    images, maps, counts, metadata = zip(*batch)
    return (torch.stack(images), torch.stack(maps), torch.stack(counts),
            [item['points'] for item in metadata],
            [item['content_box'] for item in metadata])
