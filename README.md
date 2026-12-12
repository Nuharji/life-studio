# Life Studio (Rust / Tauri)

> **Not continued as a separate app (2026-12-12):** Life Studio is now the tab **„Leben“ / Life** in
> [Plan Studio](https://github.com/Nuharji/plan-studio) (from 1.22.0), with the same data (`life.json`, no import needed).
> Studio Hub no longer lists it, and this repository gets no more releases. The last release, 0.1.0, keeps working.

> **Status: Pre-Alpha** — early version (0.x): it works, but things may still change or break. Version 1.0 will be the first stable one.

Nutrition, training and body in one app — the health app of the Studio family. A food diary with calories and macros
(like a calorie counter), gym workouts with sets, rest timer and records (like a workout log), weight and body
measurements, and Apple Health. Works offline, no account; your data is one file you own.
The native shell is Rust ([Tauri 2](https://tauri.app)); the UI is plain HTML/JS in `ui/`, with the same themes and
layouts as the other Studio apps.

## Features
- **Today** — calories left (goal + active energy − eaten) as a ring, carbohydrates / protein / fat against their goals,
  the four meals, water, steps and activity, weight, fasting, calories of the last 7 days
- **Food diary** — breakfast, lunch, dinner, snacks; any day (arrows / calendar); amounts in grams or portions
  („2 × slice (50 g)“); edit, move to another meal, delete with undo, copy a meal from yesterday; sugar, fiber and salt
  where known
- **Finding food** — over 120 built-in common foods (German and English names, found without umlauts too), your recent
  foods, your own foods, **Open Food Facts** by name (products sold in Germany / Austria / Switzerland first) or by
  **barcode**, „quick calories“ for a restaurant meal; keep an online product as your own food
- **Recipes** — own meals made of several ingredients (anything the picker finds, each in grams), split into servings;
  optionally the weight of the finished dish (water boiled off or added is then spread right, and you can log grams);
  log „1.5 × serving“ like any food; save a meal from the diary as a recipe with one click
- **Goals** — from sex, age, height, weight and everyday activity (Mifflin-St Jeor), lose / keep / gain 0.25–1 kg a
  week, or your own calorie number; macro shares; water goal
- **Water** — glasses to click, own glass size
- **Intermittent fasting** — 12:12 to 23:1, timer with ring, history
- **Training** — empty workout or from a routine; exercises with sets: weight × reps, body weight (+kg), time, cardio
  (minutes, km); **last time's values** next to each set (click to take them over); tick a set → **rest timer** with a
  beep; notes; reorder; the running workout survives a restart
- **61 exercises** with main and secondary muscles, own exercises; per exercise the best values, a chart of the
  estimated one-rep max (Epley) and the history
- **Records** after each workout (1RM, weight, reps, time, distance); history by month; repeat a workout or save it as
  routine; five starter plans (full body A/B, push, pull, legs)
- **Muscle map** (front and back) of the sets of the last 7 days and the **balance** of opposite muscle groups (push /
  pull, quads / hamstrings, biceps / triceps, abs / lower back, upper body / legs) with a hint when one falls behind
- **Body** — weight with chart (30 / 90 / 365 days / all) and goal line, change over 7 / 30 days, BMI, body fat,
  measurements (waist, chest, hips, arm, thigh)
- **Apple Health** — see below
- **Two computers** — with a sync folder set in Studio Hub (iCloud Drive, OneDrive, Dropbox) the data file lives there;
  a change from the other computer is loaded when the window gets the focus
- Backup / restore (JSON), the diary as CSV; all Studio themes and layouts (incl. Proton), German / English;
  theme, layout and language shared with the other Studio apps

## Apple Health
A Mac app cannot read the Health data of the iPhone directly (Apple keeps it on the iPhone). Life Studio works with it
in two ways:

1. **Read the export** — on the iPhone: Health → your picture → „Export All Health Data“, send `export.zip` to the
   computer and choose it in Life Studio (or drop it on the window). Read per day: steps, active energy, walking
   distance, weight, body fat, resting heart rate, sleep, what other apps logged as eaten / drunk — and all workouts.
   Several sources (iPhone + Watch) are never counted twice: per day the source with the largest total counts.
   Active energy is added to the calorie goal (can be switched off); weights from Health appear in the weight chart.
2. **Shortcuts bridge** (both ways, through a folder in iCloud Drive) — Life Studio writes `health-out.json` (calories,
   macros and water of finished days, new weights) for a Shortcut on the iPhone that logs them into Health with
   „Log Health Sample“; a second Shortcut writes today's steps, active energy, sleep … to `health-in.json`, which Life
   Studio reads whenever it changes. The window explains how to build both Shortcuts step by step. Format of
   `health-in.json`:
   ```json
   {"days": [{"date": "2026-11-29", "steps": 8412, "activeKcal": 420, "distanceKm": 6.1, "sleepH": 7.2,
              "restingHr": 58, "weightKg": 72.4, "bodyFat": 18.5, "kcalIn": 2100, "waterMl": 1500}]}
   ```

### On the iPhone: directly
The iPhone version (Tauri mobile, see [docs/iphone.md](docs/iphone.md)) needs neither: it reads and writes Apple Health
straight through HealthKit (Swift plugin in `src-tauri/plugins/healthkit`). When the app opens (at most every five
minutes) and with „Sync now“, finished days and new weights go to Health and the days since the last sync (the first
time 90) come back — the same values as from the export. Set up and start: `scripts/ios.sh`, then `scripts/ios.sh run`.

## MCP
Started with `--mcp`, the program opens no window and answers MCP clients (Claude, ChatGPT …) on stdin / stdout:
- `day` — one day of the diary (per meal, totals against the goals, water, workouts, steps, weight)
- `workouts` — the latest workouts with their sets · `weight` — weight log and measurements
- `search_food` — Open Food Facts by name or barcode
- `log_food`, `log_weight`, `log_water` — go into an inbox the window takes over (nothing is overwritten)

Claude Code: `claude mcp add life-studio -- "/Applications/Life Studio.app/Contents/MacOS/life-studio" --mcp`.

## Data
One file, `life.json` — in `<sync folder>/Life Studio/` when a sync folder is set in Studio Hub, otherwise in the app's
data folder (macOS `~/Library/Application Support/com.studiofamily.lifestudio`). The first save of a session keeps the
previous version as `life.json.bak`.
Sources: built-in foods are rounded averages from food tables (carbohydrates as on EU labels, without fiber); products
come from [Open Food Facts](https://world.openfoodfacts.org) (ODbL), entered by volunteers.

## Layout
```
ui/                 index.html — window and styles; app.js — Today, window, settings, keys, start; core.js — data,
                    goals, day totals, helpers; food.js — diary, food picker, own foods, water, fasting; recipes.js —
                    recipes (own meals from several ingredients); gym.js — workouts, routines, records, muscle map; body.js — weight, measurements, profile, Apple Health;
                    charts.js — line and column charts; data.js — built-in foods and exercises;
                    native.js, applogo.js, shared.js, layouts.css (the same in every Studio app)
src-tauri/src/      main.rs — commands; store.rs — the data file and the inbox; health.rs — Apple Health export and
                    bridge file; food.rs — Open Food Facts; mcp.rs, mcp_tools.rs — MCP server; shared.rs — settings
                    shared by the Studio apps; appicon.rs — Dock icon follows the theme
src-tauri/i18n/     en.json, de.json — all texts
```

## Build
Install Rust and Node, then `npx @tauri-apps/cli@2 icon app-icon.png` once and `npx @tauri-apps/cli@2 dev`.
`cargo test` in `src-tauri` runs the tests (Health export as XML and zip, units, sources, sleep, workouts, bridge file,
Open Food Facts values, data file and inbox, MCP).
Release builds for Windows / macOS / Linux come from GitHub Actions when you push a tag like `v0.1.0`.
