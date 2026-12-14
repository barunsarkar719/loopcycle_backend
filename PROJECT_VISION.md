# PROJECT_VISION.md — LoopCycle 2.0

> **Document Purpose:** Authoritative product, architectural, and behavioral specification for **LoopCycle 2.0**. Any AI coding agent or developer must read this file before modifying models, APIs, or frontend components.

## 1. Executive Summary
**LoopCycle 2.0** evolves LoopCycle from a second-hand marketplace into a **zero-money Circular Economy and Sustainability Platform** for students and young adults.
1. **EcoLens (AI Object Intelligence & Reuse Visualizer):** Scan or upload an object to identify its material, see Recycling Potential (%) and DIY/Reuse Potential (%), view a visual **Before/After reuse concept**, and get DIY ideas or local disposal guidance.
2. **Circular Exchange (Zero-Money Barter Marketplace):** Trade useful items (books, earbuds, stationery, electronics accessories, household goods) peer-to-peer with **zero money, zero pricing, and zero payment gateways**.

## 2. Non-Negotiable Guardrails
- **Zero-Money Only:** Never add prices, currencies, escrow, wallets, checkout carts, Razorpay/Stripe webhooks, or buy/rent listing types.
- **No Social Media Bloat:** Never add follower graphs, algorithmic feeds, likes, or public group chats. Keep communication strictly 1-to-1 around specific barter listings.
- **Mobile-First PWA:** Design for mobile viewports first (`360px–430px`) with bottom navigation, `manifest.json`, and Service Worker (`sw.js`) caching, keeping the lightweight static/PWA frontend served by Django + WhiteNoise.
- **Preserve Core Foundations:** Retain Django + DRF, UUID primary keys, `users` authentication, `messaging` per-listing threads, and the Render/PostgreSQL + WhiteNoise deployment setup.

## 3. Core Features
- **EcoLens:** Image upload/camera capture -> Object name, Material type, Recycling Potential (0–100%), DIY Potential (0–100%), disposal steps, 2–3 DIY ideas, a visual Before/After reuse concept, and one-tap actions ("List on Circular Exchange", "Find Drop-Off Center").
- **Circular Exchange:** Categories (`books`, `electronics_accessories`, `stationery`, `household`, `other`), statuses (`available`, `reserved`, `exchanged`, `removed`), conditions (`like_new`, `good`, `fair`, `needs_minor_repair`), optional `looking_for` field, and `BarterOffer` negotiation (`pending`, `accepted`, `rejected`, `completed` -> `+10 trust_score`).
- **Sustainability Awareness:** UN SDG 12 micro-tips inside EcoLens and barter screens + 3 personal impact counters (`items_exchanged`, `objects_scanned`, `trust_score`).
- **Onboarding System:** 3-slide first-time walkthrough (Mission, EcoLens, Circular Exchange) stored via `has_completed_onboarding` and replayable from Profile/Settings.

## 4. Codebase Migration (1.0 -> 2.0)
- **REMOVE:** Entire `transactions/` app (`Transaction`, `Dispute`, escrow views, `RazorpayWebhookView`), Razorpay env vars, escrow checkout modal in `script.js`, and `frontend/LoopCycle_01.01.30_.html`.
- **REFACTOR:** `listings.Listing` (remove `price` and `transaction_type`; update categories/statuses; add optional `source_scan` & `looking_for`), `users.User` (add `has_completed_onboarding`, `items_exchanged`, `objects_scanned`), `DisposalCenter` model (replace hardcoded e-waste view), and DRF authentication/permissions.
- **ADD:** `ecolens/` app (`EcoScan` model + `POST /api/ecolens/analyze/`), PWA `manifest.json` + `sw.js`, bottom mobile nav, and replayable onboarding modal.

## 5. Phased Execution Plan
- **Phase 1 — Cleanup & Schema Migration:** Delete `transactions/` and Razorpay code; update `User`, `Listing`, `BarterOffer`, `DisposalCenter`, and `seed_data.py`.
- **Phase 2 — EcoLens Backend & UI:** Build `ecolens` app, `/api/ecolens/analyze/` endpoint, and scan results UI with Before/After reuse visual.
- **Phase 3 — Circular Exchange & Messaging:** Wire barter offers, 1-to-1 listing chat, disposal centers, and exchange completion (`+10 trust_score`) to the frontend.
- **Phase 4 — Mobile-First PWA & Onboarding:** Add `manifest.json`, `sw.js`, bottom navigation, SDG 12 micro-tips, and replayable 3-step onboarding tutorial.
