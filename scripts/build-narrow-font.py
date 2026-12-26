"""
Builds src/ui/fonts/gen3-narrow.woff2 from the Gen 3 narrow font in pret/pokeemerald,
with a few glyphs redrawn for readability (see OVERRIDES).

Needs Python 3 with Pillow and fontTools: pip install pillow fonttools brotli
Run from the repo root: python3 scripts/build-narrow-font.py

This shit is pure vibe code don't even bother reading it.
"""
import re
import urllib.request
from io import BytesIO

from PIL import Image
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.timeTools import epoch_diff
from fontTools.pens.ttGlyphPen import TTGlyphPen

# Pinned so rebuilding always produces the same font
PRET = 'https://raw.githubusercontent.com/pret/pokeemerald/d2e25d26edb99e4341377c8c42af1c41e452a635/'
OUT = 'src/ui/fonts/gen3-narrow.woff2'


def fetch(path):
    with urllib.request.urlopen(PRET + path) as response:
        return response.read()


src = fetch('src/fonts.c').decode()
block = src[src.index('gFontNarrowLatinGlyphWidths'):]
block = block[block.index('{') + 1:block.index('}')]
widths = [int(v) for v in re.findall(r'\d+', block)]
cmap = {}
for line in fetch('charmap.txt').decode().splitlines():
    m = re.match(r"^'(.)'\s*=\s*([0-9A-F]{2})\s*$", line)
    if m and m.group(1) not in cmap:
        cmap[m.group(1)] = int(m.group(2), 16)
cmap["'"] = cmap['’']
cmap['"'] = cmap.get('”', cmap['’'])

im = Image.open(BytesIO(fetch('graphics/fonts/latin_narrow.png')))
px = im.load()
BASE, U = 11, 100

def sheet_pixels(code):
    x0, y0 = (code % 16) * 16, (code // 16) * 16
    w = widths[code]
    return {(x, y) for y in range(16) for x in range(w) if px[x0 + x, y0 + y] == 1}, w

def shift_left(pixels):
    return {(x - 1, y) for x, y in pixels}


def rows(top, art):
    return {(x, top + y) for y, line in enumerate(art) for x, c in enumerate(line) if c == '#'}

# Readability tweaks over the original sheet
OVERRIDES = {
    # The sheet pads these with an extra column on the left
    'l': lambda pixels, w: (shift_left(pixels), 2),
    'i': lambda pixels, w: (shift_left(pixels), 2),
    '1': lambda pixels, w: (shift_left(pixels), w - 1),
    # three stems with 1px gaps, so it no longer reads as 'n'
    'm': lambda pixels, w: (
        {(x, 6) for x in range(4)} | {(x, y) for x in (0, 2) for y in range(7, 12)} | {(4, y) for y in range(7, 12)},
        6,
    ),
    # Truth and Ideals' M, W and w, so they stop reading as H
    'M': lambda pixels, w: (rows(3, ['#...#', '#...#', '##.##', '##.##', '##.##', '#.#.#', '#.#.#', '#.#.#', '#.#.#']), 6),
    'W': lambda pixels, w: (rows(3, ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#']), 6),
    'w': lambda pixels, w: (rows(6, ['#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.']), 6),
}

glyph_order = ['.notdef', 'space']
glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}
advances = {'.notdef': (500, 0), 'space': (widths[0] * U, 0)}
char_to_glyph = {32: 'space'}
for ch, code in sorted(cmap.items(), key=lambda kv: kv[1]):
    if ch == ' ' or code == 0:
        continue
    pixels, w = sheet_pixels(code)
    if ch in OVERRIDES:
        pixels, w = OVERRIDES[ch](pixels, w)
    if not pixels:
        continue
    pen = TTGlyphPen(None)
    for y in range(16):
        x = 0
        while x < 16:
            if (x, y) in pixels:
                s = x
                while (x, y) in pixels:
                    x += 1
                top, bot = (BASE - y + 1) * U, (BASE - y) * U
                pen.moveTo((s * U, bot)); pen.lineTo((s * U, top)); pen.lineTo((x * U, top)); pen.lineTo((x * U, bot)); pen.closePath()
            else:
                x += 1
    name = f'g{ord(ch):04X}'
    glyph_order.append(name)
    glyphs[name] = pen.glyph()
    advances[name] = (w * U, 0)
    char_to_glyph[ord(ch)] = name

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(glyph_order)
fb.setupCharacterMap(char_to_glyph)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(advances)
fb.setupHorizontalHeader(ascent=1200, descent=-400)
fb.setupNameTable({'familyName': 'Gen3 Narrow', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=1200, sTypoDescender=-400, usWinAscent=1200, usWinDescent=400)
fb.setupPost()
# Fixed timestamps (1970-01-01) so rebuilding gives a byte-identical file
fb.font['head'].created = -epoch_diff
fb.font['head'].modified = -epoch_diff
fb.font.recalcTimestamp = False
fb.font.flavor = 'woff2'
fb.save(OUT)
