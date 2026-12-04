# Current build status (2026-10-09)

## Latest verification

Evening continuation supersedes the training-state statements below:

- The old training PIDs were absent on inspection. Bayesian density completed
  all eight epochs (selected epoch 7); v7 had stopped in epoch 2. Its epoch-1
  checkpoint/results were backed up and the six-epoch run was resumed with its
  saved optimizer and settings. No dataset or production checkpoint was replaced.
- Opt-in temporal RGB-density validation is implemented. Final-v6 controls keep
  six entries, zero empty events and six reversed exits. Early-v6's false strap
  event is rejected; a separately configured one-frame occlusion allowance also
  preserves all six early-v6 reverse exits. See
  [temporal_density_validation.md](temporal_density_validation.md).
- Completed Bayesian epoch 7: main nine-frame MAE 0.504 and spatial L1 2.819;
  unseen frontal MAE 1.104; unseen empty false count 0.0124. Frontal recall remains
  weaker than the earlier neck model, so this is not a production promotion.
- **83 tests passed** in 119.65 seconds, including bounded temporal support,
  age/ID reuse, occlusion, expiry, reset, opposite directions, actual RGB/cache
  integration, reverse video alignment, and locked GUI controls.
- `tools/review_bus.ps1` explicitly launches the verified v6 candidate. Space
  pauses, H switches density view, and Q/Escape closes. Counting is locked for
  review; the older generic launch defaults remain unchanged. The density
  thumbnail now scales low per-pixel mass correctly.
- Actual exit footage was acquired from the official public PAMELA preview.
  Both initial head/body profiles fail the five manually reviewed prefix exits.
  The additional CODECRAFTERS overhead profile also fails (zero crossings).
  These failures are retained in
  [external_video_validation.md](external_video_validation.md), not counted as
  passing generalization evidence. No PCDS download was pursued.

The following bullets retain the earlier afternoon snapshot for comparison.

- Final v6 completed ten epochs. Fresh inference on all 1,499 main-video frames
  gives six distinct confirmed boardings and zero exits. Forward/empty/reverse
  controls give 6 IN / 0 events / 6 OUT. Reviewed examples: 8/8 blue/green
  dupatta heads, 11/12 other heads, three raw false part boxes in 17 negative
  regions. Only one of those regions has a confirmed displayed false track.
- On the existing 216-image public test at 640 px, final v6 has precision
  0.7878, recall 0.7064, mAP50 0.7665 and mAP50:95 0.3129. On the newly
  acquired SCUT-HEAD Part B official 500-image test at 416 px, baseline mAP50
  is 0.5729 and recall 0.5417. Report each dataset/input size separately.
- The density neck completed twenty epochs; selected epoch 17 has main
  visible-head MAE 0.545, unseen frontal-frame MAE 0.998 and mean false empty
  count 0.159. Spatial localization improves, but optional density crossing
  validation keeps only four of six reversed exits at threshold 0.25. It is
  not enabled by default. An early full integration kept six true boardings
  and rejected one false strap crossing; raw density flow still has OUT noise.
- New web research downloaded Bayesian Loss, DM-Count and ByteTrack papers,
  reviewed author code, and acquired SCUT-HEAD Part B. Conversion repaired
  62 zero-size XML records. Ten cross-split duplicate photos were excluded
  from the training/validation addition, with all test copies retained.
- The clean research dataset has 3,189 train / 733 val / 716 test images,
  no exact cross-split duplicates and no image/label audit errors. Existing
  bus-video group overlap remains. V7 detector training (six epochs) and
  Bayesian/background density fine-tuning (eight epochs) are active, saving
  separate candidates. Production remains unchanged pending final gates.
- **65 tests passed**, including density point/background supervision,
  explicit empty labels, class consistency and spatial event CSV behavior.
  See [research_sources.md](research_sources.md) for sources and decisions.
- Bayesian epoch-3 snapshot improves unseen empty-frame estimates from 0.159
  to 0.022 false heads and improves main spatial localization, but slightly
  increases count error and still rejects two reversed exits. It remains an
  experimental candidate; the full run is active.

## Earlier candidate checks

- `models/head_detector_candidate_v4.pt` at 416 px logs six confirmed entries
  and zero exits across all 1,499 decoded video5 frames. The sixth event is the
  blue/green dupatta woman at frame 709 (28.341 s). All six event boxes were
  visually checked on distinct heads; the earlier five entries remain present.
- Audit controls: forward 6 in, empty 0 events, reversed 6 out. There are no
  runtime clip names, expected totals, or frame-triggered count presets.
- A semantic label review found that the frame-250 red-dupatta positive covered
  a bag. The earlier 10/10 other-head metric was therefore misleading. The
  corrected, expanded annotations give v4 8/8 dupatta heads, 10/12 other heads,
  and 3/14 marked negative regions with false boxes (bag and overlapping strap
  regions). The six distinct crossing events remain visually valid.
- A v5 epoch-5-best snapshot produces only five confirmed entries on the full
  clip: it retains the blue/green dupatta crossing but misses the red-dupatta
  crossing. It has zero false boxes in 14 reviewed negative regions, but only
  8/12 other-head examples. Changing input size to 416 did not restore the
  earlier recall. This snapshot is not suitable for promotion.
- Held-out public 216-image test at 640 px: precision 0.7752, recall 0.6904,
  mAP50 0.7549, mAP50:95 0.2991. The source splits share video sequences;
  these are image-level results, not unseen-video accuracy.
- Two newly downloaded bus clips each contain four completed boardings. The
  head candidate undercounted their frontal views. The local COCO person model
  with calibrated body gates logs four entries and zero exits on each, with
  four visually checked distinct passengers and successful empty/reverse
  controls. See `external_video_validation.md`.
- A full test run passed 52 tests, including runtime/evaluation agreement for
  letterbox density counts. After fixing density being silently ignored during
  detection replay, nine cache/fusion tests passed, including real video decode,
  density inference, frame alignment and cache cleanup. Final model verification
  remains outstanding.

## Earlier training setup and findings

The v5 head run uses 1,691 training images (800 additional supplied bus-head
images plus reviewed negatives), 12 epochs at 512 px, and all layers unfrozen.
Validation/test files were preserved. Density has a 60-epoch small-CNN
experiment, a 30-epoch feature-pyramid experiment, and a 20-epoch experiment
using the detector's learned neck features at 384 px. Candidates
are saved separately; production `models/head_detector.pt` is still the earlier
checkpoint pending final regression gates.

A v6 run now uses 1,755 images, ten epochs at 416 px, a smaller learning rate
and a frozen visual encoder starting from v4. Its dataset replaces the twelve
incorrect bag-positive crops, adds the bag as an explicit negative and provides
wider annotated views of the red-dupatta passenger. Its image/label audit has
no errors, validation/test files are identical to v5, and there are no exact
cross-split image duplicates. Sequence overlap remains: 92 train/val, 66
train/test and 30 val/test source video groups. Existing running v5/density
datasets were not modified. See `v6_dataset_integrity.json` and
`v6_label_correction_review.jpg` in `review/investigation`.

Density geometry, border mass, RGB motion, continuous gate flux, and evaluation
tools have been corrected. Early density snapshots still fail bus-specific
accuracy checks. Training completion alone does not establish usability;
validation and integration checks are outstanding. The 60-epoch small-CNN
and 30-epoch shallow-pyramid runs have finished. An early learned-neck snapshot
has visible-head MAE 1.08 on nine training-source bus frames and 0.81 on four
unseen frontal bus frames; these are promising but incomplete checks. See
`density_research_and_validation.md`.

The original oblique Getty clip remains undercounted, and the frontal night
clip failed its initial head/gate configuration. These are retained failure
cases, not passing benchmarks. The whole goal is not complete.

## Earlier baseline results (2026-10-08)

## Detection

- `models/head_detector.pt` is a new YOLOv8n head-only checkpoint trained
  for three CPU epochs at 416 px on 967 images drawn from the local
  `bus_people_head_good`, `bus_counter`, and `scut_head_yolo` sources.
  Training used 479 train and 272 validation images; 216 images were held
  out for testing. SHA-256 audit found no identical images across splits.
- Validation: mAP@0.5 = 0.426; mAP@0.5:0.95 = 0.147.
- Held-out 216-image test at 640 px: precision 0.708, recall 0.623,
  mAP@0.5 = 0.677, mAP@0.5:0.95 = 0.243.
- On the small `bus_counter/test` split (11 images, 26 heads), the new
  checkpoint scored mAP@0.5 = 0.821 versus 0.387 for
  `models/passenger_detector.pt`. The small split has high uncertainty.
- The old `data/processed/detection_yolo` merges head and person boxes
  under one class; it is retained only as historical data.
- ONNX inference now reads the exported model's static input size and
  reverses letterbox padding. A local 416 px ONNX/PyTorch frame check
  produced two detections in each mode with close centroids.

## Counting

- Counting uses confirmed, observed head tracks after a full door crossing.
  A track born in the zone, a U-turn, and tracker-predicted positions do
  not register a crossing. Nearby people are not spatially deduplicated.
- The optional density checkpoint is a diagnostic overlay only by default.
  Its FDST count error does not establish bus-door direction accuracy.
- Saved videos process every frame. `--events-csv` and `--output-video`
  provide review artifacts. Live display skips no frames by default.
- On `CameraModule/video5.mp4`, the original narrow gate logged 2 in / 0 out.
  Replaying the same detections with the calibrated x=300..1810 gate logged
  5 in / 0 out. This matches the change in the video's embedded counter
  (17/4 to 22/4), although that overlay is not independently verified truth.
- The existing density checkpoint had count MAE 1.143 on the 11 bus-head
  test images (26 heads total); this is an image count metric, not door flow.
- The 888-frame Getty sample produced detections in 815 frames. Its original
  horizontal gate yielded no events; a rotated gate aligned with the visible
  diagonal boarding path yielded three visually plausible entries. This
  sample has no independent count labels.
- `tools/evaluate_events.py` compares logged crossings to manually
  reviewed event timestamps when those labels are available.

## Data still needed

- More labeled RGB video from the actual bus camera, with one entry/exit
  timestamp per person, including crowding and U-turns.
- A larger held-out bus-door image set for detector selection.
- PMOF provides relevant moving-vehicle person/clothing/bag/background
  annotations, but account access/contact-sharing acceptance is needed from
  the user. PCDS acquisition is excluded because it was unavailable.

See [verification.md](verification.md) for review commands and source links.

## Follow-up video review

The user reported a sixth, missed passenger wearing a dupatta and false boxes
on knees. Agreement with the source overlay is therefore insufficient. A
follow-up audit confirmed that counts depend on detections (forward: 5 in,
empty: 0 events, reverse: 5 out). The follower in blue/green has intermittent
detections and fragmented tracks in the earlier checkpoint. The candidate
verification above supersedes the earlier unresolved-miss status. See
[video5_investigation.md](video5_investigation.md) for the evidence and limits.
