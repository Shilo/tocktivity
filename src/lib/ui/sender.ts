/**
 * The lines printed under the sender's name.
 *
 * They used to be three fields (a second line, an address, an email). Settings now shows them as one free
 * block. This reads the three stored fields in the order they print, so nothing a person typed is lost; the
 * first edit writes the block to `address` and empties the other two. The invoice renderers are unchanged:
 * they still read all three fields, which is what keeps issued invoices and old backups printing as before.
 */
export function linesUnderName(b: { name: string; contactName: string; address: string; email: string }): string {
  const second = b.contactName.trim();
  return [second && second !== b.name.trim() ? second : '', b.address.replace(/\s+$/, ''), b.email.trim()].filter(Boolean).join('\n');
}
