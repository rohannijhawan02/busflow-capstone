# Additional bus video validation (2026-10-09)

Videos were found in public passenger-counting repositories, downloaded to
`data/external_videos`, and checked locally. Source URLs, hashes, dimensions,
and frame counts are in `download_manifest.json`. None of these clips is used
for detector or density training. PCDS was not retried.

## Reviewed clips

| Clip | Visible completed boardings | Head candidate v4 | Person detector with body gate |
| --- | ---: | ---: | ---: |
| `busoccupancycounter_input.mp4` | 4 | 2 in / 0 out | 4 in / 0 out |
| `Kunal-ghogare_busfinal.mp4` | 4 | 2 in / 0 out | 4 in / 0 out |

The side clip's fifth passenger has not boarded when it ends. The front clip
has four distinct passengers: red coat, black coat, bald man, and brown sweater.
Each verified event box was checked on a distinct real passenger. Empty caches
produce zero events; reversed caches produce four exits for each clip.

The default overhead head detector is a poor choice for a frontal view where
heads can disappear before crossing the selected gate. `detection_target =
"person"` now explicitly permits a full-person model and its appropriate
aspect ratios. Model metadata is checked to prevent silently using a person
checkpoint as a head detector. Heads and body boxes are not fused together.

The person checks use the local generic COCO `yolov8n.pt`, not a newly custom
trained body detector. Gates were calibrated on the visible paths in these
clips. These are checks after camera calibration, not proof of zero-setup
generalization, and they cover boarding only. Real exit and crowded door footage
is still needed for broader deployment claims.

## October 9 evening continuation: failures and actual exits

Fresh v6 inference on all 614 frames of the CODECRAFTERS overhead demo gives
0 IN / 0 OUT with `review/investigation/external_overhead_head.toml`.
The derived `external_overhead_active_picture.mp4` removes black margins
(source crop x=0..374, y=150..421; the encoder stores 374x272). Source footage
and burned-in upstream annotations are retained unchanged in the original.
Head observations are intermittent and many start after the gate; the reviewed
boxes are in `overhead_v6_boxes.jpg`. Visible boardings make this a failed
configuration. A distinct-identity full count remains unfinished, and the
upstream counter is not ground truth.

Downloaded the official public
[PAMELA alighting preview](https://videodatasets.org/PAMELA-UANDES/whole_data.html)
to `data/external_videos/PAMELA_overview_alight_sample.mp4` (760 frames, 352x288,
25 fps). The source describes a full-scale metropolitan train laboratory model,
not an operating bus. Its publicly embedded preview was accessible; full-data
access requires author credentials. No credential request or email was sent.
URL, SHA256 and restrictions are recorded in the download manifest.

The first 140 frames were reviewed independently: five distinct people complete
alighting; the person already on the platform at frame zero is excluded. See
`data/external_videos/pamela_prefix_reference.json` and `pamela_first160.jpg`.
Both the v6 head profile and separate COCO person profile count **zero** of those
five exits. Full-video results are 0 IN / 2 OUT (v6 heads) and 1 IN / 3 OUT
(COCO bodies); full-video manual ground truth is not complete. These are failures,
not a claim of two or three actual passengers. Artifacts and prefix comparison
are in `review/investigation/pamela_validation.json` and the `pamela_*` caches,
events, logs and annotated MP4s. No downloaded preview was used for training.

## Reproduce

```powershell
python -m bus_counter.cli run --source data/external_videos/busoccupancycounter_input.mp4 --model yolov8n.pt --config configs/external_side_body.toml --show --hold-at-end
python -m bus_counter.cli run --source data/external_videos/Kunal-ghogare_busfinal.mp4 --model yolov8n.pt --config configs/external_front_body.toml --show --hold-at-end
```

Verified annotated outputs:

- `review/investigation/external_side_body_verified.mp4`
- `review/investigation/external_front_body_verified.mp4`
- `review/investigation/side_body_event_review.jpg`
- `review/investigation/front_body_event_review.jpg`

## Other downloads

`CODECRAFTERS24/bus-people-counter` supplies an already annotated bus demo,
an empty indoor scene, and an indoor corridor clip. The indoor clips are useful
negative/general-door checks but are not bus counting evidence. The annotated
bus demo's embedded count is not treated as ground truth.

`Prashanthgowda18/Passenger_counting_project` supplies frontal night-time
boarding footage. The initial head/gate setup logged no events despite visible
boardings; this failed configuration is retained for review and is not a
verified counting result. The original oblique Getty clip also remains
undercounted; equal totals from two checkpoints did not preserve passenger
identity. Neither failed result is described as accurate.

Stock-preview watermarks remain intact. Public repository availability does
not establish permission to redistribute the footage. These downloads and
outputs are local validation artifacts.
