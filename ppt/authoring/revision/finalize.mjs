import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root=await (await import("node:fs/promises")).realpath(process.argv[2]);
const build=path.join(root,'ppt/authoring/revision');
const skill = process.env.BUSFLOW_PRESENTATIONS_SKILL;
if (!skill) throw new Error('Set BUSFLOW_PRESENTATIONS_SKILL to the presentations helper directory.');
const python = process.env.BUSFLOW_PYTHON || 'python';
const helpers=path.join(skill,'container_tools');
const {finalizePresentation}=await import(pathToFileURL(path.join(helpers,'artifact_tool_utils.mjs')));
const result=await finalizePresentation({
 workspaceDir:root,
 candidatePath:path.join(build,'candidate.pptx'),
 finalPath:path.join(build,'release/final-static.pptx'),
 pythonExecutable:python,
 integrityValidatorPath:path.join(helpers,'inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(helpers,'inspect_presentation_layout_geometry.py'),
 explicitTotalSlideCount:19,
 requiredNativeTableOwnerSlides:[5,7],
 requiredNativeChartOwnerSlides:[14],
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','5','--require-native-table-slide','7'],
 fontPolicy:{basis:'design',families:['Segoe UI','Bahnschrift','Georgia']},
 materializeLiteralChartWorkbooks:true,
 verifyArtifactToolImport:true,
 receiptPath:path.join(build,'release-validation.json'),
});
console.log('Validated static PowerPoint', result.finalPath);
