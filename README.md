<h1 align="center">
  <a href="https://shilo.github.io/tocktivity/">
    <img src="public/brand/inline.svg" width="278" alt="Tocktivity">
  </a>
</h1>

**Make every tick and tock count.** A time tracker for freelancers to run multiple timers at once, track hours by client and project, and create invoices.

**[Open Tocktivity](https://shilo.github.io/tocktivity/)** · [Features](docs/features.md) · [User guide](docs/user-guide.md) · [Brand assets](docs/brand.md)

Tocktivity is a web app that keeps everything in your browser: no account, no server, and your data is not
sent anywhere. It opens on your timers and nothing else.

<p>
  <img src="docs/media/timers-dark.png" width="74%" alt="Tocktivity in dark mode on a desktop: four timers, each with a client, a project, a note, a large running time and its own pause and stop controls">
  <img src="docs/media/timers-phone-dark.png" width="21%" alt="Tocktivity in dark mode on a phone: the same four timers stacked, with the navigation along the bottom">
</p>

## What it does

| Feature | What you can do |
|---|---|
| **Several timers at once** | Start a timer by typing a client's name and pressing Enter. Starting one never stops another, and each has its own pause, resume and stop. |
| **Time that survives** | Elapsed time is worked out from saved timestamps, so a reload, a sleeping laptop, a closed tab or a restarted computer does not lose or distort it. |
| **Timers first** | The app opens on the timers alone, sized to fill the window. History, Invoices, Clients and Settings open only when you ask, beside the timers with a divider you can drag. |
| **Clients, projects and rates** | Keep an hourly rate per client or per project. A rate change applies from now on; past work keeps the rate it was tracked at. |
| **History** | Every entry with exact totals by day, week or month. Filter, search, correct an entry, add time by hand, export CSV. |
| **Invoices from tracked time** | Pick a client, tick the entries, adjust the page, issue it and download the PDF. An entry can only be on one invoice at a time, and an issued invoice never changes. |
| **Offline and installable** | Works without a connection after the first visit, PDFs included, and can be installed like an app. |
| **Light and dark** | Follows the system, with an override. |
| **Ten languages** | English, Español, 简体中文, Português (Brasil), 日本語, Deutsch, Français, 한국어, Türkçe and Bahasa Indonesia, on screen and on the invoice. |

<p>
  <img src="docs/media/history-dark.png" width="49%" alt="History open beside the timers, with entries grouped by day and their totals">
  <img src="docs/media/invoice-dark.png" width="49%" alt="A draft invoice: the invoice page on the left and its lines, dates and total beside it">
</p>

## Your data

Everything lives in this browser's storage on this device. Clearing the browser's site data, or losing the
device, loses it unless you have a backup file.

- **Settings → Download backup** saves one JSON file with everything.
- **Restore from a backup** replaces the current data with a file, after showing what would be replaced and
  saving a safety copy.
- The app reminds you to back up when there are changes and the last backup is at least a week old. Before your
  first backup, it reminds you after 25 changes.

See [known limitations](docs/limitations.md) before relying on it. Check every invoice and its tax before you send
it. Tocktivity does not give tax advice.

## Run it

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev        # http://localhost:5173
```

Open `http://localhost:5173/?db=demo#/` for a separate database filled with fictional demonstration data. Your
real data at the plain address is never touched.

```sh
npm run build      # static files in dist/
npm run check      # svelte-check and TypeScript, strict
npm test           # unit tests
npm run test:e2e   # builds, then runs the end-to-end tests in the installed Microsoft Edge
```

`dist/` is a plain static site: host it on any static file server over HTTPS. There is no backend and nothing to
configure. The [development guide](docs/development.md) covers the demonstration data,
single tests, the accessibility and performance scripts, the repo layout and deploying.

## How it is built

Svelte 5 with Runes, TypeScript and Vite, plain CSS, IndexedDB for storage, pdfmake in a Web Worker for PDFs,
[whisper-i18n](https://github.com/Shilo/whisper-i18n) for the languages, and a service worker for offline use. [Architecture as built](docs/architecture/overview.md) explains the four ideas
that carry it, and the [decision log](docs/decisions.md) records every material choice and what was rejected.
The interface is described in [DESIGN.md](DESIGN.md) and the product in [PRODUCT.md](PRODUCT.md).

See the [documentation index](docs/README.md) for the full project reference.

Coding agents: read [AGENTS.md](AGENTS.md) first.

## Licences

Tocktivity is [MIT-licensed](LICENSE). Fonts: Red Hat Text, Archivo and Noto Sans are under the SIL Open Font
License 1.1 (licence files beside the fonts).
Libraries: `idb` (ISC), `pdfmake` (MIT). The build includes the full
[third-party notices](public/THIRD-PARTY-NOTICES.txt).

[Terms & privacy](https://github.com/Shilo/Shilo/blob/main/TERMS.md)
