// Shared invoice template tokens (points). Both renderers read these so the comparison is fair.
export const theme = {
  margin: { side: 48, top: 46, bottom: 66, contTop: 74 },
  color: {
    ink: '#0e1f29', // --ink oklch(0.23 0.03 235)
    muted: '#4a5d66', // between --ink-2 and --ink-3; holds up in greyscale print at 8.5 pt
    rule: '#b9c6cb', // hairlines
    accent: '#013441', // --deep oklch(0.30 0.055 222): business name only
  },
  size: {
    business: 14,
    title: 26,
    small: 8.5,
    body: 10,
    detail: 8.75,
    clientName: 11,
    amountDue: 17,
    tableHead: 8.5,
    total: 14,
    notes: 9.25,
    footer: 8,
  },
  leading: 1.38,
  table: { hours: 56, rate: 90, amount: 90, padY: 7, gap: 14 },
  totalsWidth: 236,
} as const;

export const pageDims = {
  A4: [595.28, 841.89],
  LETTER: [612, 792],
} as const;
