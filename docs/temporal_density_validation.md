# Temporal density validation (2026-10-09)

The optional `validator_mode = "temporal"` checks each confirmed crossing using
actual RGB density in the current head box or repeated recent support from the
same observed tracker ID. It does not create detections, infer origins, add
density flux to counts, or filter the detector before tracking.

Defaults for this mode are a 12-source-frame window, head mass >= 0.25 and at
least two supported observations. Current support still passes immediately,
as in spatial mode; history is used only when the current mass is weak.
Spatial mode and production defaults retain their existing behavior.

By default history clears on missing/predicted tracks, inconsistent track age, a position
jump larger than the smaller box dimension per frame, skipped/backward source frames,
geometry/dimension changes, unavailable density, or explicit reset. Evidence
cannot transfer between different IDs or unrelated nonoverlapping neighbors.
An explicit `validator_max_gap_frames = 1` profile may retain support across one
missing observation. Reacquisition must have exactly continuous track age and
bounded displacement; predicted boxes still cannot accept events. Longer gaps
discard evidence. The stricter default discards support immediately on occlusion.
A smooth ID switch between overlapping people cannot reliably be detected by
these checks. That limitation and generalization failures keep this opt-in.

Accepted and rejected CSV rows report current `head_mass` and
`supported_observations`. A historical maximum is never presented as current
mass. Temporal rejection is labelled separately from spatial rejection.

## Reproduce

```powershell
python tools/audit_temporal_density.py --cache review/investigation/v6_early_bus_detections.jsonl --cache review/investigation/v6_final_bus_detections.jsonl --config review/investigation/v6_density_temporal.toml --video CameraModule/video5.mp4 --density-model models/density_candidate_neck_letterbox.pt --output review/investigation/v6_temporal_neck_audit.json

python -m bus_counter.cli run --source CameraModule/video5.mp4 --model models/head_detector_candidate_v6.pt --density-model models/density_candidate_neck_letterbox.pt --config review/investigation/v6_density_temporal.toml --show --hold-at-end --no-realtime --events-csv review/investigation/v6_temporal_fresh_events.csv --output-video review/investigation/v6_temporal_fresh_review.mp4
```

The audit runs RGB density on every source frame in each direction and uses
the runtime fusion validator with cached detector boxes. Empty controls use
empty detector lists against those same real images. They test event creation,
not empty-scene model accuracy. Reverse is synthetic, not real exit footage.
The fresh CLI run additionally performs new detector inference and RGB optical
flow, exports events and video, and opens a visible review window.

Use `--lock-counting` for visible validation. An initial interactive run had its
ROI redrawn into a small top-right rectangle and was stopped after 661 frames.
Its `v6_temporal_fresh_*` artifacts are retained as a failed interactive run;
they must not be used as the fixed-profile result. The replacement artifacts
use the `v6_temporal_locked_*` prefix and keep the original calibrated geometry.

## Control results

| Neck model, cached detector | Forward IN | Empty events | Reverse OUT |
| --- | ---: | ---: | ---: |
| Final v6, strict temporal | 6 | 0 | 6 |
| Early v6, strict temporal | 6 | 0 | 5 |
| Final v6, one-frame gap allowed | 6 | 0 | 6 |
| Early v6, one-frame gap allowed | 6 | 0 | 6 |

Both profiles reject the early-v6 strap event at source frame 366: mass 0.0113,
zero supported observations. The strict early-v6 reverse failure is the last
woman at frame 698, with one missing detector observation at frame 700 followed
by an observed reacquisition at 699. The single-frame-gap profile preserves
bounded same-ID evidence through that gap without changing the mass threshold.
It passes the same age-reuse, expiry, predicted-event, geometry-reset and
opposite-direction tests. It remains an experiment rather than a default.

The strict neck audit infers density on all 2,998 forward/reverse RGB frames.
Completed Bayesian epoch 7 has the same strict-control totals (including the
early-v6 reverse miss) and the same passing single-frame-gap totals. These
Bayesian checks use event-window inference, not continuous optical flow.
The optional `--event-windows` optimization decodes all frames but runs density
only within the configured history before planned tracker events. The runtime
validator still advances on every frame; no evidence outside this bounded
window can affect an event. Reports explicitly identify this optimization.
Reverse decoding uses bounded blocks with tested source-frame/RGB alignment.

## Completed Bayesian experiment

All eight epochs finished. The selected checkpoint is epoch 7 with validation
count MAE 1.1649, spatial L1 4.9969 and combined selection score 6.1618.
The immutable evaluated copy is
`review/investigation/density_bayesian_final_snapshot.pt`.

| Evaluation | Completed neck | Bayesian epoch 7 |
| --- | ---: | ---: |
| Main nine-frame count MAE | 0.545 | 0.504 |
| Main spatial L1 | 3.314 | 2.819 |
| Unseen frontal four-frame count MAE | 0.998 | 1.104 |
| Unseen frontal spatial L1 | 2.905 | 2.850 |
| Unseen empty five-frame mean false count | 0.159 | 0.0124 |

The improved empty/background behavior does not establish reliable unseen-head
recall or directional counting. These are small annotated frame sets; the main
clip contributes correction training and is regression evidence. No density
candidate was promoted to production.

## UI and timing

Space pauses/resumes video without advancing the tracker or density history.
Q/Escape closes the window. Reset clears temporal support and old event flashes.
The overlay explicitly identifies temporal density validation. Review MP4s are
finalized before holding the last frame open. CLI processing FPS excludes video
decode, drawing, export and playback waits and is not end-to-end camera FPS.
Concurrent CPU training also affects measured speed.

Cached recounting can alter geometry/thresholds and reproduce events quickly;
it cannot restore detections that were never cached. New density inference may
reject false events but can also lose true ones. Speed alone is not accuracy.
