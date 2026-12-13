"""Build static instances so Chromium embeds searchable TrueType subsets.
Optional. Run with fonttools and brotli before regenerating the print file.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
base=Path(__file__).resolve().parents[1]
for family,weight in [('newsreader',420),('newsreader',520),('geist',500),('geist-mono',400)]:
    font=TTFont(base/'fonts'/(family+'.woff2'),recalcTimestamp=False)
    instance=instantiateVariableFont(font,{'wght':weight},inplace=True)
    instance.flavor=None
    (base/'fonts'/'print').mkdir(exist_ok=True)
    instance.save(base/'fonts'/'print'/f'{family}-{weight}.ttf')
