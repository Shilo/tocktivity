# PDF fonts

Used only by the PDF worker (`src/lib/pdf/worker.ts`); never loaded by the app shell.

- `RedHatText-Regular.ttf`, `RedHatText-SemiBold.ttf`: Red Hat Text v1.030 static TTFs from
  `RedHatOfficial/RedHatFont` (`fonts/Proportional/RedHatText/ttf`), unmodified. SIL Open Font License, see
  `OFL-RedHatText.txt`. pdfmake embeds a subset of each and applies `tnum`/`lnum` to figures.
- `NotoSans-GrkCyr-Regular.ttf`, `NotoSans-GrkCyr-SemiBold.ttf`: Noto Sans v2.015 (unhinted, notofonts.github.io),
  subset with fontTools to Greek, Greek Extended and Cyrillic plus space and dashes (Red Hat Text has no Greek or
  Cyrillic). SIL Open Font License, see `OFL-NotoSans.txt`. Fetched only when a document contains those scripts.
  Recipe: `spikes/pdf/scripts/build_fonts.py`.
