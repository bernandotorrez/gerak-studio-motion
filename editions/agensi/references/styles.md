# Gerak Motion Studio — 6 Studio Visual Presets & Strict Font Lock

Every video MUST choose **exactly ONE preset** below and lock its fonts across ALL scenes so typography never drifts.

---

## 1. `kawaii-story` — Friendly Science Explainer & Storytelling
*Best for: "Why does the Moon follow us?", everyday science facts, learning tips, viral TikTok/Reels/YouTube content.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=Kalam:wght@700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Headlines, Numbers, Captions: `'Plus Jakarta Sans', sans-serif` (800 ExtraBold, tight `-0.02em` tracking)
  - Small hand-drawn arrow notes ONLY: `'Kalam', cursive` (700)
- **Palette**:
  - Night sky base: `#111834` → `#1E2B58` with subtle twinkling stars
  - Accent highlight pill: `#FCD966` (warm butter yellow) with `#111834` ink
  - Hand-drawn annotation circle: `#F27D63` (warm coral)
  - Hand-drawn curved arrow: `#7DE2B8` (soft mint)
  - Warm ground/props: `#E85D3F` (coral car), `#2D6A4F` (pine trees), `#FDE68A` (glowing moon + headlight beam)
- **Audio Mood**: `--mood playful`

---

## 2. `editorial-history` — History Documentary & Illustrated Book
*Best for: history (ancient empires, explorers such as Ibn Battuta, the Silk Road), biographies, cultural documentaries.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=Kalam:wght@700&family=Playfair+Display:ital,wght@0,700;0,800;1,600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Headlines, Big Numbers (`600 Tahun`), & Serif Captions: `'Playfair Display', Georgia, serif` (700/800)
  - Subtitles & Clean Metadata: `'Plus Jakarta Sans', sans-serif` (600)
  - Map labels & callout notes: `'Kalam', cursive` (700)
- **Palette**:
  - Deep atmospheric navy/slate: `#0D192B` → `#19304D` OR warm aged parchment `#EFE5CE` → `#DECBA4`
  - Burnished gold accent: `#E4B856` (headline emphasis, compass, glow)
  - Terracotta/cinnabar accent: `#C85A32` (ship sails, wax seals, route ink)
  - Ink on dark: `#F6EFE0` | Ink on parchment: `#2A1F14`
- **Signature Visuals**: Open-book parchment spread, watercolor mountain mist, reflective harbor water, billowing red-sailed Nusantara jong ships, 45° elbow callout pins (`Samudera Pasai`, `Palembang`), subtle film grain & warm vignette.
- **Audio Mood**: `--mood cinematic`

---

## 3. `blueprint-3d` — Science, Technology & CAD Blueprint
*Best for: how a jet engine works, architecture, anatomy and technology, modern data explainers.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Headlines & 2-Tone Captions: `'Space Grotesk', sans-serif` (700)
  - Telemetry HUD (`×16 ZOOM`), Elbow Callouts, Metrics: `'JetBrains Mono', monospace` (500/700)
- **Palette**:
  - Blueprint dark teal-slate: `#0D1F29` → `#142E3B` with crisp 1px `rgba(126, 208, 232, 0.08)` graph grid
  - Cold airflow / tech cyan: `#5CE1E6`
  - Combustion / thrust accent: `#FF8C42` & `#FCD966`
  - Metallic light surfaces: `#E2E8F0` → `#94A3B8`
- **Audio Mood**: `--mood tech`

---

## 4. `paper-cutout` — Paper Cut-out Cartoon & Fun Facts
*Best for: "Are chickens dinosaurs?", content for kids and teens, surprising trivia.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Display Titles & Captions: `'Fredoka', sans-serif` (700)
  - Labels & Tags: `'Plus Jakarta Sans', sans-serif` (700)
- **Palette**:
  - Warm kraft/cardboard backdrop: `#4A3728` → `#3A2A1E` (or warm cream `#FFF8EB`) with vertical paper-fiber grain
  - Crisp off-white die-cut paper border (`stroke="#F8F4E8" stroke-width="6"`) around every character/prop
  - Spotlight beam: `rgba(255, 240, 195, 0.22)` casting bold dark silhouette shadows
  - Cutout accent tiles: `#FCD966`, `#E85D3F`, `#7DE2B8`, `#93C5FD`
- **Audio Mood**: `--mood playful`

---

## 5. `infographic` — Modern Infographic & Data
*Best for: viral statistics, comparisons of cities, businesses or economies ("Is the most congested city really where you think?"), sharp data presentations.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Headlines, Big Stat Counters & Captions: `'Plus Jakarta Sans', sans-serif` (700/800, `tabular-nums`)
  - Axis Labels, Badges & Percentage Tags: `'JetBrains Mono', monospace` (700)
- **Palette**:
  - Crisp slate-navy `#0F172A` → `#1E293B` (or warm editorial off-white `#FAF8F5` with `#0F172A` ink)
  - Primary data bar / highlight: `#38BDF8` (sky) or `#FCD966` (amber)
  - Alert / comparison accent: `#F43F5E` (rose) vs `#10B981` (emerald ideal zone)
- **Signature Visuals**: Animated progress/gauge bars (`7%` vs `ideal 12–15%`), spring-animated bar/donut charts, clean card stacks, smooth tabular-nums count-up, crisp hairline dividers.
- **Audio Mood**: `--mood tech`

---

## 6. `isometric-3d` — Isometric 3D Animation
*Best for: how servers, the cloud or AI work, architecture and smart cities, machines and factories, 3D room cutaways, supply chains, finance and tech systems.*

- **Google Fonts Lock**:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
  ```
- **Font Roles (STRICT)**:
  - Headlines, Stage Titles & 2-Tone Captions: `'Space Grotesk', sans-serif` (700)
  - Telemetry HUD (`×16 ZOOM`), Isometric Node Labels & 45° Callouts: `'JetBrains Mono', monospace` (500/700)
- **3-Face Directional Lighting Palette**:
  - Stage base: Deep architectural navy `#0B1524` → `#13263E` with isometric blueprint floor grid (`GerakStudio.iso.drawGrid`)
  - Neutral structure blocks: Top `#E2E8F0` · Left `#94A3B8` · Right `#475569`
  - Hero accent blocks (Cyan): Top `#67E8F9` · Left `#22D3EE` · Right `#0E7490`
  - Energy / alert blocks (Amber): Top `#FDE68A` · Left `#F59E0B` · Right `#B45309`
  - Growth / active blocks (Emerald): Top `#86EFAC` · Left `#22C55E` · Right `#15803D`
- **Built-In Engine (`GerakStudio.iso`)**:
  - Always use `GerakStudio.iso.drawGrid`, `iso.drawBox`, `iso.drawCylinder`, `iso.drawFlow`, and `iso.sortPainter` in `studio.js`!
  - Signature choreography: staggered spring drop-in tiles/towers (`z: 180 → 0`), exploded roof/cutaway lift (`z: 0 → +130`), glowing animated 3D data/energy packets traveling along isometric rails (`iso.drawFlow`), subtle breathing camera zoom, and 45° elbow callouts!
- **Audio Mood**: `--mood tech`
