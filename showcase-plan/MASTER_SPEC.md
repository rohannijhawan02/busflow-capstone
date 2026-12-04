# CAPSTONE SHOWCASE MASTER SPECIFICATION (UNABRIDGED)
## Project: Real-Time Bus Management System (3-Role App + Overhead Edge Vision + Custom ETA)

---

## 0. CORE INSPIRATION, VISUAL LAW & SHARED ENGINE ARCHITECTURE

### 0.1 Main Inspiration: "The Last Boring Slide"
- **Reference:** `https://share.google/J4L5l8opjgXahdrfL`
- **Core Philosophy:** A single interactive browser application built with **Three.js + WebGL + 2D Canvas/Rough.js + procedural Web Audio API** with **zero external 3D models (`.glb`/`.fbx`), zero external audio files (`.mp3`/`.wav`), and zero static PowerPoint templates**.
- **Signature Hook:** Opens disguised as a painfully dull 2009 corporate PowerPoint slide, then physically breaks its own frame to transform scene-by-scene into a continuous living 3D world controlled via keyboard (`ArrowLeft`/`ArrowRight`/`Space`), `A` (Auto-Play film mode), and `F` (Fullscreen).

### 0.2 Two-Layer Visual Rule: "Crayon Sketchbook Meets Blueprint HUD"
1. **Layer 1 — The Human Transit World (Warm Child's Colored-Pencil Aesthetic):**
   - Cream sketchbook paper background (`#FAF6EE`) with procedural paper-grain texture.
   - Hand-drawn yellow Indian city bus (`#F4C430`), charcoal ink outlines (`#222222`), stylized commuters, stops, trees, and cardboard props using procedural cross-hatched colored-pencil `<canvas>` textures.
   - **Global 8-FPS "Boiling Line" Shader:** Quantize time in GLSL (`float boilStep = floor(uTime * 8.0);`), wrapping `uTime = elapsed % 3600` to prevent float precision jitter. Displace inverted-hull / `EdgesGeometry` outline vertices slightly along normals (`hash(vertexPos + boilStep) * 0.015`) and jitter crayon UV coordinates by `0.004` on the exact same beat so the 3D world breathes like a real hand-drawn flipbook.
2. **Layer 2 — The Engineering Solution (Crisp Digital Blueprint HUD):**
   - Whenever our system activates (camera detection, ETA prediction, telemetry sync), snap razor-sharp digital overlays (`#00B4D8` cyan, `#16A34A` tracking green, `#E63946` alert coral) directly onto the crayon world.
3. **Zero-Boil Readability Lock (NON-NEGOTIABLE):**
   - Outer 3D props, borders, cardboard frames, and crayon cutouts boil at 8 FPS.
   - **All inner screenshots, Rough.js charts, live UI canvases, and text planes MUST be 100% static (zero boil)**, configured with `colorSpace = THREE.SRGBColorSpace`, `anisotropy = renderer.capabilities.getMaxAnisotropy()`, and `toneMapped = false` so every metric and UI label reads effortlessly from the back of an evaluation room.
4. **Typography:** Hand-lettered display font (`Patrick Hand` or `Caveat`) for sketchbook headers + `Inter` and `JetBrains Mono` for HUD telemetry, metrics, and axis labels.

### 0.3 Shared Engine Contracts (Build Once in Phase 0, Reuse Across All 17 Slides)
- **WebGLRenderer:** `antialias: true`, **`stencil: true`** (mandatory for Slide 9 Stencil X-Ray Loupe), `toneMapping: THREE.ACESFilmicToneMapping`. Tight camera frustum (`near: 0.25, far: 85`) to preserve 24-bit depth buffer precision and eliminate z-fighting.
- **Single-Driver `CameraRig` (`StoryPoint + 3DOF`):** Never let `OrbitControls` fight slide-transition tweens. Use a strict single-driver state machine (`story` cubic/spring tweens between slide StoryPoints) with subtle additive damped mouse parallax (`±3–4°` yaw, `±1.5–2°` pitch).
- **Shared Procedural `busRig` (`THREE.Group`):** Beveled `ExtrudeGeometry` Indian city bus (rounded nose, recessed windshield, side window cutouts, roof Raspberry Pi camera pod, 4 cylindrical tires with hubcap doodles, twin headlights, arched route board, chalk-ring exhaust particle pool). Must expose:
  - `busRig.brakeBounce()` (squash-and-stretch pitch + settle)
  - `busRig.honk()` (headlight flash + audio trigger)
  - `busRig.driveAlongCurve(curve, t)` (position + tangent orientation + wheel spin)
  - `busRig.lookAtTarget(vec3)` (front wheel steer `±18°`)
  - `busRig.setOverload(intensity: 0..1)` (chassis sag `-0.16 * t`, heavy roll sway `sin(time * 6.5) * 0.055 * t`, `2x` dark chalk exhaust, 3-frame boiling window crowd sprite)
  - `busRig.setRoofPeel(progress: 0..1)` (origami roof flaps hinge open for Slide 11)
  - `busRig.highlightSubsystem('vision' | 'eta' | 'app' | 'validate' | null)`
- **Shared `createPaperCutout(drawCanvasFn, w, h)`:** Renders Rough.js/Canvas art onto a thickened cardboard mesh (`BoxGeometry` thickness `>= 0.025`—never coplanar stacked planes—to prevent z-fighting) anchored at `y = 0` for spring pop-up hinges (`-Math.PI/2 → 0`, `stiffness: 180–220, damping: 14–16`).
- **Global Controls & URL Modes:**
  - `ArrowRight` / `ArrowLeft` / `Space`: Step slides continuously along the bus route.
  - `G`: Global jump-hub back to Slide 2's Top-Down Crayon Transit Map from any slide for instant Q&A navigation.
  - `A`: Auto-Play mode with smooth per-slide pacing for demo video recording.
  - `F`: Fullscreen toggle.
  - `M`: Mute/unmute procedural Web Audio SFX.
  - `N`: Toggle 10–12 minute timed Speaker Notes drawer.
  - `0`: Reset active slide focus/spotlight.
  - `1`–`6`: Slide-local interactive triggers.
  - Top-left subtle route progress bar showing a tiny crayon bus moving from Stop 1 to Stop 17.
  - `?videoTitle=1`: Skips Slide 1 fake-out and holds the clean Title Card for **exactly 10.0 seconds** (mandatory demo video rubric).
  - `?capture=1`: Deterministic `1/60s` clock stepping for silky zero-drop 1080p60 video capture.
- **Zero-Fabrication Data Layer (`src/data/projectData.js`):** Populated strictly by auditing the real repository and project report. Never invent accuracy numbers, FPS, MAE, tools, or citations—mark genuinely missing values as `[TODO: VERIFY]`.

---

## 1. COMPLETE 17-SLIDE SPECIFICATIONS

### SLIDE 1: Title Slide — *"The Fake-Out & Paper-Tear Breakthrough"*
- **Rubric:** Project Title, Name of Mentor, Student Names, Roll Numbers, University Name.
- **Beat-by-Beat Choreography:**
  - *State A (The Trap, 0.0s):* Loads as a painfully dull 2009 corporate PowerPoint (`#FFFFFF` background, flat `#2B579A` header bar, stiff Calibri/Times New Roman title, tiny clip-art bus, gray `"Slide 1 of 17"` footer). Rendered as a `1920x1080` `CanvasTexture` on a subdivided `PlaneGeometry(w, h, 64, 36)` sitting directly in front of the camera. After 3s, the tiny clip-art bus subtly vibrates and a 2px charcoal pencil crack sketches down the center.
  - *Beat 1 (Press `→` or `Space`):* Procedural double bus horn fires. The boring slide physically rips down an irregular jagged vertical seam (`x = sin(uv.y * 18.0) * 0.03 + sin(uv.y * 47.0) * 0.012`) using a **vertex-shader cylindrical paper-curl deformation** (`z += r * (1 - cos(theta))`, `x -= r * sin(theta)` driven by `uTearProgress: 0 → 1`), rolling both boring halves outward with soft drop shadows to reveal the warm `#FAF6EE` sketchbook world.
  - *Beat 2 (0.6s → 1.8s):* Shared 3D yellow `busRig` roars out of the torn gap along a curved spline, braking hard into a 3/4 hero angle left-center with squash-and-stretch suspension bounce and 5–6 boiling chalk-white exhaust rings. Behind it, pop-up book scenery (`rotation.x: -90° → 0°`) flips upright: bus shelter, hand-drawn sun with spinning rays, faint blueprint grid sky lines.
  - *State B (1.8s+ Idle):* Bus idles gently left-center; a slightly tilted kraft-paper notebook card taped on the right displays Project Title (animated yellow highlighter underline), cyan monospace HUD badge (`[ EDGE VISION • CUSTOM ETA • 3-ROLE TRANSIT APP ]`), Team Names + Roll Nos., Mentor, University. A dotted pencil route line extends right with a blinking `"NEXT STOP →"` sign.
- **Interactive Controls:** Live 3DOF cursor parallax (`±4°` yaw, `±2°` pitch); click bus for honk + suspension hop + brief cyan roof-scan wireframe foreshadowing; `R` replays tear; `?videoTitle=1` loads straight into State B for 10.0s.
- **Web Audio SFX:** Paper Rip (white noise through bandpass `1800 Hz → 450 Hz`, `0.45s` with micro-stutters); Bus Horn (detuned sawtooth/triangle `340 Hz + 425 Hz` through `1100 Hz` lowpass, `0.14s` + `0.22s`); Pop-Up Thumps (sine drop `140 Hz → 55 Hz`, `0.12s`).

---

### SLIDE 2: Table of Contents — *"The Unfolding Crayon Transit Map"*
- **Rubric:** Table of Contents mapping all 17 slides clearly.
- **Continuity:** Seamless crane-up from Slide 1 street level to 45° isometric bird's-eye diorama (`(0, 11.5, 11.5)`). Slide 1's title card folds flat out of frame.
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.0s):* Tri-fold hinged paper city map (`leftFlap`, `centerMap`, `rightFlap`) unfolds outward (`±1.45 rad → 0`, `easeOutBack` over `0.85s`) with crease shadows, pencil street grid, trees, and compass rose.
  - *Beat 2 (1.0s → 2.8s):* `busRig` drives an S-curve (`CatmullRomCurve3`) painting the charcoal-and-yellow road beneath its tires (`roadGeometry.setDrawRange`), popping up 6 spring-hinged paper-cutout Bus Stops as `busProgress >= station.u`:
    1. **Stop 01 — Commute Chaos** `[03–05]` (mini overflowing shelter + spinning clock)
    2. **Stop 02 — Existing Roadblocks** `[06–07]` (red-and-white crayon barricade)
    3. **Stop 03 — Under the Hood** `[08–10]` (mini paper cloud & phone cutouts)
    4. **Stop 04 — The Overhead Eye** `[11]` (mini Pi camera lens + pulsing cyan FOV cone)
    5. **Stop 05 — Beating the Clock & 3-Role Sync** `[12–13]` (traffic cone, rain cloud & 3 role badges)
    6. **Stop 06 — Arrival & Proof** `[14–17]` (checkered terminal flag & mini chart)
  - *State B (2.8s+ Idle):* Bus loops to Stop 06 and parks cleanly at **Stop 01**. A cyan radar sweep ripples outward, lighting a glowing cyan `TubeGeometry` telemetry spline with animated light pulses over the hand-drawn road.
- **Interactive Controls:** Hover any stop (via invisible `BoxGeometry` hitboxes + `Raycaster`) to smoothly drive the 3D bus along the spline to that station (`busU += (targetBusU - busU) * 0.08`) and pop a 1-line blueprint preview pill; click or press `1`–`6` to warp straight to that section; globally accessible via `G` from any slide.
- **Web Audio SFX:** Map Unfold (low-passed noise rustle `350 Hz → 900 Hz`, `0.5s`); 6-Stop Cascade (pentatonic wooden plucks `C5, D5, E5, G5, A5, C6`, `0.15s`); Radar Shimmer (`1200 Hz → 2400 Hz` high-pass).

---

### SLIDE 3: Background of Project — *"The Domino Effect of Blind Transit (Stop 01)"*
- **Rubric:** Background grounded in Indian urban bus realities (0.1–0.5 buses/1000 people, ≤15 km/h speeds, <80% OTP, 15–30 min waits, propagating bus bunching, and triple actor blindness).
- **Continuity:** Folds Stops 02–06 and outer map flaps flat (`0 → -90°`) while keeping **Stop 01's anchor group** alive and scaling it up smoothly as camera dives to street level `(-1.4, 2.0, 8.0)`. **Strict Visual Rule: 100% Layer 1 (warm crayon + red/amber tension) — zero cyan HUD yet** to maximize Slide 4's reveal.
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.2s):* Street diorama props hinge upright: tin bus shelter with spinning cardboard wall clock, leaning utility pole, mango tree, distant cardboard Depot (`z = -7.5`). Five `createPaperCutout` commuters enter (staggered `z = -1.2` to `-1.8`), **deliberately foreshadowing Slide 11**: student, worker, **woman wearing a bright colored-pencil dupatta**, and **short child beside parent**.
  - *Beat 2 (1.2s → 3.4s):* Shelter clock spins into 9:00 AM peak hour. On the **foreground road**, `busRig` enters in `setOverload(1.0)` (sagging chassis, rolling suspension, boiling squished window faces, red `"NO SPACE! FULL!"` comic bubble, windshield `"X"`), passing stranded commuters holding a floating phone stuck on `ETA: ??? | SEATS: --`. On the **background corridor strip (`z = -7.5`)**, a coupled 3-bus mini-sim (`Bus #1` dwell slowdown proportional to `rushIntensity`; `Bus #2` catches up until `dist < 0.06`) physically demonstrates **propagating bus bunching** + massive empty headway gap.
  - *State B (3.4s+ Idle):* Left 65% stays alive; upper-right drafting-tape card holds 3 crisp problem bullets (15–30 min waits & <80% OTP; 3 Blind Actors; why GPS/IR/Cloud CV fail).
- **Interactive Controls:** Live **"Rush Hour" Slider (`8:00 AM ↔ 9:30 AM`)** bound to `rushIntensity (0..1)` dynamically scaling queue size (2 → 7), bus sag, clock speed, and background bunching; `1/2/3` StoryPoints (Passenger / Crew / Authority blindspots); `W` (or click commuters) cues fresh overloaded pass-by.
- **Web Audio SFX:** Clock ticking (`2200 Hz` 15ms noise ticks accelerating with slider); Overloaded chug (`58 Hz` sawtooth + `7 Hz` AM + `880 Hz → 620 Hz` suspension squeak); Stereo-panned pass-by whoosh (`900 Hz → 250 Hz`, `0.6s`).

---

### SLIDE 4: Scope & Utility — *"The Cyan Telemetry Awakening"*
- **Rubric:** Measurable utility across all 3 actors (20–30% lower perceived wait, ~2 min shorter actual wait, 46% higher night safety; RTCI prompting 30–70% of riders to skip packed buses and cutting severe overcrowding ~40%) + clear retrofit Scope & Out-of-Scope boundaries.
- **Continuity:** Begins on the **exact final frozen frame of Slide 3** (zero cut).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s — Debut of Layer 2):* Red panic bubbles freeze `0.2s`. A **world-space radial cyan wireframe scan pulse** (`uScanOrigin` at roof camera pod, `fwidth()`-antialiased `smoothstep` edge + temporary cyan wireframe cage fading past 72% and cleanly disposed on completion) sweeps across the street, cracking red doodles into confetti and lighting a soft blueprint grid on the asphalt.
  - *Beat 2 (1.3s → 3.0s):* Three glowing `QuadraticBezierCurve3` cyan `TubeGeometry` arcs (pulsing beads via `fract(vUv.x * 3.0 - uTime * 1.4)`) launch from the roof pod to:
    1. **Passenger Shelter:** Phone flips to `BUS #1: 42/40 (FULL) · BUS #2: 3.5 MIN • 18 SEATS FREE`; commuters step back calmly.
    2. **Bus Cab (Crew):** `busRig` rises to `setOverload(0.25)`; floating HUD reads `ONBOARD: 42 · NEXT STOP: +9 WAITING`.
    3. **Authority Depot & Corridor Strip:** Flips `corridorSim.setRTCI(true)` so the two clumped red buses physically un-bunch into balanced cyan headway rhythm.
  - *Beat 3 (3.0s → 4.0s):* Camera pulls back slightly (`z: 8.0 → 10.2`) revealing a dashed chalk-and-cyan **Scope Ring** + upper-right sketchbook summary card splitting **Utility** vs. **Scope (In-Scope: Edge CV, Custom ETA, 3-Role Sync | Out-of-Scope: Fare gateways, cloud video streaming)**.
- **Interactive Controls:** 3-way **"Deployment Scope" Pop-Up Switcher (`1: City Public` | `2: University Campus` | `3: Corporate Shuttle`)** hinging 3 pre-built cardboard skylines (`z = -5.5`) flat/upright and updating the bus destination board (`CITY 402` / `CAMPUS LOOP` / `TECH SHUTTLE`); `S` replays scanner / toggles Blind vs. Smart mode; hover any arc to spotlight that stakeholder.
- **Web Audio SFX:** Scanner Sweep (`220 Hz → 880 Hz`, `1.1s` resonant bandpass); 3-Arc Locks (ascending triad `E5, G#5, B5`, `120ms`); Skyline Flip (`400 Hz → 950 Hz`, `0.25s`).

---

### SLIDE 5: Objectives — *"The Four Origami Checkpoint Gates"*
- **Rubric:** 4 SMART objectives pairing Creation + Evaluation (`O1 Edge Passenger Counting`, `O2 Bus-Specific ETA Engine`, `O3 Unified 3-Role Platform`, `O4 Real-World Hardware Validation`).
- **Continuity:** Retracts Slide 4 arcs, folds backdrop flat, shifts camera to low 3/4 side-tracking dolly (`camX = lerp(camX, bus.x - 2.5, 0.08)`) as `busRig` accelerates rightward down a straight crayon highway toward Stop 02's distant barricade.
- **Beat-by-Beat Choreography:**
  - *Beat 1–2 (0.0s → 3.4s):* Along `+X` (`x = 6, 12, 18, 24`), 4 nested-pivot **Origami Highway Gantries** (`gateRoot → pillarsPivot → crossbarPivot → detailFlapPivot`, cardboard thickness `0.025` for zero z-fighting) unfold in two stages (`pillars -90° → 0°`, then `crossbar -165° → 0°`) when `busRig.position.x >= gate.x - 3.2`. Passing under each gate fires `busRig.highlightSubsystem()`:
    - **O1 (`EDGE VISION`):** Additive cyan FOV cone emitting down through bus doorway.
    - **O2 (`CUSTOM ETA`):** Dashed glowing velocity ribbon extending `+3.5` units ahead of bumper.
    - **O3 (`3-ROLE SYNC`):** 3 mini floating role cards fanning above bus roof.
    - **O4 (`BENCHMARK & VALIDATE`):** Green/cyan verification halo around chassis.
  - *State B (3.4s+ Idle):* Camera cranes to wide isometric overview `(15, 6.2, 14.5)` looking at `(15, 2.1, 0)` showing all 4 gates cleanly left-to-right with `busRig` parked past Gate O4 facing Stop 02's barricade.
- **Interactive Controls:** `1`–`4` (or click gate) drives `busRig` under that gate, scales it `1.08x`, dims others to 40%, and flips open a bottom-hinged `"How We Measure It"` flap bound to `projectData.js`; `0` resets wide view.
- **Web Audio SFX:** Two-stage unfold (cardboard thump `110 Hz → 50 Hz`, `90ms` + paper snap `1400 Hz`, `120ms` later); Gate clearance chimes (`C5 → E5 → G5 → C6`).

---

### SLIDE 6: Literature Survey (Part 1) — *"The Three Roadblocks at Stop 02"*
- **Rubric:** Critical review of prior work across APC hardware, ETA methods, and fleet apps.
- **Continuity:** Extends Slide 5's road (`x = 26 → 44`) into a 3-lane Stop 02 Test Track (`z = -4.5, 0, +4.5`) blocked by 3 red-and-white crayon barricades.
- **Beat-by-Beat Choreography:**
  - *Beat 1–2 (0.0s → 3.4s):* `busRig` brakes before the 3-lane junction. Three spring-hinged `createBarricadeUnit` dioramas (thickness `0.03`) pop upright with looping 8-FPS crayon failure vignettes:
    1. **Lane 1 (`Counting Sensors Fail in Real Buses`):** IR door beam ticks `+1` when 2 commuters board side-by-side; bouncing `₹₹₹` tag on LiDAR dome; RFID/Wi-Fi/Cloud CV limits.
    2. **Lane 2 (`Generic ETA Misses Bus Reality`):** Crayon car zooms past stop (`"Maps API: 4m"`) while bus stalls under spinning dwell clock (`"Actual: 11m — DWELL IGNORED"`).
    3. **Lane 3 (`Fragmented Silos`):** 3 disconnected paper islands (*Passenger*, *Driver*, *Depot*) with sparking broken red lines.
  - *State B:* Balanced 3/4 wide inspection view with subtle author/method tags along barricade bases.
- **Interactive Controls:** `1/2/3` (or click barricade) triggers `busRig.lookAtTarget()` (front wheels steer `±18°`, bus creeps toward lane), pushes camera in to 70% height, and slides up a clean paper **Citation Drawer** pulling real references from our report; `0` resets wide view.
- **Web Audio SFX:** Light brake puff, barricade thumps (`100 Hz → 45 Hz`), dry cartoon error buzz (`190 Hz` soft triangle) on vignette loops.

---

### SLIDE 7: Literature Survey (Part 2) — *"The Blueprint Bridge & Gap Matrix"*
- **Rubric:** Synthesized comparative matrix showing how our unified system closes every identified research gap.
- **Continuity:** Cyan blueprint grid expands beneath Slide 6's 3 barricades, morphing them smoothly into columns 1–3 of an elevated high-DPI (`2048x1024`, zero-boil) Rough.js drafting board (`rotation.x = -0.06`), with glowing cyan Column 4 (`OUR SYSTEM`) unfolding on the right.
- **Beat-by-Beat Choreography:**
  - *Beat 1–2 (0.0s → 3.2s):* 5 scannable rows stamp sequentially across `IR/RFID/Pressure`, `LiDAR/Cloud CV`, `GPS-Only/Maps API`, and **`Our Unified System`**: (1) Low-Cost Bus Retrofit, (2) Crowded & Occlusion Accuracy, (3) Bus & Dwell-Aware ETA, (4) Zero Paid Map/Cloud Stream APIs, (5) Unified 3-Role Live Sync. Red pencil `✗` scribbles in legacy columns; glowing cyan/green `✓` stamps in our column.
  - *Beat 3 (3.2s → 4.0s):* Below the board, a curved cyan-and-paper **Overpass Ramp (`overpassCurve`, `x = 34 → 52`, peak `y = 2.6`)** unfolds arching over the flattened red barricades; `busRig` revs gently at the foot of the ramp.
- **Interactive Controls:** `1`–`5`/hover highlights one row + shows bottom 1-line **Research Proof Strip**; `Space` toggles `[Raw Gaps]` vs. `[Our Bridge]`.
- **Web Audio SFX:** Board unfold whoosh (`600 Hz → 1400 Hz`, `0.35s`), 5 ascending pencil-check ticks + `G5` ping, resonant overpass hum (`240 Hz → 480 Hz`).

---

### SLIDE 8: System Architecture — *"The Living 3-Tier Paper Circuit"*
- **Rubric:** Self-explanatory end-to-end block diagram with explicit Edge Privacy boundary and closed-loop CV → ETA → 3-Role flow.
- **Continuity:** `busRig` drives along Slide 7's `overpassCurve` onto an elevated Isometric Blueprint Platform (`x = 56, y = 2.6`, `fov: 32°` to minimize diagram perspective distortion).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s):* Three stepped cardboard platform pads settle left-to-right:
    1. **Pad 1 (On-Bus Edge):** Parked `busRig` + translucent roof Pi/Camera/GPS encircled by a dashed glowing **`EDGE PRIVACY BOUNDARY`** shield (`RingGeometry` + dashed shader).
    2. **Pad 2 (Core & Custom ETA):** Ingestion/Sync Server, Telemetry DB cylinder, and **`CUSTOM ML • NO MAPS API`** ETA Engine.
    3. **Pad 3 (3-Role Clients):** Angled Passenger Mobile, Driver/Conductor Tablet, and Authority Console cutouts.
  - *Beat 2 (1.3s → 3.2s):* 6 glowing cyan `TubeGeometry` traces (`radius: 0.028`) connect the pads using **one shared `InstancedMesh`** (~40 glowing beads): yellow "Raw Frame" quads drop from camera into Pi and **stop at the Edge Privacy Shield** (raw video never leaves bus); tiny cyan JSON beads (`~200B: {bus_id, count, gps, ts}`) travel wirelessly to Backend, branch through the Custom ETA Engine, and fan `{occupancy + ETA}` out to all 3 role screens.
- **Interactive Controls:**
  - `T` (**Trace 1 Passenger**): Slows ambient traffic to 20% and narrates one oversized golden-cyan Hero Packet with live JSON tooltip from doorway → Pi → ETA → 3 apps.
  - `O` (**Simulate Network Drop**): Drops a boiling red lightning bolt across the wireless link (`OFFLINE`); Pi keeps counting locally into a rising 3D `"Local Buffer"` bar on the bus roof, flushing in a rapid burst on reconnect.
  - `1/2/3` drills into Tier 1/2/3 with a side-hinged Blueprint Spec Card pulled from `projectData.js`; `0` resets.
- **Web Audio SFX:** Ascending marimba packet hops (`C5 → D5 → E5 → G5 → B5`), short `140 Hz` static buzz on offline drop, ascending telemetry trill on buffer flush.

---

### SLIDE 9: Techniques & Tools Used — *"The Stencil X-Ray Loupe & Exploded Workbench"*
- **Rubric:** Architecture-Decision-Record (ADR) stack framing (4 functional layers + "Why This, Not That" trade-offs — zero logo soup).
- **Continuity:** Lifts Slide 8's horizontal pads vertically into a **4-Tier Exploded Patent Stack** (`y = 2.6 + i * 1.45`) aligned by dashed vertical cyan guide threads (`LineDashedMaterial`).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s):* 4 kraft-cardboard slabs separate vertically: Tier 1 (Bus Roof + Pi/CV), Tier 2 (Stopwatch/Calendar ETA), Tier 3 (Server/DB), Tier 4 (3-Role Clients), each with crisp right-hand index tabs (`01 EDGE VISION` → `04 3-ROLE UI`).
  - *Beat 2 (1.3s → 3.4s):* A chunky hand-drawn **3D Blueprint Magnifying Loupe** sweeps down Tier 4 → Tier 1 using a true **WebGL Stencil Buffer Mask**:
    - Mask disc (`CircleGeometry(1.6, 64)`, `renderOrder = 1`, `colorWrite: false`, `depthWrite: false`, `stencilWrite: true`, `stencilRef: 1`, `AlwaysStencilFunc`, `ReplaceStencilOp`).
    - Outer Crayon Stack (`renderOrder = 2`, `NotEqualStencilFunc`) renders warm cardboard outside the lens.
    - Inner Cyan Blueprint Twin (`renderOrder = 2`, `EqualStencilFunc`) renders strictly inside the lens—exposing Raspberry Pi PCB + YOLOv8/ByteTrack/ONNX chip (Tier 1), chained LSTM cell gates + crossed-out `"Maps API"` stamp (Tier 2), API/DB gears (Tier 3), and client wireframes (Tier 4).
  - *(CRITICAL EXIT HYGIENE: Reset `stencilWrite = false`, `stencilFunc = AlwaysStencilFunc`, and hide mask disc on Slide 10 exit!)*
- **Interactive Controls:** Move mouse to steer live 3D X-Ray Loupe with spring lag (`lerp 0.14`) and velocity tilt (`rotation.z = -velX * 0.12`); `1`–`4` isolates a tier (`+1.6` units forward, others dimmed 35%) and flips open a **kraft ADR Trade-Off Tag** (Core Techniques / Tooling / Why Chosen vs. Rejected); `X` expands stencil mask radius `1.0 → 18.0` for Full Blueprint X-Ray mode; `E` collapses/re-explodes stack.
- **Web Audio SFX:** 4 staggered upward pneumatic paper slides (`280 Hz → 520 Hz`, `90ms` apart), subtle glassy X-ray hum (`660 Hz + 990 Hz`, `+40 Hz` shift per tier), crisp ADR cardboard flick (`1100 Hz`).

---

### SLIDE 10: Most Relevant Snapshots — *"The Crayon-to-Reality Darkroom Line"*
- **Rubric:** Real, crisp captures proving the live software and hardware build.
- **Continuity:** Tiers 2–3 fold down; Tier 4's 3 devices + Tier 1's roof camera print swing forward onto a stretched catenary charcoal twine clothesline (`CatmullRomCurve3` + `TubeGeometry`, `radius: 0.018`) with 3D wooden clothespins and damped pendulum sway (`angAcc = -14*ang - 3.2*angVel + cursorWind`).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.1s):* 4 thick Polaroid frames (`BoxGeometry` thickness `0.03`) clip onto the twine: `01 PASSENGER VIEW`, `02 DRIVER / CONDUCTOR`, `03 AUTHORITY CONSOLE`, `04 EDGE CV & RPi HARDWARE`—initially showing Rough.js crayon UI mockups.
  - *Beat 2 (1.1s → 3.0s):* Sequential **GLSL Ink-Bleed Dissolve Shader** (`mask = fbm(vUv * 5.5) * 0.35 + vUv.x * 0.65 + (1 - vUv.y) * 0.35`, with a `0.03`-wide glowing `#00B4D8` developing edge) transforms each crayon mockup into crisp, zero-boil real PNG screenshots from `/showcase-assets/` (with graceful blueprint placeholder fallback if a PNG is missing).
- **Interactive Controls:** `1`–`4`/click unclips Polaroid and glides it dead-center strictly orthogonal to camera (~70% viewport) while 2–3 **animated red-pencil circles & curved arrows** (`#E63946`, coordinates in `projectData.js`) sketch themselves over key UI features; hold `Z` for `2.2x` crisp detail zoom loupe; `D` replays crayon→real dissolve; `0` re-clips to twine.
- **Web Audio SFX:** Wooden clothespin click (`1650 Hz`, `25ms`), airy ink-wash sweep (`500 Hz → 1500 Hz` + `A5` shimmer, `0.55s`), dry red-pencil scratch (`2200 Hz` modulated at `28 Hz`, `0.3s`).

---

### SLIDE 11: Methodology (Edge Vision & Edge Cases) — *"The Origami Roof-Peel Overhead Camera Sandbox"*
- **Rubric:** Core CV methodology, tracking pipeline, and real-world Indian transit occlusion handling (primary technical showstopper).
- **Continuity:** Snapshots 1–3 unclip upward while Snapshot #4 swoops straight down into `busRig`'s roof; camera dives cleanly to a **top-down overhead view** as `busRig.setRoofPeel(1.0)` **folds the yellow crayon bus roof flaps open like origami**, revealing the hand-drawn bus aisle, seats, doorway, mounted Raspberry Pi RGB camera, translucent cyan FOV cone, and virtual counting ROI line (`IN` / `OUT`).
- **Interactive Edge-Case Sandbox:** Top-down 8-FPS boiling crayon commuters walk through the doorway under the virtual counting line while a split HUD readout compares **Stock Baseline Detector** vs. **Our Fine-Tuned Pipeline** (actual model/tracker/crowd-density fallback audited from repo):
  - **Mode `[1]` — Normal Boarding & Alighting:** Clean top-down heads cross ROI line; green bounding boxes + persistent ByteTrack ID trails (`#01`, `#02`, `#03`) increment/decrement live `IN/OUT/OCCUPANCY` counters cleanly.
  - **Mode `[2]` — Dupatta / Scarf Occlusion:** A commuter wearing a flowing colored-pencil dupatta drapes fabric across head/shoulders mid-doorway. Under **Baseline**, the red box flickers, loses lock, and drops the count (`MISSED!`); toggle **`[Our Pipeline]` (`P`)** to watch fine-tuned head-shoulder detection + Kalman/ByteTrack persistence hold the track ID cleanly across the occlusion.
  - **Mode `[3]` — Children & Dense Crowding:** A shorter child walks tightly beside an adult inside a dense boarding cluster. Toggle **`[Baseline]` vs. `[Our Pipeline]`** to demonstrate multi-scale detection + crowd-density fallback heatmap activation when doorway density crosses threshold, catching both adult and child without double-counting.
- **Interactive Controls:** `1/2/3` switches live scenarios; `P` flips instantaneously between **Stock Baseline (Failure)** and **Our Fine-Tuned Pipeline (Solved)**; `F` toggles live **Crowd Density Heatmap Overlay**; `C` pauses/steps individual frames for Q&A pointing.
- **Web Audio SFX:** Origami roof-peel paper creak, crisp tracking lock pings (`#01`, `#02`), low red warning blip on baseline ID-loss, smooth cyan recovery lock tone.

---

### SLIDE 12: Methodology (Custom ETA) — *"The Ghost Bus Race & Split-Flap Marey Wall"*
- **Rubric:** Bus-, route-, and day-specific custom LSTM ETA algorithm (zero third-party map APIs) fused with Slide 11's occupancy/dwell count. Grounded in Delhi urban commute findings (21.4% initial car-app error, up to 18-min compounding deviation) and Run-Time + Dwell-Time decomposition.
- **Continuity:** Slide 11's yellow roof flaps fold shut, sealing the freshly counted boarding surge (`+14 PASSENGERS`) as a glowing cyan pulse dropping into the bus engine; camera glides down to wide side-profile framing a 3-stop corridor (**Stop A → Stop B → Stop C**).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s):* 4 hand-drawn context punch-cards (`[BUS #14]`, `[ROUTE 402]`, `[MON • 9:00 AM]`, `[CV COUNT: +14]`) fuel the bus. Overhead drops a tactile **3D Mechanical Split-Flap Station Board** (`MAPS API (CAR)` vs. `OUR LSTM BUS-NET`). Behind the road (`z = -3.8`) unfolds a translucent **3D Marey Space-Time Wall** (Distance vs. Time: diagonal = Run Time, flat vertical shelf = Stop Dwell Time).
  - *Beat 2 (1.3s → 3.6s):* Solid `busRig` departs Stop A while **two custom-shader Ghost Buses** (NOT `AfterimagePass`, which vanishes on cream paper—use Fresnel alpha `depthWrite: false` + 5-ghost object pool stepping opacity `0.28 → 0.04`) race ahead:
    - **Gray Wireframe Ghost (`Generic Maps API`):** Blows past Stop B ignoring dwell (`04 MIN`), then gets **snapped violently backward on a red elastic rubber band (`RECALCULATING... +5 MIN!`)** when the real bus pauses at Stop B while the left Split-Flap board frantically clatters `04 → 06 → 08 → 10`.
    - **Cyan Blueprint Ghost (`Our Custom LSTM`):** Predicts Stop B dwell + corridor friction (`09 MIN`), arriving at Stop C fused right over the real yellow bus, shading the eliminated MAE gap in coral on the Marey wall.
- **Interactive Controls:** `D` flips `[Mon 9:00 AM Peak]` ↔ `[Sun 10:00 AM Off-Peak]`; `1` Boarding Surge (`+18`), `2` Mixed-Traffic Bottleneck (stalled auto/signal), `3` Monsoon Rain Cloud; `E` spotlights `Σ(Run Time) + Σ(Dwell Time) = Total Bus ETA` + `₹0/req` stamp; `R` re-races ghosts.
- **Web Audio SFX:** Mechanical split-flap clatter (`1800 Hz`, `18ms` impulses—frantic left vs. confident single right clack), elastic snap-back twang (`420 Hz → 180 Hz`, `0.22s`), cyan context lock chime (`D5 + A5`).

---

### SLIDE 13: Interface & 3-Role Workflow Sync — *"The Accordion Paper Theater & Bi-Directional Synapse Stage"*
- **Rubric:** Live interface design and synchronized **bi-directional** operational loop across Passenger, Driver/Conductor (zero-distraction HMI), and Authority (active headway control: Hold/Express).
- **Continuity:** Folds Marey Wall flat; detaches the glowing cyan `09 MIN` pill off Slide 12's Split-Flap board, splitting it into 3 glowing floor synapse strings (`InstancedMesh` along `CatmullRomCurve3`) that pull upright a **3-wing angled cardboard puppet-theater triptych** (`+22°`, `0°`, `-22°`) encircling `busRig`.
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s):* Each wing pairs an 8-FPS crayon character puppet with a **zero-boil dirty-flagged live `CanvasTexture` UI** (`uiDirty` flag—never redraw 3 canvases every frame): Left (`Passenger Mobile`: route, ETA, crowding pill), Center (`Driver/Conductor Safe-HMI`: 3 oversized glanceable color tiles), Right (`Authority Console`: corridor headway strip + `[HOLD]`/`[EXPRESS]`).
  - *Beat 2 (Outbound Sync Wave, 1.3s → 3.0s):* Boarding surge on `busRig` (`32 → 44/40`) pulses outward along all 3 strings (`direction = +1`) in <200ms: Driver gets calm amber/coral ring, Passenger gets green *"Wait 4m for Bus #15 — 19 seats"*, Authority flags `<50%` Headway Collapse.
  - *Beat 3 (Inbound Closed-Loop Wave, 3.0s → 4.2s):* Authority clicks `[HOLD BUS #15 • 90s]`, firing a gold-cyan command bead **backward** (`direction = -1`, Right → Center → Left) guiding the Driver (`HOLD 90s AT STOP B`) and stabilizing Passenger ETA (`4.0 → 5.5 min • Headway Stabilized ✓`).
- **Interactive Controls:** `S` triggers Outbound Rush Surge; `H` fires Inbound Authority Hold/Express; `V` executes a **180° Cardboard Card Flip** (`BoxGeometry` thickness `0.03`) exposing real `VideoTexture`/PNG recordings of our live apps on the reverse face (play video strictly when visible, pause/release on exit); `1/2/3` glides orthogonally to inspect any wing; `0` resets triptych.
- **Web Audio SFX:** Staggered outbound sonar ticks (`E5, G5, B5`, `35ms` apart), warm non-startling Driver HMI chime (`F4 → A4` triangle), deeper Authority dispatch double-pulse (`C4 → G4`), 180° cardstock flip snap (`1300 Hz`, `40ms`).

---

### SLIDE 14: Working, Results & Performance Analysis — *"The Sketchbook Bus Dynamometer & Pen-Plotter Test Bench"*
- **Rubric:** Accurate, **zero-perspective-distortion** benchmarks across Vision, Custom ETA, and live Raspberry Pi working.
- **Continuity:** Slide 13's 3 wings swing backward into one **perfectly flat, zero-skew 3-Bay Blueprint Test Wall** behind `busRig`; twin striped cardboard dyno rollers (`radius: 0.24`, inversely coupled `rollerRot -= busWheelRot * (wheelR / rollerR)`) rise beneath the bus tires, wired by Slide 13's 3 cyan test probes.
- **Beat-by-Beat Choreography (Strict Flat Orthographic Rough.js Canvases Only — Zero 3D Extruded Bars):**
  - **Bay 1 (Left — Edge Vision):** Flat `1600x1200` Rough.js grouped bar chart (Baseline vs. Our Pipeline across Normal, Dupatta, Children, Dense Boarding) + damped analog **Raspberry Pi FPS & ms Tachometer**.
  - **Bay 2 (Center — Bus Dyno & Hardware Audit):** Spinning `busRig` beneath verified Pi CPU/thermal stability, Camera→UI sync latency (`ms`), and `₹0/req` API cost LEDs.
  - **Bay 3 (Right — Custom LSTM ETA Bench):** A physical **3D cyan drafting stylus** slides along a rail (`zOffset = +0.025`) directly over Bay 3's scrolling paper chart, tracing `Predicted vs. Actual` corridor error live + crisp MAE/RMSE/MAPE comparison cards.
- **Interactive Controls:** 3-Notch Physical Red/Yellow **Dyno Throttle Lever** (`1: Off-Peak Normal [1.0x RPM]`, `2: Peak Rush & Occlusions [1.8x RPM]`, `3: Edge Hardware Audit`); `F1/F2/F3` (or click bay headers) glides camera strictly perpendicular to inspect any bay at full projector size; `R` re-runs diagnostic sweep; `0` resets.
- **Web Audio SFX:** RPM-linked dyno roller hum (`72 Hz → 108 Hz`), pen-plotter stepper micro-ticks (`1900 Hz` velocity-modulated), wooden `VERIFIED ✓` stamp thud (`130 Hz → 45 Hz` + `E5/B5`).

---

### SLIDE 15: Key Highlights & Deliverables — *"The Terminal Retrofit Crate & Conductor Punch Manifest"*
- **Rubric:** Tangible completed deliverables mapped directly back to Slide 5's `O1–O4` objectives.
- **Continuity:** Dyno rollers retract; `busRig` drives into Terminal Bay 06 and slides a kraft-taped **corrugated cardboard Retrofit Crate** (`SHIP-READY DELIVERABLES`) into center stage.
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.6s):* Driven by `unpackProgress ∈ [0, 1]`: `0.00–0.22` cyan packing tape peels backward via Slide 1's curl shader; `0.22–0.50` top flaps hinge open (`0° → 125°`); `0.50–0.85` 4 nested-pivot corrugated walls (thickness `0.045`, fluted edge texture) unfold completely flat (`90° → 0°`) into a 4-Zone Bento Kit:
    - **North (`D1 · EDGE HARDWARE UNIT`):** Miniature Pi + Overhead RGB Camera in foam tray (`LOCAL YOLOv8 + BYTETRACK • DUPATTA/CHILD ROBUST • PRIVACY-SAFE`).
    - **East (`D2 · CUSTOM ETA ENGINE`):** Glowing cyan LSTM Sequence Cartridge (`BUS-ROUTE-DAY LSTM • RUN + DWELL • ₹0 MAPS API COST`).
    - **South (`D3 · 3-ROLE APP PLATFORM`):** Fanned trio of Passenger, Driver HMI & Authority cards (`SUB-SECOND CLOSED-LOOP SYNC • HEADWAY CONTROL`).
    - **West (`D4 · REPRODUCIBLE HANDOVER`):** Kraft-bound Technical Report, Git/README Card & QR Poster Tile (`START/STOP RUNBOOK • VERIFIED BENCHMARKS • FULL DOCS`).
  - *Beat 2 (1.6s → 3.4s):* On the center floor rests an **Indian Bus Conductor's Manifest Ticket** (`O1–O4`). A 3D brass hole-punch snaps real circular cutouts through the `1024x1024` ticket canvas (`ctx.globalCompositeOperation = 'destination-out'`), dropping fluttering cream paper confetti dots (`CircleGeometry(0.05)`) so the desk visibly peeks through each punched hole!
- **Interactive Controls:** `1`–`4`/click lifts artifact near camera (`±12°` pointer tilt) + kraft Packing-Slip spec card (with scannable QR on `D4`); `P` packs/unpacks crate; `T` replays 4-click conductor punch; `0` returns artifact.
- **Web Audio SFX:** Packing tape peel (`1400 Hz → 2600 Hz` flutter noise, `0.4s`), 4 hollow cardboard thuds (`95 Hz → 42 Hz`, `70ms` apart), sharp brass conductor punch snaps (`2400 Hz` metallic click + `680 Hz` paper pop, `30ms`).

---

### SLIDE 16: Professional & Technical Learning — *"The Inside-the-Lid Builder's Post-Mortem"*
- **Rubric:** Genuine engineering maturity framed as **`Naive Day-1 Assumption (What Broke) → Hard-Won Engineering Lesson`**.
- **Continuity:** The penciled kraft-paper underside of Slide 15's north crate lid swings upright perpendicular to camera like a workshop drafting easel (with 3D yellow crayon pencil & pink rubber eraser on the bottom ledge, and miniature Team Transit Passes taped at bottom-right).
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.3s):* Double chalk line splits **Left: Technical Learning (`T1–T3`)** and **Right: Professional Learning (`P1–P3`)**. Six skewed 3D sticky notes (`32x32` subdivided planes offset `+0.025` forward to prevent z-fighting) start flat showing 8-FPS red-crayon "Early Mistakes" (*T1: Stock YOLO fails dupatta; T2: Car Map API misses dwell; T3: Cloud video cost; P1: Siloed modules; P2: Cluttered Driver screen; P3: "Works on my laptop"*).
  - *Beat 2 (1.3s → 3.3s):* A diagonal **cylindrical corner-curl vertex shader** (`dir = normalize(-1, 1)`, `R = 0.28`, `uCurl: 0 → 0.92`, `gl_FrontFacing` matte reverse + analytical soft shadow on kraft board) curls each note's bottom-right corner back, revealing 6 crisp zero-boil cyan engineering lessons permanently inked beneath.
- **Interactive Controls:** Hover lifts corner `+0.12`; click/`1`–`6` or **drag pointer directly across a note** (`dot(deltaXY, curlDir)`) to scrub its curl live with spring snap; `E` (or click 3D eraser) flattens/peels all 6 notes together; `T`/`P` spotlights Technical vs. Professional column.
- **Web Audio SFX:** Low-tack sticky-note peel (`1100 Hz → 2200 Hz`, `0.28s`), muted paper tap (`180 Hz → 75 Hz`, `65ms`), dry chalk underline (`2400 Hz`, `180ms`).

---

### SLIDE 17: Individual Roles, Learning Outcomes & Live Demo Launchpad — *"The Hanging Transit Crew Passes"*
- **Rubric:** Clear individual accountability (distinct owned modules + individual learning outcomes per student) + seamless transition to live physical Raspberry Pi demo & Q&A.
- **Continuity:** Kraft board slides down; a yellow hand-drawn overhead bus grab-rail drops in at top of frame, and the Team Passes un-tape, clip onto woven yellow-and-cyan lanyards, and drop into live swinging suspension above `busRig` at Terminal Station. *(Full-circle easter egg: crumpled torn corner of Slide 1's boring 2009 PPT sits in a tiny roadside trash bin.)*
- **Beat-by-Beat Choreography:**
  - *Beat 1 (0.0s → 1.4s):* Each team member (`projectData.team[]`) has a beveled rounded-rectangle ID pass (`ExtrudeGeometry` thickness `0.032`) hanging on a plain Three.js **8-node Verlet rope chain** (`1/120s` fixed substep, 4 distance-constraint iterations, ~`1.86s` pendulum gravity, woven ribbon `BufferGeometry` + gentle Y-axis restoring torque so text always settles forward-facing). Front (`+Z`, `1024x1400` zero-boil): Avatar + Name + Roll No. + Role Ribbon + Owned Modules. Back (`-Z`): Individual Learning Outcomes.
  - *Beat 2 (1.4s → 2.8s):* Sequential cyan sparkle chimes across passes, briefly illuminating each student's owned subsystem on `busRig` below.
- **Interactive Controls:** Drag & flick any pass with real rope physics; click/`1`–`N` (`dragDist < 8px`) flips pass `180°` to Learning Outcomes + calls `busRig.highlightSubsystem(member.subsystem)`; `O` flips all passes in a domino wave; **`L` activates LIVE RASPBERRY PI DEMO MODE** (hoists lanyards upward, dims stage `sceneDim: 0 → 0.85` into dark blueprint launchpad with optional local `liveFeedUrl` MJPEG/WebRTC Pi frame that degrades gracefully offline to a clean Q&A slate with QR code + instant jump pills to Slides 8, 11, 12, 14, and `G`).
- **Web Audio SFX:** Fabric drop swish (`600 Hz → 250 Hz`) + delicate metal clasp clink (`3200 Hz + 4800 Hz`, `35ms`), 180° cardstock flip (`1350 Hz`) + `C5 + G5` chord, cinematic low-pass dimmer sweep (`400 Hz → 140 Hz`, `0.35s`) on `L`.

---

## 2. COMPANION A3 LANDSCAPE POSTER (`poster.html` → Print-to-PDF)
- **Print Geometry:** Strict `@page { size: 420mm 297mm; margin: 0; }` landscape A3 softcopy sharing exact CSS palette, paper grain, typography, and high-res Three.js captures (Slide 11 cutaway bus + Slide 14 charts).
- **Layout:** Top-center yellow road-sign banner (Title, Names, Mentor, Department) + numbered 6-panel layout connected by a winding hand-drawn bus road flowing left-to-right, top-to-bottom:
  - **Panel 1 (Top-Left):** Problem & Objectives (mini comic + 3 crisp bullets).
  - **Panel 2 (Bottom-Left):** 3-Tier Edge-to-App Architecture block diagram.
  - **Panel 3 (Tall Center Hero):** Large colored-pencil Roof-Peel Cutaway Bus showcasing overhead camera (dupatta/child callouts), custom ETA flow, and real 3-role app insets.
  - **Panel 4 & 5 (Top-Right):** Clean standalone labeled performance graphs (Vision occlusion accuracy + LSTM ETA MAE/RMSE vs. baseline).
  - **Panel 6 (Bottom-Right):** Physical Raspberry Pi + camera photo, key deliverables, citations, and scannable **QR code to Demo Video**.
- **Readability Audit:** Minimum `18pt` body font everywhere (readable from 6 feet away), max 3 short paragraphs per text block, numbered figures with labeled axes/units, zero overflow or clipped text.

## 3. PROJECT DEMO VIDEO SUPPORT & `RECORDING_GUIDE.md`
- Built-in `?videoTitle=1` (exact 10.0s title card with Student Names, Project Name, University, Project Title), `A` Auto-Play mode, and `?capture=1` deterministic 60 FPS stepping.
- `RECORDING_GUIDE.md` must map exact recording timeline covering every rubric requirement: (1) 10s Title Card, (2) Physical & Software Modules, (3) README & Hardware Wiring Connections in detail, (4) Required Inputs, (5) Exact Start, Stop & Troubleshooting steps, (6) Live Execution (Pi camera + 3-role app), (7) Final Results.