# Screenshots of the finished app

Every image here was captured from the running app by `scripts/shots.mjs` (Playwright driving the installed
Microsoft Edge, reduced motion on). None is a mock-up or an edited image. The data is fictional: the clients, the
business "Mara Lindqvist" and every address come from `src/dev/seed.ts`; the `timers-8*` and `timers-12*` images
use the generated clients of `src/dev/perf.ts`, which is why they show the backup reminder.

To regenerate, start the development server and run, for example:

```sh
node scripts/shots.mjs docs/design/final/shots "timers-4=http://localhost:5173/?db=demo-shots#/@1440x900"
```

| Suffix | Meaning |
|---|---|
| none | 1440 × 900, light |
| `-dark` | 1440 × 900, dark |
| `-phone` | 390 × 844 at 2× |
| `-320` | 320 × 640 at 2×, the narrowest width supported |

Images taken as a full page (most invoice, settings and phone captures) are stitched by the browser, so the phone's
fixed bottom navigation appears once part-way down. That is how the capture works, not how the page looks.

| Screen | Files |
|---|---|
| Timers | `timers-first` (empty first run), `timers-1`, `timers-4`, `timers-8`, `timers-12`, with `-dark`, `-phone`, `-320` variants; `start-open`, `start-typed` (the start field's list) |
| History | `history`, `history-dark`, `history-phone`, `history-320` |
| Invoices | `invoices` (list), `invoice-builder` (choosing time), `invoice-draft` (editing), `invoice-issued`, each with phone, 320 and dark variants where useful |
| Clients | `clients`, `clients-phone`, `clients-320` |
| Settings | `settings`, `settings-dark`, `settings-phone`, `settings-320` |
