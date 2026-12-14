import { describe, expect, it } from 'vitest';
import { linesUnderName } from './sender';

const base = { name: 'Mara Lindqvist', contactName: '', address: '', email: '' };

describe('linesUnderName', () => {
  it('joins the three stored fields in the order they print', () => {
    expect(
      linesUnderName({ ...base, contactName: 'Design & Development', address: '48 Harbour Lane\nPortland, OR 97209', email: 'mara@lindqvist.example' }),
    ).toBe('Design & Development\n48 Harbour Lane\nPortland, OR 97209\nmara@lindqvist.example');
  });

  it('leaves out a second line that only repeats the name, as the invoice does', () => {
    expect(linesUnderName({ ...base, contactName: ' Mara Lindqvist ', address: 'Somewhere' })).toBe('Somewhere');
  });

  it('is empty when nothing is stored, and keeps blank lines inside an address', () => {
    expect(linesUnderName(base)).toBe('');
    expect(linesUnderName({ ...base, address: 'Line one\n\nLine three\n' })).toBe('Line one\n\nLine three');
  });

  it('is unchanged by its own fold: reading the folded value gives the same text', () => {
    const before = { ...base, contactName: 'Studio', address: 'Road 1', email: 'a@b.example' };
    const text = linesUnderName(before);
    expect(linesUnderName({ ...base, address: text })).toBe(text);
  });
});
