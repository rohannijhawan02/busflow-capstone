# Dataset Allocation And Local Layout

Place downloaded datasets under `data/raw/<dataset_key>/`. The project does not auto-download these archives because several sources require logins, license review, or manual terms acceptance.

| Dataset Key | Module | Expected Path | Purpose |
| --- | --- | --- | --- |
| `scut_head` | Detection | `data/raw/scut_head` | Head detection pretraining; Parts A and B downloaded. |
| `bus_people_head_good` | Detection | `data/raw/bus_people_head_good` | Bus head examples. |
| `bus_counter` | Detection | `data/raw/bus_counter` | Doorway passenger counting scenes. |
| `busph_2` | Detection | `data/raw/busph_2` | Bus passenger head/shoulder variation. |
| `hihi159753` | Detection | `data/raw/hihi159753` | Additional transit passenger labels. |
| `bus_passenger_mask_rcnn` | Detection | `data/raw/bus_passenger_mask_rcnn` | Check annotation geometry; body boxes require a separate person dataset. |
| `fdst` | Density | `data/raw/fdst` | Density regression heatmap training. |
| `chokepoint` | Re-ID | `data/raw/chokepoint` | Appearance identity under lighting shifts. |
| `chelkatun_overhead` | Re-ID | `data/raw/chelkatun_overhead` | Overhead view identity robustness. |
| `kentkart_passenger_detection` | Re-ID | `data/raw/kentkart_passenger_detection` | Transit passenger appearance examples. |

## Keep annotation targets consistent

Head detection/density datasets use class `0 head`. Person/body detectors use
class `0 person` in separate datasets and camera profiles. A body rectangle
cannot be converted into a head rectangle by changing its class ID. PMOF
person/clothing/bag boxes therefore do not directly belong in head training.
CrowdHuman supplies a distinct head rectangle that can be used.

SCUT-HEAD VOC entries sometimes use the name `person` for **head** rectangles;
their geometry and dataset definition establish the target. Review image/box
examples in addition to class names. Missing labels are errors; a verified
empty image requires an explicit empty label file.

Recommended converted layout:

```text
data/processed/detection/
  images/train
  images/val
  labels/train
  labels/val
data/processed/density/
  images/train
  maps/train
  images/val
  maps/val
data/processed/reid/
  train
  val
```

## Manual Download Required

After downloading, check folder availability with:

```powershell
python tools/verify_datasets.py
```

That command checks availability, not label quality. Before training, run the
image/label/hash audit and inspect representative crops:

```powershell
python tools/audit_head_dataset.py --data-root data/processed/head_research_v7_clean_yolo --output review/investigation/v7_clean_dataset_integrity.json
```

See [research_sources.md](research_sources.md) for checked paper/code links,
new datasets, download status, annotation compatibility and access conditions.
SCUT-HEAD Part B is downloaded; PMOF requires the user's account access step.
