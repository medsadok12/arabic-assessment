// This function is embedded in the private lesson at build time. Do not close
// over build state, storage clients, user identifiers or server configuration.
export function lessonPicturesRuntime(previews) {
  const images = new Map();
  const root = document.documentElement;
  const pending = new Set();
  let queue = [];
  let closed = false;
  function paint(item, src) {
    item.src = src;
    root.style.setProperty(item.variable, 'url("' + src + '")');
  }
  for (const [path, src] of Object.entries(previews)) {
    const item = {variable: '--pic' + images.size};
    images.set(path, item);
    paint(item, src);
  }

  // A slow request can finish after the user has already changed the scene.
  // Upgrade only nodes that still display the exact same preview.
  function upgrade(item, url) {
    const preview = item.src;
    paint(item, url);
    for (const scope of [document, ...Array.from(document.querySelectorAll('#desk .lesson > div'), el => el.shadowRoot)]) {
      if (!scope) continue;
      for (const image of scope.querySelectorAll('img')) {
        if (image.getAttribute('src') === preview) image.src = url;
      }
    }
  }
  async function load(path) {
    const item = images.get(path);
    let url;
    try {
      const response = await fetch(path, {cache:'no-store', credentials:'same-origin', priority:'low'});
      if (!response.ok || closed) return;
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') || closed) return;
      url = URL.createObjectURL(blob);
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      if (closed) return;
      upgrade(item, url);
      item.full = true;
    } catch {
      // Keep the local image if connectivity fails. A later visit can retry.
    } finally {
      if (url && !item.full) URL.revokeObjectURL(url);
      pending.delete(path);
      drain();
    }
  }
  function drain() {
    while (!closed && queue.length && pending.size < 2) {
      const path = queue.shift();
      if (!images.has(path) || images.get(path).full || pending.has(path)) continue;
      pending.add(path);
      load(path);
    }
  }
  const scene = name => 'art/' + name + '.webp';
  const turn = name => scene('dialogue-turns/' + name);
  const firstPair = ['greeting-bilal', 'greeting-maryam-right'].map(turn);
  const eveningPair = ['evening-bilal','evening-maryam-right'].map(turn);
  const dialogue = [...firstPair, ...['name-maryam','name-bilal','how-question','how-maryam',
    'how-bilal','farewell-maryam','farewell-bilal'].map(turn)];
  const people = ['../art/bilal.webp','../art/maryam.webp'];
  const morning = scene('morning-greeting'), evening = scene('evening-greeting');
  const prior = [morning,scene('story'),scene('farewell-paths')];
  const meals = [scene('breakfast'),scene('garden')];
  const plan = {
    prior, listenAll:[...firstPair,...people,...dialogue], story:[...dialogue,...people],
    scenes:['art/scenes.jpg'], morning:[...firstPair,...people], evening:[...eveningPair,evening,...people],
    reply11:[...firstPair,...eveningPair,evening,...people,scene('bilal-card'),...dialogue],
    contrast:[morning], address:[morning],
    buildTalk:[...firstPair,...eveningPair,morning],
    fixReply:[...firstPair,...eveningPair], echo:[...firstPair,...people,...meals,scene('bilal-card'),...dialogue],
    roles:[...dialogue,...people,...prior,scene('cards'),scene('boys'),scene('girls')],
    discover:[morning,scene('baa')], wordPictures:[scene('baa')], baa:[scene('baa')],
    finalTask:people, board:['art/scenes.jpg'], peer:['art/scenes.jpg'], secret:['art/scenes.jpg']
  };
  function files(step) {
    if (!step) return [];
    if (step.mode === 'pictureMatch') return step.i < 2 ? [...firstPair,evening] : meals;
    return plan[step.mode] || plan[step.kind] || [];
  }
  function prepare(current, next) {
    // Leave the cover light and discard speculative work from abandoned routes.
    const now = files(current);
    const upcoming = current ? files(next) : [morning];
    queue = [...new Set([...now,...(navigator.connection?.saveData ? [] : upcoming)])];
    drain();
  }
  function src(path) {
    const item = images.get(path);
    if (!item) return path;
    if (!item.full && !pending.has(path) && !queue.includes(path)) {
      queue.unshift(path);
      drain();
    }
    return item.src;
  }
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    closed = true;
    for (const item of images.values()) if (item.full) URL.revokeObjectURL(item.src);
  });
  return {prepare, src, css: name => 'var(' + images.get(turn(name)).variable + ')'};
}
