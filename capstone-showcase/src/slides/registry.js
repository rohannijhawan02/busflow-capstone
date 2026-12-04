import { createSlide01 } from './slide01_title.js';
import { createSlide02 } from './slide02_toc.js';
import { createSlide03 } from './slide03_background.js';
import { createSlide04 } from './slide04_scope.js';
import { createSlide05 } from './slide05_objectives.js';
import { createSlide06 } from './slide06_lit1.js';
import { createSlide07 } from './slide07_lit2.js';
import { createSlide08 } from './slide08_architecture.js';
import { createSlide09 } from './slide09_techniques.js';
import { createSlide10 } from './slide10_snapshots.js';
import { createSlide11 } from './slide11_edge_vision.js';
import { createSlide12 } from './slide12_eta.js';
import { createSlide13 } from './slide13_roles.js';
import { createSlide14 } from './slide14_results.js';
import { createSlide15 } from './slide15_deliverables.js';
import { createSlide16 } from './slide16_learning.js';
import { createSlide17 } from './slide17_crew.js';

export const slideRegistry = [
  {
    id: 1,
    title: 'Fake-Out & Paper-Tear Title',
    hint: '→ Rip, read & continue · R Replay',
    autoPlayDuration: 8.5,
    create: createSlide01,
  },
  {
    id: 2,
    title: 'Unfolding Crayon Transit Map',
    hint: '→ Read each stop · Click stop to jump',
    autoPlayDuration: 8.0,
    create: createSlide02,
  },
  {
    id: 3,
    title: 'Blind Transit Domino (Stop 01)',
    hint: '→ Read each viewpoint · W Replay · 0 Reset',
    autoPlayDuration: 9.0,
    create: createSlide03,
  },
  {
    id: 4,
    title: 'Cyan Telemetry Awakening (Scope & Utility)',
    hint: '→ Read each scope · S Replay scan · 0 Reset',
    autoPlayDuration: 9.0,
    create: createSlide04,
  },
  {
    id: 5,
    title: 'Four Origami Checkpoint Gates (Objectives)',
    hint: '→ Read each objective · Click gate · 0 Reset',
    autoPlayDuration: 10.0,
    create: createSlide05,
  },
  {
    id: 6,
    title: 'Three Roadblocks at Stop 02 (Literature Survey Pt 1)',
    hint: '→ Read each roadblock · Click barricade · 0 Reset',
    autoPlayDuration: 9.0,
    create: createSlide06,
  },
  {
    id: 7,
    title: 'Blueprint Bridge & Gap Matrix (Literature Survey Pt 2)',
    hint: '→ Read each research gap · R Cross bridge · 0 Reset',
    autoPlayDuration: 9.0,
    create: createSlide07,
  },
  {
    id: 8,
    title: 'Living 3-Tier Paper Circuit (System Architecture)',
    hint: '→ Read each tier · 1–3 Select · T Trace · O Network · 0 Reset',
    autoPlayDuration: 11.0,
    create: createSlide08,
  },
  {
    id: 9,
    title: 'X-Ray Workbench (Techniques & Tools)',
    hint: '→ Read each decision · Move loupe · 0 Reset',
    autoPlayDuration: 11.0,
    create: createSlide09,
  },
  {
    id: 10,
    title: 'Darkroom Line (System Snapshots)',
    hint: '→ Inspect each print · Hold Z to zoom · 0 Reclip',
    autoPlayDuration: 11.0,
    create: createSlide10,
  },
  {
    id: 11,
    title: 'Edge Vision (Overhead Doorway Sandbox)',
    hint: '→ Read the scenarios · 1–3 Select · P Pipeline · F Density · C Step',
    autoPlayDuration: 11.5,
    create: createSlide11,
  },
  {
    id: 12,
    title: 'Stop-to-Stop ETA (Ghost Bus Race)',
    hint: '→ Read the ETA board · ← Back',
    autoPlayDuration: 10.7,
    create: createSlide12,
  },
  {
    id: 13,
    title: 'Three-Role Workflow · Simulation',
    hint: '→ Read each role · ← Back',
    autoPlayDuration: 10.8,
    create: createSlide13,
  },
  {
    id: 14,
    title: 'Results & Performance · Dyno Bench',
    hint: '→ Read each result · ← Back',
    autoPlayDuration: 11.5,
    create: createSlide14,
  },
  {
    id: 15,
    title: 'Deliverables · Retrofit Crate',
    hint: '→ Read each packing slip · ← Back',
    autoPlayDuration: 13.8,
    create: createSlide15,
  },
  {
    id: 16,
    title: 'Technical & Professional Learning · Inside the Lid',
    hint: '→ Read each lesson · ← Back',
    autoPlayDuration: 15,
    create: createSlide16,
  },
  {
    id: 17,
    title: 'Crew Passes & Demo Launchpad',
    hint: '→ Read each pass · ← Back',
    autoPlayDuration: 10.0,
    create: createSlide17,
  },
];
