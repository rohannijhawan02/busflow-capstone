# Raspberry Pi model training and validation

## Checkpoint selection

| Checkpoint | Planned run | Local evidence | Port decision |
| --- | --- | --- | --- |
| YOLOv8n head detector v6 | 10 of 10 fine-tuning epochs, 416 px, 1,755 training images and 272 validation images | Epoch 10 reached validation mAP50 0.539 and mAP50–95 0.209. The packaged ONNX comes from the verified `best.pt`. The workspace overhead clip has six manually reviewed boardings, and the v6 ONNX recorded all six at frames 344, 362, 421, 539, 646 and 709. | Ship v6 for the overhead pilot. |
| YOLOv8n head detector v7 | 6 of 6 fine-tuning epochs after resuming an interrupted run, 416 px, 3,189 training images and 733 validation images | SCUT-HEAD Part B test mAP50 improved from 0.573 to 0.787. The overhead reference clip logged seven entries for six reviewed passengers. | Keep as a research candidate. |
| Standalone density neck and Bayesian variant | 20 of 20 and 8 of 8 epochs respectively. The selected checkpoints were epochs 17 and 7. | Density is available in the research runtime. Spatial validation lost true exits in reverse playback, and temporal validation remains opt-in. | The Pi pilot uses the detector and tracker only. |

V6 and v7 completed their planned fine-tuning schedules, and both produced usable model checkpoints. V6's training and regression results justify a first overhead-camera pilot. The validation curve alone cannot establish that more training would help. The strongest next measurement is performance on held-out crossings from the actual mount, including lighting changes, crowded doors and both directions. Earlier workspace evaluation records include failures on other camera angles.

The regression clip came from the correction-training source. It is useful for catching changes between the PyTorch checkpoint and the ONNX release, while route-wide accuracy and generalization require held-out footage. The Pi hardware gate includes camera capture and calibration, measured end-to-end FPS, and manually labeled crossing validation. A merged dual-head model and TensorRT work remain separate research and Jetson work items.

Workspace evidence includes `review/investigation/head_v6_training.log`, `review/investigation/v6_final_bus_events.csv`, `runs/detect/head_research_v7/results.csv`, `review/investigation/v7_final_bus_events.csv`, the two density training histories, and `docs/external_video_validation.md`.
