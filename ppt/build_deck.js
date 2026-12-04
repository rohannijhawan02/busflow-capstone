const fs = require("fs");
const path = require("path");
const PptxGenJS = require("pptxgenjs");
const ds = require("./design_system");
const { applyTheme } = require("./vendor/pptx-theme/apply_theme");

const ASSETS_JSON = path.join(__dirname, "assets", "visual_assets.json");
const OUT_PPTX = path.join(__dirname, "BusFlow_CPG_2026_50.pptx");
const PROJECT_ROOT = path.resolve(__dirname, "..");

function loadAssetsMap() {
  const raw = JSON.parse(fs.readFileSync(ASSETS_JSON, "utf8"));
  const map = {};
  for (const item of [...(raw.originals || []), ...(raw.crops || [])]) {
    const rel = item.relative_path.replace(/\\/g, "/");
    map[rel] = {
      ...item,
      path: path.resolve(PROJECT_ROOT, rel),
      width: item.width_px,
      height: item.height_px
    };
  }
  return map;
}

async function main() {
  const pres = new PptxGenJS();
  ds.initDeck(pres);

  const assetsByRel = loadAssetsMap();

  const modules = [
    "./slides/slides_01_05",
    "./slides/slides_06_10",
    "./slides/slides_11_14",
    "./slides/slides_15_17"
  ];

  for (const modPath of modules) {
    const mod = require(modPath);
    if (typeof mod.buildSlides !== "function") {
      throw new Error(`Module ${modPath} must export buildSlides(pres, assetsByRel, ds)`);
    }
    await mod.buildSlides(pres, assetsByRel, ds);
  }

  await pres.writeFile({ fileName: OUT_PPTX });
  await applyTheme(OUT_PPTX, ds.THEME);
  console.log(`Built and themed ${OUT_PPTX} (${pres.slides.length} slides)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
