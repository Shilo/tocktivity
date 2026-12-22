# Known limitations

Stated plainly so nobody discovers them the hard way.

## Your data is in one browser on one device

- There is no server and no sync. Another browser, another device, a private window, or an installed copy on iOS
  (Safari keeps separate storage for a Home Screen app) each start empty. Move data with a backup file.
- Browsers may clear site storage: when the user clears browsing data, and in some cases when the device runs low on
  space. Tocktivity asks the browser to mark its storage as persistent the first time a timer is started; the answer
  is shown in Settings. Safari can also remove script-written storage for sites not opened for seven days unless the
  app is installed to the Home Screen.
- **The only protection against these is a backup file.** The app reminds you when changes are a week past the last
  backup, or after 25 changes before the first one, but it
  cannot make the backup for you or store it elsewhere.
- Restore replaces everything; it does not merge. Restoring an older backup removes invoices issued since (the
  preview lists them by number), though their numbers are never handed out again.

## Timers

- The time shown is as correct as the device clock. If the clock is changed while a timer runs, the timer follows
  it; the app never lets a segment end before it starts, but it cannot know the true time.
- A forgotten timer keeps running. There is a hint after ten hours and a "Stop at a time" correction, not an
  automatic stop.
- No idle detection, no reminders, no notifications.
- Two tabs stay in step through a broadcast channel and a re-read on focus. A command sent from a tab showing an
  out-of-date timer is refused with a message rather than applied.

## Invoices

- One currency for the whole business, fixed after the first invoice.
- One tax rate and one discount per invoice; no per-line tax, no compound tax, no tax-inclusive pricing.
- An issued invoice cannot be edited, only voided and replaced. There are no credit notes.
- An invoice is in one language, the one the app is shown in when it is issued. There is no language per client: to
  bill a client in another language, switch the app before you issue.
- The PDF embeds Red Hat Text, with Noto Sans for Greek, Cyrillic, currency signs, Japanese, Simplified Chinese and
  Korean. Other scripts (Arabic, Hebrew, Thai, Indic) are not supported in the PDF and would print missing glyphs.
  Characters used only in Traditional Chinese may be missing too, and so may Simplified ones on an invoice written in Japanese.
- The PDF library and its usual fonts are about 400 kB compressed, loaded the first time a PDF is made. Text in
  Japanese, Chinese or Korean needs a further 1.7 to 3.2 MB. That is fetched by the first PDF that needs it, so make
  one PDF in such a language while connected before relying on it offline.
- Invoices are not emailed and payments are not collected; you download the PDF and send it yourself.
- Hours on a line are tracked seconds converted to hundredths of an hour, rounded half up; there are no 6- or
  15-minute rounding rules.

## Languages

- The translations were not checked by native speakers. Those most worth a look: 용역 업무 (the default line on a Korean
  invoice) and 사업자등록번호 (tax ID); 消費税 (tax on a Japanese invoice); MwSt. (tax) and "Optionen" (Settings) in
  German; NPWP (tax ID) in Indonesian. The wording of any line, and the name of the tax, can be changed on the draft.
- English in every language: the headings and names of exported files, the name and description of the installed app,
  and the demonstration data.
- Text you typed is never translated.
- The open list of a drop-down has the app's look in Chrome and Edge. Browsers that do not let a page draw it, among them
  Firefox, show the system's list.
- Date and time fields are the browser's own, so they show dates in the browser's language, not in the one chosen in Settings.
- Words that need space, in German and Indonesian above all, are cut short with "…" in the narrowest windows, in the places
  where long English is too.

## Days and time zones

- An entry belongs to the local day it started on, in the device's current time zone. Travelling can move old
  entries to a neighbouring day in History. Issued invoices are unaffected because their dates are frozen.

## Scale

- Designed for one person: tens of clients, tens of thousands of entries. History loads the entries of the chosen
  period into memory and draws them in pages.

## Browsers

- The installable build is a web app. The desktop icon files prepare for a future native bundle.
- Current and previous major versions of Chrome, Edge, Firefox and Safari. Automated end-to-end tests ran in Edge
  (Chromium) only; Firefox and Safari were not exercised in this build.

## The app frame

- The window itself does not scroll; each pane does. On a phone browser this means the address bar does not slide
  away as you scroll a list. Installed as an app there is no address bar, so nothing is lost there.
- In a narrow window an area covers the timers. Pausing or resuming everything is then two clicks (Timers, then
  the button), not one.
- On a touch screen a timer's note is added in its editor (tap the timer's name), or straight after starting it.
  The pencil beside the name needs a pointer that can hover, or the keyboard.
- With twelve or more timers each one is a single line and its note is not shown; it is in the timer's editor.
- The backup reminder has no "Later". It is a dot and a small control, and it stays until a backup is made.
- The divider's position is remembered on this device only, like the theme.
- An installed app opens with the dark page colour before its first paint, whatever the theme. A person who uses
  the light theme sees a dark flash for a moment at launch.
- The layout relies on CSS container queries, which all supported browsers have (see Browsers).

## What has not been tried

- A real phone, a screen reader, Firefox, Safari, an actual laptop sleep, and printing the PDF on paper. What was
  and was not tested is listed in `test-results.md`.

## Build tooling

- `npm audit` reports moderate advisories in `glob` and `minimatch`, pulled in by the service-worker build tool
  (`workbox-build`). They run only at build time on this project's own files and are not shipped to the browser.
