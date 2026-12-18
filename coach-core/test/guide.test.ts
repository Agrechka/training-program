import { describe, expect, it } from 'vitest';
import { GUIDE, PHASE_ORDER, progression } from '../src/index.ts';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
describe('block guides', () => {
  it('every phase has one, with its example in weekday order', () => {
    for (const t of PHASE_ORDER) {
      const days = GUIDE[t].example.map(([d]) => DAYS.indexOf(d));
      expect(days).not.toContain(-1);
      expect(days).toEqual([...new Set(days)].sort((a, b) => a - b));
      expect(GUIDE[t].plan.length).toBeGreaterThan(2);
    }
  });
  it('the progression says what the rules do', () => {
    expect(progression('strength')).toEqual([
      { when: 'RPE 6 or less', lifts: '+2 kg', hangs: '+2 kg' }, { when: 'RPE 7', lifts: '+1 kg', hangs: '+2 kg' },
      { when: 'RPE 8', lifts: '+1 kg', hangs: '+1 kg' }, { when: 'RPE 9', lifts: 'same again', hangs: '+1 kg' },
      { when: 'RPE 10', lifts: 'same again', hangs: 'same again' },
      { when: 'Some sets missed', lifts: 'weight that worked', hangs: 'weight that worked' },
      { when: 'All sets missed', lifts: '−2 kg', hangs: '−2 kg' },
    ]);
    expect(progression('general')[0]).toEqual({ when: 'RPE 6 or less', lifts: '+1 set', hangs: '+1 kg' });
  });
});
