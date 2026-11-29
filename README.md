<div align="center">

# Gerak Studio Motion

**Turn a single chat prompt into studio-grade animated motion videos (MP4) — with free built-in Neural Voiceover, 2-tone captions, strict uniform fonts, and automatic Visual QA.**

<code>npx github:bernandotorrez/gerak-studio-motion</code>

[Showcase](#showcase) · [Install](#install) · [How It Works](#how-it-works) · [Voiceover Options](#voiceover-options) · [Visual Styles](#5-visual-styles) · [FAQ](#faq)

[![Node.js](https://img.shields.io/badge/Node.js-18.18%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-f4c430?style=flat-square)](LICENSE)
[![Agents](https://img.shields.io/badge/Agents-Claude%20%7C%20Antigravity%20%7C%20Gemini%20%7C%20Cursor%20%7C%20Codex-111827?style=flat-square)](#install)

</div>

---

**Gerak Studio Motion** (`gerak-motion`) is a standalone universal AI agent skill. No desktop app, no paid subscription, and no video-editing timeline required — install once into **Claude Code, Antigravity, Gemini CLI, Cursor, or Codex**, type what video you want, answer a quick 8-question Studio Wizard, and get a **frame-accurate 30fps Full HD MP4** plus an **interactive HTML browser preview**.

### Why Gerak Studio Motion?

- **Works Across All Major AI Agents** — Claude Code, Antigravity, Gemini CLI, Cursor, and Codex (not locked to a single agent).
- **Free Voiceover Out of the Box (Zero API Key!)** — Built-in Neural TTS (`id-ID-ArdiNeural`, `id-ID-GadisNeural`, `en-US-AndrewMultilingualNeural`, etc.) with exact word-level timestamps for 2-tone captions. Optionally upgrade anytime to **Google Gemini TTS** (free daily AI Studio tier) or **ElevenLabs**, or skip narration entirely.
- **Interactive 8-Question Studio Wizard** — Before generating, the skill asks your preferred style, aspect ratio, duration, narration, language, subtitles, BGM, and SFX. Reply with quick numbers or simply say **"Gas"** to use all recommended defaults.
- **Strict Font Lock** — Every visual preset locks a cohesive Google Fonts pair and waits for `document.fonts.ready` before rendering frame 0. Zero random fallback fonts or mismatched headings/captions.
- **Automatic Visual QA Gate** — Before exporting MP4, the renderer captures PNG snapshots of every scene (`--qa`) so the AI visually inspects and fixes any clipping, overlap, or spacing issues first.
- **Fast Frame-Perfect Export + Live Preview** — Deterministic `window.__GERAK_SEEK__(t)` scrubbing produces smooth 30fps H.264 MP4s (via CDP + FFmpeg with sidechain-ducked BGM & transition SFX) alongside a playable `index.html` preview.

---

## Showcase

Real frames captured directly from videos generated end-to-end using this skill:

| **2D Explainer + Free Neural Voiceover (`9:16`)** | **2D Parallax Diagram + 2-Tone Captions (`9:16`)** | **3D Blueprint Technical (`9:16`, No TTS)** | **3D Cutaway Combustion + Live Telemetry (`9:16`)** |
| :---: | :---: | :---: | :---: |
| <img src="assets/demo-bulan-1.png" alt="Kenapa Bulan ikut kita — Scene 1 parallax highway with kawaii moon, coral circle, mint arrow, and 2-tone captions" width="220" /> | <img src="assets/demo-bulan-3.png" alt="Kenapa Bulan ikut kita — Scene 3 parallax geometry diagram with live angle sweep and distance counter" width="220" /> | <img src="assets/demo-jet-1.png" alt="Cara Kerja Mesin Jet — Scene 1 exploded metallic turbofan with 45-degree elbow callouts and PiP badge" width="220" /> | <img src="assets/demo-jet-3.png" alt="Cara Kerja Mesin Jet — Scene 3 combustion chamber glow, particle airflow, and live RPM telemetry" width="220" /> |

---

## Prerequisites

Make sure these 3 standard tools are installed on your computer:

1. **Node.js 18.18+** — [nodejs.org](https://nodejs.org)
2. **FFmpeg** (for MP4 video & audio mixing):
   - **macOS**: `brew install ffmpeg`
   - **Windows**: `winget install Gyan.FFmpeg`
   - **Linux**: `sudo apt install ffmpeg`
3. **Google Chrome** or **Microsoft Edge** (used headlessly to render frames — zero extra 400 MB browser download needed).

---

## Install

Pick whichever installation method fits your AI agent. Runtime dependencies (`msedge-tts` + `playwright-core`) are installed automatically on setup or on first run.

### 1. Interactive Installer (Recommended — All Agents)

One command — choose your AI agents (Claude Code, Antigravity, Gemini CLI, Cursor, Codex) and enter your unique **License / API Key** right during setup:

```bash
npx github:bernandotorrez/gerak-studio-motion
```

Or pass your License Key directly in 1 line:

```bash
npx github:bernandotorrez/gerak-studio-motion --all --key "YOUR_LICENSE_KEY"
```

---

## License / API Key Activation

Every customer receives a unique, cryptographically signed **License / API Key** (stored securely at `~/.gerak-motion/license.json`, mode `0600`). You can activate it **during install** OR **anytime after install**:

### Option A — Activate Directly in Chat (Easiest!)
Open Claude Code, Antigravity, or Gemini CLI and simply paste:
```text
/gerak-motion aktifkan lisensi saya: YOUR_LICENSE_KEY
```

### Option B — Activate via Terminal
```bash
# Activate with your unique License / API Key
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --key "YOUR_LICENSE_KEY"

# Check active license status
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --status

# Deactivate / remove key from this device
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --deactivate
```
*(Or set the environment variable `GERAK_LICENSE_KEY="YOUR_LICENSE_KEY"`. If you installed for Antigravity, replace `~/.claude/skills/` with `~/.gemini/config/skills/`.)*

> **Cloudflare Edge Verification**: Every customer API key (`gm_live_...`) is verified live against our Cloudflare Workers Edge API with per-device seat tracking, expiry enforcement, instant revocation, and a 7-day offline grace lease so you can keep rendering smoothly even while traveling.

---

### 2. Skills Directory (`skills.sh`)

```bash
npx skills add bernandotorrez/gerak-studio-motion
```

### 3. Claude Code — Plugin

Run inside Claude Code:

```text
/plugin marketplace add https://github.com/bernandotorrez/gerak-studio-motion
/plugin install gerak-motion@gerak-studio-motion
```

### 4. Antigravity — Plugin

```bash
agy plugin install https://github.com/bernandotorrez/gerak-studio-motion
```

### 5. Codex — Plugin

```bash
codex plugin marketplace add https://github.com/bernandotorrez/gerak-studio-motion
codex plugin add gerak-motion@gerak-studio-motion
```

### 6. Cursor — Plugin

```bash
agent plugin marketplace add https://github.com/bernandotorrez/gerak-studio-motion
```

Then open **Customize**, locate **Gerak Studio Motion**, and click **Install**.

### 7. Double-Click Installer (Beginner Friendly)

If you downloaded or cloned this repository:
- **macOS**: Double-click `Pasang-Mac.command`
- **Windows**: Double-click `Pasang-Windows.bat`

---

## How It Works

Open your AI agent (e.g. `claude` in any working folder) and type:

```text
/gerak-motion bikinin video tentang kenapa langit berwarna biru
```

### Step 1 — Answer the Interactive 1-by-1 Studio Wizard

The skill guides you **one question at a time** (using clickable choice cards in Claude Code & Antigravity, or clean numbered prompts in CLI) — skipping any setting you already mentioned and automatically skipping voice/subtitle questions if you choose *No Narration*. Type **`Gas`** anytime to jump straight in with all recommended defaults:

1. **Gaya Visual**: `1` Animasi 2D Explainer · `2` Animasi Isometrik 3D · `3` Animasi 3D / Blueprint · `4` Dokumenter Sejarah · `5` Kartun Paper Cutout · `6` Infografis Data
2. **Ukuran Video**: `1` Vertikal `9:16` (TikTok/Reels/Shorts) · `2` Horizontal `16:9` (YouTube) · `3` Kotak `1:1`
3. **Durasi**: `1` Singkat (~15–20 dtk) · `2` Sedang (~30 dtk) · `3` Panjang (~45–60 dtk) · `4` Otomatis mengikuti panjang narasi
4. **Narasi Suara**: `1` Ya (Gratis Neural Bawaan) · `2` Ya (Gemini / ElevenLabs) · `3` Tidak (Visual Saja)
5. **Bahasa & Suara**: `1` Indonesia Pria · `2` Indonesia Wanita · `3` English
6. **Subtitle 2-Warna**: `1` Ya · `2` Tidak
7. **Musik Latar (BGM)**: `1` Ya (auto-ducking) · `2` Tidak
8. **Sound Efek (SFX)**: `1` Ya · `2` Tidak

Reply quickly with numbers (e.g. `1, 1, 2, 1, 1, 1, 1, 1`) — or simply type **`Gas`** to start immediately with all recommended defaults!

### Step 2 — Automatic Studio Production

1. **Voiceover & Word Timings**: Generates per-scene audio + millisecond word timestamps (`audio/timings.json`).
2. **Animation Authoring**: Builds a self-contained deterministic HTML5/SVG/Canvas composition powered by `studio.js`.
3. **Visual QA (`--qa`)**: Captures PNG snapshots of every scene and inspects them for font uniformity, safe margins, and layout clarity.
4. **HD MP4 Export**: Captures every frame at 30fps via Chrome CDP and mixes Voiceover + Sidechain-Ducked BGM + Transition SFX via FFmpeg into `./gerak-videos/<slug>/<slug>.mp4` plus `./gerak-videos/<slug>/index.html`.

---

## 6 Visual Styles

Every style locks a single cohesive typography system in [`skills/gerak-motion/references/styles.md`](skills/gerak-motion/references/styles.md):

| # | Preset | Best For | Locked Fonts |
| :-: | :--- | :--- | :--- |
| 1 | `kawaii-story` | Science explainers, viral Reels/Shorts (*"Kenapa Bulan ikut kita?"*) | `Plus Jakarta Sans` + `Kalam` |
| 2 | `isometric-3d` | Isometric 3D worlds, servers/cloud, smart cities, exploded machines (`GerakStudio.iso` built-in!) | `Space Grotesk` + `JetBrains Mono` |
| 3 | `blueprint-3d` | Tech, engineering, exploded CAD cutaway (*"Cara Kerja Mesin Jet"*) | `Space Grotesk` + `JetBrains Mono` |
| 4 | `editorial-history` | History documentaries, storybook maps (*"Ibnu Battuta"*, *"Sriwijaya"*) | `Playfair Display` + `Plus Jakarta Sans` + `Kalam` |
| 5 | `paper-cutout` | Fun trivia, spotlight & cast shadows (*"Ayam Itu Dinosaurus?"*) | `Fredoka` + `Plus Jakarta Sans` |
| 6 | `infographic` | Data storytelling, rankings, animated gauges & comparisons | `Plus Jakarta Sans` + `JetBrains Mono` |

---

## Voiceover Options

Gerak Studio Motion supports **3 TTS engines + No-TTS visual mode** in [`scripts/voice.mjs`](skills/gerak-motion/scripts/voice.mjs):

| Engine | Cost & Setup | Word Timings | How to Enable |
| :--- | :--- | :--- | :--- |
| **Built-in Neural TTS** (`msedge-tts`) | **100% Free, no account, no API key** | Exact `WordBoundary` | **Active by default!** (`id-ID-ArdiNeural`, `id-ID-GadisNeural`, `en-US-AndrewMultilingualNeural`, etc.) |
| **Google Gemini TTS** (`gemini-2.5-flash-preview-tts`) | Free daily tier via [Google AI Studio](https://aistudio.google.com) | Proportional syllable | Run setup command below with `--gemini-key` |
| **ElevenLabs** (`eleven_multilingual_v2`) | Paid API plan | Exact `/with-timestamps` | Run setup command below with `--key` |
| **No-TTS Visual Mode** | Free | N/A | Pick `Tidak` on Question 4 in the Wizard |

### Optional: Connect Gemini TTS or ElevenLabs

Credentials are stored locally at `~/.gerak-motion/config.json` (file mode `0600`) and never sent anywhere else:

```bash
# Connect Google Gemini TTS (free AI Studio daily tier)
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --gemini-key "AIza..." --voice "Orus"

# Or connect ElevenLabs
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --key "sk_..."

# List your ElevenLabs voices
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --list-voices

# Revert back to 100% Free Built-in Neural TTS
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --clear
```

*(If you installed for Antigravity instead of Claude Code, replace `~/.claude/skills/` with `~/.gemini/config/skills/`.)*

---

## Repository Layout

```text
gerak-studio-motion/
├── cli/index.mjs                    # Interactive universal installer (`npx github:...`)
├── plugin.json                      # Antigravity plugin manifest
├── .claude-plugin/                  # Claude Code marketplace & plugin manifests
├── .cursor-plugin/                  # Cursor plugin manifest
├── .codex-plugin/                   # Codex plugin manifest
├── gemini-extension.json            # Gemini CLI extension manifest
├── Pasang-Mac.command               # 1-click macOS installer
├── Pasang-Windows.bat               # 1-click Windows installer
└── skills/gerak-motion/
    ├── SKILL.md                     # Studio Wizard + 5-step Director's Playbook
    ├── lib/studio.js                # Deterministic 30fps motion runtime & interactive player
    ├── references/                  # Style presets, animation craft, voiceover docs
    └── scripts/
        ├── bootstrap.mjs            # Auto-installs runtime deps on first run
        ├── voice.mjs                # Free Neural + Gemini + ElevenLabs TTS generator
        ├── render.mjs               # Visual QA (--qa) + fast CDP 30fps HD MP4 exporter
        └── setup-elevenlabs.mjs     # Optional Gemini / ElevenLabs key manager
```

---

## FAQ

**Does this work on `claude.ai` web chat?**  
No — rendering real MP4 files requires local execution (Node.js + Chrome + FFmpeg), so use **Claude Code**, **Antigravity**, **Gemini CLI**, **Cursor**, or **Codex**.

**Do I need to pay for ElevenLabs to get voiceover?**  
No! The built-in Neural TTS (`id-ID-ArdiNeural`, `id-ID-GadisNeural`, English neural voices) works completely free with zero API key and exact word timings for 2-tone captions.

**How long does rendering a 20–30 second 1080p MP4 take?**  
Around **25–40 seconds** on a standard laptop thanks to Chrome CDP frame capture + FFmpeg H.264 piping.

**Can I preview and scrub the animation before or after rendering?**  
Yes! Every generated video includes a standalone `index.html` with a built-in Play/Pause + timeline scrubber + synced voiceover audio bar.

---

## License

MIT © [bernandotorrez](https://github.com/bernandotorrez)
