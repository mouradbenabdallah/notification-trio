#!/bin/sh
# Builds the installable zip. Then: gnome-extensions install --force <zip>
cd "$(dirname "$0")/.." || exit 1
gnome-extensions pack --force --extra-source=src --extra-source=LICENSE --podir=po
