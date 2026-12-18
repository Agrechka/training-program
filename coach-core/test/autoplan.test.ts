import { describe, expect, it } from 'vitest';
import { autoplan, costOf, roleOf, type PlanItem, type Role } from '../src/index.ts';

// A seeded chance, so a failure can be repeated.
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let n = 0;
const item = (exercise_id: string, role: Role, minutes: number, fixed?: number): PlanItem => ({ id: `i${n++}`, exercise_id, role, minutes, rank: 0, fixed });
const strengthWeek = () => [
  item('limit', 'limit', 60), item('limit', 'limit', 60), item('rope', 'limit', 1),
  item('half-crimp', 'hang', 15), item('open-hand', 'hang', 15),
  item('pull-ups', 'strength', 15), item('core', 'strength', 10), item('push', 'strength', 10),
  item('mobility', 'mobility', 15), item('mobility', 'mobility', 15), item('running', 'cardio', 30),
];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const dayOf = (plan: ReturnType<typeof autoplan>, items: PlanItem[], role: Role) => items.filter((i) => i.role === role).map((i) => plan[i.id].day).sort((a, b) => a - b);

describe('what a session is', () => {
  it('from the catalog', () => {
    expect(roleOf({ movement_key: 'limit-bouldering', type: 'SESSION', discipline: 'bouldering' })).toBe('limit');
    expect(roleOf({ movement_key: 'bouldering-4x4', type: 'SESSION', discipline: 'bouldering' })).toBe('pumpy');
    expect(roleOf({ movement_key: 'boulder-project', type: 'SESSION', discipline: 'bouldering' })).toBe('project');
    expect(roleOf({ movement_key: 'volume-bouldering', type: 'SESSION', discipline: 'bouldering' })).toBe('easy');
    expect(roleOf({ movement_key: 'max-hang', type: 'HANG', grip: 'half_crimp' })).toBe('hang');
    expect(roleOf({ movement_key: 'campus-ladder', type: 'REPS' })).toBe('campus');
    expect(roleOf({ movement_key: 'weighted-pullup', type: 'REPS' })).toBe('strength');
  });
  it('one of their own, from its tags', () => {
    expect(roleOf({ movement_key: 'my-circuits', type: 'SESSION', discipline: 'rope', focus: ['power_endurance'] })).toBe('pumpy');
    expect(roleOf({ movement_key: 'my-board', type: 'SESSION', discipline: 'bouldering', focus: [] })).toBe('limit');
    expect(roleOf({ movement_key: 'stretch', type: 'TIMED', focus: ['mobility'] })).toBe('mobility');
  });
});

describe('a strength week', () => {
  it('follows the tips, every time', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const items = strengthWeek();
      const plan = autoplan({ theme: 'strength', items, open: ALL, random: seeded(seed) });
      const limit = dayOf(plan, items, 'limit');
      expect(limit[1] - limit[0]).toBeGreaterThanOrEqual(2); // a day between hard climbing days, never two on one day
      expect(limit[2] - limit[1]).toBeGreaterThanOrEqual(2);
      const hangs = dayOf(plan, items, 'hang');
      expect(hangs[1] - hangs[0]).toBeGreaterThanOrEqual(3); // two days between hang sessions
      for (const d of hangs) expect(limit).toContain(d); // hangs on a climbing day
      for (const h of items.filter((i) => i.role === 'hang')) {
        const climb = items.find((i) => i.role === 'limit' && plan[i.id].day === plan[h.id].day)!;
        expect(plan[h.id].order).toBeLessThan(plan[climb.id].order); // right before it
      }
      const used = new Set(Object.values(plan).map((p) => p.day));
      expect(used.size).toBeLessThan(7); // a rest day
      expect(costOf('strength', items, new Map(Object.entries(plan).map(([id, p]) => [id, p.day])))).toBeLessThan(15);
    }
  });
  it('each tap gives another week', () => {
    const items = strengthWeek();
    const random = seeded(7);
    const first = autoplan({ theme: 'strength', items, open: ALL, random });
    const current = Object.fromEntries(Object.entries(first).map(([id, p]) => [id, p.day]));
    const second = autoplan({ theme: 'strength', items, open: ALL, current, random });
    expect(items.map((i) => second[i.id].day)).not.toEqual(items.map((i) => first[i.id].day));
  });
  it('what is done stays, the rest goes on the days left', () => {
    const items = strengthWeek();
    items[0].fixed = 0; items[3].fixed = 0; // Monday: limit and hangs, done
    const plan = autoplan({ theme: 'strength', items, open: [2, 3, 4, 5, 6], random: seeded(3) });
    expect(plan[items[0].id].day).toBe(0);
    expect(plan[items[3].id].day).toBe(0);
    for (const i of items.slice(1)) if (i.fixed == null) expect(plan[i.id].day).toBeGreaterThanOrEqual(2);
    expect(dayOf(plan, items, 'hang')[1]).toBeGreaterThanOrEqual(3);
  });
  it('fast enough for a tap', () => {
    const t = performance.now();
    autoplan({ theme: 'strength', items: strengthWeek(), open: ALL, random: seeded(1) });
    expect(performance.now() - t).toBeLessThan(400);
  });
});

describe('the other blocks', () => {
  it('power endurance: pumpy sessions two days apart, an easy day after each, hangs not with them', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const items = [item('4x4', 'pumpy', 60), item('4x4', 'pumpy', 60), item('limit', 'limit', 60), item('hang', 'hang', 15),
        item('pull-ups', 'strength', 15), item('core', 'strength', 10), item('mobility', 'mobility', 15)];
      const plan = autoplan({ theme: 'power_endurance', items, open: ALL, random: seeded(seed) });
      const pumpy = dayOf(plan, items, 'pumpy');
      expect(pumpy[1] - pumpy[0]).toBeGreaterThanOrEqual(3);
      for (const d of pumpy) {
        expect(items.filter((i) => plan[i.id].day === d + 1 && !['mobility', 'cardio'].includes(i.role))).toEqual([]);
        expect(dayOf(plan, items, 'hang')).not.toContain(d);
      }
    }
  });
  it('power: campus with climbing, never the day after hard climbing, apart from hangs', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const items = [item('limit', 'limit', 60), item('limit', 'limit', 60), item('limit', 'limit', 60), item('campus', 'campus', 20),
        item('hang', 'hang', 15), item('explosive', 'strength', 10), item('core', 'strength', 10), item('mobility', 'mobility', 15)];
      const plan = autoplan({ theme: 'power', items, open: ALL, random: seeded(seed) });
      const [campus] = dayOf(plan, items, 'campus');
      expect(dayOf(plan, items, 'limit')).toContain(campus);
      expect(dayOf(plan, items, 'limit')).not.toContain(campus - 1);
      expect(dayOf(plan, items, 'hang')).not.toContain(campus);
    }
  });
  it('performance: a rest day before each project day', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const items = [item('project', 'project', 120), item('project', 'project', 120), item('limit', 'limit', 60), item('hang', 'hang', 15),
        item('pull-ups', 'strength', 15), item('mobility', 'mobility', 15)];
      const plan = autoplan({ theme: 'performance', items, open: ALL, random: seeded(seed) });
      for (const d of dayOf(plan, items, 'project')) expect(items.filter((i) => plan[i.id].day === d - 1 && i.role !== 'mobility')).toEqual([]);
    }
  });
});
