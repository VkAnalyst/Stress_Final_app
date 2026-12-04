/* =============================================================================
   VIDEO RECORDER (self-contained add-on for the Stress & Recovery Session app)
   -----------------------------------------------------------------------------
   Records the participant's webcam in separate files, saved on THIS computer:
     part 'baseline'  the resting baseline
     part 'stress'    the stress block (nothing is recorded during STAI-6 etc.)
   File name = config.video.fileName, e.g. P001_Week0_baseline.mp4

   Where files go
     Chrome / Edge : the researcher picks a folder once on the setup page; the
                     video is written straight into it while recording.
     Other browsers: the finished video is downloaded to the Downloads folder.
   Settings live in config.js under `video`.

   Hooks the app calls (see the bottom of this file for the full list):
     VideoRec.buildSetupBox()  element for the setup page
     VideoRec.canStart()       false while camera / folder are not ready
     VideoRec.begin({id, session})   on the Start click
     VideoRec.segment(part|null)     whenever a new step starts
     VideoRec.finish()               when the session ends
     VideoRec.buildResultNotice()    element for the end screen
   ============================================================================= */
(function () {
  'use strict';

  const cfg = () => (window.APP_CONFIG && window.APP_CONFIG.video) || {};
  const st = {
    on: null,                 // researcher's on/off switch (defaults to config.video.enabled)
    stream: null, ready: false, error: '',
    dir: null, dirName: '', dirPending: null,
    cur: null, files: [], meta: { id: '', session: '' },
    listeners: new Set(), badge: null,
  };
  const isOn = () => (st.on == null ? cfg().enabled !== false : st.on);
  const supportsFolder = () => typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  const notify = () => { st.listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); };
  const subscribe = (fn) => { st.listeners.add(fn); return () => st.listeners.delete(fn); };

  /* ---------- file name / format ------------------------------------------ */
  function pickMime() {
    const mp4 = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
    const webm = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const list = cfg().preferMp4 === false ? [...webm, ...mp4] : [...mp4, ...webm];
    const ok = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported
      ? list.find((t) => MediaRecorder.isTypeSupported(t)) : null;
    if (!ok) return { type: '', ext: 'webm' };
    return { type: ok, ext: ok.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }
  const clean = (s) => String(s || '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  function sessionSlug(s) {
    return clean(String(s || '').replace(/\(.*?\)/g, '').trim().replace(/\bweek\s*(\d+)/i, 'Week$1'));
  }
  function baseName(part) {
    const pattern = cfg().fileName || '{id}_{session}_{part}';
    return clean(pattern.replace('{id}', clean(st.meta.id) || 'participant')
      .replace('{session}', sessionSlug(st.meta.session))
      .replace('{part}', part).replace(/__+/g, '_'));
  }

  /* ---------- saved folder (File System Access API) ------------------------ */
  const IDB = {
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('stress-session-video', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    },
    async get(k) { const db = await this.open(); return new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); },
    async set(k, v) { const db = await this.open(); return new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); }); },
  };

  async function restoreFolder() {
    if (!supportsFolder() || st.dir || st.dirPending) return;
    try {
      const h = await IDB.get('dir');
      if (!h) return;
      if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') { st.dir = h; st.dirName = h.name || 'selected folder'; }
      else { st.dirPending = h; }
      notify();
    } catch (e) { /* ignore: researcher will choose again */ }
  }
  async function chooseFolder() {
    try {
      const h = await window.showDirectoryPicker({ id: 'stress-session-video', mode: 'readwrite' });
      st.dir = h; st.dirName = h.name || 'selected folder'; st.dirPending = null;
      await IDB.set('dir', h);
    } catch (e) { if (e && e.name !== 'AbortError') { st.error = `Could not open the folder: ${e.message}`; } }
    notify();
  }
  async function allowSavedFolder() {
    const h = st.dirPending;
    if (!h) return chooseFolder();
    try {
      if ((await h.requestPermission({ mode: 'readwrite' })) === 'granted') { st.dir = h; st.dirName = h.name || 'selected folder'; st.dirPending = null; }
      else st.error = 'Folder access was not allowed. Choose the folder again.';
    } catch (e) { st.error = e.message; }
    notify();
  }

  /* ---------- camera ------------------------------------------------------- */
  async function enableCamera() {
    if (st.stream) return;
    st.error = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      st.error = 'This page cannot use the camera. Open it over https (or localhost).';
      return notify();
    }
    try {
      const c = cfg();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: c.width || 1280 }, height: { ideal: c.height || 720 }, frameRate: { ideal: c.frameRate || 30 } },
        audio: !!c.audio,
      });
      st.stream = stream; st.ready = true;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        st.ready = false; st.stream = null; st.error = 'The camera was disconnected.';
        stopCurrent(); notify();
      });
    } catch (e) {
      st.ready = false;
      st.error = e && e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in the browser address bar and try again.'
        : e && e.name === 'NotFoundError' ? 'No camera was found.'
        : `Camera error: ${e && e.message ? e.message : e}`;
    }
    notify();
  }
  function releaseCamera() {
    stopCurrent();
    if (st.stream) st.stream.getTracks().forEach((t) => t.stop());
    st.stream = null; st.ready = false; notify();
  }

  /* ---------- recording ---------------------------------------------------- */
  async function exists(dir, name) {
    try { await dir.getFileHandle(name); return true; }
    catch (e) { if (e && e.name === 'NotFoundError') return false; throw e; }
  }
  async function openFile(cur) {
    const base = baseName(cur.part);
    cur.name = `${base}.${cur.ext}`;
    if (!st.dir) return;
    try {
      let n = 1;
      while (await exists(st.dir, cur.name)) { n += 1; cur.name = `${base}-${n}.${cur.ext}`; }   // never overwrite
      const fh = await st.dir.getFileHandle(cur.name, { create: true });
      cur.writable = await fh.createWritable();
      cur.file.where = `folder "${st.dirName}"`;
    } catch (e) {
      cur.writable = null;
      cur.file.warn = `Could not write to the folder (${e.message}); downloading instead.`;
    }
    cur.file.name = cur.name;
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  }
  async function finalize(cur) {
    if (cur.finalized) return;
    cur.finalized = true;
    try {
      await cur.chain;
      if (cur.writable) { await cur.writable.close(); }
      else { download(new Blob(cur.chunks, { type: cur.type || 'video/webm' }), cur.name); cur.file.where = 'Downloads folder'; }
      cur.file.state = 'saved';
      cur.file.bytes = cur.bytes; cur.file.endedAt = new Date();
      if (cur.error) cur.file.warn = cur.error;
    } catch (e) {
      cur.file.state = 'error'; cur.file.error = e && e.message ? e.message : String(e);
      try { if (cur.writable) await cur.writable.abort(); } catch (e2) { /* ignore */ }
    }
    notify();
  }
  function startPart(part) {
    const mt = pickMime();
    const cur = { part, type: mt.type, ext: mt.ext, chunks: [], bytes: 0, writable: null, name: '', finalized: false, error: '' };
    cur.file = { part, name: `${baseName(part)}.${mt.ext}`, state: 'recording', where: '', startedAt: new Date(), bytes: 0 };
    st.files.push(cur.file);
    if (!st.stream || !st.ready) { cur.file.state = 'error'; cur.file.error = 'camera not available'; notify(); return; }
    let rec;
    try {
      const o = { videoBitsPerSecond: cfg().bitsPerSecond || 2500000 };
      if (mt.type) o.mimeType = mt.type;
      rec = new MediaRecorder(st.stream, o);
    } catch (e) { cur.file.state = 'error'; cur.file.error = `recorder: ${e.message}`; notify(); return; }
    cur.rec = rec;
    cur.chain = openFile(cur);                       // file opens in the background; chunks queue behind it
    rec.ondataavailable = (e) => {
      if (!e.data || !e.data.size) return;
      cur.bytes += e.data.size;
      cur.chain = cur.chain.then(() => (cur.writable ? cur.writable.write(e.data) : cur.chunks.push(e.data)))
        .catch((err) => { cur.error = err && err.message ? err.message : String(err); });
    };
    rec.onerror = (e) => { cur.error = (e.error && e.error.message) || 'recorder error'; };
    rec.onstop = () => { finalize(cur); };
    st.cur = cur;
    rec.start(cfg().timesliceMs || 2000);            // chunks every 2 s keep memory use low
    showBadge(true);
    notify();
  }
  function stopCurrent() {
    const cur = st.cur;
    if (!cur) return Promise.resolve();
    st.cur = null;
    showBadge(false);
    return new Promise((res) => {
      const done = () => finalize(cur).then(res);
      if (cur.rec && cur.rec.state !== 'inactive') {
        cur.rec.addEventListener('stop', () => setTimeout(done, 0), { once: true });
        try { cur.rec.stop(); } catch (e) { done(); }
      } else done();
    });
  }
  function showBadge(on) {
    if (on && !st.badge) {
      const host = document.querySelector('#session-chrome .chrome-left');
      if (!host) return;
      st.badge = document.createElement('span');
      st.badge.className = 'vrec-badge'; st.badge.textContent = 'REC'; st.badge.title = 'Video is being recorded';
      host.appendChild(st.badge);
    } else if (!on && st.badge) { st.badge.remove(); st.badge = null; }
  }

  /* ---------- UI: setup box and result notice ------------------------------ */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function buildSetupBox() {
    restoreFolder();
    const root = el('div', 'vrec');
    const head = el('div', 'vrec-head');
    head.append(el('h3', null, 'Video recording'));
    const tg = el('label', 'vrec-toggle');
    const cb = el('input'); cb.type = 'checkbox';
    cb.onchange = () => { st.on = cb.checked; if (st.on && !st.ready) maybeAutoCamera(); notify(); };
    tg.append(cb, el('span', null, 'Record baseline and stress tasks'));
    head.append(tg);

    const body = el('div', 'vrec-body');
    const prev = document.createElement('video');
    prev.className = 'vrec-preview'; prev.muted = true; prev.autoplay = true; prev.playsInline = true;
    const side = el('div', 'vrec-side');
    const sCam = el('div', 'vrec-line'), sDir = el('div', 'vrec-line'), sFmt = el('div', 'vrec-line vrec-fmt');
    const btns = el('div', 'vrec-btns');
    const bCam = el('button', 'btn btn-ghost btn-sm', 'Enable camera'); bCam.type = 'button'; bCam.onclick = enableCamera;
    const bDir = el('button', 'btn btn-ghost btn-sm', 'Choose save folder'); bDir.type = 'button';
    bDir.onclick = () => (st.dirPending ? allowSavedFolder() : chooseFolder());
    btns.append(bCam, bDir);
    side.append(sCam, sDir, sFmt, btns);
    body.append(prev, side);
    root.append(head, body);

    const set = (node, ok, text) => { node.className = `vrec-line ${ok === true ? 'is-ok' : ok === false ? 'is-bad' : ''}`; node.textContent = text; };
    function render() {
      cb.checked = isOn();
      body.hidden = !isOn();
      if (prev.srcObject !== st.stream) prev.srcObject = st.stream;
      prev.hidden = !st.stream;
      if (st.ready) set(sCam, true, 'Camera ready (this preview is for you only)');
      else set(sCam, false, st.error || 'Camera is off. Press Enable camera and allow access.');
      bCam.hidden = st.ready;
      if (!supportsFolder()) { set(sDir, null, 'This browser saves each video to the Downloads folder when it ends.'); bDir.hidden = true; }
      else {
        bDir.hidden = false;
        if (st.dir) { set(sDir, true, `Saving into folder "${st.dirName}"`); bDir.textContent = 'Change folder'; }
        else if (st.dirPending) { set(sDir, false, `Allow access to the saved folder "${st.dirPending.name}" to continue.`); bDir.textContent = `Allow "${st.dirPending.name}"`; }
        else { set(sDir, false, 'Choose the folder where the videos are saved.'); bDir.textContent = 'Choose save folder'; }
      }
      const mt = pickMime();
      const ex = `${baseName('baseline')}.${mt.ext}`;
      sFmt.textContent = `Format: ${mt.ext.toUpperCase()}${mt.ext === 'webm' ? ' (this browser cannot record MP4; use Chrome or Edge 126+ for MP4)' : ''} · e.g. ${ex} and ${baseName('stress')}.${mt.ext}`;
    }
    const un = subscribe(() => { if (!root.isConnected) { un(); return; } render(); });
    render();
    maybeAutoCamera();
    return root;
  }
  async function maybeAutoCamera() {
    if (!isOn() || st.ready) return;
    try {
      const p = await navigator.permissions.query({ name: 'camera' });
      if (p.state === 'granted') enableCamera();
    } catch (e) { /* permissions API not available: wait for the button */ }
  }

  const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  function buildResultNotice() {
    const root = el('div', 'notice vrec-result');
    function render() {
      root.hidden = !st.files.length;
      root.replaceChildren();
      if (!st.files.length) return;
      const busy = st.files.some((f) => f.state === 'recording');
      const bad = st.files.some((f) => f.state === 'error');
      const title = el('strong', null, busy ? 'Saving video…' : bad ? 'Video problem' : 'Video saved');
      root.append(title);
      const ul = el('ul', 'vrec-files');
      st.files.forEach((f) => {
        const li = el('li');
        const where = f.where ? ` → ${f.where}` : '';
        li.textContent = f.state === 'error' ? `${f.part}: not saved (${f.error})`
          : `${f.name}${f.state === 'saved' ? ` (${fmtSize(f.bytes)})` : ' …'}${where}${f.warn ? `. ${f.warn}` : ''}`;
        if (f.state === 'error') li.className = 'is-bad';
        ul.append(li);
      });
      root.append(ul);
    }
    const un = subscribe(() => { if (!root.isConnected && root.dataset.seen) { un(); return; } root.dataset.seen = '1'; render(); });
    render();
    return root;
  }

  /* ---------- public API --------------------------------------------------- */
  window.VideoRec = {
    /** true when nothing prevents the session from starting (video off, or camera + folder ready) */
    canStart() { return !isOn() || !!(st.ready && (st.dir || !supportsFolder())); },
    isOn,
    /** Call from the Start click: remembers who is recorded and clears the last session's list. */
    begin(meta) { st.meta = { id: (meta && meta.id) || '', session: (meta && meta.session) || '' }; st.files = []; notify(); },
    /** Call whenever a new step starts: 'baseline', 'stress', or null/undefined for no recording. */
    segment(part) {
      if (!isOn()) return;
      const now = st.cur ? st.cur.part : null;
      if ((part || null) === now) return;
      stopCurrent();
      if (part) startPart(part);
    },
    /** Call when the session ends (also when ended early). Resolves when the files are written. */
    finish() { return stopCurrent(); },
    buildSetupBox, buildResultNotice, subscribe, enableCamera, releaseCamera,
    files() { return st.files.slice(); },
    /** The live camera stream (or null). The app's webcam preview shares it instead of opening the camera twice. */
    stream() { return st.ready ? st.stream : null; },
    releaseCameraNow() { releaseCamera(); },
  };
})();
