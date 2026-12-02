#!/bin/zsh
# Life Studio auf dem iPhone (Tauri mobile) — einrichten und starten. Siehe docs/iphone.md.
#
#   scripts/ios.sh            einrichten (einmal): Rust-Targets, Icons, Xcode-Projekt, HealthKit-Berechtigung
#   scripts/ios.sh run        starten — fragt, wo: iPhone-Simulator oder angeschlossenes iPhone (Kabel oder WLAN)
#   scripts/ios.sh run "iPhone 16"   gleich auf diesem Gerät / Simulator
#   scripts/ios.sh xcode      das Xcode-Projekt öffnen (Signieren, Team, Capabilities ansehen)
#   scripts/ios.sh build      eine .ipa bauen (braucht das Apple Developer Program)
#
# Das Team (zum Signieren) kommt aus APPLE_DEVELOPMENT_TEAM, z. B.  APPLE_DEVELOPMENT_TEAM=ABCDE12345 scripts/ios.sh run
# Die Team-ID steht in Xcode → Settings → Accounts (auch beim kostenlosen „Personal Team“).
set -e
cd "${0:A:h}/.."
export PATH="$HOME/.cargo/bin:$PATH"

say() { print -P "%F{cyan}▸%f $*"; }
die() { print -P "%F{red}✗%f $*"; exit 1; }

# 1. Volles Xcode (die Command Line Tools allein reichen nicht).
dev=$(xcode-select -p 2>/dev/null || true)
if [[ "$dev" != *Xcode*.app/* ]]; then
  [[ -d /Applications/Xcode.app ]] && die "Xcode ist installiert, aber nicht aktiv. Einmal: sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
  die "Volles Xcode fehlt (aktiv ist: ${dev:-nichts}). Aus dem App Store installieren, einmal öffnen, dann: sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
fi
command -v cargo >/dev/null || die "cargo fehlt (rustup.rs)"
cargo tauri --version >/dev/null 2>&1 || die "tauri-cli fehlt: cargo install tauri-cli --version '^2'"

# 2. Rust für iPhone und Simulator.
for t in aarch64-apple-ios aarch64-apple-ios-sim; do
  rustup target list --installed | grep -qx $t || { say "Rust-Target $t"; rustup target add $t; }
done

# 3. Icons (src-tauri/icons ist nicht im Repository).
[[ -d src-tauri/icons/ios ]] || { say "Icons aus app-icon.png"; cargo tauri icon app-icon.png; }

# 4. Das Xcode-Projekt (src-tauri/gen/apple, wird erzeugt, nicht eingecheckt).
if [[ ! -d src-tauri/gen/apple ]]; then
  say "Xcode-Projekt anlegen (cargo tauri ios init)"
  cargo tauri ios init
fi

# 5. HealthKit-Berechtigung (Entitlement) ins erzeugte Projekt.
PB=/usr/libexec/PlistBuddy
ents=(src-tauri/gen/apple/*_iOS/*.entitlements(N))
[[ ${#ents} -gt 0 ]] || die "Keine .entitlements-Datei in src-tauri/gen/apple gefunden — in Xcode beim App-Target unter „Signing & Capabilities“ „+ Capability → HealthKit“ hinzufügen."
for e in $ents; do
  if ! $PB -c "Print :com.apple.developer.healthkit" "$e" >/dev/null 2>&1; then
    say "HealthKit-Berechtigung → ${e#src-tauri/}"
    $PB -c "Add :com.apple.developer.healthkit bool true" "$e"
    $PB -c "Add :com.apple.developer.healthkit.access array" "$e"
  fi
done

case "${1:-}" in
  run)   if [[ -n "${2:-}" ]]; then cargo tauri ios dev "$2"; else cargo tauri ios dev; fi ;;
  xcode) cargo tauri ios open ;;
  build) cargo tauri ios build ;;
  "")    say "Fertig eingerichtet. Weiter mit: scripts/ios.sh run  (fragt: Simulator oder iPhone)" ;;
  *)     die "Unbekannt: $1 (run | xcode | build)" ;;
esac
