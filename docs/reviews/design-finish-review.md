# Finish review of the built interface

An independent reviewer (the `impeccable-finish-reviewer` sub-agent, on the model its own definition selects;
the lead did not set one) judged the finished screens
against `PRODUCT.md`, the surface brief, `docs/design/design-decisions.md` and the craft floor, working from 30
screenshots of the running app and from the source. It did not edit files. The lead, who built the screens, wrote
the responses.

## What already met the bar

The reviewer asked for these to be left alone, and they were:

- Timers on desktop in light and dark, including the start list and the first-run screen.
- The invoice list, the draft editor, the invoice paper and Clients: "they read as the same product as Timers".
- Arithmetic: every Hours × Hourly Rate equals its Amount, and every total sums, on all three invoices shown.
- Nothing clips or overflows at 320 px. No dashboard signals. No craft-floor refusals.
- The single 760 px column with every duration on one right-hand edge, hue confined to the client dots, and the
  invoice paper whose numbers visibly multiply.

## Findings and what was done

| # | Finding | Response |
|---|---|---|
| 1 | **A business detail never printed.** Settings had a field called "Second line" under the words "These print on every invoice", but the on-screen paper did not draw it. (The reviewer had not read the PDF source; the PDF did print it, in the contact block.) | **Fixed.** It prints once, under the business name, on the page and in the PDF, unless it only repeats the name. The field is now "Line under your name". A unit test covers the PDF. See `final-changes-gpt.md` for a duplicate this fix briefly introduced. |
| 2 | **A timer left running overnight lost its warning** when many timers were shown on a phone, because that layout hides the second line. | **Fixed.** A long-running timer keeps a line of its own in the compact layout ("Running for 112 h. Still working?"). The link wording was shortened so it never truncates. |
| 3 | **Phone density inverted.** Five to eight timers used two-row lanes and scrolled further than twelve timers in the compact layout. | **Fixed.** On phones, five or more timers use one row each: eight timers now fit one screen. |
| 4 | **iOS zooms the page** when a focused field's text is under 16 px. | **Fixed.** Fields are 16 px on touch devices. |
| 5 | **History on a phone was all controls**: four stacked filters filled the first screen before any entry. | **Fixed.** Under 640 px only Period shows; Client, Invoicing and Search open from "More filters" and stay open while any of them is narrowing the list. |
| 6 | **Three formats for one figure**: seconds shown on stand-alone totals, and seconds as small as 10 px. | **Partly accepted.** Stand-alone figures (the "Ready to invoice" list) now show hours and minutes. Seconds are never under 11 px. **Kept:** quiet seconds on History rows and their totals, because that is what makes a total equal the sum of the rows above it (decision D11); and decimal hours in the invoice builder's footer, because that is the unit the invoice bills in. The design document now says this. |
| 7 | **Quick-start chips were cut mid-chip** with no sign that the row continues; a "Recent" tag fell to 4.4:1 contrast on the selected row. | **Fixed**, differently for the chips: the row still scrolls but now fades out where it continues. The reviewer's suggestion (wrap and clip the second row) would have left chips a keyboard can reach but nobody can see. The tag uses the darker ink when selected. |
| 8 | **Invoice screens**: the "Lines on the invoice" choice sat below the entry list, under the sticky bar; vague headings on an issued invoice; a list repeating the total and dates already on the page; a disabled primary button drawn as a grey slab. | **Fixed.** The choice moved up beside Client and Time from. Headings are "Payment" and "Correct this invoice". The repeated list became one sentence. A disabled primary button is an outline. |

Not reviewed by this pass, as the reviewer stated: the 390 px captures of five screens (their 320 px versions were
read) and `InvoiceView.svelte`'s source.

After the fixes the screens were captured again (`docs/design/final/shots/`), the accessibility sweep and the
end-to-end suite were re-run, and both passed (`docs/test-results.md`).

## Found afterwards, while recording the design system

The sub-agent that wrote `DESIGN.md` from the code compared the on-screen invoice page with the PDF and found
places where they differed, against the rule that the page shows what will print. The page now follows the PDF in
each: a Subtotal row appears only when a discount or tax changes it; a draft prints no "Invoice number" row; a
charge line shows a dash under Hours and Hourly Rate; and a Total that stands alone has no second rule above it.

Left as they are, and recorded here rather than hidden: the page and the PDF still differ slightly in font weight
(700 on screen, SemiBold in the PDF) and in the size ratios between headings and body text; the select arrow uses a
fixed grey rather than a token; the browser `theme-color` is a hex approximation of the page background.
