# Final changes: independent code review

GPT 6.2 Sol (medium effort, read-only, through the Codex CLI) reviewed the diff of everything that changed in `src/` and `vite.config.ts` after the interface code review: the History in-memory filtering, the service-worker setting, and the fixes from the design finish review. Its report is reproduced unedited, then the lead's response.

## The review

- **Medium · `src/routes/History.svelte`** — `if (mine !== seq) return; // A newer query has started; drop this answer.` and `}, readFailed);`  
  Only successful reads are checked against the request sequence. If an older read rejects after a newer one starts or succeeds, its error still reaches `readFailed`, which can report a failure for the current filters. Wrap the rejection callback and call `readFailed(error)` only when `mine === seq`.

- **Medium · `vite.config.ts`** — `clientsClaim: true,`  
  An open page controlled by the old worker keeps that worker while the update waits. The waiting worker’s precache install leaves the old revisioned entries available. There is an exception during this rollout: a page left **uncontrolled** by the previous worker can stay open while the last controlled tab closes. The update can then activate without a click and claim that page. A later lazy import can fail if activation removed its old precached chunk and the server no longer has that URL. Omit `clientsClaim` to avoid taking over already-open uncontrolled pages.

- **Low · `src/lib/pdf/definition.ts`** — `const contact = [f.contactName && f.contactName !== f.name ? f.contactName : '', f.email].filter(Boolean);` and `...(second ? [{ text: runs(second), fontSize: S.body, color: C.ink, margin: [0, 0, 0, 7] as [number, number, number, number] }] : []),`  
  A distinct contact name is added below the business name and retained in the contact block, so it prints twice. Keep only the email in `contact`. The new `toContain` assertion passes with either one or two occurrences.

- **Low · `src/components/TimerBoard.svelte`** — `mask-image: linear-gradient(90deg, #000 calc(100% - 2rem), transparent);`  
  The mask fades the focused chip and its focus ring. Tabbing can leave a chip inside the fade because the browser can consider its box visible. End padding lets users scroll the last chip clear, but does not guarantee that focus will do so. Add `.again:focus-within { mask-image: none; }`. Use an inset focus outline if the scroller edge also clips the ring.

**History:** Search and billing update `rows` synchronously from the last fetched data, so typing alone does not leave totals, groups, or a CSV that reads `rows` one keystroke behind. During a pending period, client, or project read, `rows` still uses the previous database result, so CSV can export that result if the action is enabled. The diff omits the export guard, `filtered`, and any `limit` reset logic, so those behaviors cannot be verified from the excerpt.

## Response

| Finding | Verdict | What was done |
|---|---|---|
| A failed History read from a superseded request still shows the storage error | **Declined with reason** | The message is not about the filters: it says the browser's storage could not be read and offers a reload. A storage read that fails is worth reporting whichever request it belonged to, and hiding it because a newer request happened to start would hide a real fault. |
| `clientsClaim` can let a new version take over a page that no worker controlled, after which an old lazily loaded screen may fail to load | **Accepted as a known trade-off, not changed** | The case needs a page that was force-reloaded (so no worker controls it) left open while an update activates. The failure is already handled: a screen that cannot load shows "This screen could not load, probably because the app was updated" with a Reload button, and no data is involved. Removing `clientsClaim` brings back a more likely failure that the offline end-to-end test caught: a first visit that goes offline before any reload cannot open a screen it has not opened yet. Recorded in decision D19. |
| The line under the business name printed twice in the PDF | **Accepted, fixed** | The PDF already printed it in the contact block; the design review's fix added it under the name as well. It now prints once, under the name, as on the on-screen page. The unit test asserts exactly one occurrence and fails on the earlier code. |
| The fade on the quick-start row also fades a focused chip and its focus ring | **Accepted, fixed** | The fade is removed while anything in the row has keyboard focus. |

This also corrects the record of the design finish review: its first finding said the line never printed. That was
true of the on-screen page; the PDF did print it, lower down. The reviewer had said it did not read the PDF source.
