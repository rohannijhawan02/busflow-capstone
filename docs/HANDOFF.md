# Bus person counting: handoff for a new chat

Last checked: 2026-10-09 14:23 IST. Workspace: `S:\Bus_new`.
Read this file and inspect the live processes/logs before continuing. The goal
is active and incomplete. Training processes were left running.

## 1. User's objective and priorities

1. Fix the missed last woman wearing a blue/green dupatta and knee/hand/strap
   false detections without losing the other passengers or changing true flow.
2. Improve detector/model training with more epochs and audited data.
3. Make RGB density counting useful, research papers/code/data, and validate
   density and tracking integration against videos.
4. Download alternative internet bus clips and verify detection and counts.
   **Do not pursue PCDS downloads; the user says that source is unavailable.**
5. The initial request also includes UI/usability improvements and comparison
   of offline postprocessing with live counting. These remain relevant.

The user repeatedly asked for a visible video run. One actual inference run
was opened in a foreground OpenCV window. When showing another run, make the
window visible; background logs alone do not meet that request. The latest
direct request was to research the web, followed by this handoff request.

## 2. Environment and operating constraints

- Windows PowerShell, Python 3.13, Torch CPU; CUDA unavailable.
- Approximately 16 GB RAM and 20 logical CPUs. Use four Torch/OMP/MKL threads
  per model job; avoid launching many more simultaneous jobs.
- No Git repository or applicable AGENTS.md was found earlier. Recheck if needed.
- Full filesystem/network access, approvals disabled. Do not request approval
  for routine investigation, reversible fixes, training or verification.
- Do not use subagents unless the user or applicable local instructions ask.
- Preserve active training datasets/checkpoints. Do not restart a live process
  merely because a tool observation timed out or its old session is unavailable.
- `curl.exe` reliably downloads public files; Python network clients have had
  resets and anonymous GitHub API has returned 403. Use official primary sources.
- No model has been promoted from these experiments. Production
  `models/head_detector.pt` is still the earlier three-epoch head model;
  `configs/default.toml` is also unchanged. Ordinary default launch therefore
  does **not** automatically use the verified final v6 candidate.

## 3. Processes confirmed alive at handoff

### YOLO v7 research-data training

- PID **14324**, old tool session **42491**.
- Latest observed: **epoch 2/6, batch 141/399**. Check the log for new progress.
- Log: `review/investigation/head_v7_training.log`.
- Actual run: `runs/detect/head_research_v7/` inside this workspace.
- Its `weights/best.pt`, `last.pt`, and `epoch0.pt` now exist. The epoch-1
  weights were saved around 14:17:30 IST. Do not treat a moving best.pt as final.
- Final destination after completion: `models/head_detector_candidate_v7.pt`.
- Dataset: `data/processed/head_research_v7_clean_yolo/data.yaml`.
- Command used:

```powershell
$env:OMP_NUM_THREADS='4'
$env:MKL_NUM_THREADS='4'
python -u tools/train_yolo_detector.py --data data/processed/head_research_v7_clean_yolo/data.yaml --base models/head_detector_candidate_v6.pt --epochs 6 --imgsz 416 --batch 8 --threads 4 --freeze 10 --optimizer AdamW --lr0 .0001 --save-period 2 --project S:/Bus_new/runs/detect --name head_research_v7 --output models/head_detector_candidate_v7.pt
```

### Bayesian/background density fine-tuning

- PID **18896**, old tool session **67669**.
- Latest completed: **epoch 7/8**; validation count MAE 1.165, spatial L1 4.997.
- Log: `review/investigation/density_bayesian_v1_training.log`.
- History: `review/investigation/density_bayesian_v1_history.json`.
- Candidate: `models/density_candidate_bayesian_v1.pt`, saved whenever the
  combined validation score improves. It may change while training runs.
- Dataset is immutable corrected v6; this run does not use the new Part B merge.
- Command used:

```powershell
python -u tools/train_density_model.py --data-root data/processed/head_expanded_v6_yolo --architecture pyramid_yolo_neck --resize-mode letterbox --init-checkpoint models/density_candidate_neck_letterbox.pt --loss bayesian --empty-fraction .2 --epochs 8 --max-train-samples 5000 --batch-size 8 --threads 4 --image-size 384 --lr .0001 --count-loss-weight .5 --output models/density_candidate_bayesian_v1.pt --onnx-output '' --history review/investigation/density_bayesian_v1_history.json
```

All prior v5/v6 YOLO, CNN density, shallow-pyramid density, and twenty-epoch
density-neck training jobs have finished. They should not be restarted.
The latest history-support investigation also finished successfully.

In a new chat, old tool sessions might be unavailable. Process IDs and logs
are the authoritative fallback:

```powershell
Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Select-Object ProcessId,CreationDate,CommandLine | Format-List
Get-Content review/investigation/head_v7_training.log -Tail 5
Get-Content review/investigation/density_bayesian_v1_training.log -Tail 5
```

## 4. Main video and detector evidence

`CameraModule/video5.mp4`: 1920x1080, approximately 25.0167 fps,
**1,499 decoded frames**. There are six actual boarders:

1. Red-dupatta woman.
2. Plaid-shirt man.
3. Blue-shirt man.
4. White-shirt man.
5. Cream/yellow woman.
6. Blue/green-dupatta woman.

The source's embedded counter is **not** ground truth.

### Final v6 is the current verified detector candidate

- Checkpoint: `models/head_detector_candidate_v6.pt`, ten epochs completed.
- Profile: `review/investigation/bus_416.toml`, input 416, confidence 0.20.
- Fresh full inference: **6 IN / 0 OUT** on all 1,499 frames.
- Event frames: **344, 362, 421, 539, 646, 709**, each on a distinct real head.
- Cache controls: forward 6 IN, empty zero events, reverse 6 OUT.
- Reviewed examples: **8/8 blue/green-dupatta head examples**, **11/12 other
  heads**. The missing other example is the red-dupatta head at frame 250.
- **3/17 negative regions** have raw false boxes: two overlapping regions
  covering the same strap box and one hand/clothing region. Only the hand
  region has a confirmed displayed false track. Known knee regions have no
  false boxes in this reviewed set. This does not prove every frame is clean.
- Existing 216-image public test at 640: P **0.7878**, R **0.7064**,
  mAP50 **0.7665**, mAP50:95 **0.3129**. Previous v4: P .7752, R .6904,
  mAP50 .7549. Those image splits share video groups; not unseen-video accuracy.
- New SCUT Part B official 500-image test at 416: P **0.6683**, R **0.5417**,
  mAP50 **0.5729**, mAP50:95 **0.2093**. This is the v7 comparison baseline.

Artifacts in `review/investigation/`:

- `v6_final_bus_run.log`, `v6_final_bus_events.csv`, `v6_final_bus_detections.jsonl`.
- `v6_final_bus_count_audit.json`, `v6_final_annotations_metrics.json`.
- `v6_final_public_test.log`, `v6_scut_b_official_test.log`.
- `v6_final_displayed_tracks_baseline.json`, `v6_final_displayed_tracks_init035.json`.
- `v6_final_threshold_sweep.json`.

Threshold experiments: confidence .35, stronger initialization .35, and
initialization .40 all preserve forward 6 / empty 0 / reverse 6 counts in
cache controls. Raising all detection confidence to .35 drops a weak real
blue/green head observation at frame 690. Stronger initialization .35 alone
does **not** remove the remaining displayed hand box. Do not claim it does.

### Important rejected/older candidates

- Original production model counts five and misses the last dupatta woman.
- V4 at 416 gives six true entries but still has part/bag false boxes.
- A v5 epoch-5-best snapshot gives five entries, losing the red-dupatta
  passenger. Its zero false-part examples do not justify promotion.
- Early v6 at confidence .20 gives **seven** entries: six true + false strap
  event frame 366. That cache is useful as a negative integration regression.

### Training annotation error fixed

`data/door_corrections.json` used to label a **bag** as the red-dupatta head at
frame 250: `[845,665,990,790]`. Correct head is `[875,900,1075,1080]`.
V6 replaces twelve bad positive training crops, adds explicit bag negatives,
and wider correctly labeled red-head contexts. Earlier 10/10 other-head
claims were misleading. Do not reuse the incorrect box as ground truth.

Current annotation file contains 20 positive examples, 17 negative regions,
nine exhaustively labeled full frames and three context crops. The clip is
used for correction training, so its checks are regression evidence.

## 5. Counting/runtime changes already implemented

- Head and person/body models have explicit `detection_target` metadata.
  Do not fuse body and head rectangles or relabel body boxes as heads.
- `LightweightByteTracker` uses high/low score association with motion,
  IoU/distance and minimum-hit confirmation. It is not official Kalman/LAP
  ByteTrack. Predicted/lost boxes cannot create crossings and are hidden.
- `SpatialStateMachine` requires an observed exterior -> finite gate ->
  opposite-side transition with confirmation. Born-in-zone and U-turn tracks
  do not count; inferred origin is off by default. Nearby people are not
  globally deduplicated by their crossing coordinates.
- Finite rotated/horizontal/vertical gates are supported.
- No runtime clip names, frame triggers or expected passenger totals are used.
  Annotations are for training/evaluation only.
- Detection cache supports frame/dimension checks, confidence filtering,
  fresh video decode and reproducible offline recounting. It cannot recover
  detections omitted by the original inference threshold.
- Explicit density during replay now runs on actual RGB; a previous bug
  silently ignored it. Cache cleanup/frame alignment is tested.
- Overlay distinguishes confirmed IN/OUT/occupancy, visible density heads,
  doorway density mass and experimental fractional flux. Density peaks do not
  manufacture passenger IDs. Independent density flux is never added to
  tracked counts.
- Accepted and rejected spatial-validation event CSVs are separate.
  Rejected CSV is derived as `<events stem>.rejected.csv`.

## 6. Density models, validation, and newest investigation

### Completed learned-neck model

- `models/density_candidate_neck_letterbox.pt`, selected **epoch 17 of 20**.
- Architecture `pyramid_yolo_neck`: frozen pretrained YOLOv8n visual/neck
  features, direct RGB density regression, dilated trainable head, Softplus.
- Self-contained checkpoint; no detector boxes create its density map.
- 384px letterbox preprocessing recorded in checkpoint. Real image content
  excludes padding; training/inference/evaluation preserve density integrals.
- Every labeled head has unit target mass, including at borders.
- Main nine regression frames: visible count MAE **0.545**, spatial L1
  **3.314** versus uniform map **10.341**.
- Four unseen frontal frames: count MAE **0.998**, spatial L1 **2.905**.
- Five unseen empty indoor frames: average false count **0.159**.
- Early epoch-5 full integration kept six real boardings and rejected one
  strap crossing from early v6. Continuous flux ended **6.413 IN / .555 OUT**;
  it is approximate/noisy, not exact standalone directional counting.

### Bayesian/background experiment

New code: `bus_counter/density_losses.py`. Implements Bayesian expected
head count one, background count zero, empty-image zero mass, and padding
suppression from the published ICCV 2019 equations. Point labels are training
inputs only. Trainer supports `--loss bayesian`, `--empty-fraction`, and
`--init-checkpoint` with transform/architecture checks.

Immutable evaluated snapshot:
`review/investigation/density_bayesian_early_snapshot.pt` (**epoch 3**).

- Empty false count improves **.159 -> .022**.
- Main spatial L1 improves **3.314 -> 2.805**.
- Main count MAE worsens slightly **.545 -> .589**.
- Unseen frontal MAE worsens **.998 -> 1.136**.
- Still not promoted; full run remains active.

Old small CNN (60 epochs) puts density on rails/fixtures despite plausible
counts and is rejected for localization. Shallow pyramid (30 epochs) has
main-video independent flux **10.57 IN / .94 OUT**, failing a six-entry clip.

### Current optional spatial validator and its limitation

- Config `review/investigation/v6_density_supported.toml` enables
  `validator_mode='spatial'`, minimum head mass **.25**.
- It integrates actual density inside each observed crossing track's bbox.
- Final v6 + final neck or Bayesian epoch-3 keeps six forward boardings but
  **only four of six reversed exits**. Head support is weak exactly when
  the two real events are confirmed. Thus validation stays off by default.
- Do not filter every detector box by density: weak true heads early in a
  track also have little density and could lose their crossing origin.

### New evidence obtained immediately before handoff

Created and ran `tools/audit_density_track_history.py` on the early-v6 cache
and completed neck model. It is **an investigation only**; no temporal
acceptance rule has been implemented yet.

Files: `review/investigation/v6_early_density_history_support.json` and `.log`.
Uses a twelve-frame window of **observed boxes from the same track ID** and
actual RGB density. Inference covered 80 unique source frames.

| Candidate event | Current mass | Maximum recent mass | Observations >= .25 |
| --- | ---: | ---: | ---: |
| False strap, forward 366 | .011 | .047 | 0 |
| Real last woman, reverse 698 | .135 | 1.469 | 10 |
| Real red-dupatta woman, reverse 332 | .082 | .704 | 8 |

All six real forward events also have at least nine supported observations,
except red forward with ten; other reverse events have twelve. This changes
the next action: investigate bounded temporal support for the same observed
track at crossing confirmation. Do not lower a global threshold just to fit
those two events. Test expiry, reset, ID reuse, predicted tracks, unrelated
neighbors, and simultaneous opposite directions. Verify full RGB integration,
false strap rejection and real exits before enabling anything by default.

Offline tools:

- `tools/audit_detection_cache.py`: detector-independent count controls.
- `tools/audit_density_crossings.py`: actual RGB density only at event frames;
  same current stateless runtime spatial validator, fast but not flow evaluation.
- `tools/audit_density_track_history.py`: observed historical support evidence.
- `tools/benchmark_density_video.py`: independent full-video density flux.
- `tools/evaluate_density_video.py`: fully annotated visible-head frames.
- `tools/evaluate_density.py`: image count/spatial/padding evaluation.

## 7. Datasets, research and downloaded external videos

### Training data

- V6: `data/processed/head_expanded_v6_yolo`, 1,755 train images,
  8,237 head boxes, 92 explicit empty training crops. Old held-out splits
  unchanged; no exact cross-split duplicates.
- New clean v7: `data/processed/head_research_v7_clean_yolo`, **3,189 train
  images / 34,308 head boxes / 92 empties**, 733 val, 716 test.
- Official SCUT-HEAD Part B ZIP downloaded to
  `data/downloads/SCUT_HEAD_Part_B.zip` (292,102,089 bytes).
- Raw: `data/raw/scut_head/SCUT_HEAD_Part_B`; converted:
  `data/raw/scut_head_part_b_yolo` with official split lists and data.yaml.
- Converter repaired **62** zero-dimension XML records using actual images.
- Official lists contain ten identical photos across splits under different
  IDs. Clean v7 excludes nine train copies and one val copy; retains all test
  photos. Initial unclean merge `head_research_v7_yolo` is retained for audit
  and must not be used for training.
- Clean audit: `review/investigation/v7_clean_dataset_integrity.json`, no
  decoding/label errors or exact duplicates. Base val/test files preserved.
- Video-source group overlap remains **92 train/val, 66 train/test, 30 val/test**.
  More unrelated images do not fix this. Do not claim unseen-video accuracy.
- `tools/prepare_detection_dataset.py` now rejects missing/broken/nonzero-class
  labels instead of silently making negatives or relabeling them as heads.
- `tools/convert_scut_head.py --official-splits` preserves original lists.
- `tools/prepare_research_head_dataset.py` builds fresh immutable clean merges.

### Research references and acquisition status

Read `docs/research_sources.md`: Bayesian Loss, DM-Count, CSRNet, ByteTrack,
People-Flows, Tracking-by-Counting, SCUT-HEAD, CrowdHuman, JHU-CROWD++, NWPU,
HT21/CroHD, CrowdFlow and PMOF. Three reading PDFs plus download SHA/URLs are
in `review/research`, manifest `review/research/download_manifest.json`.

PMOF is relevant moving-vehicle footage with person/clothing/bag labels and
empty-cabin frames, but its Hugging Face access requires user sign-in and
contact-sharing acceptance. An asynchronous question was sent; no answer has
arrived. Continue accessible data work while waiting. No emails were sent.
PMOF person boxes are not head boxes. PCDS is excluded.

### External videos with verified counts

Two newly downloaded bus clips were not used for training. With fresh COCO
`yolov8n.pt` body inference and calibrated body gates:

1. `data/external_videos/busoccupancycounter_input.mp4`: 281 frames, side view,
   four completed boardings; fifth striped man remains outside at EOF.
   `configs/external_side_body.toml`: **4 IN / 0 OUT**, distinct reviewed people,
   empty zero and reverse four exits.
2. `data/external_videos/Kunal-ghogare_busfinal.mp4`: 358 frames, frontal view,
   four completed boardings. `configs/external_front_body.toml`: **4 IN / 0 OUT**,
   four distinct people, empty zero and reverse four exits.

Head model undercounts those frontal views; body profiles are deliberate,
separate configurations, not a claim that the overhead head model generalized.
Calibration used the clips. Reverse controls are not real-exit benchmarks.
Provenance/hashes: `data/external_videos/download_manifest.json`.
Manual count reference: `data/external_videos/manual_count_reference.json`.
Density frontal/empty references are separate JSON files there, explicitly not
used for training. Four and five frames respectively are small sample tests.

Other downloaded cases:

- `CODECRAFTERS24_bus_video.mp4`: 614 frames, overhead bus demo, baked-in
  annotations; active picture approximately x0..375, y150..422 within black
  padding. `external_overhead_dense_review.jpg` exists. Needs distinct-identity
  manual truth and actual model validation. Upstream overlay says nine but
  **do not adopt that as ground truth**.
- `Prashanthgowda18_passenger_video.mp4`: night frontal bus, initial head run
  zero despite boardings; failure case, not a passing validation.
- Getty oblique clip: head runs count three but miss others; same total can
  represent different people. Full independent truth is not established.
- `CODECRAFTERS24_video.mp4`: indoor empty scene, five frames reviewed for
  negative density validation, not a bus/whole-video zero-count benchmark.

## 8. Tests and documentation

Latest full test run: **65 passed in 99.94 seconds**.
Log: `review/investigation/current_tests.log`.
It covers counting invariants, cache/density replay, actual decoded synthetic
video integration, accepted/rejected CSVs, head/background density loss,
empty/padding gradients, label consistency, geometry and rendering behavior.
It does not prove trained-model accuracy on every real bus video.
The newest history investigation changes no production runtime and was run
against real video/cache evidence after those tests.

Relevant docs: `docs/current_status.md`, `docs/video5_investigation.md`,
`docs/density_research_and_validation.md`, `docs/research_sources.md`,
`docs/external_video_validation.md`, `docs/datasets.md`, `docs/verification.md`.
Some docs retain explicitly historical candidate results; prefer newer artifacts.
README's statement that density cannot override crossings describes the default;
an explicit optional spatial validator now exists. Update wording when finalizing.

## 9. Concrete next work, in order

1. Reconfirm live training processes and preserve their datasets. Poll logs,
   results.csv/history and actual checkpoint metadata. Never restart on timeout.
2. Investigate/implement **opt-in temporal density support** using bounded recent
   observed evidence for the same ID, motivated by the new measured separation.
   Establish how it behaves under ID switches/occlusion before acceptance.
3. Verify temporal support against early-v6 false strap + all six real entries,
   empty control and all six reversed crossings; then fresh full RGB integration.
   Use unseen clips/actual exits and negative scenes too, not this single clip alone.
4. When Bayesian training completes, freeze the selected checkpoint and evaluate
   main nine frames, unseen frontal four, unseen empty five, spatial localization,
   actual crossing/flow integration and speed. Compare improvements and recall
   losses; do not select by total count MAE alone.
5. When v7 completes, run fresh full main inference with caches/events/video,
   reviewed 20-positive/17-negative checks, public 216 and SCUT Part B 500 image
   tests at matched input sizes. Inspect six identities and failure boxes.
   Compare best/last only to resolve a concrete regression, not endless trials.
6. Finish validating a different overhead bus clip and obtain actual exit/mixed
   flow evidence. Preserve supplied source overlays separately from manual truth.
   Improve the known oblique/night failures using appropriate camera profiles,
   resolution/crops and models; do not hide them in aggregate accuracy.
7. Decide production detector/config/density defaults from evidence. Preserve a
   rollback copy and model provenance. Current defaults still use the old model.
8. Export final review videos/event logs and usable launch commands/UI. Compare
   live inference speed and cached offline recounting; describe which actually
   improves accuracy versus only throughput/review reproducibility.
9. Audit the complete original goal before marking complete: missed passenger,
   false parts without lost people, audited stronger training, usable validated
   density integration, external video counts, UI and postprocessing findings.
   Remaining training or weak indirect evidence means the goal stays active.

### Useful commands for continuation

```powershell
# Actual final-v6 inference in a visible window; Q/Esc closes, holds last frame.
python -m bus_counter.cli run --source CameraModule/video5.mp4 --model models/head_detector_candidate_v6.pt --config review/investigation/bus_416.toml --show --hold-at-end

# Final detector correction checks; regression source, not unseen validation.
python tools/evaluate_detection_corrections.py --model models/head_detector_candidate_v6.pt --imgsz 416 --conf .2 --output review/investigation/v6_final_annotations_metrics.json

# Current density validator controls (known reverse failure).
python tools/audit_density_crossings.py --cache review/investigation/v6_final_bus_detections.jsonl --config review/investigation/v6_density_supported.toml --video CameraModule/video5.mp4 --density-model models/density_candidate_neck_letterbox.pt --output review/investigation/v6_final_density_crossing_audit.json

# Tests after a meaningful runtime change.
python -m pytest -q
```

Foreground window handling on this Windows machine: FindWindow was unreliable;
`Get-Process` with the correct `MainWindowHandle` plus Win32 ShowWindow/
SetForegroundWindow worked. Do not launch an invisible helper and claim playback
is visible. No new window was launched during the handoff request.
