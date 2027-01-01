// Serialized into staff lesson pages. Keep all dependencies inside this function.
export function mountUnitComments({
  current, endpoint = '/api/unit-comments', archive = '/learn/unit-comments', preview = false,
}) {
  if (document.querySelector('[data-unit-comments]')) return;
  const host = document.createElement('div');
  host.setAttribute('data-unit-comments', '');
  host.dir = 'rtl';
  host.lang = 'ar';
  const root = host.attachShadow({ mode: 'open' });
  // Only static markup and fixed icon paths go here. All data goes through textContent.
  const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const note = icon('M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-5l-5 3v-3a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM8 9h8m-5 4h5');
  root.innerHTML = `
    <style>
      :host{all:initial;position:fixed;inset:0 auto auto 0;z-index:10000;width:0;height:0;
        direction:rtl;text-align:start;pointer-events:none;color-scheme:light;color:#172d4e;
        font:400 15px/1.7 var(--font-cairo,"Cairo"),"Noto Sans Arabic",Tahoma,Arial,sans-serif;
        --green:#066b63;--soft:#e7f6f2;--line:#dce5eb;--muted:#536579;--pad:18px;--gap:12px}
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      svg{width:19px;height:19px;flex:none}
      h2,h3,p,ul{margin:0;padding:0;overflow-wrap:anywhere}
      button,a,.bar,h2{display:flex;align-items:center;gap:8px}
      button,a{min-height:40px;justify-content:center;padding:5px 10px;background:none;cursor:pointer;
        color:var(--green);border:0;border-radius:11px;text-decoration:none;font:inherit;font-size:14px;
        font-weight:700;touch-action:manipulation}
      :is(button,a):focus-visible{outline:3px solid #c07e0b;outline-offset:2px}
      :is(button:enabled,a):hover{background:var(--soft)}
      button:disabled{cursor:default;color:#65777b}
      #toggle,#panel{position:fixed;pointer-events:auto;left:max(var(--gap),env(safe-area-inset-left));
        top:max(var(--gap),env(safe-area-inset-top));background:white;border:1px solid var(--line)}
      #toggle{top:var(--dock-y,12px);left:var(--dock-x,12px);min-width:42px;min-height:42px;
        width:108px;height:42px;padding:4px 6px;box-shadow:0 2px 8px #172d4e16;color:#075f5a;border-color:#b9d8d3}
      #toggle:hover{background:var(--soft);border-color:var(--green)}
      #toggle.draft::before{content:"";position:absolute;background:#bf7300;height:9px;width:9px;
        border-radius:50%;top:-3px;right:-3px;border:2px solid white}
      #toggle.small{width:38px;min-width:38px;height:38px;min-height:38px;padding:0}
      #toggle.small span{display:none}
      #panel{top:calc(var(--offset,0px) + max(var(--gap),env(safe-area-inset-top)));
        width:min(386px,calc(100vw - 2 * var(--gap) - env(safe-area-inset-left) - env(safe-area-inset-right)));
        max-height:calc(var(--height,100vh) - 2 * var(--gap) - env(safe-area-inset-top) - env(safe-area-inset-bottom));
        display:flex;flex-direction:column;border-radius:20px;overflow:hidden;box-shadow:0 12px 52px #172d4e2b,0 2px 8px #172d4e0c}
      .bar{justify-content:space-between}
      header{padding:9px var(--pad);border-bottom:1px solid var(--line);flex:none}
      h2{font-size:18px;line-height:1.6}
      h2 svg{color:var(--green);width:23px;height:23px}
      #close{width:40px;color:#40566e;margin-inline-end:-6px}
      #close svg{width:21px;height:21px}
      #content{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:15px var(--pad)}
      #where{color:var(--muted);font-size:13px}
      #about{display:flex;gap:8px;align-items:baseline;margin-top:6px}
      #label{flex:none;color:var(--green);font-size:13px;font-weight:700;background:var(--soft);padding:3px 8px;border-radius:8px}
      #title{font-size:17px;font-weight:700;line-height:1.85}
      #preview{color:#805106;background:#fff5dc;border-radius:9px;margin-top:12px;padding:6px 10px;font-size:13px}
      form{padding:14px 0;border-bottom:1px solid var(--line)}
      label,h3{font-size:15px;font-weight:700}
      textarea{display:block;margin:6px 0 7px;resize:vertical;width:100%;padding:10px 12px;min-height:86px;max-height:40vh;
        color:inherit;border:1px solid #adbec8;background:#fbfcfd;border-radius:12px;
        font:inherit;font-size:16px;user-select:text;-webkit-user-select:text}
      textarea:focus{outline:none;border-color:var(--green);box-shadow:0 0 0 3px #066b631a;background:white}
      textarea::placeholder{color:#687a8b}
      textarea:read-only{color:var(--muted)}
      #count,#hint,time,#listStatus,#status{color:var(--muted);font-size:13px}
      #count{font-variant-numeric:tabular-nums}
      #hint{display:flex;gap:7px;align-items:baseline;margin-bottom:11px}
      #hint svg{height:15px;width:15px;align-self:flex-start;margin-top:3px}
      #submit{padding-inline:15px;background:var(--green);color:white;min-height:43px}
      #submit:enabled:hover{background:#04564f}
      #submit:disabled{background:#e3eeed;color:#546a6d}
      #status{color:var(--green);font-weight:600;margin-top:7px}
      #status:empty,#listStatus:empty{display:none}
      .error{color:#a63528!important}
      .history{margin:10px 0 3px}
      #refresh{margin-inline-end:-8px;font-size:13px}
      #refresh svg{width:16px;height:16px}
      #listStatus{padding:7px 0 9px}
      #list{list-style:none}
      li{padding:10px 0}
      li+li{border-top:1px solid var(--line)}
      li>.bar{font-size:14px;flex-wrap:wrap;column-gap:9px;row-gap:0}
      li p{white-space:pre-wrap;unicode-bidi:plaintext;margin-top:5px}
      time{font-size:12px}
      #more{width:100%;border:1px solid var(--line);margin-top:8px}
      #archive{flex:none;border-top:1px solid var(--line);border-radius:0;min-height:50px;
        justify-content:start;padding-inline:var(--pad);background:#f6faf9}
      #archive:hover{background:var(--soft)}
      #archive:focus-visible{outline-offset:-4px}
      #archive svg:last-child{margin-inline-start:auto}
      @media(max-width:500px){:host{--pad:14px;--gap:7px}#title{font-size:16px}}
      @media(max-height:440px){:host{--gap:4px}header{padding-block:2px}#archive{min-height:40px}}
      @media print{ :host{display:none!important} }
    </style>
    <button id="toggle" type="button" aria-label="ملاحظات المعلّمين" aria-expanded="false" aria-controls="panel">
      ${note}<span>ملاحظات</span>
    </button>
    <aside id="panel" aria-labelledby="heading" hidden>
      <header class="bar">
        <h2 id="heading">${note}ملاحظات المعلّمين</h2>
        <button id="close" type="button" aria-label="إغلاق الملاحظات">${icon('m6 6 12 12M18 6 6 18')}</button>
      </header>
      <div id="content">
        <div aria-live="polite" aria-atomic="true">
          <p id="where"></p>
          <p id="about"><span id="label"></span><bdi id="title"></bdi></p>
        </div>
        <p id="preview" hidden></p>
        <form autocomplete="off">
          <div class="bar"><label for="body">ملاحظتك</label><span id="count" dir="ltr"></span></div>
          <textarea id="body" aria-describedby="hint" placeholder="ما الذي تقترح تحسينه؟" rows="3"
            maxlength="2000" autocomplete="off" spellcheck="false" required></textarea>
          <p id="hint">${icon('M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3')}<span>تصل ملاحظتك إلى الإدارة. تجنّب ذكر أسماء الطلاب أو بياناتهم الشخصية.</span></p>
          <button id="submit" type="submit" disabled>${icon('M21 3 3 12l18 9-3-9zM3 12h15')}<span>حفظ التعليق</span></button>
          <p id="status" role="status"></p>
        </form>
        <div class="bar history"><h3 id="headingList">التعليقات</h3>
          <button id="refresh" type="button">${icon('M3 12a9 9 0 0 1 15-6l3 3m0-6v6h-6m6 3a9 9 0 0 1-15 6l-3-3m6 0H3v6')}تحديث</button>
        </div>
        <p id="listStatus" role="status"></p>
        <ul id="list" aria-labelledby="headingList"></ul>
        <button id="more" type="button" hidden>عرض المزيد</button>
      </div>
      <a id="archive" target="_blank" rel="noopener noreferrer">
        ${icon('M4 3h16v5H4zM5 8v13h14V8m-9 5h4')}سجلّ التعليقات
        ${icon('M18 18 6 6m0 11V6h11')}
      </a>
    </aside>`;
  const $ = id => root.getElementById(id);
  // The lesson's observer cannot reach this shadow root. Keep drafts and
  // request payloads intact and format only the text presented to staff.
  const digits = text => String(text ?? '').replace(/[\u0660-\u0669\u06f0-\u06f9]/g, n => String(n.charCodeAt(0) % 16));
  const toggle = $('toggle'), panel = $('panel'), field = $('body'), submit = $('submit');
  $('archive').href = archive;
  if (preview) {
    $('preview').hidden = false;
    $('preview').textContent = preview === true ? 'معاينة تجريبية. تُحفظ التعليقات في هذا المتصفّح فقط.' : digits(preview);
    $('hint').querySelector('span').textContent = 'اكتب عن التدريب فقط، وتجنّب ذكر أسماء الطلاب أو بياناتهم الشخصية.';
  }
  document.body.append(host);

  const format = new Intl.DateTimeFormat('ar-QA-u-nu-latn', {
    numberingSystem: 'latn',
    timeZone: 'Asia/Qatar', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const drafts = new Map();
  let active = null, reading = null, cursor = null, rows = [], stopped = false;
  let owner = '', verified = false, away = document.hidden;
  const present = () => !stopped && !away && !document.hidden && !panel.hidden;
  const ready = () => present() && verified && !!owner;

  function editor() {
    const draft = ready() ? active : null;
    const text = draft?.text || '';
    const sending = !!draft?.sending;
    if (field.value !== text) field.value = text;
    field.disabled = !draft;
    field.readOnly = !draft || sending;
    $('count').textContent = text.length + ' / 2000';
    submit.disabled = sending || !text.trim() || text.length > 2000;
    submit.querySelector('span').textContent = sending ? 'جارٍ الحفظ…' : draft?.retry ? 'إعادة المحاولة' : 'حفظ التعليق';
    $('status').textContent = draft?.status || '';
    $('status').classList.toggle('error', !!draft?.error);
    toggle.classList.toggle('draft', !!text.trim());
    toggle.title = text.trim() ? 'ملاحظات المعلّمين · مسوّدة لم تُحفظ' : 'ملاحظات المعلّمين';
  }

  function matches(row, target) {
    return row && row.id != null && typeof row.body === 'string' && typeof row.author === 'string'
      && row.author.trim() && Number.isFinite(Date.parse(row.createdAt))
      && Object.keys(target).every(k => target[k] === row[k]);
  }

  function render(comments, message = '', error = false) {
    const seen = new Set();
    rows = comments.filter(r => !seen.has(r.id) && seen.add(r.id));
    $('list').replaceChildren(...rows.map(row => {
      const item = document.createElement('li');
      const info = document.createElement('div');
      info.className = 'bar';
      const author = document.createElement('bdi');
      author.style.fontWeight = '700';
      author.textContent = digits(row.author);
      const time = document.createElement('time');
      time.dateTime = row.createdAt;
      time.textContent = format.format(new Date(row.createdAt));
      info.append(author, time);
      const body = document.createElement('p');
      body.dir = 'auto';
      body.textContent = digits(row.body);
      item.append(info, body);
      return item;
    }));
    $('listStatus').textContent = message || (rows.length ? '' : 'لا توجد تعليقات هنا بعد.');
    $('listStatus').classList.toggle('error', error);
    $('more').hidden = !cursor;
    $('more').disabled = $('refresh').disabled = !!reading;
  }

  function cancelRead() {
    reading?.controller.abort();
    reading = null;
  }

  // Drafts belong to the last verified account and role, even if the browser's
  // session changes in another tab. Never restore them based on an old response.
  function interruptWrites() {
    for (const draft of drafts.values()) {
      if (!draft.sending) continue;
      draft.sending.abort();
      draft.sending = null;
      draft.retry = draft.error = true;
      draft.status = 'تعذّر تأكيد الحفظ. راجع التعليقات أو أعد المحاولة.';
    }
  }

  function lock(forget = false) {
    cancelRead();
    verified = false;
    if (forget) {
      interruptWrites();
      owner = '';
      drafts.clear();
      if (active) {
        active = { key: active.key, target: active.target, text: '' };
        drafts.set(active.key, active);
      }
    }
    cursor = null;
    $('headingList').textContent = 'التعليقات';
    render([]);
    editor();
  }

  function suspend() {
    away = true;
    interruptWrites();
    lock();
  }

  function resume() {
    if (!away || document.hidden || stopped) return;
    away = false;
    sync();
    if (active && present() && !reading) load();
  }

  async function request(query, controller, payload) {
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint + query, {
        method: payload ? 'POST' : 'GET', signal: controller.signal,
        cache: 'no-store', credentials: 'same-origin', mode: 'same-origin', redirect: 'error',
        referrerPolicy: payload ? 'strict-origin' : 'no-referrer',
        headers: payload ? { 'Content-Type': 'application/json', 'X-Unit-Viewer': owner } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      if (!response.ok) throw Object.assign(new Error(), { status: response.status });
      const data = await response.json();
      if (controller.signal.aborted || !data || data.error) throw new Error();
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  function accessError(status) {
    if (status === 401) return 'انتهت الجلسة. سجّل الدخول مجدّدًا.';
    if (status === 403) return 'لا يملك الحساب صلاحية التعليق هنا.';
    return '';
  }

  async function load(more = false) {
    if (!active || !present()) return;
    cancelRead();
    const { target } = active;
    const query = new URLSearchParams(target);
    if (more && cursor) query.set('cursor', cursor);
    // A POST may finish before an older GET. Retain its confirmed row in that case.
    const job = { controller: new AbortController(), saved: [] };
    reading = job;
    render(rows, 'جارٍ تحميل التعليقات…');
    try {
      const result = await request('?' + query, job.controller);
      if (reading !== job || !present()) return;
      if (typeof result.viewer !== 'string' || !/^[0-9a-f]{64}$/i.test(result.viewer) || !Array.isArray(result.comments)) {
        lock(true);
        render([], 'تعذّر التحقّق من الحساب. اضغط «تحديث» لإعادة المحاولة.', true);
        return;
      }
      const changed = !!owner && owner !== result.viewer;
      if (changed) {
        lock(true);
        if (more) return load();
      }
      owner = result.viewer;
      verified = true;
      editor();
      const comments = result.comments.filter(row => matches(row, target));
      $('headingList').textContent = result.admin ? 'تعليقات المعلّمين' : 'تعليقاتي';
      cursor = result.nextCursor || null;
      reading = null;
      render([...(changed ? [] : more ? rows : job.saved), ...comments]);
    } catch (error) {
      if (reading !== job) return;
      reading = null;
      const denied = accessError(error.status);
      if (denied) lock(true);
      render(denied ? [] : rows, denied || 'تعذّر تحميل التعليقات. اضغط «تحديث» لإعادة المحاولة.', true);
    }
  }

  async function send(event) {
    event.preventDefault();
    const draft = active;
    // Recheck synchronously in case the lesson changed before its navigation event.
    sync();
    if (!draft || active !== draft || draft.sending || !ready()) return;
    const body = draft.text.trim();
    if (!body || body.length > 2000) return;
    if (/[<>]/.test(body)) {
      draft.status = 'اكتب نصًّا عاديًّا دون وسوم أو أقواس زاويّة.';
      draft.error = true;
      editor();
      field.focus();
      return;
    }
    const submission = new AbortController();
    draft.sending = submission;
    draft.error = false;
    draft.status = '';
    if (root.activeElement === submit) field.focus({ preventScroll: true });
    editor();
    try {
      // Keep the id on an ambiguous network failure, including a timeout after commit.
      draft.requestId ||= crypto.randomUUID();
      const { comment } = await request('', submission, {
        target: draft.target, body, requestId: draft.requestId,
      });
      if (draft.sending !== submission) return;
      if (!matches(comment, draft.target) || comment.body !== body) throw new Error();
      draft.requestId = null;
      draft.text = '';
      draft.retry = false;
      draft.status = preview === true ? 'حُفظ التعليق في هذا المتصفّح فقط.' : 'تمّ حفظ التعليق.';
      if (active === draft && present()) {
        reading?.saved.unshift(comment);
        if (ready()) render([comment, ...rows]);
      }
    } catch (error) {
      if (draft.sending !== submission) return;
      const denied = accessError(error.status);
      if (denied) {
        lock(true);
        render([], denied, true);
        return;
      }
      draft.error = true;
      draft.retry = true;
      draft.status = denied || ({
        400: 'لم يُقبل التعليق. راجع النص وموضع التدريب ثم أعد المحاولة.',
        409: 'تعارض طلب الحفظ مع تعليق سابق. حدّث التعليقات قبل إعادة المحاولة.',
        413: 'التعليق طويل. اختصره ثم أعد المحاولة.',
        429: 'انتظر قليلًا ثم أعد المحاولة.',
      })[error.status] || 'تعذّر تأكيد الحفظ. بقي نصّك هنا، ويمكنك إعادة المحاولة.';
    } finally {
      if (draft.sending === submission) {
        draft.sending = null;
        if (active === draft) editor();
      }
    }
  }

  function leaveLesson() {
    // A browser may restore this document from the back/forward cache.
    active = null;
    lock(true);
    close();
    editor();
  }

  function sync() {
    if (stopped) return;
    let place;
    try { place = current(); } catch { place = null; }
    const target = place && {
      unit: place.unit, lesson: place.lesson, kind: place.kind,
      part: place.part || 0, exercise: place.exercise || 0, step: place.step || 0,
    };
    if (!target || !['lesson', 'part', 'exercise', 'practice', 'paper'].includes(target.kind) ||
        ![target.unit, target.lesson].every(n => Number.isSafeInteger(n) && n > 0)) {
      if (active) leaveLesson();
      toggle.hidden = true;
      return;
    }
    if (!host.isConnected) document.body.append(host);
    const key = JSON.stringify(target);
    const label = digits(place.label || (target.kind === 'exercise' ? 'التدريب ' + target.exercise :
      target.kind === 'practice' ? (target.step ? 'الخطوة ' + target.step : 'أجرّب ما تعلّمت') :
      target.kind === 'paper' ? 'ورقة الكتابة' : target.kind === 'part' ? 'صفحة الجزء' : 'صفحة الدرس'));
    const title = digits(place.title);
    if (active?.key === key && label === $('label').textContent && title === $('title').textContent) return;
    $('where').textContent = 'الوحدة ' + target.unit + '  ·  الدرس ' + target.lesson + (target.part ? '  ·  الجزء ' + target.part : '');
    $('label').textContent = label;
    $('title').textContent = title;
    if (active?.key === key) return;
    const newLesson = target.unit !== active?.target.unit || target.lesson !== active?.target.lesson;
    if (newLesson) active = null;
    lock(newLesson);
    $('content').scrollTop = 0;
    if (!drafts.has(key)) drafts.set(key, { key, target, text: '' });
    active = drafts.get(key);
    editor();
    toggle.hidden = !panel.hidden;
    if (panel.hidden) dock();
    else load();
  }

  function open() {
    sync();
    if (!active || !panel.hidden) return;
    toggle.hidden = true;
    toggle.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    resize();
    $('close').focus({ preventScroll: true });
    load();
  }

  function close() {
    panel.hidden = true;
    lock();
    toggle.hidden = !active;
    toggle.setAttribute('aria-expanded', 'false');
    if (active) {
      dock();
      toggle.focus({ preventScroll: true });
    }
  }

  // Place the launcher in a real gap. Do not modify the lesson's flex layout or header.
  function dock() {
    if (stopped || toggle.hidden) return;
    const width = document.documentElement.clientWidth || innerWidth;
    const head = document.querySelector('body > header, #top, [role="banner"]');
    const bounds = head?.getBoundingClientRect();
    const rects = (node, selector) => Array.from(node.querySelectorAll(selector), e => e.getBoundingClientRect())
      .filter(r => r.width && r.height);
    function position(x, y, small) {
      toggle.classList.toggle('small', small);
      toggle.style.setProperty('--dock-x', Math.round(x) + 'px');
      toggle.style.setProperty('--dock-y', Math.round(y) + 'px');
    }
    const controls = 'a,button,select,input,textarea,[role="button"],[role="group"],img,canvas,video,h1,h2';
    if (bounds?.bottom >= 40 && bounds.top < innerHeight) {
      const boxes = rects(head, controls + ',.logo,.brand,.tools,.crumb,.languages,.modes');
      for (const size of width < 560 ? [38] : [108, 38]) {
        const h = size === 38 ? 38 : 42;
        const y = Math.max(1, (bounds.top + bounds.bottom - h) / 2);
        const line = boxes.filter(r => r.bottom > y - 3 && r.top < y + h + 3).sort((a, b) => a.left - b.left);
        let edge = 0, gap = 0, x = 0;
        for (const box of [...line, { left: width, right: width }]) {
          if (box.left - edge > gap) {
            x = edge + 7;
            gap = box.left - edge;
          }
          edge = Math.max(edge, box.right);
        }
        if (gap >= size + 14 && y + h <= bounds.bottom) return position(x, y, size === 38);
      }
    }
    // Narrow phone headers may be entirely occupied by the logo and language tools.
    const boxes = rects(document, controls + ',h3,p,label,[tabindex="0"],[contenteditable="true"]');
    for (const x of [6, width - 44]) {
      let y = Math.max(6, (bounds?.bottom || 0) + 5);
      for (const box of boxes.filter(r => r.right > x - 4 && r.left < x + 42).sort((a, b) => a.top - b.top)) {
        if (box.top > y + 42) break;
        y = Math.max(y, box.bottom + 4);
      }
      if (y < innerHeight - 44) return position(x, y, true);
    }
    position(6, Math.max(6, (bounds?.bottom || 0) + 5), true);
  }

  function resize() {
    const view = window.visualViewport;
    if (view) {
      panel.style.setProperty('--height', view.height + 'px');
      panel.style.setProperty('--offset', view.offsetTop + 'px');
    }
    dock();
  }

  // Let the browser edit text and activate controls, but keep lesson shortcuts,
  // activity gestures and delegated click handlers outside this shadow tree.
  for (const name of ['keydown', 'keypress', 'keyup', 'click', 'beforeinput', 'input', 'change',
    'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'submit']) {
    root.addEventListener(name, event => event.stopPropagation());
  }
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing && !panel.hidden) {
      event.preventDefault();
      close();
    }
  });
  toggle.addEventListener('click', open);
  $('close').addEventListener('click', close);
  $('refresh').addEventListener('click', () => load());
  $('more').addEventListener('click', () => load(true));
  root.querySelector('form').addEventListener('submit', send);
  field.addEventListener('input', () => {
    if (!active || active.sending || !ready()) return editor();
    if (field.value.trim() !== active.text.trim()) {
      active.requestId = null;
      active.retry = false;
    }
    active.text = field.value;
    active.status = '';
    active.error = false;
    editor();
  });

  let frame;
  function schedule() {
    if (frame || stopped) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      sync();
      dock();
    });
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['aria-current', 'aria-pressed', 'hidden', 'data-step'] });
  const events = [
    [window, 'hashchange', sync], [window, 'popstate', sync], [window, 'pageshow', sync],
    [window, 'pagehide', leaveLesson],
    [document, 'visibilitychange', () => document.hidden ? suspend() : resume()],
    [window, 'blur', suspend], [window, 'focus', resume],
    [window.navigation, 'currententrychange', schedule],
    [window, 'resize', resize], [window, 'scroll', schedule],
    [window.visualViewport, 'resize', resize], [window.visualViewport, 'scroll', resize],
  ];
  for (const [node, event, handler] of events) node?.addEventListener(event, handler);
  document.fonts?.ready.then(schedule);
  sync();
  return {
    sync, open, close,
    destroy() {
      stopped = true;
      lock(true);
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      for (const [node, event, handler] of events) node?.removeEventListener(event, handler);
      active = null;
      drafts.clear();
      host.remove();
    },
  };
}
