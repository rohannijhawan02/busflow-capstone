import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root=await (await import("node:fs/promises")).realpath(process.argv[2]);
const build=path.join(root,'ppt/authoring/base');
const skill = process.env.BUSFLOW_PRESENTATIONS_SKILL;
if (!skill) throw new Error('Set BUSFLOW_PRESENTATIONS_SKILL to the presentations helper directory.');
const python = process.env.BUSFLOW_PYTHON || 'python';
const helpers=path.join(skill,'container_tools');
const {finalizePresentation}=await import(pathToFileURL(path.join(helpers,'artifact_tool_utils.mjs')));
const result=await finalizePresentation({
 workspaceDir:root,
 candidatePath:path.join(build,'busflow-editable-draft.pptx'),
 finalPath:path.join(root,'ppt/CPG_2026-50_BusFlow_Submission_Static.pptx'),
 pythonExecutable:python,
 integrityValidatorPath:path.join(helpers,'inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(helpers,'inspect_presentation_layout_geometry.py'),
 explicitTotalSlideCount:18,
 requiredNativeChartOwnerSlides:[14],
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit'],
 fontPolicy:{basis:'design',families:['Arial']},
 materializeLiteralChartWorkbooks:true,
 verifyArtifactToolImport:true,
 receiptPath:path.join(build,'static-validation.json'),
});
console.log('Validated static PowerPoint', result.finalPath);
