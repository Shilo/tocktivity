"""Build the spike's derived font files (run once; outputs are committed in src/fonts).

Inputs
  src/fonts/RedHatText-{Regular,SemiBold}.ttf  - official static TTFs, RedHatOfficial/RedHatFont@master
                                               fonts/Proportional/RedHatText/ttf (v1.030, OFL-1.1)
  <noto_dir>/NotoSans-{Regular,SemiBold}.ttf   - notofonts.github.io fonts/NotoSans/unhinted/ttf (OFL-1.1)

Outputs
  src/fonts/NotoSans-GrkCyr-{Regular,SemiBold}.ttf
      Greek + Cyrillic fallback (Red Hat Text has no Greek or Cyrillic glyphs).
  src/fonts/RedHatText-{Regular,SemiBold}-tnum.ttf
      jsPDF only: jsPDF cannot apply OpenType features, so the tabular figures (zero.tf ... nine.tf)
      are "frozen" into the cmap. Subset to Basic Latin + Latin-1 + currency/dash punctuation,
      because this face is only used for numeric cells.

Usage:  py -I scripts/build_fonts.py <noto_dir>
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent.parent
FONTS = HERE / "src" / "fonts"
noto_dir = Path(sys.argv[1])

GRK_CYR = "U+0020,U+00A0,U+0370-03FF,U+1F00-1FFF,U+0400-052F,U+2010-2015,U+2019,U+201C,U+201D"
NUMERIC = "U+0020-007E,U+00A0-00FF,U+2010-2015,U+2011,U+2012,U+2212,U+2009,U+202F,U+20AC,U+20A3-20BF"


def run_subset(src: Path, dst: Path, unicodes: str, extra=()):
    args = [str(src), f"--unicodes={unicodes}", f"--output-file={dst}",
            "--layout-features=*", "--no-hinting", "--name-IDs=*", "--notdef-outline", *extra]
    subset.main(args)


for w in ("Regular", "SemiBold"):
    run_subset(noto_dir / f"NotoSans-{w}.ttf", FONTS / f"NotoSans-GrkCyr-{w}.ttf", GRK_CYR)

    # Freeze tnum into the cmap on the full font first, then subset (keeps glyph names intact).
    font = TTFont(FONTS / f"RedHatText-{w}.ttf")
    names = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
    order = set(font.getGlyphOrder())
    missing = [n for n in names if f"{n}.tf" not in order]
    if missing:
        raise SystemExit(f"tabular glyphs missing: {missing}")
    for table in font["cmap"].tables:
        if table.isUnicode():
            for i, n in enumerate(names):
                if (0x30 + i) in table.cmap:
                    table.cmap[0x30 + i] = f"{n}.tf"
    for rec in font["name"].names:
        if rec.nameID in (1, 4, 6, 16):
            s = rec.toUnicode()
            rec.string = s.replace("Red Hat Text", "Red Hat Text Tnum").replace("RedHatText", "RedHatTextTnum")
    tmp = FONTS / f"_tmp-{w}.ttf"
    font.save(tmp)
    run_subset(tmp, FONTS / f"RedHatText-{w}-tnum.ttf", NUMERIC)
    tmp.unlink()

for f in sorted(FONTS.glob("*.ttf")):
    print(f"{f.name:40s} {f.stat().st_size:8d}")
