/* Stable identities for Letter Catcher's editable Arabic topic titles.
   Display renames share results; splits and the nature/weather content merge
   preserve historical access without inventing completion of a new word set. */
const folded = value => String(value ?? '').normalize('NFC')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/\s+/g, ' ').trim();


// Missing flags keep old cached rows readable; live database rows have the
// non-null is_active column introduced with the nature content migration.
export const isLcWordActive = row => row?.is_active !== false;

export const LC_LEGACY_PLACES = 'الأماكن والمدن';
export const LC_CATEGORIES = [
  { key: 'animals', name: 'الحيوانات', aliases: [], scene: 'savanna' },
  { key: 'nature', name: 'الطبيعة', aliases: ['الجوّ والفصول', 'الجو والفصول', 'الطقس', 'الطقس والفصول'], scene: 'meadow' },
  { key: 'jobs', name: 'المهن', aliases: ['مهن'], scene: 'jobs' },
  { key: 'sports-games', name: 'الرياضة والألعاب', aliases: ['الرّياضة والألعاب'], scene: 'sports', reviewLabel: 'للمراجعة' },
  { key: 'clothes-accessories', name: 'الملابس والزينة', aliases: ['الملابس والزّينة'], scene: 'clothes' },
  { key: 'colors', name: 'الألوان', aliases: [], scene: 'colors' },
  { key: 'vegetables', name: 'الخضروات', aliases: [], scene: 'garden' },
  { key: 'school', name: 'المدرسة', aliases: ['أدوات'], scene: 'workshop' },
  { key: 'numbers', name: 'الأعداد', aliases: ['الأرقام'], scene: 'numbers' },
  { key: 'fruits', name: 'الفواكه', aliases: ['الغلال'], scene: 'orchard' },
  { key: 'farm', name: 'المزرعة', aliases: ['الفلاحة'], scene: 'farm' },
  { key: 'places', name: 'أماكن من حولنا', aliases: [], scene: 'city' },
  { key: 'countries-cities', name: 'بلدان ومدن', aliases: [], scene: 'city' },
  { key: 'family', name: 'الأسرة', aliases: [], scene: 'family' },
  { key: 'shapes', name: 'الأشكال', aliases: [], scene: 'shapes' },
  { key: 'body', name: 'أعضاء الجسم', aliases: [], scene: 'family' },
  { key: 'home', name: 'البيت', aliases: ['المنزل'], scene: 'family' },
  { key: 'food-drink', name: 'الطعام والشراب', aliases: [], scene: 'orchard' },
  { key: 'transport', name: 'وسائل النقل', aliases: [], scene: 'city' },
  { key: 'feelings', name: 'المشاعر والحالات', aliases: [], scene: 'family' },
  { key: 'hygiene', name: 'العناية والنظافة', aliases: [], scene: 'workshop' },
];
export const LC_CATEGORY_ORDER = LC_CATEGORIES.map(c => c.name);
// The 2026-12-12 Jobs promotion changes presentation and adds its new next
// step after Nature. Keep access under the former order too: moving a card
// must not close a world that was already available, even in a filtered bank.
const LC_BEFORE_JOBS_PROMOTION_ORDER = [
  'الحيوانات', 'الطبيعة', 'الرياضة والألعاب', 'الملابس والزينة', 'المهن',
  ...LC_CATEGORY_ORDER.slice(5),
];
export const LC_LEGACY_CATEGORY_ORDER = [
  'الحيوانات', 'الطقس', 'الرّياضة والألعاب', 'الملابس والزّينة', 'المهن',
  'الألوان', 'الخضروات', 'أدوات', 'الأرقام', 'الغلال', 'الفلاحة',
  LC_LEGACY_PLACES, 'الأسرة', 'الأشكال',
];
const definitions = new Map(LC_CATEGORIES.flatMap(c => [c.name, ...c.aliases].map(n => [folded(n), c])));
const splitNames = new Set(['أماكن من حولنا', 'بلدان ومدن', 'الطبيعة']);

export function normalizeLcCategory(name) {
  const text = String(name ?? '').trim();
  return definitions.get(folded(text))?.name || text;
}
export function lcCategoryKey(name) {
  if (folded(name) === folded(LC_LEGACY_PLACES)) return 'legacy-places';
  return definitions.get(folded(name))?.key || normalizeLcCategory(name);
}
export function lcCategoryAliases(name) {
  const definition = definitions.get(folded(name));
  return definition ? [...new Set([definition.name, ...definition.aliases])] : [normalizeLcCategory(name)];
}
export function lcCategoryAccessKeys(name) {
  const canonical = normalizeLcCategory(name);
  return [...lcCategoryAliases(canonical), ...(splitNames.has(canonical) ? [LC_LEGACY_PLACES] : [])];
}
export function lcCategoryScene(name) {
  return definitions.get(folded(name))?.scene || null;
}
export function lcCategoryReviewLabel(name) {
  return definitions.get(folded(name))?.reviewLabel || null;
}
function sortLcCategoriesByOrder(names, order) {
  const unique = [...new Set((names || []).map(normalizeLcCategory).filter(Boolean))];
  const rank = name => name === LC_LEGACY_PLACES ? 11 : order.indexOf(name);
  return unique.map((name, index) => ({ name, index, rank: rank(name) }))
    .sort((a, b) => (a.rank < 0 ? 1000 : a.rank) - (b.rank < 0 ? 1000 : b.rank) || a.index - b.index)
    .map(item => item.name);
}
export function sortLcCategories(names) {
  return sortLcCategoriesByOrder(names, LC_CATEGORY_ORDER);
}

const fullWord = row => String(row?.word ?? '').replace('_', row?.missing_letter || '');
const countries = new Set([
  'إيطاليا', 'الصين', 'العراق', 'الهند', 'تركيا', 'تونس', 'روسيا', 'فرنسا',
  'فلسطين', 'مصر', 'مكة المكرمة',
].map(folded));
const naturalPlaces = new Set(['بحر', 'بحيرة', 'جبل', 'جبال', 'شاطئ', 'شلال', 'صحراء', 'نهر'].map(folded));

/* Reading an old cached row and reading a migrated row produce the same topic.
   Original records, media URLs, answers and IDs are retained unchanged. */
export function canonicalLcWord(row) {
  const source = row?.category || row?.topic || '';
  let category = normalizeLcCategory(source);
  const word = folded(fullWord(row));
  if (folded(source) === folded(LC_LEGACY_PLACES)) {
    category = countries.has(word) ? 'بلدان ومدن' : naturalPlaces.has(word) ? 'الطبيعة' : 'أماكن من حولنا';
  } else if (category === 'المهن' && word === folded('تلميذ')) {
    category = 'المدرسة';
  }
  return { ...row, category, topic: category };
}

const numberWords = new Map([
  ['صفر', 0], ['واحد', 1], ['اثنان', 2], ['اثنين', 2], ['اثنتان', 2], ['اثنتين', 2],
  ['ثلاثة', 3], ['أربعة', 4], ['خمسة', 5], ['ستة', 6], ['سبعة', 7], ['ثمانية', 8], ['تسعة', 9], ['عشرة', 10],
].map(([word, n]) => [folded(word), n]));
export function lcNumberValue(row) {
  const word = folded(typeof row === 'string' ? row : fullWord(row));
  if (/^(?:[0-9]|10)$/.test(word)) return Number(word);
  return numberWords.get(word) ?? null;
}
export function sortLcCategoryWords(words, category) {
  const result = [...(words || [])];
  if (lcCategoryKey(category) !== 'numbers') return result;
  return result.sort((a, b) => (lcNumberValue(a) ?? Infinity) - (lcNumberValue(b) ?? Infinity));
}

/* Ordered 0–10 learning rounds use the same rotation contract as other topics,
   but never shuffle the number sequence or mutate saved IDs. */
export function pickLcOrderedRound(ids, seenIds, count) {
  const all = [...new Set((ids || []).map(String))];
  const n = Math.min(Math.max(0, count | 0), all.length);
  if (!n) return { picked: [], seen: [] };
  if (n >= all.length) return { picked: all, seen: [] };
  const valid = new Set(all);
  const seen = new Set((seenIds || []).map(String).filter(id => valid.has(id)));
  const unseen = all.filter(id => !seen.has(id));
  if (unseen.length >= n) {
    const picked = unseen.slice(0, n);
    picked.forEach(id => seen.add(id));
    return { picked, seen: seen.size >= all.length ? [] : [...seen] };
  }
  const fill = all.filter(id => seen.has(id)).slice(0, n - unseen.length);
  return { picked: [...unseen, ...fill], seen: fill };
}

/* Only these original word records crossed an old category boundary.
   They also let an already-open old client start its unchanged cached selection
   during rollout, without accepting unrelated new items in that old category. */
const movedOrigins = {
  'b9e76e35-9365-4c84-aee1-cd690c95bb1d': 'المهن', // تلميذ
  'c9067b00-3b4e-4f20-8ba3-570776880968': 'الطقس', // بركان
  '63edf47e-498f-418a-83d2-73330383ec87': 'الطقس', // second شاطئ record
};
// Only these pre-merge records belonged to the weather selection. In particular,
// newly added moon/sky cards cannot enter a cached teacher weather preview.
const weatherOrigins = new Set([
  '2934b2ef-e0d0-56a3-9b2c-323d49911661',
  'f143f093-4096-4c1e-85ea-50e85ec7c9e7',
  '496032c9-c2ee-4d4d-932b-ff067f9c4825',
  '47476940-a99f-4f43-8acb-be5d229ffc96',
  '001791d7-8fd3-405e-b404-482b86d2697b',
  'bafe1600-243b-4661-a082-01a5d0b48d17',
  'ca704e4b-d9a8-53e1-8918-82964428c1ec',
  '8c330d6a-13fc-4933-bb29-6906a696d4b0',
  '756f96c6-5a47-4ae6-87ae-7ee3722841fb',
  '7e31b484-872e-46ef-acd1-513c9c3925ed',
  '9b7fbc66-06bc-4288-99af-d7ebb23b45f3',
  '584a18ff-52e3-564d-bfc2-f282c786c3a3',
  'd5abde7e-6a56-4dba-bcb3-b3a5e2eef08d',
  '259b4364-8949-44f3-8b99-5b4876802dbe',
  'a3c845be-c6d2-5a55-a5c4-6d2d4c277335',
  'e73a46da-0c8d-45d1-9c6c-d82ac38c30fa',
]);
const weatherAliases = new Set(['الجوّ والفصول', 'الجو والفصول', 'الطقس', 'الطقس والفصول'].map(folded));
const legacyNames = {
  'الرياضة والألعاب': 'الرّياضة والألعاب',
  'الملابس والزينة': 'الملابس والزّينة', 'المدرسة': 'أدوات',
  'الأعداد': 'الأرقام', 'الفواكه': 'الغلال', 'المزرعة': 'الفلاحة',
};
function legacyCategoryForWord(row) {
  if (movedOrigins[String(row?.id)]) return movedOrigins[String(row.id)];
  if (weatherOrigins.has(String(row?.id))) return 'الطقس';
  const canonical = canonicalLcWord(row).category;
  if (canonical === 'الأعداد' && lcNumberValue(row) === 0) return null; // newly added, absent from the old nine-item pool
  if (splitNames.has(canonical)) return LC_LEGACY_PLACES;
  return legacyNames[canonical] || canonical;
}
export function lcCategoryMatchesWord(row, requested, { legacy = false } = {}) {
  if (!requested || requested === '__all__') return true;
  if (legacy || folded(requested) === folded(LC_LEGACY_PLACES)) {
    return folded(legacyCategoryForWord(row)) === (weatherAliases.has(folded(requested)) ? folded('الطقس') : folded(requested));
  }
  return canonicalLcWord(row).category === normalizeLcCategory(requested);
}
export function lcUsesLegacySelection(category, ids = []) {
  const canonical = normalizeLcCategory(category);
  return weatherAliases.has(folded(category))
    || folded(category) === folded(LC_LEGACY_PLACES)
    || (canonical !== String(category ?? '').trim() && LC_LEGACY_CATEGORY_ORDER.includes(String(category ?? '').trim()))
    || ids.some(id => movedOrigins[String(id)] === category);
}

/* Latest report wins when old/new display titles share one identity. Historical
   mixed-places reports remain under their own key and only preserve access. */
export function normalizeLcCategoryResults(results, currentWords) {
  const rows = Array.isArray(results) ? results : Object.entries(results || {}).map(([category, row]) => ({ ...row, category: row?.category || category }));
  // The sports bank changes from 21 specialist terms to 24 approved words.
  // Keep prior scores as history/access, not mastery for the current bank.
  // Compare with live words rather than hardcoding its editable word count.
  const sportsCount = Array.isArray(currentWords)
    ? currentWords.filter(row => isLcWordActive(row) && canonicalLcWord(row).category === 'الرياضة والألعاب').length
    : 0;
  const normalized = {};
  for (const row of rows) {
    if (!row?.category) continue;
    const category = normalizeLcCategory(row.category);
    const old = normalized[category];
    // Access inherited from an old card survives a newer replay under its new
    // title. This marker does not merge scores, totals or completion reports.
    const legacyAliases = [...new Set([
      ...(Array.isArray(old?.legacyAliases) ? old.legacyAliases : []),
      ...(Array.isArray(row.legacyAliases) ? row.legacyAliases : []),
      ...(row.category !== category ? [row.category] : []),
    ].filter(alias => typeof alias === 'string' && alias !== category && normalizeLcCategory(alias) === category))];
    const date = Date.parse(row.played_at || ''), oldDate = Date.parse(old?.played_at || '');
    const historical = (category === 'الطبيعة' && weatherAliases.has(folded(row.category)))
      || (category === 'الرياضة والألعاب' && sportsCount > 0 && Number(row.total) !== sportsCount);
    const current = historical ? { ...row, historical: true } : row;
    // A retired bank result is valid history/access. Prefer a result for the
    // live bank even if an old saved round happened to finish more recently.
    let latest = old || current;
    if (old && (category === 'الطبيعة' || category === 'الرياضة والألعاب') && Boolean(old.historical) !== Boolean(current.historical)) {
      latest = current.historical ? old : current;
    } else if (Number.isFinite(date) && (!Number.isFinite(oldDate) || date > oldDate)) latest = current;
    normalized[category] = { ...latest, category, ...(legacyAliases.length ? { legacyAliases } : {}) };
  }
  return normalized;
}
export function isLcCategoryUnlocked(name, results, availableCategories) {
  const category = normalizeLcCategory(name);
  const reports = normalizeLcCategoryResults(results);
  const categories = sortLcCategories(availableCategories || LC_CATEGORY_ORDER);
  const index = categories.indexOf(category);
  if (index < 0) return false;
  if (index === 0 || lcCategoryAccessKeys(category).some(key => reports[normalizeLcCategory(key)])) return true;
  if (reports[categories[index - 1]]) return true;
  const previousOrder = sortLcCategoriesByOrder(availableCategories || LC_CATEGORY_ORDER, LC_BEFORE_JOBS_PROMOTION_ORDER);
  const previousIndex = previousOrder.indexOf(category);
  if (previousIndex === 0 || (previousIndex > 0 && reports[previousOrder[previousIndex - 1]])) return true;
  // Preserve the former mixed card's access only for old farm completions.
  // New learners follow the canonical order; nature is now the second world.
  if (splitNames.has(category) && reports['المزرعة']?.legacyAliases?.some(alias => folded(alias) === folded('الفلاحة'))) return true;
  if (category === 'الأسرة' && reports[LC_LEGACY_PLACES]) return true;
  return false;
}

export function normalizeLcCategoryMeta(rows) {
  const byName = new Map(), sourceNames = new Map();
  for (const row of rows || []) {
    const name = normalizeLcCategory(row.name);
    const previous = byName.get(name);
    const previousSource = sourceNames.get(name);
    // Two existing worlds are merging. Prefer the explicit nature artwork to
    // the retired weather card, independently of database return order.
    const preserveNature = name === 'الطبيعة' && previousSource === name && String(row.name).trim() !== name;
    byName.set(name, {
      ...(preserveNature ? row : previous), ...(preserveNature ? previous : row), name,
      image_url: (preserveNature ? previous?.image_url || row.image_url : row.image_url || previous?.image_url) || null,
      emoji: (preserveNature ? previous?.emoji || row.emoji : row.emoji || previous?.emoji) || null,
    });
    if (!preserveNature) sourceNames.set(name, String(row.name).trim());
  }
  const rank = sortLcCategories([...byName.keys()]);
  return rank.map(name => byName.get(name));
}

