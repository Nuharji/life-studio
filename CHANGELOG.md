# Changelog

## Unreleased
- **Life Studio is no longer a separate app:** it continues as the tab „Leben“ / Life in Plan Studio (1.22.0+),
  with the same data. No more releases of this app; the changes below are only in Plan Studio.
- New: **the layouts are now really built differently**, not just other corners: **Modern** has one bar for menu and
  options and the tools as a dock below the work area; **CLI** puts the menu as a status line at the bottom (like tmux)
  and starts the options bar with a prompt; **Focus** has one slim bar and the tool rail waits at the left edge until you
  point at it; **Mirrored** has the options bar below the work area; **Proton** shows the menus as a list in a sidebar on
  the left, with the big action button on top. **Custom** combines all of it (menu bar top / bottom / sidebar / pill, one
  or two bars, options bar top / bottom, tool rail left / right / bottom / floating, corners „Pill“). The previews in the
  layout picker show the new structure.
- New: **Knowunity** theme and layout, in the style of the Knowunity app: dark night blue with its lilac accent (dark
  letters on lilac), pill buttons standing on a ledge, the menus as a floating pill tab bar at the bottom, the work area
  and panels as big rounded cards, heavy headings. The app logo follows the theme.
- **Recipes** — own meals from several ingredients with servings (and optionally the cooked weight); a „Recipes“ tab in
  the food picker, log by the serving or in grams; „As recipe“ saves a meal from the diary as a recipe.
- **iPhone version** (Tauri mobile, not tested on a device yet) — `scripts/ios.sh` sets up the Xcode project and starts
  it in the simulator or on the iPhone. There Apple Health is read and written **directly through HealthKit** (own Swift
  plugin, `src-tauri/plugins/healthkit`): finished days (calories, macros, water) and weights go in; steps, active
  energy, distance, sleep, resting heart rate, weight, body fat, nutrition and workouts come back — when the app opens
  and with „Sync now“, no export and no Shortcuts. A phone view for narrow screens: tab bar at the bottom, one column,
  safe areas, bigger tap targets. The app is now a library (`src/lib.rs`) the iPhone and the computer both start.

## 0.1.0 — 2026-11-30
**First version** — Life Studio, nutrition, training and body in one app (Pre-Alpha).
- Today overview: calories left with active energy, macros, meals, water, activity, weight, fasting, last 7 days.
- Food diary with four meals, grams or portions, over 120 built-in foods, own foods, recent foods, Open Food Facts by name
  or barcode, quick calories; goals from your profile (Mifflin-St Jeor) with lose / keep / gain; water; intermittent
  fasting.
- Training: workouts from routines or empty, sets with last time's values, rest timer, 61 exercises plus own ones,
  records (estimated 1RM), history, starter plans, muscle map and muscle balance of the last 7 days.
- Body: weight chart with goal, BMI, body fat, measurements.
- Apple Health: reads the export (export.zip) — steps, active energy, distance, weight, body fat, resting heart rate,
  sleep, nutrition from other apps, workouts; Shortcuts bridge both ways (health-out.json / health-in.json).
- Data in one file (in the sync folder when set), backup / restore, diary as CSV.
- MCP server (`--mcp`): day, workouts, weight, search_food, log_food, log_weight, log_water.
- All Studio themes and layouts (incl. Proton), German / English.
