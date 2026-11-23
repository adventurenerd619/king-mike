#!/usr/bin/env bash
# King Mike installer for SteamOS / Steam Deck (works on other x64 Linux too).
# Run from Desktop Mode:  bash install.sh
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/Applications/KingMike"

echo "Installing King Mike to $DEST ..."
mkdir -p "$DEST"
if [ "$SRC" != "$DEST" ]; then cp -a "$SRC/." "$DEST/"; fi

# archives built on Windows don't keep the executable bit
chmod +x "$DEST/king-mike" "$DEST/king-mike.sh" "$DEST/install.sh" 2>/dev/null || true
[ -f "$DEST/chrome_crashpad_handler" ] && chmod +x "$DEST/chrome_crashpad_handler"
[ -f "$DEST/chrome-sandbox" ] && chmod 755 "$DEST/chrome-sandbox"

# menu entry + icon
mkdir -p "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/512x512/apps"
cp "$DEST/king-mike.png" "$HOME/.local/share/icons/hicolor/512x512/apps/king-mike.png"
cat > "$HOME/.local/share/applications/king-mike.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=King Mike
Comment=A play-money medieval slot machine
Exec="$DEST/king-mike.sh"
Icon=king-mike
Categories=Game;
Terminal=false
EOF
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true

# add to Steam so it shows up in Game Mode
if command -v steamos-add-to-steam >/dev/null 2>&1; then
  steamos-add-to-steam "$HOME/.local/share/applications/king-mike.desktop" && echo "Added King Mike to your Steam library."
else
  echo "To play in Game Mode: open Steam > Games > Add a Non-Steam Game to My Library > King Mike."
fi

# library artwork (capsules, hero banner, logo): Steam writes the new shortcut shortly after it is added
if command -v python3 >/dev/null 2>&1; then
  for i in 1 2 3 4 5 6; do
    if python3 "$DEST/set-steam-art.py" >/dev/null 2>&1; then python3 "$DEST/set-steam-art.py"; break; fi
    sleep 2
  done || true
  python3 "$DEST/set-steam-art.py" >/dev/null 2>&1 || echo "Artwork: after Steam has restarted once, run:  python3 \"$DEST/set-steam-art.py\""
fi
echo "Done. King Mike is installed in $DEST"
