# Counting verification

## Why the count rule changed

The previous counter added an event when a track first entered the door zone,
even if the passenger turned back. It also merged events within 90 pixels,
which can hide two people walking together. The counter now requires one
observed track to start outside on one side, pass through the door gate, and
be observed twice on the opposite side. Predicted positions and tracks born
inside the gate cannot establish an origin.

This follows the tracked line-crossing approach in
[Ultralytics ObjectCounter](https://docs.ultralytics.com/reference/solutions/object_counter)
and [Supervision LineZone](https://supervision.roboflow.com/develop/detection/tools/line_zone/).
The door zone adds hysteresis so a head near the line is not counted on a
brief bounce.

## Detection data

The old merged detector set mixed head boxes with full-person boxes. Its
one-class label therefore had inconsistent box geometry. The new
`tools/prepare_detection_dataset.py` uses the local
`bus_people_head_good`, `bus_counter`, and `scut_head_yolo` head annotations
only. The other local full-person data remains useful for a separate person
detector, but its boxes should not be pooled into this head model. The
[Ultralytics dataset format](https://docs.ultralytics.com/datasets/detect)
is used throughout.

PCDS is unavailable here and is excluded from the current download plan.
Alternative bus clips have been downloaded and reviewed. Two unseen frontal
and side views each contain four completed boardings; calibrated full-person
tracking matches both totals with four visually checked distinct passengers.
The custom head detector undercounts these views. See
[external_video_validation.md](external_video_validation.md) for sources,
commands, controls and remaining failure cases.
[ChokePoint](https://arma.sourceforge.net/chokepoint/) provides portal video
for tracking tests, but its primary labels are identities rather than
door-entry totals.

## Reproducible review

Process every frame of a local clip and save the visual evidence:

```powershell
python -m bus_counter.cli run --source CameraModule\video5.mp4 --config configs\default.toml --model models\head_detector.pt --events-csv review\video5_events.csv --output-video review\video5_annotated.mp4
```

For manually reviewed event times, create a JSON file such as
`{"events":[{"frame":123,"direction":"entered"}]}`, then run:

```powershell
python tools/evaluate_events.py --truth review\truth.json --events-csv review\video5_events.csv --tolerance-frames 15
```

The tool reports event precision and recall as well as per-direction totals.
The first pass can save `--save-detections review\detections.jsonl`;
subsequent passes can use `--replay-detections review\detections.jsonl`
after changing the door zone. Replay checks frame alignment.
It also applies a higher configured confidence threshold to saved boxes.
Lowering confidence cannot recover detections absent from the original cache;
that requires fresh model inference. An explicit `--density-model` is evaluated
on decoded video frames during replay.

### Local bus-video check

**Latest check:** v4 at 416 px produces six confirmed entries, including the
blue/green dupatta passenger, with six visually checked distinct head events.
The v5 epoch-5-best checkpoint produces only five, missing the earlier
red-dupatta crossing; it is not suitable for promotion. A mislabeled bag crop
has been corrected in the next training dataset. The five-count baseline below
is historical and incomplete against the manually reviewed six passengers.
See [video5_investigation.md](video5_investigation.md) for the detection audit;
the embedded source counter must not be used as proof of correct counting.

The 1,499 decoded frames in `CameraModule/video5.mp4` show an embedded
counter changing from 17 in / 4 out near the start to 22 in / 4 out near
the end. With the original x=411..1496 gate, the model logged 2 in / 0 out.
The detection cache showed three more observed head tracks traversing the
right edge of the doorway outside that gate. With x=300..1810, the same
cached detections logged 5 in / 0 out at frames 346, 362, 420, 539, and 646.
All five were confirmed two-sided crossings. The optional inferred-origin
rule added no events on this clip.

This is a useful configuration check, not a verified accuracy percentage:
the source overlay may itself be an automated count, and event timing has
not been independently annotated.

### Second video

The 888-frame Getty sample is a different 768x432 camera view. The old
horizontal gate yielded no crossings despite visible boarding. Replaying
the same detections with a -40° diagonal gate yielded three visually
plausible entries at frames 360, 443, and 594. The clip has no trusted
entry/exit labels, so no count accuracy is claimed for it.
An image validation mAP and a plausible looking overlay do not establish
door-count accuracy. The embedded source overlay is not used as ground truth.

## Processing mode

For saved video, offline processing is the preferred accuracy path: every
frame is decoded, crossing times are logged, and the annotated output can be
reviewed. Live camera counting uses the same tracker and counter, but frame
dropping can erase crossing evidence. Frame skipping is off by default.
Density estimates are shown only as diagnostics because the local density
checkpoint has not been calibrated for door-crossing direction or this bus
camera. It does not add or veto passenger events by default.
