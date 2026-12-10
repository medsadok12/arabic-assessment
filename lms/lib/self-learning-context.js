import { loadSelfLearningSources, selfLearningCatalogFromSources } from './self-learning-sources';

export const DEFAULT_SELF_SETTINGS = { enabled: true, soundEnabled: true, imageEnabled: true, motionEnabled: true, mascotEnabled: true };
export const SELF_CONTENT_RPC = 'self_learning_content_snapshot';
const CONFIG_KEY = 'learning-journey:v1:config';
const TABLES = ['game_settings', 'letter_catcher_words', 'lc_category_meta', 'huroof_letters', 'stories'];
const list = value => Array.isArray(value) ? value : [];
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const failure = () => Object.assign(new Error('تعذّر قراءة مواد الرحلة الآن. أعد المحاولة.'), { status: 503 });

function contextFrom(bundle, raw, grade) {
  const settings = { ...DEFAULT_SELF_SETTINGS };
  for (const key of Object.keys(settings)) if (typeof raw.settings?.[key] === 'boolean') settings[key] = raw.settings[key];
  const activities = list(raw.activities);
  const loaded = selfLearningCatalogFromSources({ ...bundle, viewer: { ...bundle?.viewer, grade } }, { grade, settings, activities });
  return { settings, catalog: { ...loaded, modules: loaded.modules.map(module => ({ ...module, enabled: settings.enabled && module.enabled !== false })) }, activityOverrides: activities };
}

// Only the same bounded content tables/columns selected by the read-only RPC
// enter this adapter. Reuse each native loader's validation/default handling;
// never put learner rows, credentials or a writable database client in a cache.
function snapshotReader(snapshot) {
  return { from(table) {
    if (!TABLES.includes(table)) throw failure();
    const filters = []; let bounds = null, single = false;
    const query = {
      select() { return query; },
      eq(key, value) { filters.push([key, value]); return query; },
      order() { return query; }, // SQL already returns these rows in native order.
      range(start, end) { bounds = [start, end + 1]; return query; },
      maybeSingle() { single = true; return query; },
      then(resolve, reject) {
        return Promise.resolve().then(() => {
          let rows = snapshot[table].filter(row => filters.every(([key, value]) => row[key] === value));
          if (bounds) rows = rows.slice(...bounds);
          return { data: single ? rows[0] || null : rows, error: null };
        }).then(resolve, reject);
      },
    };
    return query;
  } };
}

function validSnapshot(value) {
  return object(value) && object(value.config) && TABLES.every(table => Array.isArray(value[table]) && value[table].length <= 20000 && value[table].every(object));
}

async function directContext(admin, grade) {
  const [config, bundle] = await Promise.all([
    admin.from('game_settings').select('settings:settings->settings,activities:settings->activities').eq('game_id', CONFIG_KEY).maybeSingle(),
    loadSelfLearningSources(admin, { grade }),
  ]);
  if (config.error) throw failure();
  return { ...contextFrom(bundle, config.data || {}, grade), contentRead: 'direct' };
}

/**
 * A warm request still checks the exact current database content, including
 * deletions and media switches. The database sends a small fingerprint when
 * unchanged; only a changed snapshot is transferred, validated and compiled.
 * This is not a TTL cache and does not depend on manually maintained timestamps.
 * Auth, ownership, learner state and CAS writes remain outside this cache.
 */
export function createSelfContextLoader({ maximumSnapshots = 2, maximumGrades = 4 } = {}) {
  const snapshots = new Map(); let lastFingerprint = null;
  return async function loadContext(admin, identity = {}) {
    const grade = identity.grade ?? null;
    // Kept for installations rolling out the function and source-only tests.
    if (typeof admin.rpc !== 'function') return directContext(admin, grade);
    for (let read = 0; read < 2; read++) {
      const known = read === 0 && snapshots.has(lastFingerprint) ? lastFingerprint : null;
      const { data, error } = await admin.rpc(SELF_CONTENT_RPC, { known_fingerprint: known });
      if (error) {
        const missing = ['PGRST202', '42883'].includes(error.code) && String(error.message || '').includes(SELF_CONTENT_RPC);
        if (missing) return directContext(admin, grade);
        throw failure(); // Never serve a previously cached source on a failed read.
      }
      if (!object(data) || !/^[a-f0-9]{64}$/.test(data.fingerprint)) throw failure();
      let entry = snapshots.get(data.fingerprint);
      const reused = !!entry && entry.contexts.has(JSON.stringify(grade));
      if (data.snapshot !== null && data.snapshot !== undefined) {
        if (!validSnapshot(data.snapshot)) throw failure();
        // Multiple requests can share the same first compilation safely.
        if (!entry) {
          entry = { config: data.snapshot.config, bundle: loadSelfLearningSources(snapshotReader(data.snapshot)), contexts: new Map() };
          snapshots.set(data.fingerprint, entry);
          while (snapshots.size > maximumSnapshots) snapshots.delete(snapshots.keys().next().value);
        }
      }
      // A concurrently evicted version is refetched once, never treated as an
      // empty catalog or replaced by another version's cached content.
      if (!entry) continue;
      lastFingerprint = data.fingerprint;
      const gradeKey = JSON.stringify(grade);
      if (!entry.contexts.has(gradeKey)) {
        const bundle = await entry.bundle;
        // Another request may have compiled this same grade during the await.
        if (!entry.contexts.has(gradeKey)) entry.contexts.set(gradeKey, contextFrom(bundle, entry.config, grade));
        while (entry.contexts.size > maximumGrades) entry.contexts.delete(entry.contexts.keys().next().value);
      }
      return { ...entry.contexts.get(gradeKey), contentRead: reused ? 'warm' : 'cold' };
    }
    throw failure();
  };
}

export const loadSelfContext = createSelfContextLoader();
