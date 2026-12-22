import { beforeAll, describe, expect, test } from 'vitest';
import { loadAreaWords } from '$lib/i18n';
import { ineligibleText, issuesText, issueText } from './issues';

describe('issues in words', () => {
  test('before the words have loaded, a refusal is still said', () => {
    expect(issueText({ code: 'clientName' })).toBe('This is not possible. Nothing was changed.');
  });

  describe('once they have', () => {
    beforeAll(() => loadAreaWords());

    test('a reason, with what it is about and where it was found', () => {
      expect(issueText({ code: 'numberTaken', vars: { number: 'INV-11' } })).toBe(
        'The number INV-11 has already been issued. Change the prefix or the next number in Settings.',
      );
      expect(issueText({ code: 'fileRow', at: { kind: 'entry', id: 7 } })).toBe('Entry 7: missing or not a valid record.');
      expect(issueText({ code: 'fileAmount', at: { kind: 'invoice', id: 'a', line: 2 } })).toBe('Invoice a, line 2: the amount is not hours × rate.');
      expect(issuesText([{ code: 'clientName' }, { code: 'rate' }])).toBe('A client needs a name. The rate must be zero or more.');
    });

    test('how many entries each reason holds back', () => {
      expect(ineligibleText({ invoiced: 1, active: 2 })).toBe('1 entry is already on an invoice. 2 entries are still running or paused.');
    });
  });
});
