// Account deletion removes that learner's private journey and preview. Removing
// a reviewer only revokes future access; it does not erase another child's work
// or the historical attribution of an observation.
const PREFIX = 'learning-journey:v1:';

async function revokeFromGrant(admin, initial, userId) {
  let row = initial;
  for (let retry = 0; retry < 6; retry++) {
    if (!row?.settings?.teacherIds?.includes(userId)) return;
    const settings = { ...row.settings, teacherIds: row.settings.teacherIds.filter(id => id !== userId) };
    const updated_at = new Date(Math.max(Date.now(), (Date.parse(row.updated_at) || 0) + 1)).toISOString();
    const { data, error } = await admin.from('game_settings').update({ settings, updated_at }).eq('game_id', row.game_id).eq('updated_at', row.updated_at).select('game_id').maybeSingle();
    if (error) throw error;
    if (data) return;
    const latest = await admin.from('game_settings').select('game_id,settings,updated_at').eq('game_id', row.game_id).maybeSingle();
    if (latest.error) throw latest.error; row = latest.data;
  }
  throw new Error('Journey grant changed during account cleanup.');
}

export async function cleanupJourneyUser(userId, admin) {
  const keys = ['state', 'preview', 'grant'].map(kind => `${PREFIX}${kind}:${userId}`)
    .concat(['state', 'preview'].map(kind => `self-learning:v1:${kind}:${userId}`));
  await Promise.all(keys.map(async key => {
    try { await admin.from('game_settings').delete().eq('game_id', key); } catch {}
  }));
  // Collect before mutating: filtering on membership while paginating and
  // deleting it in-place would skip records in subsequent pages.
  const grants = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.from('game_settings').select('game_id,settings,updated_at').like('game_id', `${PREFIX}grant:%`).contains('settings', { teacherIds: [userId] }).order('game_id').range(offset, offset + 999);
    if (error) throw error;
    grants.push(...(data || [])); if ((data || []).length < 1000) break;
  }
  const results = await Promise.allSettled(grants.map(row => revokeFromGrant(admin, row, userId)));
  if (results.some(result => result.status === 'rejected')) throw new Error('Could not clean all journey grants.');
}
