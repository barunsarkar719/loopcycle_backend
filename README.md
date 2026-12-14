# LoopCycle 2.0

**Transform waste into opportunity using AI-powered sustainability tools and a zero-money circular exchange system.**

LoopCycle 2.0 is a Django + Django REST Framework backend and mobile-first Progressive Web App (PWA) designed for students and communities to scan everyday items with AI, discover DIY/recycling potential, and exchange reusable goods with **zero money involved**.

---

## Core Modules

### 1. EcoLens (AI Object Intelligence & DIY Visualizer)
- **Scan by Photo or Text:** Upload/capture an image or type an object name (`POST /api/ecolens/analyze/`).
- **AI & Smart Fallback Analysis:** Uses Gemini (`gemini-2.5-flash` when `GEMINI_API_KEY` is configured) with a built-in deterministic keyword fallback for offline/local runs.
- **Outputs:**
  - Object Name & Material Type
  - Recycling Potential (`0–100%`)
  - DIY / Reuse Potential (`0–100%`)
  - Actionable Disposal Guidance & Student-Friendly DIY Ideas
  - Interactive **Before / After DIY Visualization** split slider

### 2. Circular Exchange (Zero-Money Barter)
- Peer-to-peer exchange of **Books**, **Study Materials**, **Earbuds**, **Accessories**, and **Reusable Items** with **₹0 / $0** pricing.
- Supports barter offers (`pending`, `accepted`, `rejected`, `completed` → `+10 trust_score`), 1-to-1 per-listing messaging, and local drop-off / disposal center discovery.

### 3. Impact Dashboard
- Tracks **Objects Scanned**, **DIY Projects Completed**, **Items Exchanged**, **Waste Diverted**, and a **Live Impact Activity Log** synced with EcoLens scans and completed DIY projects.

### 4. Interactive Onboarding
- 3-slide walkthrough covering **EcoLens**, **Circular Exchange**, and **Sustainability Goals (UN SDG 12)**, replayable anytime from the UI.

---

## Project Structure

```text
LoopCycle 2.0/
├── ecolens/        # EcoScan model & /api/ecolens/analyze/ endpoint
├── listings/       # Zero-money Listing, BarterOffer & DisposalCenter models/APIs
├── messaging/      # 1-to-1 per-listing barter chat threads
├── users/          # Custom User model, auth & sustainability counters
├── frontend/       # Mobile-first PWA (index.html, script.js, manifest.json, sw.js)
├── loopcycle/      # Django project settings, URLs & WhiteNoise static config
├── seed_data.py    # Seeds demo users, barter listings & disposal centers
├── requirements.txt
└── manage.py
```

---

## Quick Start (Local Development)

```bash
# 1. Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Apply database migrations
python manage.py migrate

# 4. Seed demo users, listings, and disposal centers
python seed_data.py

# 5. Run the development server
python manage.py runserver
```

Open `http://127.0.0.1:8000/` in your browser.

### Optional Environment Variables
- `GEMINI_API_KEY` — Enables live Gemini Vision analysis in `ecolens` (falls back to built-in smart classification when unset).
- `DATABASE_URL` — PostgreSQL connection string for production (defaults to local `db.sqlite3`).
- `SECRET_KEY` / `DEBUG` — Django security settings.
