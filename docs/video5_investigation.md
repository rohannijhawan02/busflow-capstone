# Video5 detection and counting investigation (updated 2026-10-09)

The user reported a missed sixth passenger wearing a dupatta and boxes on
knees. This supersedes treating agreement with the embedded source counter as
a satisfactory video check.

## Latest candidate result

Candidate v4 at 416 px produces six confirmed entries and zero exits over the
complete 1,499-frame clip. The five earlier passengers remain counted; the
blue/green dupatta woman contributes the sixth event at frame 709 (28.341 s).
`review/investigation/v4_bus_event_contact.jpg` shows the contributing head
for every event. The v4 input controls produce 6 in forward, zero events with
empty detections, and 6 out when reversed.

The frame-250 positive annotation was subsequently found to cover a bag rather
than the red-dupatta woman's head. Earlier 10/10 other-head figures are therefore
misleading. With the corrected and expanded annotations, v4 detects 8/8 dupatta
heads and 10/12 other heads at confidence 0.2, with false boxes in 3/14 marked
negative regions (a bag and overlapping backpack-strap regions).

The v5 epoch-5-best snapshot suppresses those marked false boxes but counts only
five passengers across the complete clip. It misses the red-dupatta crossing.
At frames 300 and 330 its correctly located red-head scores are only 0.029 and
0.016, respectively. A change to 416 px did not fix the regression. It is not
accepted as a replacement. Training continues, and a separate v6 dataset
corrects the twelve bad positive crops, adds the bag as a negative and provides
three wider single-head contexts before the crossing. The v6 run starts from v4
with a frozen encoder and a smaller learning rate. Production promotion and
final identity, false-box and crossing checks are outstanding.

This clip now supplies correction training data. Its recount is a regression
check, not independent model validation. No annotations or expected counts
are read by the live counting path.

## Original checkpoint investigation (historical)

## Count audit

The live command loads `models/head_detector.pt` and runs inference on the
video. It does not request detection-cache replay. Code review found no clip
names, event frame numbers, or preset passenger totals in the counting path.
The gate coordinates are camera calibration, and need adjustment for another
camera. The five logged frame numbers are outputs of tracking and counting.

`PassengerCountingPipeline.process_frame` passes detections to the tracker,
then tracked centroids to `SpatialStateMachine.update`, and adds its count
delta. Predicted/lost tracks are explicitly excluded from counting. The RGB
overlay also suppresses lost tracks, although prediction helps association
internally. No frame dropping was requested by the live command.

Replay controls using exactly the existing detections and configuration:

| Input | Entries | Exits |
| --- | ---: | ---: |
| Original order | 5 | 0 |
| All detections removed | 0 | 0 |
| Reversed order | 0 | 5 |

These establish input dependence in this test; they do not establish accurate
detection or prove that every video will reverse symmetrically.

Reproduce with:

```powershell
python tools/audit_detection_cache.py --cache review/video5_detections.jsonl --config configs/default.toml --output review/investigation/count_audit.json
```

The audit JSON includes each contributing box, confidence, and recent observed
centroids so counted events can be checked against source frames.

## Missed passenger

Two women enter close together at approximately 24–29 seconds: one wearing
yellow/cream, followed by one wearing blue/green. The yellow/cream woman's
track 63 produces the final recorded event at frame 646. The blue/green woman
has intermittent, inconsistently localized detections rather than a continuous
head track. The user's supplied screenshot confirmed the blue/green woman.

In the baseline cache, candidate tracks around the follower include IDs 70,
72, and 78. ID 70 is observed at frames 648–665, ID 72 at 666–668, and ID 78
at 699–700. These boxes must not all be assumed to be correct head labels:
clothing and body parts are also sometimes detected. ID 78 starts with a
centroid around (770, 442), inside the gate, with unknown crossing origin.
It cannot establish a complete crossing. Relaxing the counter to infer an
entry here would conceal the missing detection evidence.

Diagnostic inference used the unchanged checkpoint at 640, 960, and 1280 px
on eleven sampled frames (550–850, every 30 frames), with confidence lowered
to 0.05 only for inspection. Increasing resolution did not consistently recover
the covered head. Cropped-door probes with the new head model, old mixed-box
model, and generic YOLOv8n also failed to provide a reliable head track.

The generic full-person detector found the follower in several inspected
frames, particularly in the door crop at frames 610, 640, and 670. This is a
possible route for a separate body-context detector. These are body boxes;
their centroids and sizes differ from head boxes. Merging them directly into
head tracking can introduce duplicate passengers and incorrect gate crossings.
Five inspected frames do not validate a replacement detector or counting flow.

## False boxes

The sampled images contain boxes on non-head regions including clothing,
hands/arms, and vehicle fixtures. The user's knee boxes are consistent with
this false-positive problem; their exact frame/location is not yet identified.
A persistent false box can acquire a track. If it crosses the gate, it can
produce a false count. Being outside the gate or stationary prevents many such
boxes from counting, but does not make the detector accurate.

The event audit identifies the five contributing tracks. It must be visually
reviewed at event level before claiming that every count is a correct passenger.
Raising confidence alone can worsen covered-head misses; lowering it alone
adds false detections. Covered heads, similar-looking body parts, and bus
interior negatives need independent annotations and evaluation.

## Artifacts and next validation

- `review/investigation/dupatta_contact.jpg`: baseline sampled boxes.
- `review/investigation/tracks_700.jpg`: late, uncounted track with origin 0.
- `review/investigation/resolution_probe.json`: raw resolution probe results.
- `review/investigation/model_crop_probe.json`: model/crop comparisons.
- `review/investigation/count_audit.json`: input controls and event provenance.

Confirm the missed passenger's identity, the total six entries/zero exits, and
an example frame of a knee false positive. Then create human-reviewed event
labels and head/covered-head boxes, include hard negatives, and evaluate changes
on additional held-out clips. Keep this clip as a regression case; training
on it would disqualify it as an independent accuracy test.

Production weights, confidence thresholds, tracking, and counting rules were
not changed during this investigation. The sixth-passenger issue remains open.
