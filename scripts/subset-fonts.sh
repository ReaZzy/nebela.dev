#!/bin/sh
# Regenerate the first-paint faces from the licensed originals with fonttools[woff].
set -eu
subset() {
  python3 -m fontTools.subset "public/fonts/$1.woff2" \
    --unicodes=U+0020-007E,U+00A0,U+00B7,U+00E9,U+2010-2027,U+2190-2199 \
    --flavor=woff2 --output-file="src/assets/$2-latin.woff2"
}
subset GeistPixelVF geist-pixel
subset geist geist
