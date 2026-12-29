#!/bin/sh
# ==============================================================================
# ECHOO TV Official Enigma2 Universal Auto-Installer (v2.0.0 - GitHub Global CDN)
# Supports: OpenATV, OpenPLi, OpenBH, VTi, BlackHole (.ipk) & DreamOS (.deb)
# ==============================================================================
BASE_URL="${ECHOO_REPO_URL:-https://github.com/echoo8779-lab/echoo-releases/releases/latest/download}"
TMP_DIR="/tmp/echoo_install"
mkdir -p "$TMP_DIR"
cd "$TMP_DIR" || exit 1

echo ">>> Detecting Enigma2 OS & Package Manager..."
if command -v dpkg >/dev/null 2>&1 && [ -f /var/lib/dpkg/status ]; then
    PKG="enigma2-plugin-extensions-echootv_2.0.0_all.deb"
    echo ">>> DreamOS detected (.deb). Downloading $PKG from GitHub Global CDN..."
    wget -q --no-check-certificate "$BASE_URL/$PKG" -O "$TMP_DIR/$PKG"
    dpkg -i --force-overwrite "$TMP_DIR/$PKG"
    apt-get -f install -y >/dev/null 2>&1
else
    PKG="enigma2-plugin-extensions-echootv_2.0.0_all.ipk"
    echo ">>> OpenEmbedded Enigma2 detected (.ipk). Downloading $PKG from GitHub Global CDN..."
    wget -q --no-check-certificate "$BASE_URL/$PKG" -O "$TMP_DIR/$PKG"
    opkg update >/dev/null 2>&1
    opkg install --force-overwrite "$TMP_DIR/$PKG"
fi

rm -rf "$TMP_DIR"
sync
echo ">>> ECHOO TV v2.0.0 installed! Reloading Enigma2 GUI..."
wget -qO - "http://127.0.0.1/web/powerstate?newstate=3" >/dev/null 2>&1 || init 4 && sleep 2 && init 3
exit 0
