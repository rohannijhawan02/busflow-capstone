"""Measure a density checkpoint's frame count error on held-out head labels."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
from PIL import Image
from torch.utils.data import DataLoader

from bus_counter.density_training import (YoloDensityDataset, load_density_checkpoint,
                                         density_image_content_box, density_content_bounds)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="models/density_head.pt")
    parser.add_argument("--data-root", default="data/raw/bus_counter")
    parser.add_argument("--split", default="test")
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--output", default="")
    args = parser.parse_args()
    torch.set_num_threads(args.threads)
    model, checkpoint = load_density_checkpoint(args.model)
    image_size = int(checkpoint.get("image_size", 256))
    dataset = YoloDensityDataset(
        args.data_root, args.split, image_size=(image_size, image_size),
        sigma=float(checkpoint.get('sigma',6.0)),
        resize_mode=checkpoint.get('resize_mode','stretch'),
    ).torch_dataset
    loader = DataLoader(dataset, batch_size=8, shuffle=False, num_workers=0)
    absolute_error = 0.0
    predicted_sum = actual_sum = 0.0
    squared_error = bias = spatial_l1 = uniform_spatial_l1 = tile_error = 0.0
    examples = []
    empty_predictions = []
    padding_sum = 0.0
    with torch.no_grad():
        for images, maps, counts in loader:
            raw_densities = model(images)
            masks = torch.zeros_like(raw_densities)
            for offset in range(len(images)):
                image_path=dataset.outer.samples[len(examples)+offset][0]
                with Image.open(image_path) as source:
                    content_box=density_image_content_box(
                        source.size,(image_size,image_size),dataset.outer.resize_mode)
                x1,y1,x2,y2=density_content_bounds(
                    (image_size,image_size),
                    (raw_densities.shape[-1],raw_densities.shape[-2]),content_box)
                masks[offset,:,y1:y2,x1:x2]=1
            densities = raw_densities * masks
            padding_sum += float((raw_densities-densities).sum())
            predictions = densities.sum(dim=(1, 2, 3))
            errors = predictions - counts
            squared_error += float((errors**2).sum())
            bias += float(errors.sum())
            spatial_l1 += float(torch.abs(densities - maps).sum())
            uniform = predictions[:, None, None, None] * masks / masks.sum(dim=(1,2,3))[:,None,None,None]
            uniform_spatial_l1 += float(torch.abs(uniform - maps).sum())
            grid = 4
            area = maps.shape[-1] * maps.shape[-2] / grid**2
            tile_error += float(torch.abs(
                torch.nn.functional.adaptive_avg_pool2d(densities, grid) * area -
                torch.nn.functional.adaptive_avg_pool2d(maps, grid) * area
            ).sum())
            for pred, actual in zip(predictions, counts):
                index = len(examples)
                examples.append(dict(image=str(dataset.outer.samples[index][0]),
                                     predicted=float(pred), actual=float(actual)))
                if actual == 0:
                    empty_predictions.append(float(pred))
            absolute_error += float(torch.abs(predictions - counts).sum())
            predicted_sum += float(predictions.sum())
            actual_sum += float(counts.sum())
    n = max(1, len(dataset))
    result = {
        "model": args.model,
        "split": f"{args.data_root}/{args.split}",
        "images": len(dataset),
        "count_mae": round(absolute_error / n, 3),
        "count_rmse": round((squared_error / n)**0.5, 3),
        "bias_per_image": round(bias / n, 3),
        "spatial_l1_per_image": round(spatial_l1 / n, 3),
        "uniform_same_count_spatial_l1": round(uniform_spatial_l1 / n, 3),
        "roi_4x4_l1_per_image": round(tile_error / n, 3),
        "empty_images": len(empty_predictions),
        "empty_mean_predicted": sum(empty_predictions) / len(empty_predictions) if empty_predictions else None,
        "predicted_sum": round(predicted_sum, 2),
        "actual_sum": round(actual_sum, 2),
        "resize_mode": dataset.outer.resize_mode,
        "count_scope": "Real image content; letterbox padding excluded, matching runtime",
        "padding_mass_per_image": round(padding_sum / n, 3),
    }
    print(json.dumps(result, indent=2))
    if args.output:
        result["examples"] = examples
        Path(args.output).write_text(json.dumps(result, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
