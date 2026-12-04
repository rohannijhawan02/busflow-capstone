# Density counting: implementation and validation

See [research_sources.md](research_sources.md) for the latest paper/code/data
review and training changes. The sections below include historical experiments.

## Latest results and research implementation (2026-10-09)

The learned-neck run finished twenty epochs and selected epoch 17. Main-clip
visible-head MAE is 0.545 on nine regression frames; spatial L1 is 3.314 versus
10.341 for a same-count uniform map. Four unseen frontal frames have MAE 0.998;
five unseen empty frames average 0.159 false heads. These small sets do not
establish independent whole-video accuracy.

An explicit, optional spatial crossing validator now integrates head density
inside each observed event track box. It validates each candidate separately,
preserving nearby people and simultaneous opposite-direction events. Accepted
events and rejected events have separate CSVs. On early v6, a complete 1,499
frame integration retains all six real boardings and rejects the false strap
crossing at frame 366 (head mass 0.0325). Continuous density flow ends at 6.413
IN / 0.555 OUT and is reported separately from confirmed passenger totals.

The completed density checkpoint with final v6 keeps six forward entries but
only four of six reversed exits at the experimental mass threshold 0.25.
Therefore spatial validation remains off by default. Neither that threshold
nor a matching forward total proves that density can independently count exits.

Implemented optional Bayesian point supervision using the published background
likelihood and one expected count per head plus zero background count. Empty
images penalize all predicted mass; letterbox padding cannot receive head
credit. The separate eight-epoch fine-tuning experiment uses corrected v6 data,
the completed density checkpoint, and 20% expected empty-image sampling. Its
results must pass regression and unseen-frame checks before promotion.

Its immutable epoch-3 snapshot lowers average unseen empty-frame density from
0.159 to 0.022 heads, and main spatial L1 from 3.314 to 2.805. Main visible-head
MAE rises slightly to 0.589 and unseen frontal MAE rises to 1.136. The reversed
exit audit still keeps only four events. This supports the background-loss
hypothesis but does not establish preserved recall or standalone IN/OUT accuracy.

`tools/audit_density_crossings.py` replays every cached detector frame but runs
density only on candidate event frames. It uses the same stateless spatial
validator and actual video RGB. The early-v6 forward/empty/reverse check needs
13 density frames and 3.4 seconds. This is an efficient offline review path;
it does not evaluate continuous flow or recompute detector predictions.

## What the research changes

[Counting People by Estimating People Flows](https://arxiv.org/abs/2012.00452)
models conservation of people across space and time. A density integral is a
visible-person estimate; direction requires temporal motion evidence. This
motivates measuring motion on consecutive RGB frames and integrating density
times the normal component of velocity across the finite door centerline.
Our Farneback implementation is an engineering baseline, not a reproduction
of the paper's learned people-flow network.

[Tracking-by-Counting](https://arxiv.org/abs/2007.09509) jointly solves
detections and trajectories over a video using a network-flow formulation.
Independent local heatmap peaks do not implement that method. The runtime
therefore does not turn arbitrary density peaks into passenger IDs or add
density flux to the existing tracked crossing totals.

[CSRNet](https://arxiv.org/abs/1802.10062) uses convolutional visual features
and dilated convolutions for density regression. The new experimental
`pyramid_yolo` model uses a frozen pretrained YOLOv8n visual encoder at three
resolutions, followed by a trainable density head. It consumes RGB features,
not predicted boxes. Its full encoder is saved in the density checkpoint.
The `pyramid_yolo_neck` variant includes the learned head-detection neck
features, which were omitted by the shallower encoder variant. It trains at
384 px with stronger whole-image count supervision. Both variants regress
density directly; neither synthesizes density from detection coordinates.
The neck variant preserves image aspect ratio with letterbox padding. The
checkpoint and ONNX metadata record this transform, and training labels and
inference both exclude padding while preserving each head's density mass.
Older stretch-trained checkpoints retain their original preprocessing.

## Fixes implemented

- Each labeled head contributes exactly one unit of density, including at
  image borders. Invalid centers raise an error instead of silently transferring
  their mass to other heads.
- New density models use Softplus output, with small initial positive mass.
  The old final ReLU could produce zero outputs with no useful gradient.
- Training supervises spatial maps, local tile counts, and whole-image counts.
  Epoch selection considers count error and spatial error together.
- FDST training now requires a separate validation split. The FDST test split
  is no longer used to choose an epoch. FDST remains available locally; current
  bus density training uses head-only bus/SCUT annotations and reviewed
  correction data rather than street counts alone.
- Runtime density integration uses the rotated door polygon.
- Optical flow uses RGB frames. A changing density map on a static RGB image
  cannot manufacture directional motion.
- Flux uses the finite line and its camera-specific inward normal, including
  horizontal and rotated doors. It reports fractional inflow/outflow estimates.
  Cumulative density flow estimates reset when the camera gate changes or the
  user resets the run. They remain separate from confirmed tracked counts.
- Density resizing preserves the predicted integral. The UI distinguishes
  visible heads, heads in the door zone, RGB motion, and confirmed IN/OUT.

## Evidence and current limits

The original model on 11 public bus test images had count MAE 1.143, but its
spatial L1 was 4.983 versus 4.752 for a uniform map with the same count. Its
count metric did not demonstrate reliable head localization.

The new small-CNN snapshot still failed bus validation: 15 validation images
had count MAE 1.749 and spatial L1 5.542, worse than the same-count uniform map
(5.456). Nine fully annotated video5 frames had MAE 7.583. That snapshot is
rejected for use as a bus counting model. Sixty-epoch training remains an
experiment; completion of training alone is not an acceptance gate.

The feature-based candidate is training on the expanded head dataset. Its
results must be inspected before promotion. Video5 supplies correction training
data, so checks on that clip are regression evidence. Public image splits also
share video sequences; see `review/investigation/sequence_split_audit.json`.
Their metrics must not be presented as unseen-video accuracy.

Code tests cover individual head mass at borders, invalid-label handling,
self-contained density checkpoint loading, frozen encoder behavior, rotated
ROI integration, static RGB with changing density, and one-person flux in
both directions across four gate orientations. Synthetic flux tests prove
geometry and units, not trained-model accuracy on bus footage.

Acceptance still requires bus-specific count/spatial checks, empty-scene
checks, real-video density/motion review, and confirmation that optional density
does not change the six verified tracked entries. Directional density flux
remains experimental until it passes those video checks.

## Completed runs and additional checks (2026-10-09)

The small CNN completed all 60 epochs. Its final checkpoint has visible-head
MAE 1.40 on the nine annotated main-clip frames. Spatial L1 is 9.17 versus 9.35
for a same-count uniform map, and visual heatmaps concentrate on rails and
fixtures. Its 11-image public bus test has MAE 1.35. These results do not
establish useful localization. Its original training process mislabeled the
combined selection score as `best_val_count_mae`; checkpoint metadata has been
corrected, with an original backup and identical network weights verified.

The shallow feature-pyramid run completed 30 epochs. Its epoch-20-best snapshot
has MAE 1.64 on four manually annotated unseen frontal bus frames and predicts
0.108 heads on average on five unseen empty indoor frames. On the complete main
clip, its independent continuous flux produces 10.57 in / 0.94 out versus the
six actual entries and zero exits. It fails the directional counting check.

An early learned-neck snapshot reduces visible-head MAE to 1.08 on the nine
main-clip regression frames, with spatial L1 6.26 versus uniform 11.61. On the
four unseen frontal frames, MAE is 0.81 and spatial L1 3.56 versus uniform 4.96.
These are small checks, not a passing whole-video accuracy claim. The 20-epoch
run and full integration verification remain active.

Held-out density evaluation now excludes letterbox padding, matching runtime
counts, and reports padding mass separately. A constant-map integration test
confirms that evaluation and runtime agree. Detection replay previously ignored
an explicit density checkpoint; it now runs the supplied checkpoint on video
frames while preserving cache frame alignment and cleanup. Replay does not
recompute detector predictions, so detector accuracy still requires fresh
inference runs. The full density integration run must confirm actual density
availability and unchanged confirmed passenger events.

External frame annotations are in `data/external_videos/density_front_reference.json`
and `density_empty_reference.json`; neither clip is used for training. The
head-correction source supplies training/regression data, and its old bag-positive
label has been corrected in v6. Existing running training datasets stay immutable.
