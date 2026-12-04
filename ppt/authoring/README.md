# Submission deck authoring

`base/` contains the initial editable deck generator and the showcase stills used by the deck. `revision/` contains the later slide generator, evidence images, and content data. Download the animated submission from the [GitHub release](https://github.com/rohannijhawan02/busflow-capstone/releases/tag/v1.0.0) to open and edit it directly in PowerPoint.

Both generators use a compatible `@oai/artifact-tool` runtime. If the package is installed outside Node's package resolution, set `BUSFLOW_ARTIFACT_TOOL` to its module's `file:` URL. From the repository root, run `node ppt/authoring/base/build.mjs` or `node ppt/authoring/revision/build.mjs` to write the editable draft into the corresponding folder.

The optional finalization scripts use the presentation authoring helper directory supplied in `BUSFLOW_PRESENTATIONS_SKILL`. They take the repository root as a positional argument and use `BUSFLOW_PYTHON` when provided. The motion and verification utilities rely on the Python packages imported in each script. PowerPoint rendering on Windows requires Microsoft PowerPoint and `pywin32`.

The separate [PptxGenJS deck](../build_deck.js) provides a build that uses the public npm dependencies in `ppt/package-lock.json`.
