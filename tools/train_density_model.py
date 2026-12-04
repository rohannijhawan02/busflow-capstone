from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
import numpy as np
import torch.nn.functional as F
from torch.utils.data import DataLoader, WeightedRandomSampler

from bus_counter.density_training import ViaDensityDataset, YoloDensityDataset, build_density_model, load_density_checkpoint
from bus_counter.density_losses import bayesian_density_loss, collate_density_points


def main() -> int:
    parser = argparse.ArgumentParser(description="Train the density-regression head/model on bus passenger dataset")
    parser.add_argument("--data-root", default="data/processed/head_detection_yolo", help="Path to head-only YOLO dataset or FDST dataset")
    parser.add_argument("--format", choices=["yolo", "via"], default="yolo", help="Dataset format: 'yolo' for YOLO bbox .txt labels, 'via' for FDST JSON")
    parser.add_argument("--output", default="models/density_head.pt")
    parser.add_argument("--onnx-output", default="models/density_head.onnx")
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=6e-4)
    parser.add_argument("--image-size", type=int, default=256)
    parser.add_argument("--sigma", type=float, default=6.0)
    parser.add_argument("--max-train-samples", type=int, default=1500)
    parser.add_argument("--max-val-samples", type=int, default=300)
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--history", default="")
    parser.add_argument("--architecture", choices=['small_cnn','pyramid_yolo','pyramid_yolo_neck'], default='small_cnn')
    parser.add_argument("--backbone", default="models/head_detector_candidate_v4.pt")
    parser.add_argument("--count-loss-weight", type=float, default=0.1)
    parser.add_argument("--resize-mode", choices=['stretch','letterbox'], default='stretch')
    parser.add_argument('--loss', choices=['gaussian', 'bayesian'], default='gaussian')
    parser.add_argument('--bayesian-sigma', type=float, default=8.0, help='Posterior sigma in input pixels')
    parser.add_argument('--background-ratio', type=float, default=0.15, help='Bayesian background margin / image content short side')
    parser.add_argument('--empty-fraction', type=float, default=0.0, help='Expected empty-image fraction in weighted training sampling; 0 keeps natural sampling')
    parser.add_argument('--init-checkpoint', default='', help='Fine-tune density weights; starts a new optimizer and epoch history')
    args = parser.parse_args()
    if not 0 <= args.empty_fraction < 1:
        parser.error('--empty-fraction must be in [0, 1)')
    if args.format != 'yolo' and (args.loss == 'bayesian' or args.empty_fraction):
        parser.error('Point supervision and empty balancing currently require YOLO head labels')
    torch.set_num_threads(args.threads)
    torch.manual_seed(args.seed)
    random.seed(args.seed)
    np.random.seed(args.seed)

    print(f"Loading density dataset from {args.data_root} [format={args.format}, image_size={args.image_size}]...")
    if args.format == "yolo":
        train_data = YoloDensityDataset(
            args.data_root,
            "train",
            image_size=(args.image_size, args.image_size),
            sigma=args.sigma,
            max_samples=args.max_train_samples,
            resize_mode=args.resize_mode,
            return_points=args.loss == 'bayesian',
        ).torch_dataset
        val_data = YoloDensityDataset(
            args.data_root,
            "val",
            image_size=(args.image_size, args.image_size),
            sigma=args.sigma,
            max_samples=args.max_val_samples,
            resize_mode=args.resize_mode,
        ).torch_dataset
    else:
        # A separate validation split is required; test data must never select
        # the best epoch. FDST sequences must be split by camera/sequence.
        train_data = ViaDensityDataset(
            args.data_root,
            "train",
            image_size=(args.image_size, args.image_size),
            sigma=args.sigma,
            max_samples=args.max_train_samples,
            resize_mode=args.resize_mode,
        ).torch_dataset
        val_data = ViaDensityDataset(
            args.data_root,
            "val",
            image_size=(args.image_size, args.image_size),
            sigma=args.sigma,
            max_samples=args.max_val_samples,
            resize_mode=args.resize_mode,
        ).torch_dataset

    sampler = None
    if args.empty_fraction:
        empty = [not label.read_text(encoding='utf-8').strip()
                 for _, label in train_data.outer.samples]
        num_empty = sum(empty)
        num_positive = len(empty) - num_empty
        if not num_empty or not num_positive:
            raise ValueError('Empty balancing requires explicit empty and positive training labels')
        weights = [args.empty_fraction / num_empty if is_empty else
                   (1 - args.empty_fraction) / num_positive for is_empty in empty]
        sampler = WeightedRandomSampler(weights, len(empty), replacement=True)
        print(f'Empty balancing: {num_empty}/{len(empty)} labeled negatives; expected sampling fraction {args.empty_fraction:.3f}', flush=True)
    train_loader = DataLoader(train_data, batch_size=args.batch_size, shuffle=sampler is None,
                             sampler=sampler, num_workers=0,
                             collate_fn=collate_density_points if args.loss == 'bayesian' else None)
    val_loader = DataLoader(val_data, batch_size=args.batch_size, shuffle=False, num_workers=0)

    device = torch.device(args.device)
    if not len(train_data) or not len(val_data):
        raise ValueError("Training and validation splits must both contain labeled images")
    if args.init_checkpoint:
        model, initial = load_density_checkpoint(args.init_checkpoint)
        if (initial.get('architecture', 'small_cnn') != args.architecture or
                initial.get('resize_mode', 'stretch') != args.resize_mode or
                initial.get('image_size', 256) != args.image_size or
                initial.get('output_activation', 'relu') != 'softplus'):
            raise ValueError('Initial checkpoint architecture, input size, resize mode and Softplus activation must match training')
        model = model.to(device)
        print(f'Fine-tuning density checkpoint {args.init_checkpoint} (epoch {initial.get("epoch")})', flush=True)
    else:
        model = build_density_model(use_batchnorm=True, output_activation="softplus",
                                    architecture=args.architecture,backbone_path=args.backbone).to(device)
        # Start with small positive density and a gradient at every location.
        final_conv = model.head[-2] if hasattr(model,'head') else model[-2]
        torch.nn.init.normal_(final_conv.weight, std=0.01)
        torch.nn.init.constant_(final_conv.bias, -7.0)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs, eta_min=1e-5)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    best_mae = float("inf")
    history = []
    print(f"Starting training on {len(train_data)} train samples, {len(val_data)} val samples on {device}...")
    for epoch in range(1, args.epochs + 1):
        model.train()
        train_loss = 0.0
        for batch in train_loader:
            images, density_maps, counts = batch[:3]
            images = images.to(device)
            density_maps = density_maps.to(device)
            counts = counts.to(device)

            predictions = model(images)
            pred_counts = predictions.sum(dim=(1, 2, 3))
            count_loss = F.l1_loss(pred_counts, counts)
            if args.loss == 'bayesian':
                spatial_loss = bayesian_density_loss(predictions, batch[3], batch[4],
                                                    (args.image_size, args.image_size),
                                                    args.bayesian_sigma, args.background_ratio)
                loss = spatial_loss + args.count_loss_weight * count_loss
            else:
                pixel_loss = F.mse_loss(predictions, density_maps, reduction="sum") / images.size(0)
                # Local counts prevent a uniform map with a plausible total.
                tile_loss = sum(F.l1_loss(
                    F.adaptive_avg_pool2d(predictions, size) * (predictions.shape[-1] / size)**2,
                    F.adaptive_avg_pool2d(density_maps, size) * (density_maps.shape[-1] / size)**2,
                ) for size in (2, 4, 8))
                loss = 100.0 * pixel_loss + args.count_loss_weight * count_loss + tile_loss
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            train_loss += float(loss.item()) * images.size(0)

        scheduler.step()
        train_loss /= max(len(train_data), 1)
        val_mae, val_spatial = evaluate_count_mae(model, val_loader, device)
        selection_score = val_mae + val_spatial
        history.append(dict(epoch=epoch, train_loss=train_loss, count_mae=val_mae,
                            spatial_l1=val_spatial, selection_score=selection_score))
        print(f"Epoch {epoch:02d}/{args.epochs:02d} | train_loss={train_loss:.4f} | val_count_mae={val_mae:.3f} | spatial_l1={val_spatial:.3f}", flush=True)

        if selection_score <= best_mae:
            best_mae = selection_score
            torch.save(
                {
                    "model_state": model.state_dict(),
                    "image_size": args.image_size,
                    "output_stride": 4,
                    "sigma": args.sigma,
                    "selection_score": best_mae,
                    "best_val_count_mae": val_mae,
                    "val_count_mae": val_mae,
                    "val_spatial_l1": val_spatial,
                    "output_activation": "softplus",
                    "architecture": args.architecture,
                    "resize_mode": args.resize_mode,
                    "epoch": epoch,
                    "training_args": vars(args),
                    "loss": args.loss,
                },
                output_path,
            )
        if args.history:
            Path(args.history).write_text(json.dumps(history, indent=2), encoding="utf-8")

    print(f"\nTraining complete. Saved best model checkpoint to {output_path} (best selection score={best_mae:.3f})")

    # Export to ONNX
    if args.onnx_output:
        onnx_path = Path(args.onnx_output)
        onnx_path.parent.mkdir(parents=True, exist_ok=True)
        # Load best saved weights
        chk = torch.load(output_path, map_location="cpu")
        model.load_state_dict(chk["model_state"])
        model.to("cpu")
        model.eval()
        dummy = torch.randn(1, 3, args.image_size, args.image_size, device="cpu")
        torch.onnx.export(
            model,
            dummy,
            onnx_path,
            input_names=["image"],
            output_names=["density"],
            dynamic_axes={
                "image": {0: "batch"},
                "density": {0: "batch"},
            },
            opset_version=17,
            dynamo=False,
        )
        print(f"Exported ONNX model to {onnx_path}")
        import onnx
        exported=onnx.load(onnx_path)
        onnx.helper.set_model_props(exported,{'resize_mode':args.resize_mode})
        onnx.save(exported,onnx_path)

    return 0


@torch.no_grad()
def evaluate_count_mae(model, loader, device) -> tuple[float, float]:
    model.eval()
    total_abs_error = 0.0
    total = 0
    spatial_error = 0.0
    for images, _density_maps, counts in loader:
        images = images.to(device)
        predictions = model(images)
        pred_counts = predictions.sum(dim=(1, 2, 3)).cpu()
        total_abs_error += torch.abs(pred_counts - counts).sum().item()
        spatial_error += torch.abs(predictions.cpu() - _density_maps).sum().item()
        total += images.size(0)
    return total_abs_error / max(total, 1), spatial_error / max(total, 1)


if __name__ == "__main__":
    raise SystemExit(main())
