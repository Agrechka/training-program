import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain .mjs script, used by /fixreports and here.
import { judge, MAX_LINES } from '../../scripts/risk.mjs';

const f = (path: string, lines = 5) => ({ path, lines });

describe('risk of a fix', () => {
  it('a small app fix with a test may merge alone', () => {
    expect(judge([f('app/src/screens/ItemCard.svelte'), f('e2e/rpe-optional.spec.ts', 200), f('docs/status.md')]).risk).toBe('green');
  });
  it('needs a test', () => {
    expect(judge([f('app/src/screens/ItemCard.svelte')]).reasons).toEqual(['no test added or changed']);
  });
  it('the database, coaching, CI, agents and the check itself wait for the owner', () => {
    for (const p of ['supabase/migrations/x.sql', 'supabase/functions/send-message/index.ts', 'coach-core/src/limits.ts',
      '.github/workflows/deploy.yml', '.claude/skills/fixreports/SKILL.md', 'CLAUDE.md', 'scripts/risk.mjs', 'package.json',
      'package-lock.json', 'app/public/sw.js', 'docs/architecture.md', 'docs/decisions/x.md']) {
      expect(judge([f(p), f('e2e/a.spec.ts')]).risk, p).toBe('owner');
    }
  });
  it('guarded parts of the app wait for the owner', () => {
    for (const p of ['app/src/lib/outbox.ts', 'app/src/lib/data.svelte.ts', 'app/src/lib/account.ts', 'app/src/lib/reports.ts']) {
      expect(judge([f(p), f('e2e/a.spec.ts')]).risk, p).toBe('owner');
    }
  });
  it('a large change waits for the owner; tests and docs don’t count', () => {
    expect(judge([f('app/src/screens/A.svelte', MAX_LINES), f('e2e/a.spec.ts', 500)]).risk).toBe('green');
    expect(judge([f('app/src/screens/A.svelte', MAX_LINES + 1), f('e2e/a.spec.ts')]).risk).toBe('owner');
  });
  it('e2e helpers are not tests', () => {
    expect(judge([f('app/src/screens/A.svelte'), f('e2e/helpers.ts')]).risk).toBe('owner');
  });
});
