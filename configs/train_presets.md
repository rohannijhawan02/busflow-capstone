# Training Presets

## Detection: CPU Smoke

```powershell
python tools/prepare_detection_dataset.py --max-images-per-source-split 80
python tools/train_yolo_detector.py --epochs 1 --imgsz 320 --batch 4 --device cpu --output models/passenger_detector.pt
```

## Detection: Full RGB CCTV Training

Use this after all RGB datasets are downloaded and preferably on CUDA:

```powershell
python tools/prepare_detection_dataset.py
python tools/train_yolo_detector.py --epochs 80 --imgsz 640 --batch 16 --device 0 --output models/passenger_detector.pt
python tools/export_yolo_onnx.py --model models/passenger_detector.pt --imgsz 640
```

If CPU-only, use smaller settings:

```powershell
python tools/train_yolo_detector.py --epochs 30 --imgsz 416 --batch 4 --device cpu --output models/passenger_detector.pt
```

## Density: CPU Smoke

```powershell
python tools/train_density_model.py --epochs 1 --batch-size 2 --image-size 128 --max-train-samples 16 --max-val-samples 8 --output models/density_head.pt
python tools/export_density_onnx.py --checkpoint models/density_head.pt --output models/density_head.onnx --image-size 128
```

## Density: Full Training

```powershell
python tools/train_density_model.py --epochs 50 --batch-size 8 --image-size 384 --output models/density_head.pt
python tools/export_density_onnx.py --checkpoint models/density_head.pt --output models/density_head.onnx --image-size 384
```
