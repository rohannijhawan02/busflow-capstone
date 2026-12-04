Design a modern, production-level Smart Bus Monitoring System UI with three dashboards: Passenger, Driver, and Transport Authority.

The design should be clean, minimal, professional, and similar to real SaaS dashboards like Uber, Google Maps, and fleet management systems.

Use a light theme with white background, soft shadows, rounded cards, and a primary color palette of green (#16a34a), blue (#2563eb), and gray tones.

Typography: Inter or Poppins, medium and bold weights.

--------------------------------------------------

1. DRIVER DASHBOARD

Layout:
- Full-width map occupying 70–75% of the screen (left side)
- Right-side vertical panel for controls and data

Map:
- Realistic map style (Google Maps style)
- Show bus route polyline (green path)
- Moving bus marker
- Stop markers (blue pins)
- Smooth, zoomable interface

Right Panel:
- Bus selector dropdown (e.g., BUS-101)
- Route details section:
    - Route name (e.g., Downtown Loop)
    - Stops list (with numbered badges)
- Passenger Count Card:
    - Display "25 / 50"
    - Status badge (Low / Medium / High)
    - Increment (+) and decrement (-) buttons
- Emergency Alert button:
    - Large red button at bottom

Top:
- Header with title "BusFlow Driver"
- Login success toast (green notification)

--------------------------------------------------

2. PASSENGER DASHBOARD

Layout:
- Full-screen map as primary focus
- Bottom sheet or floating panel

Features:
- Search bar (Source → Destination)
- List of available buses (cards)
- On bus selection:
    - Redirect to tracking screen
    - Show:
        - Live bus movement
        - ETA
        - Next stop
        - Occupancy status (color-coded)
- Minimal UI to prioritize map visibility

--------------------------------------------------

3. TRANSPORT AUTHORITY DASHBOARD

Layout:
- Sidebar navigation (left)
- Main content (right)

Sidebar:
- Overview
- Live Map
- Buses
- Alerts

Overview Page:
- Cards:
    - Total Buses
    - Active Buses
    - Total Routes
    - Active Alerts

Analytics Section:
- Bar chart (Peak Hours Analysis)
- Clean graph with hover tooltip

Live Map Page:
- Multi-bus tracking
- Each bus as marker
- Color-coded status

Buses Page:
- Table:
    - Bus ID
    - Route
    - Status
    - Occupancy

Alerts Page:
- List of alerts
- Severity badges

--------------------------------------------------

4. DESIGN DETAILS

- Use soft shadows (not harsh)
- Rounded corners (12px–16px)
- Card-based layout
- Smooth spacing (8px grid system)
- Use icons for clarity
- Add subtle hover states
- Clean, modern SaaS aesthetic

--------------------------------------------------

5. IMPORTANT

- Ensure UI looks realistic and build-ready
- Maintain consistency across all dashboards
- Keep it minimal but feature-rich
- Avoid clutter
- Focus on usability and clarity

--------------------------------------------------

OUTPUT:

Generate high-fidelity UI screens for:
- Driver Dashboard
- Passenger Tracking Screen
- Authority Dashboard (Overview + Map)
