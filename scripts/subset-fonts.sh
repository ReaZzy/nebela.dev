#!/bin/sh
# Regenerate the first-paint faces from the licensed originals with fonttools[woff].
set -eu
python3 - <<'PY'
from fontTools.subset import Options, Subsetter, parse_unicodes
from fontTools.ttLib import TTFont

latin = parse_unicodes("U+0020-007E,U+00A0,U+00B7,U+00E9,U+2010-2027,U+2190-2199")

def subset(source, name, axis, low, high):
    font = TTFont(f"public/fonts/{source}.woff2", recalcTimestamp=False)
    options = Options()
    options.drop_tables.append("meta")
    options.layout_features = ["ccmp", "locl", "kern", "liga", "clig", "calt", "mark", "mkmk"]
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=latin)
    subsetter.subset(font)

    # Keep the original axis, coordinates and interpolation precision. Re-scaling
    # ELSH to a shorter axis changes the outlines even at the same CSS value.
    # A tuple contributes nothing outside its open support interval.
    for glyph, tuples in font["gvar"].variations.items():
        font["gvar"].variations[glyph] = [
            t for t in tuples
            if axis not in t.axes or (t.axes[axis][0] < high and t.axes[axis][2] > low)
        ]
    font.save(f"src/assets/{name}-latin.woff2")

# Normalized ranges used by the site. Weight 400 is the default origin.
subset("geist", "geist", "wght", 0, 1)
subset("geist-mono", "geist-mono", "wght", 0, 1)
subset("GeistPixelVF", "geist-pixel", "ELSH", 0, 0.4)
PY
