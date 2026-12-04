const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ICONS_DIR = path.join(__dirname, "assets", "icons");
fs.mkdirSync(ICONS_DIR, { recursive: true });

const LUCIDE_DIR = path.join(__dirname, "node_modules", "lucide-static", "icons");

const ICON_SPECS = [
  ["bus", "0D9488"],
  ["bus", "FFFFFF"],
  ["users", "0D9488"],
  ["users", "2563EB"],
  ["camera", "0D9488"],
  ["camera", "2563EB"],
  ["map-pin", "D97706"],
  ["map-pin", "0D9488"],
  ["clock", "D97706"],
  ["clock", "2563EB"],
  ["cpu", "0F172A"],
  ["cpu", "2563EB"],
  ["server", "0F172A"],
  ["server", "0D9488"],
  ["database", "2563EB"],
  ["shield-check", "059669"],
  ["shield-check", "0D9488"],
  ["wifi", "0D9488"],
  ["radio", "D97706"],
  ["layers", "2563EB"],
  ["layers", "0D9488"],
  ["target", "0D9488"],
  ["target", "E11D48"],
  ["trending-up", "059669"],
  ["activity", "0D9488"],
  ["activity", "2563EB"],
  ["alert-triangle", "E11D48"],
  ["alert-triangle", "D97706"],
  ["check-circle-2", "059669"],
  ["check-circle-2", "0D9488"],
  ["book-open", "2563EB"],
  ["code-2", "0F172A"],
  ["layout-dashboard", "2563EB"],
  ["smartphone", "0D9488"],
  ["navigation", "D97706"],
  ["git-branch", "2563EB"],
  ["award", "D97706"],
  ["user-check", "0D9488"],
  ["graduation-cap", "2563EB"],
  ["wrench", "0F172A"]
];

async function generateIcons() {
  let count = 0;
  for (const [name, hex] of ICON_SPECS) {
    const svgPath = path.join(LUCIDE_DIR, `${name}.svg`);
    if (!fs.existsSync(svgPath)) {
      console.warn(`Missing icon: ${name}`);
      continue;
    }
    let svg = fs.readFileSync(svgPath, "utf8");
    svg = svg.replace(/stroke="currentColor"/g, `stroke="#${hex}"`);
    svg = svg.replace(/width="24"/g, 'width="128"').replace(/height="24"/g, 'height="128"');
    const outPath = path.join(ICONS_DIR, `${name}_${hex}.png`);
    await sharp(Buffer.from(svg)).png().toFile(outPath);
    count++;
  }
  console.log(`Generated ${count} crisp PNG icons in ${ICONS_DIR}`);
}

generateIcons().catch((err) => {
  console.error(err);
  process.exit(1);
});
