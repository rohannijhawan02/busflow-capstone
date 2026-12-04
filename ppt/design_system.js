const path = require("path");
const fs = require("fs");

const ASSETS_DIR = path.join(__dirname, "assets");
const ICONS_DIR = path.join(ASSETS_DIR, "icons");

const THEME = {
  name: "BusFlowTransit",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "0F172A",     // Deep transit navy-slate (primary ink / dark canvas)
    lt1: "FFFFFF",     // Crisp pure white canvas
    dk2: "334155",     // Body slate ink
    lt2: "F8FAFC",     // Soft cool card surface
    accent1: "0D9488", // Signature Transit Teal
    accent2: "D97706", // Signal Transit Amber
    accent3: "2563EB", // Telemetry Blue
    accent4: "059669", // Verified Emerald
    accent5: "E11D48", // Alert Coral
    accent6: "E2E8F0", // Subtle Border / Divider Slate
    hlink: "0D9488",
    folHlink: "0F766E"
  }
};

// Direct hex palette for elements where pptxgenjs requires hex (shadows, chart gridlines, icon filenames)
const HEX = {
  navy: "0F172A",
  navyMid: "1E293B",
  slateDark: "334155",
  slateMuted: "64748B",
  white: "FFFFFF",
  surface: "F8FAFC",
  surfaceAlt: "F1F5F9",
  border: "E2E8F0",
  teal: "0D9488",
  tealTint: "F0FDFA",
  tealBorder: "99F6E4",
  amber: "D97706",
  amberTint: "FFFBEB",
  amberBorder: "FDE68A",
  blue: "2563EB",
  blueTint: "EFF6FF",
  blueBorder: "BFDBFE",
  emerald: "059669",
  emeraldTint: "ECFDF5",
  emeraldBorder: "A7F3D0",
  coral: "E11D48",
  coralTint: "FFF1F2",
  coralBorder: "FECDD3"
};

function freshShadow(opacity = 0.07) {
  return {
    type: "outer",
    blur: 8,
    offset: 2,
    angle: 90,
    color: "0F172A",
    opacity
  };
}

function initDeck(pres) {
  pres.layout = "LAYOUT_WIDE"; // 13.333" x 7.5"
  pres.author = "CPG 2026-50 (TIET Patiala)";
  pres.company = "Thapar Institute of Engineering &amp; Technology";
  pres.subject = "BusFlow Capstone Presentation";
  pres.title = "Smart Bus Monitoring and Camera-Based Occupancy Intelligence System";
  pres.theme = {
    headFontFace: THEME.headFontFace,
    bodyFontFace: THEME.bodyFontFace
  };

  const C = pres.SchemeColor;

  // Master 1: Dark Hero (Title Slide)
  pres.defineSlideMaster({
    title: "HERO_DARK",
    background: { color: C.text1 },
    margin: [0.45, 0.55, 0.45, 0.55]
  });

  // Master 2: Clean Light Content Slide (with consistent subtle footer & slide number)
  pres.defineSlideMaster({
    title: "CONTENT_LIGHT",
    background: { color: C.background1 },
    margin: [0.42, 0.55, 0.52, 0.55],
    slideNumber: {
      x: 12.15,
      y: 7.08,
      w: 0.65,
      h: 0.28,
      fontSize: 10,
      bold: true,
      color: HEX.slateMuted,
      align: "right"
    },
    objects: [
      {
        text: {
          text: "BusFlow  |  Smart Bus Monitoring & Occupancy Intelligence  ·  TIET Patiala (CPG 2026-50)",
          options: {
            x: 0.55,
            y: 7.08,
            w: 10.5,
            h: 0.28,
            fontSize: 10,
            color: HEX.slateMuted,
            margin: 0,
            isTextBox: true
          }
        }
      }
    ]
  });

  // Master 3: Soft Tinted Content Slide (subtle contrast for analytical/snapshot slides)
  pres.defineSlideMaster({
    title: "CONTENT_TINTED",
    background: { color: C.background2 },
    margin: [0.42, 0.55, 0.52, 0.55],
    slideNumber: {
      x: 12.15,
      y: 7.08,
      w: 0.65,
      h: 0.28,
      fontSize: 10,
      bold: true,
      color: HEX.slateMuted,
      align: "right"
    },
    objects: [
      {
        text: {
          text: "BusFlow  |  Smart Bus Monitoring & Occupancy Intelligence  ·  TIET Patiala (CPG 2026-50)",
          options: {
            x: 0.55,
            y: 7.08,
            w: 10.5,
            h: 0.28,
            fontSize: 10,
            color: HEX.slateMuted,
            margin: 0,
            isTextBox: true
          }
        }
      }
    ]
  });
}

function addSlideHeader(pres, slide, kicker, title, subtitle = null, kickerTone = "teal") {
  const toneMap = {
    teal: { fill: HEX.tealTint, text: HEX.teal, border: HEX.tealBorder },
    blue: { fill: HEX.blueTint, text: HEX.blue, border: HEX.blueBorder },
    amber: { fill: HEX.amberTint, text: HEX.amber, border: HEX.amberBorder },
    emerald: { fill: HEX.emeraldTint, text: HEX.emerald, border: HEX.emeraldBorder },
    coral: { fill: HEX.coralTint, text: HEX.coral, border: HEX.coralBorder }
  };
  const t = toneMap[kickerTone] || toneMap.teal;
  const pillW = Math.max(1.85, Math.min(4.2, kicker.length * 0.095 + 0.45));

  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.55,
    y: 0.36,
    w: pillW,
    h: 0.30,
    rectRadius: 0.15,
    fill: { color: t.fill },
    line: { color: t.border, width: 0.8 }
  });
  slide.addText(kicker.toUpperCase(), {
    x: 0.55,
    y: 0.36,
    w: pillW,
    h: 0.30,
    fontSize: 10,
    bold: true,
    charSpacing: 1.1,
    color: t.text,
    align: "center",
    valign: "middle",
    margin: 0,
    isTextBox: true
  });

  slide.addText(title, {
    x: 0.55,
    y: 0.72,
    w: 12.23,
    h: 0.52,
    fontSize: 30,
    bold: true,
    color: HEX.navy,
    margin: 0,
    isTextBox: true
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.55,
      y: 1.24,
      w: 12.23,
      h: 0.32,
      fontSize: 14,
      color: HEX.slateMuted,
      margin: 0,
      isTextBox: true
    });
  }
}

function addCard(pres, slide, { x, y, w, h, fill = HEX.white, border = HEX.border, shadow = true, radius = 0.08 }) {
  slide.addShape(pres.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: radius,
    fill: { color: fill },
    line: { color: border, width: 1 },
    shadow: shadow ? freshShadow(0.06) : undefined
  });
}

function addIconBadge(pres, slide, { x, y, size = 0.46, iconName, iconColor, bgColor }) {
  slide.addShape(pres.ShapeType.ellipse, {
    x,
    y,
    w: size,
    h: size,
    fill: { color: bgColor },
    line: { color: bgColor, width: 0 }
  });
  const iconFile = path.join(ICONS_DIR, `${iconName}_${iconColor}.png`);
  if (fs.existsSync(iconFile)) {
    const pad = size * 0.24;
    slide.addImage({
      path: iconFile,
      x: x + pad,
      y: y + pad,
      w: size - pad * 2,
      h: size - pad * 2
    });
  }
}

function fitImageBox(imgW, imgH, boxX, boxY, boxW, boxH) {
  const imgRatio = imgW / imgH;
  const boxRatio = boxW / boxH;
  let drawW, drawH;
  if (imgRatio > boxRatio) {
    drawW = boxW;
    drawH = boxW / imgRatio;
  } else {
    drawH = boxH;
    drawW = boxH * imgRatio;
  }
  return {
    x: boxX + (boxW - drawW) / 2,
    y: boxY + (boxH - drawH) / 2,
    w: drawW,
    h: drawH
  };
}

function addFramedImage(pres, slide, assetMeta, box, caption = null, bg = HEX.surface) {
  addCard(pres, slide, {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    fill: bg,
    border: HEX.border,
    shadow: true,
    radius: 0.08
  });
  const pad = 0.12;
  const capH = caption ? 0.34 : 0;
  const fitted = fitImageBox(
    assetMeta.width,
    assetMeta.height,
    box.x + pad,
    box.y + pad,
    box.w - pad * 2,
    box.h - pad * 2 - capH
  );
  slide.addImage({
    path: assetMeta.path,
    x: fitted.x,
    y: fitted.y,
    w: fitted.w,
    h: fitted.h
  });
  if (caption) {
    slide.addText(caption, {
      x: box.x + 0.14,
      y: box.y + box.h - 0.34,
      w: box.w - 0.28,
      h: 0.26,
      fontSize: 11,
      italic: true,
      color: HEX.slateMuted,
      align: "center",
      margin: 0,
      isTextBox: true
    });
  }
}

module.exports = {
  THEME,
  HEX,
  ASSETS_DIR,
  ICONS_DIR,
  freshShadow,
  initDeck,
  addSlideHeader,
  addCard,
  addIconBadge,
  fitImageBox,
  addFramedImage
};
