# BusFlow live demo recording guide

**Scene 06 · 4:52–6:37 master time · 105 seconds · 2,520 frames**

Record the left panel as four short takes. Use the [teleprompter and storyboard](VIDEO_ARCHITECTURE_AND_SCRIPT.md) for the timed right-panel narration. The edge material and the web demo can be recorded separately. Caption the actual source of each take.

| Insert offset | Master time | Presenter | Left panel |
| --- | --- | --- | --- |
| 0:00–0:30 | 4:52–5:22 | Rohan Nijhawan | Raspberry Pi rig, GNSS check, doorway HUD and CLI |
| 0:30–0:55 | 5:22–5:47 | Piyush Raj | Passenger stop search and tracking |
| 0:55–1:20 | 5:47–6:12 | Piyush Raj | Driver count correction and sandbox emergency alert |
| 1:20–1:45 | 6:12–6:37 | Piyush Raj | Authority fleet map, source and freshness |

## 1. Start the web client and select a data source

The checked-in project root contains the React/Vite client. The full-stack README describes a separate NestJS/Next.js layout and the checked-in Compose file points to absent build folders. For the team runtime, bring up the separately supplied **isolated demo** NestJS backend, seeded PostgreSQL and any required Redis. Run the following in the backend checkout if starting from source. Use its configured demo database, approved feed or recorded positions, and disabled outbound emergency notifications. [Frontend README](../BusFlow-frontend/CAPSTONE-PROJECT-main/README.md) · [React/Vite setup](../BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md)

```powershell
Set-Location -LiteralPath (Read-Host 'Path to the isolated NestJS demo backend')
npm.cmd install
npx.cmd prisma db push
npm.cmd run start:dev
```

In a second PowerShell terminal run the client. This uses process-scoped variables and keeps the OTD key server-side. Use `http://127.0.0.1:4000` for the team’s local runtime or the fallback below. If the team API runs elsewhere, set both endpoint variables to its test origin, allow the Vite origin in CORS, and restart Vite.

```powershell
$frontendDir = node -p "require('fs').realpathSync.native('S:/Bus_new/BusFlow-frontend/CAPSTONE-PROJECT-main')"
Set-Location -LiteralPath $frontendDir
if (-not (Test-Path -LiteralPath 'node_modules/.bin/vite.cmd')) {
  npm.cmd ci --legacy-peer-deps
  if ($LASTEXITCODE -ne 0) { throw 'Vite dependencies failed to install' }
}
$env:VITE_API_BASE_URL = 'http://127.0.0.1:4000'
$env:VITE_WS_URL = $env:VITE_API_BASE_URL
$env:VITE_EMERGENCY_TEL = '000000'
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

1. Before capture, use `Invoke-RestMethod 'http://127.0.0.1:4000/auth/config'` and `Invoke-RestMethod 'http://127.0.0.1:4000/buses'` to confirm local login is enabled and demo buses are present. Adjust the URL if using a different test origin. Confirm an in-service stop pair in the actual test dataset and write down the exact dropdown labels and bus ID for the crew.
2. In three separate browser profiles open `http://127.0.0.1:5173`. Click the **Passenger**, **Driver** or **Authority** card in its respective profile. In **Sign in**, enter the seeded role credentials documented in the frontend guide and submit. Start capture on the role page after login so credentials and identity screens stay out of frame. [Local demo logins](../BusFlow-frontend/CAPSTONE-PROJECT-main/FRONTEND.md)
3. Choose a caption for the actual data before recording. Use **Authorized Delhi OTD** for eligible live data, **Backend replay** for recorded positions or **Local test data · REST polling** for the fallback. Keep that caption visible even where the UI labels its view **Live** or **OTD**. For Driver actions use an isolated demo record. Confirm the browser’s `tel:` handoff is blocked or has no registered calling handler, the dummy value is set, and the API has voice and SMS disabled. Close any handler chooser. For a control-only take, hover **Emergency Alert** and caption **Control walkthrough**.

### Local fallback when the team backend is unavailable

Paste the block below into a separate PowerShell terminal before starting Vite. It starts a loopback-only, in-memory fixture API on port 4000. It uses fictional buses/stops and synthetic movement, accepts the documented seeded role logins, and logs an in-memory alert with voice and SMS disabled. The running React client uses its REST polling fallback and may show **reconnecting** or **Syncing**. Keep **Local test data · REST polling** over all three portal takes. Restart the terminal process to restore the seed. Use this fixture for recording only.

```powershell
@'
const http = require('node:http');

const start = Date.now();
const route = 'DEMO';
const stops = [
  { id: 'west', name: 'Demo West', routeCode: route, sequence: 1, lat: 28.6139, lng: 77.198 },
  { id: 'market', name: 'Demo Market', routeCode: route, sequence: 2, lat: 28.6139, lng: 77.210 },
  { id: 'east', name: 'Demo East', routeCode: route, sequence: 3, lat: 28.6139, lng: 77.222 }
];
const demoLogins = {
  passenger: ['234123412346', 'passenger123'],
  driver: ['499118665019', 'driver123'],
  authority: ['200000000009', 'authority123']
};
const alerts = [];
let occupancy = 12;

function buses() {
  const tick = Math.floor((Date.now() - start) / 5000);
  const active = {
    id: 'DEMO-01', routeId: route, lat: 28.6139, lng: 77.199 + (tick % 6) * 0.001,
    speed: 18, eta: 0, nextStopName: 'Demo Market', occupancy,
    lastUpdated: new Date(start + tick * 5000).toISOString()
  };
  const stale = {
    ...active, id: 'DEMO-STALE', lat: 28.617, lng: 77.220, speed: 0, occupancy: 4,
    lastUpdated: new Date(start - 45 * 60 * 1000).toISOString()
  };
  return [active, stale];
}

async function requestBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8192) throw new Error('Body too large');
  }
  return JSON.parse(raw);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5173');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  const send = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(status === 204 ? undefined : JSON.stringify(data));
  };
  if (req.method === 'OPTIONS') return send(null, 204);
  const { pathname, searchParams } = new URL(req.url, 'http://127.0.0.1:4000');

  if (req.method === 'GET') {
    if (pathname === '/auth/config') return send({ localLoginEnabled: true });
    if (pathname === '/buses') return send(buses());
    if (pathname.startsWith('/buses/')) {
      const bus = buses().find(item => pathname === '/buses/' + item.id);
      return bus ? send(bus) : send({ message: 'Unknown bus' }, 404);
    }
    if (pathname === '/route/stops') {
      const query = (searchParams.get('query') ?? '').toLowerCase();
      return send(stops.filter(stop => stop.name.toLowerCase().includes(query)));
    }
    if (pathname === '/route/codes-with-stops') return send([route]);
    if (pathname === '/route/stops/by-route') {
      return send(searchParams.get('routeCode') === route ? stops : []);
    }
    if (pathname === '/route/buses') {
      const from = stops.findIndex(stop => stop.id === searchParams.get('sourceStopId'));
      const to = stops.findIndex(stop => stop.id === searchParams.get('destinationStopId'));
      return send(from >= 0 && to > from ? [buses()[0]] : []);
    }
    if (pathname === '/analytics/authority') return send({ routeCount: 1, peakHours: [] });
    if (pathname === '/emergency/alerts') return send(alerts);
    return send({ message: 'Route unavailable in REST fixture' }, 404);
  }

  if (req.method !== 'POST') return send({ message: 'Unsupported method' }, 405);
  try {
    const body = await requestBody(req);
    if (pathname === '/auth/login') {
      const login = Object.hasOwn(demoLogins, body.role) ? demoLogins[body.role] : null;
      if (!login || body.aadhaarId !== login[0] || body.password !== login[1]) {
        return send({ message: 'Use the seeded account for this role' }, 401);
      }
      return send({
        accessToken: 'demo-local-' + body.role,
        user: { id: body.role, role: body.role, aadhaarMasked: 'XXXXXXXX' + login[0].slice(-4) }
      });
    }
    if (body.busId !== 'DEMO-01') return send({ message: 'Select test bus DEMO-01' }, 404);
    if (pathname === '/telemetry/occupancy') {
      const delta = body.peopleIn - body.peopleOut;
      if (delta !== 1 && delta !== -1) return send({ message: 'Expected a one-person delta' }, 400);
      occupancy = Math.max(0, Math.min(50, occupancy + delta));
      return send(buses()[0]);
    }
    if (pathname === '/emergency/alerts') {
      const bus = buses()[0];
      const id = 'demo-alert-' + (alerts.length + 1);
      alerts.unshift({
        id, busId: bus.id, routeId: route, severity: 'high', status: 'open',
        message: 'Sandbox alert. Outbound calling disabled.', lat: bus.lat, lng: bus.lng,
        createdAt: new Date().toISOString()
      });
      return send({ id, suggestedDial: '000000', notifications: {
        voice: { attempted: false, sent: false }, sms: { attempted: false, sent: false }
      } });
    }
    return send({ message: 'Unknown route' }, 404);
  } catch {
    return send({ message: 'Invalid request body' }, 400);
  }
});
server.listen(4000, '127.0.0.1', () => process.stdout.write('BusFlow REST fixture on 127.0.0.1:4000\n'));
'@ | node.exe -
```

For the fallback, the Passenger stop pair is **Demo West (DEMO)** to **Demo East (DEMO)**. Use **DEMO-01** for the Driver. Authority’s **Route DEMO** includes **DEMO-01** and **DEMO-STALE** for a visible freshness comparison. The tracking screen’s **ETA N/A** is intentional in this dataset.

## 2. Rehearse and film the edge rig

1. With the rig powered down, get a tight establishing shot of a Pi 4 or 5, its marked 5 V power input, the CSI camera ribbon or USB camera cable, and the separate USB or UART GNSS receiver with antenna. Use simple cable labels. For CSI use the correct ribbon for the Pi model and lock the connector before applying power. Use a compatible 3.3 V UART and a common ground for a direct serial receiver. Film GNSS cabling and network uplink as separate connections.
2. Film the overhead mount looking down at an approved test doorway. Frame the complete gate and both sides. Use a volunteer crossing or the reviewed reference clip. Keep a wide shot long enough to connect the camera position to the threshold.
3. On the Pi, copy the ZIP into the terminal working directory, install OS prerequisites if missing and verify the offline Python setup. APT may require a link for OS packages. The bundled wheels are installed offline. Check for `Smoke test OK`. [Pi deployment README](../deploy/raspberry_pi/README.md)

```bash
uname -m
python3 --version
sudo apt install python3-venv unzip libgomp1 libstdc++6
unzip bus-counter-raspberry-pi.zip
cd bus-counter-raspberry-pi
bash setup.sh
```

4. For CSI, run `sudo apt install --no-install-recommends python3-picamera2` and `bash setup.sh --csi`, then use `--source csi:0` in place of `--source 0` below. Confirm the device with `rpicam-hello --list-cameras` if available. Make a copied camera config, run a snapshot self-test, and set `frame_width` and `frame_height` to the reported dimensions. Use the snapshot to set `zone_x1`, `zone_y1`, `zone_x2`, `zone_y2`, `interior_side` and `zone_angle`. Keep `require_frame_size = true`.

```bash
mkdir -p output
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --self-test --snapshot output/doorway.jpg
cp configs/raspberry_pi.toml configs/camera.toml
nano configs/camera.toml
take=$(date +%Y%m%d_%H%M%S)
bash run.sh --source 0 --camera-size 1280 720 --camera-fps 15 \
  --config configs/camera.toml --initial-occupancy 0 --events-csv "output/take-$take.csv"
```

5. Do an empty observation, one boarding, one alighting and a U-turn. Look for zero, one IN, one OUT, and zero new events in that order. Use the actual initial count if the test doorway already has people onboard. Show readable stdout JSON with `entered_total`, `exited_total` and `occupancy`. Stop with Ctrl+C. Pi headless OpenCV produces an overlay through file export for desktop review. Use the following with a separately transferred `video5.mp4` reference matching the bundled geometry. Expect six boardings and zero exits. A new camera recording must use its own matching camera profile.

```bash
take=$(date +%Y%m%d_%H%M%S)
bash run.sh --source ./video5.mp4 --no-realtime \
  --events-csv "output/reference-$take.csv" --output-video "output/reference-$take.mp4"
```

6. Configure gpsd for the receiver’s actual USB or UART device. On Pi OS, install `gpsd gpsd-clients` if missing and start the socket with `sudo systemctl enable --now gpsd.socket`. For a UART rig, enable the serial hardware and disable the serial login shell in `sudo raspi-config` before testing. With the receiver on a supported port and sky view, run `gpspipe -w`, wait for a `TPV` record with time, coordinate fields and fix mode 2 or 3, then Ctrl+C. Film only the required fix fields and use test coordinates or crop sensitive location data. If you have only a receiver connection to show, caption **GNSS hardware · fix unavailable**. If using a saved fix capture, caption **Recorded GNSS fix**.

### Windows review window and HUD

Open PowerShell at the workspace root. Use the team’s Python environment or create one if needed. Run the locked v6 review command. Use the reference source at its original calibration.

```powershell
Set-Location -LiteralPath 'S:\Bus_new'
# Run these setup lines once for a fresh desktop environment.
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Use a unique timestamp for each fresh capture.
$take = Get-Date -Format 'yyyyMMdd_HHmmss'
.\.venv\Scripts\python.exe -u -m bus_counter.cli run --source CameraModule/video5.mp4 --model models/head_detector_candidate_v6.onnx --config configs/raspberry_pi.toml --show --hold-at-end --lock-counting --no-realtime --events-csv "video/doorway-$take.csv" --output-video "video/doorway-$take.mp4"
```

Use **Space** to hold the doorway, then resume and capture a confirmed IN event and the BusFlow HUD increment. The source video has its own burned-in counters. Frame the BusFlow overlay and the terminal totals clearly. Use **Q** or **Escape** after the final hold. For a fast CPU rehearsal and annotated export, activate the environment (`.\.venv\Scripts\Activate.ps1`) then run `.\tools\review_bus.ps1 -Replay -ExportVideo` from the root. Caption that path **v6 saved detections · recount**. Caption fresh ONNX review **v6 ONNX · reference replay** or **Pi ONNX · bench camera** if the displayed footage came from that run. [Counter run commands](../README.md) · [Review launcher](../tools/review_bus.ps1)

## 3. Set up OBS and record the four beats

1. In **Settings → Video**, set **Base (Canvas)** and **Output (Scaled)** to **1152 × 1080**, **Common FPS Values** to **24**, and keep other rescaling off. In **Settings → Output → Recording** choose **MKV**. Record interface and hardware takes as separate clips. Use window capture or a cropped display source for the browser, and an isolated window capture for the counter. Disable desktop audio and the mic for left-only takes. Keep the presenter microphone on the separate right-panel recording.
2. In OBS right-click the capture source and choose **Transform → Edit Transform**. If using a **1920 × 1200 (16:10)** source and filling the pane, scale to **1728 × 1080**, then center-crop **288 scaled px** per side. In OBS this is **320 source px** crop left and right followed by fitting the cropped source to the canvas. Keep all active controls inside the crop. For broad map layouts or other sources, fit within the 1152 × 1080 pane with padding and use a local punch-in or reframe on the controls. Preserve aspect ratio. Hide browser chrome with F11 if useful, preserve map attribution, and verify that both map and right-side Driver controls are legible.
3. Set one visible label for the capture source. Disable notification popups, hide unrelated windows and start each clip with two seconds of edit handles. Record at 24 fps where possible. Use **File → Remux Recordings** after capture if the editor needs MP4.
4. Use the following ranges as cut marks **within the 105-second insert**. Play the teleprompter timing track alongside a rehearsal so the screen action lands during the referenced line.
5. If the Authority profile was opened before the Driver logged the sandbox alert, reload the Authority page before its take to refresh the alert list. Restore the selected map view and verify the alert appears before including the optional final shot.

| Insert time | Record this action | Verification before cutting |
| --- | --- | --- |
| 0:00–0:08 | Hold on the Pi, power, camera and GNSS connections, then show the overhead mount. | Cable and doorway connections are readable. |
| 0:08–0:13 | Show the timestamped gpsd fix or a clearly labeled recorded check. | Caption matches the source. |
| 0:13–0:24 | Cut to the overhead review, indicate the strip and head boxes, and resume one passage across the gate. | Hold long enough to see the BusFlow HUD increment. |
| 0:24–0:30 | Switch to an enlarged terminal crop showing interval and total fields. | Tally comes from the labeled run. |
| 0:30–0:41 | On **Passenger**, click **Source Stop (OTD)**, type the rehearsed stop prefix and click the dropdown row. Repeat under **Destination Stop (OTD)**. Click **Search Live OTD Buses**. | Both selected rows show the intended route. Typing alone does not resolve stop IDs. |
| 0:41–0:55 | Click the matching card under **Available Buses**. Hold the marker, then frame **Next Stop**, **ETA** and **Occupancy** together. | Keep the observed ETA, including **N/A**, and the portal’s displayed occupancy units. |
| 0:55–1:09 | On **Driver**, open **Bus**, choose the test ID, and scroll to **Passenger Count**. Click **Add** once, wait for the update, then click **Remove** once to restore the seed. | Fallback changes **12 / 50 → 13 / 50 → 12 / 50**. On the team backend, choose an initial value within range. |
| 1:09–1:20 | Frame **Emergency Alert**. In the verified isolated sandbox, click once and hold on **Emergency logged.** If the calling path is unverified, use the control-only take described above. | Use **Sandbox alert · outbound calling disabled** on a test submission. |
| 1:20–1:33 | On **Authority**, click **Live Map**, choose a value from **Fleet route**, then use **Fit fleet on map** if needed. Click a bus marker to open its popup. | Show the **OTD positions** heading and the marker’s **OTD updated** source/age line. |
| 1:33–1:45 | Open a stale marker with **Show last-known positions (stale)** checked, hold on **stale position**, then uncheck that option. If a test alert was logged and time allows, end on **Alerts** with the sandbox entry. | Map labels and the capture source caption stay readable. Keep route and location attribution visible. |

### Troubleshooting during rehearsal

- **Window missing or wrong camera mode** — run the snapshot self-test, select USB index 0 or 1 or `csi:0`, then match TOML dimensions to the actual frame. Check the CSI ribbon with power off. A shifted gate calls for recalibration at the final mount and resolution. For broken track continuity use the recorded doorway reference in the HUD shot.
- **GNSS missing or intermittent** — check gpsd device assignment, antenna sky view, UART selection and timestamps. A Pi can keep counting with weak uplink. If the MQTT broker is absent at startup, record the runner’s stdout and label it **Count JSON · stdout**.
- **Blank tiles or empty search** — check the API origin and port, then verify `/buses` and that both stop suggestions were selected. Use a verified stop pair or the local fallback. For a tile outage, hold on the rendered markers and labels if legible, or use the report captures with a **Recorded UI** label. [Passenger search](../ppt/assets/crops/fig_20a_passenger_search.png) · [Tracking](../ppt/assets/crops/fig_20b_passenger_tracking.png) · [Driver](../ppt/assets/crops/fig_20c_driver_dashboard.png) · [Authority](../ppt/assets/crops/fig_20d_authority_fleet_map.png)
- **Wrong role or failed sign-in** — check `/auth/config`, sign out and sign back in with the correct seeded account. Separate browser profiles prevent the roles’ local storage from colliding.
- **Count or alert issue** — use a dedicated test bus with an editable count. Remove is disabled at zero and Add at capacity. The present UI can show the same occupancy as a percentage for Passenger and a count for staff. Retain the observed values and use the unit explanation in Scene 03. If an alert was logged, confirm its result in the sandbox UI. For archive footage use a **Control walkthrough** caption and the matching pickup below.

### Exact pickups for exception shots

The standard text is in the [teleprompter](VIDEO_ARCHITECTURE_AND_SCRIPT.md). Replace only the indicated sentence and retain each beat’s duration.

| Shot | Replace | Read for the exception |
| --- | --- | --- |
| GNSS hardware with no fix | “The camera looks down at the door and the receiver supplies a timed position fix.” | “The camera looks down at the door, and this receiver is the input for timed position fixes.” |
| Driver control-only | “For this demonstration, the alert is confined to a test setup with outbound calling disabled.” | “This is the alert control. Pressing it in service can initiate a call and log the alert.” |
| Archived Passenger opening | “On the left, I select a source stop and a destination from the suggestions, then run the search.” | “On the left, the search uses a source and destination selected from the stop suggestions in the Passenger portal.” |
| Archived Authority route and marker | “I filter by route, then select a marker to show the bus and its last position update.” | “Route filters narrow the fleet view, and a bus marker can open its last position update.” |

## 4. Fit the insert and splice it into the master

### Editor placement

1. Set a 24 fps constant-rate timeline. Edit the four takes down to **720, 600, 600 and 600 frames**. Keep labels and overlays inside the left insert. Export the edited left-only video as `demo_left_edit.mp4`, starting at frame 0, **1152 × 1080** and exactly **105.000 s**. Cue practice audio belongs on a temporary track. Mute or remove it on the exported insert.
2. The full-length `master_placeholder.mp4` must be **1920 × 1080**, 24 fps with **11,928 frames**, and include the continuous 48 kHz AAC presenter mix. The right panel contains the live demo narration even before the insert is placed. It starts at **00:04:52:00** and runs to **00:06:37:00**.
3. On the full-size timeline, place the 1152 × 1080 insert above the placeholder at top-left **(0, 0)**. For editors using a transform around the master center, set **Position X = −384, Y = 0**, source anchor at its center, and scale to 100%. Use a simple cut-in at frame **7008** and cut-out before frame **9528**. The last demo image is frame **9527**. Keep the full presenter mix audible. Export the full timeline at 24 fps and 497 seconds.

### FFmpeg splice on Windows

Run the commands where both exports are located. If your edited source is instead an explicitly framed **1920 × 1200** take, first make the fitted left-only video with this crop. For a screen whose controls need full width, reframe or pad it in the editor before exporting.

```powershell
ffmpeg -hide_banner -i 'demo_16x10.mp4' -vf 'fps=24,scale=1728:1080,crop=1152:1080:288:0,setsar=1' -an -c:v libx264 -crf 18 -pix_fmt yuv420p 'demo_left_edit.mp4'
```

Check both inputs with `ffprobe` first. The insert must have **2,520 decoded frames**. The FFmpeg splice trims the exact slot from the master, stacks its right side beside the left insert, then rejoins the three intervals. The master audio is copied once, uninterrupted.

```powershell
ffprobe -v error -count_frames -select_streams v:0 -show_entries 'stream=width,height,avg_frame_rate,nb_read_frames,duration' -of json 'demo_left_edit.mp4'
ffprobe -v error -count_frames -select_streams v:0 -show_entries 'stream=width,height,avg_frame_rate,nb_read_frames,duration' -of json 'master_placeholder.mp4'

$splice = @(
  '[0:v]fps=24,setsar=1,format=yuv420p,split=3[pre0][slot0][post0]'
  '[pre0]trim=end_frame=7008,setpts=PTS-STARTPTS[pre]'
  '[slot0]trim=start_frame=7008:end_frame=9528,setpts=PTS-STARTPTS,crop=768:1080:1152:0[right]'
  '[post0]trim=start_frame=9528:end_frame=11928,setpts=PTS-STARTPTS[post]'
  '[1:v]fps=24,trim=end_frame=2520,setpts=PTS-STARTPTS,setsar=1,format=yuv420p[left]'
  '[left][right]hstack=shortest=1[slot]'
  '[pre][slot][post]concat=n=3:v=1:a=0,settb=expr=1/24,setpts=N[v]'
) -join ';'
ffmpeg -hide_banner -i 'master_placeholder.mp4' -i 'demo_left_edit.mp4' -filter_complex $splice -map '[v]' -map '0:a:0' -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 24 -c:a copy -movflags +faststart 'BusFlow_final.mp4'
ffprobe -v error -count_frames -show_entries 'format=duration:stream=codec_type,width,height,avg_frame_rate,nb_read_frames,duration' -of json 'BusFlow_final.mp4'
```

The finished video stream should read **1920 × 1080**, **24/1**, **11,928 frames** and **497.000 s**. Scrub frames **7007, 7008, 9527 and 9528** to confirm the exact replacement boundary and look for dialogue continuity. Play the final cut through with both captions and presenter references visible. Stop Vite, the fixture or dedicated test runtime you started, and Pi or desktop counter after capture. Use Ctrl+C for terminal processes and close desktop review with Q or Escape.
