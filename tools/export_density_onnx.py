from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch

from bus_counter.density_training import load_density_checkpoint


def main() -> int:
    parser = argparse.ArgumentParser(description="Export density model checkpoint to ONNX")
    parser.add_argument("--checkpoint", default="models/density_head.pt")
    parser.add_argument("--output", default="models/density_head.onnx")
    parser.add_argument("--image-size", type=int, default=None)
    args = parser.parse_args()

    model, checkpoint = load_density_checkpoint(args.checkpoint)
    image_size = args.image_size or int(checkpoint.get("image_size", 384))
    dummy = torch.randn(1, 3, image_size, image_size)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        dummy,
        output_path,
        input_names=["image"],
        output_names=["density"],
        dynamic_axes={
            "image": {0: "batch"},
            "density": {0: "batch"},
        },
        opset_version=17,
        dynamo=False,
    )
    import onnx
    exported=onnx.load(output_path)
    onnx.helper.set_model_props(exported,{'resize_mode':checkpoint.get('resize_mode','stretch')})
    onnx.save(exported,output_path)
    print(f"exported {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
