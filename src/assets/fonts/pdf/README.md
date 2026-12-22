# PDF fonts

Used only by the PDF worker (`src/lib/pdf/worker.ts`); never loaded by the app shell.

- `RedHatText-Regular.ttf`, `RedHatText-SemiBold.ttf`: Red Hat Text v1.030 static TTFs from
  `RedHatOfficial/RedHatFont` (`fonts/Proportional/RedHatText/ttf`), unmodified. SIL Open Font License, see
  `OFL-RedHatText.txt`. pdfmake embeds a subset of each and applies `tnum`/`lnum` to figures.
- `NotoSans-GrkCyr-Regular.ttf`, `NotoSans-GrkCyr-SemiBold.ttf`: Noto Sans v2.015 (unhinted, notofonts.github.io),
  subset with fontTools to Greek, Greek Extended and Cyrillic plus space and dashes (Red Hat Text has no Greek or
  Cyrillic). SIL Open Font License, see `OFL-NotoSans.txt`. Fetched only when a document contains those scripts.
  Recipe: `spikes/pdf/scripts/build_fonts.py`.
- `NotoSans-LatinExt-Regular.woff`, `NotoSans-LatinExt-SemiBold.woff`: Noto Sans, the `latin-ext` files (400, 600) of
  `@fontsource/noto-sans` 5.3.1, unmodified. Used only for currency signs Red Hat Text lacks (₩ ₺ ₹ ₪ and others).
  SIL Open Font License, see `OFL-NotoSans.txt`.
- `NotoSansJP-*.woff`, `NotoSansSC-*.woff`, `NotoSansKR-*.woff`: Noto Sans JP, SC and KR, the `japanese`,
  `chinese-simplified` and `korean` files (400, 600) of `@fontsource/noto-sans-jp`, `-sc` and `-kr` 5.3.2, unmodified.
  SIL Open Font License, see `OFL-NotoSansCJK.txt`. About 1.7 to 3.2 MB a language, so they are not cached up front:
  each is fetched by the first invoice that prints its script and kept from then on.
