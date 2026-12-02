# Life Studio auf dem iPhone — geht das?

Stand: 30.11.2026 Überlegung; **02.12.2026 gebaut** (siehe „Umgesetzt“ ganz unten) — auf einem echten iPhone noch
nicht ausprobiert.

## Kurz

**Ja, technisch geht es** — Tauri 2 kann iOS-Apps bauen, und der größte Teil von Life Studio (die Oberfläche in `ui/`,
Rechnen, Speichern, Open-Food-Facts-Suche) läuft dort im Grunde unverändert. Der eigentliche Gewinn wäre **direkter
HealthKit-Zugriff**: kein Export, keine Kurzbefehle mehr. Die echte Arbeit liegt aber nicht im Rust, sondern in
**drei Dingen**: Oberfläche fürs Handy, HealthKit-Anbindung in Swift, und Apple-Konto / Signieren.

Empfehlung: machbar, lohnt sich — aber als eigenes, größeres Projekt (grob 2–4 Wochen Feierabend-Arbeit), nicht nebenbei.

## Was einfach mitkommt

| Teil | Auf iOS |
|---|---|
| Oberfläche (`ui/*.js`, HTML/CSS) | läuft im WKWebView (dasselbe wie Safari) |
| Daten (`store.rs`, eine `life.json`) | geht, im App-Ordner (Sandbox) |
| Lebensmittelsuche (`food.rs`, reqwest + rustls) | geht |
| Texte de/en, Diagramme, Muskelkarte, Pausen-Ton | geht (Ton: erst nach einer Berührung, iOS-Regel) |
| Plugins clipboard-manager, opener | haben iOS-Unterstützung |
| Dock-Icon (`appicon.rs`) | ist schon auf macOS beschränkt, stört nicht |

## Was angepasst werden muss

1. **Projekt-Umbau (klein):** `main.rs` → `lib.rs` mit `#[cfg_attr(mobile, tauri::mobile_entry_point)]`,
   `[lib] crate-type = ["staticlib", "cdylib", "rlib"]`, dann `cargo tauri ios init`.
2. **Desktop-Sachen abschalten (`#[cfg(desktop)]`):**
   - MCP-Server (`--mcp`, stdin/stdout) — gibt es auf iOS nicht.
   - Natives Kontextmenü (`context_menu` / `popup_menu`) — auf iOS durch langes Drücken + eigenes HTML-Menü ersetzen.
   - Ordner wählen (`bridge_pick`), Ordner öffnen (`data_folder_open`, `bridge_open`) — gibt es so nicht.
   - Ziehen der export.zip aufs Fenster (`tauri://drag-drop`) — entfällt.
   - `shared.json` / Studio Hub (gemeinsame Einstellungen aller Studio-Apps) — liegt auf dem Mac, auf dem iPhone nicht
     erreichbar; Theme/Sprache dann nur in der App.
3. **Speichern & Teilen:** CSV/JSON-Export über das iOS-Teilen-Blatt statt „Speichern unter“; JSON-Backup-Import über
   die Dateien-App geht mit dem Dialog-Plugin (Datei wählen ja, Ordner wählen nein).
4. **Oberfläche fürs Handy (größter Brocken):** Das Fenster ist auf 1180×780 (min. 720 breit) gebaut, ein iPhone ist
   ~390 pt breit. Nötig: eine Handy-Ansicht (Tab-Leiste unten für Ernährung / Training / Körper, eine Spalte, größere
   Tipp-Flächen, Safe-Area für Notch/Home-Balken, keine Hover-/Tastenkürzel-Abhängigkeit). Sinnvoll als eigenes Layout
   „mobile“, das bei schmalem Bildschirm automatisch greift — dann bleibt die Desktop-Ansicht unberührt.
5. **Sync Mac ↔ iPhone:** Heute teilen sich Computer die `life.json` über einen Sync-Ordner (iCloud Drive o. ä.). Eine
   iOS-App kommt da nicht einfach dran. Möglichkeiten: (a) eigener iCloud-Container der App (iCloud Drive/
   „Ubiquity Container“, Swift-Code, beide Apps mit demselben Team signiert), (b) erstmal nur Export/Import per Datei,
   (c) später CloudKit. Für den Anfang: (b), danach (a).

## HealthKit — der eigentliche Grund

- Es gibt kein offizielles Tauri-HealthKit-Plugin. Tauri 2 erlaubt aber **eigene Plugins in Swift**; ein kleines
  Plugin mit wenigen Befehlen reicht: Rechte anfragen, Gewicht / Schritte / aktive kcal / Schlaf / Workouts lesen,
  Ernährung (kcal, Eiweiß, KH, Fett, Wasser), Gewicht und Workouts schreiben.
- Die Datenform kann dieselbe sein wie heute (`health::Day` aus `health.rs`), dann ändert sich in `ui/` kaum etwas —
  statt „export.zip einlesen“ / „health-in.json lesen“ kommt sie direkt aus HealthKit.
- Braucht: HealthKit-Capability + Entitlement, Texte `NSHealthShareUsageDescription` /
  `NSHealthUpdateUsageDescription` in der Info.plist.

## Voraussetzungen / Hürden

- **Volles Xcode** (auf diesem Mac sind gerade nur die Command Line Tools aktiv) und die Rust-iOS-Targets
  (`aarch64-apple-ios`, `aarch64-apple-ios-sim`).
- **Kostenlos fürs eigene iPhone:** Mit einer normalen Apple-ID („Personal Team“ in Xcode) lässt sich die App gratis
  aufs eigene iPhone bringen; HealthKit funktioniert dabei laut Entwickler-Forum offenbar auch (Apple dokumentiert es
  nicht ausdrücklich — beim ersten Versuch prüfen). Haken: die App läuft nur **7 Tage**, dann per Kabel/WLAN aus Xcode neu
  installieren (Daten bleiben, solange die App nicht gelöscht wird); höchstens 3 eigene Apps gleichzeitig.
- **Apple Developer Program (99 €/Jahr):** erst nötig für dauerhafte Installation (1 Jahr), TestFlight oder App Store.
  Es ist ein Abo, kein Einmalkauf: wer nur ein Jahr zahlt, hat ein Jahr Ruhe (Installation hält bis zu 1 Jahr statt
  7 Tage); danach fällt man auf die kostenlose 7-Tage-Variante zurück, TestFlight-Builds und App-Store-Eintrag
  verschwinden. Eine schon aus dem App Store installierte App bleibt aber auf dem iPhone und läuft weiter (nur keine
  Updates mehr).
- **App Store (optional):** Gesundheitsdaten → Datenschutzerklärung und Prüfung durch Apple; HealthKit-Daten dürfen
  nicht für Werbung o. ä. genutzt werden (Life Studio speichert lokal, passt also).

## Alternativen (und warum eher nicht)

- **Web-App / PWA:** wäre schnell, hat aber **keinen HealthKit-Zugriff** — kein Vorteil gegenüber heute.
- **Eigene SwiftUI-App:** schönste Handy-App, aber alles doppelt schreiben. Tauri wiederverwendet die vorhandene UI.

## Vorschlag für die Reihenfolge

1. Xcode + Developer-Konto einrichten, `lib.rs`-Umbau, `cargo tauri ios init`, App einmal im Simulator starten
   (Desktop-Befehle per `cfg` aus) — zeigt schnell, ob alles grundsätzlich läuft.
2. Handy-Layout (schmale Ansicht, Tab-Leiste).
3. HealthKit-Plugin in Swift: erst lesen, dann schreiben.
4. Sync mit dem Mac (iCloud-Container) und Teilen-Blatt für Exporte.
5. TestFlight.

Passt zum Punkt „iPhone-Version (Tauri mobile) mit direktem HealthKit-Zugriff“ unter „Mittel“ in `Todo.md` — dieser
Text ist die Vorüberlegung dazu.

## Umgesetzt (02.12.2026)

- **Projekt:** `src-tauri/src/lib.rs` (`run()` mit `mobile_entry_point`), `src/main.rs` startet es auf dem Computer
  (und `--mcp`). Nur-Computer-Teile (MCP, natives Kontextmenü, Ordner wählen) stecken hinter `cfg(desktop)`.
- **HealthKit-Plugin** `src-tauri/plugins/healthkit` (Rust + Swift): `available`, `authorize`, `readDays` (Tages-Summen
  ohne Doppelzählung iPhone/Watch über HealthKit-Statistiken, Schlaf zusammengeführt, Gewicht/Körperfett, Ruhepuls,
  Trainings) und `write` (kcal, Eiweiß, KH, Fett, Wasser, Gewicht; mit Sync-Identifier, damit nichts doppelt landet).
  Rust-Befehle `hk_status`, `hk_authorize`, `hk_read`, `hk_write`; `health::from_healthkit` prüft die Antwort.
- **Oberfläche:** Auf dem iPhone ersetzt die Karte „Apple Health (direkt)“ den Export und die Kurzbefehl-Brücke.
  Abgleich beim Start, beim Zurückkehren in die App (höchstens alle 5 Minuten) und mit „Jetzt abgleichen“; das erste
  Mal 90 Tage zurück, danach ab dem letzten Abgleich (3 Tage Überlappung).
- **Handy-Ansicht** (`ui/index.html`, ab ≤ 600 px Breite): Tab-Leiste unten, eine Spalte, Safe-Areas, größere
  Tipp-Flächen, 16-px-Eingaben (kein Zoom beim Tippen), keine Statuszeile.
- **Info.plist** (`src-tauri/Info.ios.plist`): Texte für Lesen/Schreiben; das HealthKit-Entitlement setzt
  `scripts/ios.sh` ins erzeugte Xcode-Projekt.

### Ausprobieren

```sh
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer   # einmal, volles Xcode nötig
scripts/ios.sh                                                    # einrichten
APPLE_DEVELOPMENT_TEAM=DEINE_TEAM_ID scripts/ios.sh run           # Simulator oder iPhone wählen
```

Im Simulator gibt es Health (Testdaten in der Health-App des Simulators eintragen).

### Offen

- Auf diesem Mac sind nur die Command Line Tools aktiv — der iOS-Build (Swift-Plugin, `cargo check` fürs iOS-SDK)
  konnte deshalb noch nicht laufen; Desktop-Build und Tests laufen.
- Sync Mac ↔ iPhone (iCloud-Container), Teilen-Blatt für CSV/JSON-Export, eigenes Menü statt Rechtsklick.
