import { describe, it, expect } from 'vitest';
import { cleanupJourneyUser } from './learning-journey-cleanup';

describe('journey account cleanup', () => {
  it('يحذف رحلة صاحب الحساب فقط ويسحب تفويضه دون محو ملاحظة المعلم عند طفل آخر', async () => {
    const userId = 'teacher-id', childId = 'child-id', prefix = 'learning-journey:v1:';
    let table = [
      { game_id: `${prefix}state:${userId}`, settings: { private: 'own work' } },
      { game_id: `${prefix}preview:${userId}`, settings: {} },
      { game_id: `self-learning:v1:state:${userId}`, settings: { private: 'self work' } },
      { game_id: `self-learning:v1:preview:${userId}`, settings: {} },
      { game_id: `${prefix}grant:${userId}`, settings: { teacherIds: ['other'] } },
      { game_id: `${prefix}state:${childId}`, settings: { observations: [{ reviewerId: userId, note: 'تاريخ محفوظ' }] } },
      { game_id: `${prefix}grant:${childId}`, settings: { studentId: childId, teacherIds: [userId, 'other'] }, updated_at: '2026-12-09T01:00:00Z' },
      { game_id: 'picture-quest', settings: { enabled: true } },
    ];
    let conflicted = false;
    class Query {
      constructor() { this.filters = []; this.op = 'read'; }
      select() { return this; } eq(key, value) { this.filters.push(row => row[key] === value); return this; }
      like(key, value) { this.filters.push(row => row[key].startsWith(value.replace('%', ''))); return this; }
      contains(_key, value) { this.filters.push(row => value.teacherIds.every(id => row.settings.teacherIds?.includes(id))); return this; }
      order() { return this; } range() { return this; } maybeSingle() { this.one = true; return this; }
      delete() { this.op = 'delete'; return this; } update(value) { this.op = 'update'; this.value = value; return this; }
      then(resolve, reject) { return Promise.resolve().then(() => {
        let rows = table.filter(row => this.filters.every(filter => filter(row)));
        if (this.op === 'delete') table = table.filter(row => !rows.includes(row));
        if (this.op === 'update') {
          if (!conflicted) { conflicted = true; rows[0].settings.teacherIds.push('recently-granted'); rows[0].updated_at = '2026-12-09T01:00:01Z'; return { data: null, error: null }; }
          rows.forEach(row => Object.assign(row, structuredClone(this.value)));
        }
        return { data: structuredClone(this.one ? rows[0] || null : rows), error: null };
      }).then(resolve, reject); }
    }
    await cleanupJourneyUser(userId, { from: () => new Query() });
    expect(table.some(row => ['state', 'preview', 'grant'].some(kind => row.game_id === `${prefix}${kind}:${userId}`))).toBe(false);
    expect(table.some(row => ['state', 'preview'].some(kind => row.game_id === `self-learning:v1:${kind}:${userId}`))).toBe(false);
    expect(table.find(row => row.game_id === `${prefix}state:${childId}`).settings.observations).toEqual([{ reviewerId: userId, note: 'تاريخ محفوظ' }]);
    expect(table.find(row => row.game_id === `${prefix}grant:${childId}`).settings.teacherIds).toEqual(['other', 'recently-granted']);
    expect(table.find(row => row.game_id === 'picture-quest').settings).toEqual({ enabled: true });
  });
});
