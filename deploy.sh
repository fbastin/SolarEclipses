#!/usr/bin/env sh
# Copies the files the page needs into a folder of a site (not tools/):
#   ./deploy.sh path/to/folder
set -e
[ -n "$1" ] && [ -d "$1" ] || { echo "Usage: $0 SITE_FOLDER (an existing folder)" >&2; exit 1; }
SITE=$(cd "$1" && pwd)
cd "$(dirname "$0")"
mkdir -p "$SITE/data" "$SITE/images"
cp index.html app.js calc.js LICENSE "$SITE/"
cp data/eclipses.js data/places.js "$SITE/data/"
cp images/earth-day.jpg images/earth-night.jpg images/corona.jpg "$SITE/images/"
echo "Deployed to $SITE"
