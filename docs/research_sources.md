# Research applied to bus detection and counting

Reviewed 2026-10-09. These are papers, author implementations and original
dataset pages. Published crowd-benchmark results do not establish accuracy on
this bus camera. Code inspection and local validation determine what we adopt.

## Papers and author code

| Work | Relevant finding | Application here |
| --- | --- | --- |
| [Bayesian Loss, ICCV 2019](https://arxiv.org/abs/1908.03684), [author code](https://github.com/zhiheng-ma/Bayesian-Crowd-Counting) | Supervise one expected count per annotated head and zero background count; empty images target zero total mass. | Added optional point-based density supervision, background likelihood and empty-image balancing. Training uses the published Eqs. 8–14; the repository's background-distance expression differs from Eq. 14. |
| [DM-Count, NeurIPS 2020](https://arxiv.org/abs/2009.13077), [author code](https://github.com/cvlab-stonybrook/DM-Count) | Normalized density/point distributions use optimal transport, alongside separate count and total-variation losses. | Confirms that accurate total count alone is inadequate. Retain spatial evaluation and the same-count uniform baseline. Its published VGG19 trainer requires CUDA; our CPU training does not claim to reproduce DM-Count. |
| [CSRNet, CVPR 2018](https://arxiv.org/abs/1802.10062) | Pretrained visual features and dilated convolution support density estimation. | Our existing experimental density network uses transferred YOLO features and a dilated head. This architecture is a local adaptation, not CSRNet weights. |
| [Counting People by Estimating People Flows](https://arxiv.org/abs/2012.00452), [author code](https://github.com/weizheliu/People-Flows) | Consecutive RGB frames predict flows to neighboring cells, with density reconstruction and cycle consistency. Boundary cells permit people to enter/leave the image. | Count conservation and temporal evidence motivate finite-door flux checks. Our Farneback flux is a baseline; it does not reproduce their learned flow network. |
| [Tracking-by-Counting](https://arxiv.org/abs/2007.09509) | Joint detection/trajectory optimization uses density count constraints and network flows over the video. | Supports investigating offline processing. Our event-density validation is a smaller adaptation and does not implement this global integer program. Verified an event-only offline audit that reuses the actual runtime validator. |
| [ByteTrack, ECCV 2022](https://arxiv.org/abs/2110.06864), [author code](https://github.com/FoundationVision/ByteTrack) | Low-score detections can continue established tracks; new tracks require stronger evidence. | Keep two-stage association, observed-only crossing confirmation and stronger track initialization. Inspect detector thresholds as well: discarded boxes cannot be recovered by the tracker. Our lightweight motion/greedy association differs from official Kalman/LAP ByteTrack. |

Downloaded reading copies and SHA-256 provenance are in `review/research`.
Bayesian author code and People-Flows are GPL-3.0; DM-Count is MIT. Our new
Bayesian loss was written from the published equations and imports no author
repository code. Dataset access conditions are independent of code licenses.

## Dataset suitability and access

| Dataset | What it supplies | Decision and status |
| --- | --- | --- |
| [SCUT-HEAD Part B](https://github.com/HCIILAB/SCUT-HEAD-Dataset-Release) | Internet head boxes, different appearances and viewpoints; official train/val/test lists. | Downloaded the author's 2,405-image ZIP (292,102,089 bytes). Original lists: 1,443 train / 462 val / 500 test. Research/academic use only. Conversion repaired 62 zero-dimension XML records using actual images. SHA checks found identical photos under different IDs across splits; the clean training addition excludes nine train and one val copies, retaining all test images. |
| [PMOF, 2026](https://swermuth.github.io/pmof/), [dataset](https://huggingface.co/datasets/swermuth/PMOF), [author code](https://github.com/swermuth/pmof-code) | Moving-vehicle overhead fisheye images, rotated **person**, clothing and bag boxes, track IDs, and empty-cabin frames. | Particularly relevant to bags/clothing and vehicle background. Gated access requires account/contact sharing; user input requested. CC-BY-4.0; 61.1 GB complete dataset. Person boxes cannot be relabeled as head boxes. Mostly seated cabin footage, not a ready-made door crossing benchmark. |
| [CrowdHuman](https://www.crowdhuman.org/) | Head, visible-body and full-body boxes with occlusions. | Useful for covered/partially visible heads and separate body models. Preserve head-box semantics and ignored regions; do not merge all three box types into one class. Source checked, not downloaded in this pass. |
| [JHU-CROWD++](https://www.crowd-counting.com/index.html) | 4,372 images, point/approximate head boxes, weather and scene diversity. | Useful for density generalization and sparse/difficult scenes. Large crowds differ from bus gates. Source checked, not downloaded. |
| [NWPU-Crowd](https://arxiv.org/abs/2001.03360), [author benchmark](https://www.crowdbenchmark.com/nwpucrowdloc.html) | Points and boxes, including negative distractor scenes. | Useful for testing false density responses to repeated nonperson objects. Source checked; not downloaded or included in current training. |
| [HT21 / CroHD](https://motchallenge.net/data/Head_Tracking_21/) | Head boxes with trajectory IDs across elevated-view video. | Better for identity-switch and occlusion evaluation than untracked crowd images. 4.1 GB imagery + 51.1 MB labels. Benchmark submissions closed; archived downloads remain listed. Not a bus counting dataset. |
| [CrowdFlow](https://github.com/tsenst/CrowdFlow) | Synthetic video with true optical flow and person trajectories; static and moving cameras. | Useful for flow geometry and motion error, not RGB bus appearance pretraining. Academic-use dataset; checked LICENSE is GPL-3.0 despite README describing the evaluation kit as MIT. Resolve that mismatch before importing kit code. |
| FDST, linked by [People-Flows authors](https://github.com/weizheliu/People-Flows) | Video density annotations. | Already local. Requires separate camera/sequence validation data. A street count metric cannot establish door IN/OUT accuracy. |

PCDS remains excluded from acquisition because it was unavailable. The UNICAMP
[bus project](https://github.com/LucasEsteves10/Bus_Passanger_Counter) is useful
for temporal sampling ideas, but its full original bus image database is not
publicly distributed; its image count is not a directional crossing method.

## Changes and evidence

1. Added `bus_counter/density_losses.py`: Bayesian expected head/background
   counts, explicit empty-scene loss, and letterbox-padding suppression. It
   supports variable-length point labels and preserves nearby individuals.
2. `tools/train_density_model.py` now supports `--loss bayesian`,
   `--empty-fraction` and `--init-checkpoint`. The separate candidate uses the
   corrected v6 dataset, 20% expected empty-image sampling instead of the
   natural 92/1,755 negatives, and starts from the completed density neck model.
   This is fine-tuning with a fresh optimizer, not interrupted-run resume.
3. `tools/audit_density_crossings.py` runs the runtime spatial validator on
   actual RGB event frames after replaying all cached detections. On early v6,
   it used 13 density frames in 3.4 seconds: forward kept six real boardings
   and rejected one strap event; empty produced zero. Reverse kept only four
   of six exits. Therefore the validator is still experimental.
4. Final v6 fresh detection logs six entries / zero exits on all 1,499 main
   frames. Reviewed detection examples: 8/8 blue/green dupatta heads, 11/12
   other heads, but 3/17 negative regions still have false boxes. Correct
   crossing totals do not imply that every detector box is correct.
5. The completed density neck checkpoint selected epoch 17. Main regression
   frames: visible-head MAE 0.545 and spatial L1 3.314 versus uniform 10.341.
   Four unseen frontal frames: MAE 0.998; five unseen empty frames: 0.159 false
   heads on average. These small checks are not a broad accuracy benchmark.
6. Final v6 plus that density checkpoint keeps six forward entries but only
   four reversed exits at minimum head mass 0.25. Rejected real events have
   mass 0.210 and 0.082. Blanket filtering of every detection would also reject
   weak real heads early in a trajectory. Density is not enabled by default.
7. The full suite passed **65 tests**, including count-equal background versus
   head localization, empty/padding gradients, overlapping head annotations,
   and image/point transform agreement. Training outcomes need video validation.
8. Created `data/processed/head_research_v7_clean_yolo`: 3,189 train images
   with 34,308 head boxes and 92 verified empty crops, 733 val images and 716
   test images. Its audit reports no malformed labels, decoding errors or
   exact cross-split duplicates. Existing bus video-group overlap remains.
   The rejected first merge is retained for audit; it is not used for training.
   Six-epoch v7 detector training starts from final v6 at a smaller learning
   rate and uses the clean merge. Candidates remain separate from production.
9. On the existing 216-image public test, final v6 improves precision/recall
   to 0.7878/0.7064 and mAP50 to 0.7665 at 640 px. On the newly acquired
   official Part B 500-image test at 416 px, its baseline precision/recall
   is 0.6683/0.5417 and mAP50 0.5729. The latter gives a separate comparison
   for the new-data training experiment. Do not compare the two datasets as
   if they measure the same conditions.
10. Fixed the older head-data merger: missing labels, malformed records and
    nonzero class IDs now fail instead of becoming negative examples or
    silently being relabeled as heads. Its sources still require semantic
    head-box review; numeric class checks cannot identify body boxes.
11. The Bayesian epoch-3 snapshot reduces false density on the five unseen
    empty frames from 0.159 to 0.022 heads on average. Main spatial L1 improves
    from 3.314 to 2.805, but main count MAE rises from 0.545 to 0.589 and unseen
    frontal MAE rises from 0.998 to 1.136. It still keeps only four reversed
    exits. Background supervision helps the intended failure, with a recall
    tradeoff that needs further validation. It is not promoted.

## Model selection gates

- Review all real passenger identities, not just a matching total.
- Measure covered-head recall and knee/hand/strap/bag false positives together.
- Evaluate empty scenes, real exits, crossings in both directions, occlusions
  and turnbacks; reversed video is a useful control, not a real-exit dataset.
- Separate clips used for correction training from unseen source videos.
- Keep source sequence groups together in future splits. Existing bus image
  splits share sequences; adding unrelated images does not repair that leakage.
- Compare density localization and false background mass, as well as MAE.
- Cache offline detections for reproducible recounting. Full video inference
  remains required to verify a new detector; the fast density audit measures
  event support, not continuous flow or new detector predictions.
