import { describe, expect, it } from 'vitest';
import { bulkLabels } from './bulk';

describe('bulkLabels', () => {
  it('offers nothing for no timers or one timer', () => {
    expect(bulkLabels(0, 0)).toEqual({ pause: null, resume: null });
    expect(bulkLabels(1, 1)).toEqual({ pause: null, resume: null });
    expect(bulkLabels(1, 0)).toEqual({ pause: null, resume: null });
  });

  it('says "all" when every timer is in the same state', () => {
    expect(bulkLabels(3, 3)).toEqual({ pause: 'Pause all', resume: null });
    expect(bulkLabels(3, 0)).toEqual({ pause: null, resume: 'Resume all' });
    expect(bulkLabels(2, 0)).toEqual({ pause: null, resume: 'Resume all' });
  });

  it('counts when only some timers are in that state', () => {
    expect(bulkLabels(3, 1)).toEqual({ pause: null, resume: 'Resume 2' });
    expect(bulkLabels(3, 2)).toEqual({ pause: 'Pause 2', resume: null });
    expect(bulkLabels(5, 3)).toEqual({ pause: 'Pause 3', resume: 'Resume 2' });
  });

  it('offers nothing when one timer runs and one is paused', () => {
    expect(bulkLabels(2, 1)).toEqual({ pause: null, resume: null });
  });
});
