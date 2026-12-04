// Makas AI — "kurgu masası" (yeni.html): açılıştaki kesim, alt ray ve bölüm başlıkları.
// app.js'ten sonra yüklenir; yalnızca <html class="kurgu"> olan sayfada çalışır.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('kurgu')) return;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const FPS = 24;
  const timecode = (f) => {
    const p = (n) => String(n).padStart(2, '0');
    const s = Math.floor(f / FPS);
    return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(Math.floor(f % FPS))}`;
  };
  const isTr = () => window.makasLang?.() === 'tr';

  // ---------- Açılış: başlık bir zaman çizelgesi ----------
  // Ham cümlede dolgu sesleri ve bir sessizlik var. Sayfa açılınca oynatma kafası tarar, onları işaretler,
  // keser; kalan kelimeler boşluğu kapatır (FLIP). Sonra ziyaretçi kelimelere tıklayıp kendisi de kesebilir.
  const seq = $('#kSeq');
  if (seq) {
    const h1 = $('#kH1');
    const read = $('.k-read');
    const dur = $('#kDur');
    const pct = $('#kPct');
    const clips = $$('.k-clip', seq);
    const junk = clips.filter((c) => !c.classList.contains('k-word'));
    const words = clips.filter((c) => c.classList.contains('k-word'));
    const RAW = 12 * FPS + 8; // 00:00:12:08
    const WORD = 38; // bir kelimenin süresi (kare)
    const CLEAN = 7 * FPS + 16; // 00:00:07:16  (%38 kısa)
    let frames = RAW;
    let timers = [];
    let counter = 0;
    clips.forEach((c, i) => c.style.setProperty('--i', i));
    const scan = document.createElement('i');
    scan.className = 'k-scan';
    h1.append(scan);

    // Her klibin altındaki ses dalgası: kelimelerde dolu, dolguda cılız, sessizlikte düz çizgi
    const COLORS = { word: '#b79cff', fill: '#ffcf33', gap: '#f472b6' };
    function wave(clip, index) {
      const cv = $('.k-wave', clip);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      const g = cv.getContext('2d');
      const kind = clip.dataset.k.split(' ')[0];
      g.fillStyle = COLORS[kind] ?? COLORS.word;
      const step = 3 * dpr;
      const bar = 1.5 * dpr;
      let seed = (index + 1) * 9973;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const n = Math.floor(cv.width / step);
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1);
        const env = kind === 'gap' ? 0.05 : kind === 'fill' ? 0.18 + 0.2 * rnd() : (0.3 + 0.7 * Math.abs(Math.sin(t * Math.PI * (2.2 + (index % 3))))) * (0.45 + 0.55 * rnd());
        const bh = Math.max(dpr, env * cv.height);
        g.fillRect(i * step, (cv.height - bh) / 2, bar, bh);
      }
    }
    const waves = () => clips.forEach((c, i) => !c.hidden && wave(c, i));
    let wt = 0;
    const wavesSoon = () => (clearTimeout(wt), (wt = setTimeout(waves, 120)));
    waves();
    document.fonts?.ready.then(waves);
    addEventListener('resize', wavesSoon);
    new MutationObserver(wavesSoon).observe(seq, { childList: true, subtree: true, characterData: true }); // dil değişince

    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const setDur = (f) => {
      frames = f;
      dur.textContent = timecode(f);
      pct.textContent = `−${Math.round((1 - f / RAW) * 100)}%`;
    };
    function countTo(target, ms) {
      cancelAnimationFrame(counter);
      const from = frames;
      const t0 = performance.now();
      const tick = (now) => {
        const k = clamp((now - t0) / ms, 0, 1);
        const e = 1 - (1 - k) ** 3;
        dur.textContent = timecode(Math.round(from + (target - from) * e));
        if (k < 1) counter = requestAnimationFrame(tick);
        else setDur(target);
      };
      counter = requestAnimationFrame(tick);
    }
    /** FLIP: düzen değişmeden önceki yerleri al, değiştir, eski yerden yenisine kaydır. */
    function flip(els, mutate) {
      const first = els.map((e) => e.getBoundingClientRect());
      mutate();
      els.forEach((e, i) => {
        if (e.hidden) return;
        const last = e.getBoundingClientRect();
        const dx = first[i].left - last.left;
        const dy = first[i].top - last.top;
        if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
        e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' });
      });
    }
    function cut(list, done) {
      list.forEach((c, i) => later(() => c.classList.add('k-out'), i * 80));
      later(() => {
        flip(clips.filter((c) => !c.hidden && !list.includes(c)), () => list.forEach((c) => (c.hidden = true)));
        wavesSoon();
        done?.();
      }, list.length * 80 + 340);
    }
    function reset() {
      timers.forEach(clearTimeout);
      timers = [];
      cancelAnimationFrame(counter);
      seq.classList.remove('k-done');
      read.classList.remove('k-done');
      scan.getAnimations().forEach((a) => a.cancel());
      for (const c of clips) {
        c.getAnimations().forEach((a) => a.cancel());
        c.hidden = false;
        c.classList.remove('k-hit', 'k-out');
      }
      setDur(RAW);
      waves();
    }
    function finish() {
      seq.classList.add('k-done');
      read.classList.add('k-done');
    }
    function run() {
      seq.classList.add('k-live');
      const box = seq.getBoundingClientRect();
      const host = h1.getBoundingClientRect();
      const SWEEP = 1150;
      scan.animate(
        [
          { transform: `translateX(${box.left - host.left}px)`, opacity: 0 },
          { opacity: 1, offset: 0.08 },
          { opacity: 1, offset: 0.92 },
          { transform: `translateX(${box.right - host.left}px)`, opacity: 0 },
        ],
        { duration: SWEEP, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
      );
      // Kafa klibin üstünden geçerken işaretle (zamanlama, eğrinin yaklaşık tersiyle)
      for (const c of junk) {
        const r = c.getBoundingClientRect();
        const x = clamp((r.left + r.width / 2 - box.left) / box.width, 0, 1);
        const t = x < 0.5 ? Math.sqrt(x / 2) : 1 - Math.sqrt((1 - x) / 2);
        later(() => c.classList.add('k-hit'), t * SWEEP);
      }
      later(() => {
        cut(junk, () => {
          countTo(CLEAN, 800);
          later(finish, 760);
        });
      }, SWEEP + 520);
    }
    function showFinal() {
      junk.forEach((c) => (c.hidden = true));
      seq.classList.add('k-live');
      setDur(CLEAN);
      finish();
      waves();
    }

    // Bittikten sonra: kelimeye tıkla, kes. Son kelime kalır.
    seq.addEventListener('click', (e) => {
      const c = e.target.closest('.k-word');
      if (!c || !seq.classList.contains('k-done') || c.classList.contains('k-out')) return;
      if (words.filter((w) => !w.hidden && !w.classList.contains('k-out')).length <= 1) return;
      cut([c]);
      countTo(Math.max(FPS, frames - WORD), 500);
    });
    $('#kRedo')?.addEventListener('click', () => {
      reset();
      if (reduce) return showFinal();
      later(run, 380);
    });

    setDur(RAW);
    if (reduce) showFinal();
    else {
      // Giriş hareketi (kelimelerin yerine oturması) bitince başla
      const start = () => later(run, 2050);
      if (root.classList.contains('loaded')) start();
      else {
        const mo = new MutationObserver(() => {
          if (!root.classList.contains('loaded')) return;
          mo.disconnect();
          start();
        });
        mo.observe(root, { attributes: true, attributeFilter: ['class'] });
        setTimeout(() => !root.classList.contains('js') && showFinal(), 3600); // app.js çalışmadıysa
      }
    }
  }

  // ---------- Oda: ışıklar, ekran, kamera ----------
  // Sahne 2048×1152 sabit ölçülü bir oda görselidir; ekran, görseldeki monitörün üstüne oturan gerçek HTML'dir.
  // Kamera sahneyi ölçekleyip kaydırır: uzak çekimde odayı gösterir, ziyaretçi ekrana tıklayınca ya da sayfayı
  // kaydırınca monitöre yaklaşır. Masadayken ziyaretçi programı açar ve paneldeki seçeneklere tıklar.
  const oda = $('.oda');
  if (oda) {
    const cam = $('#odaCam');
    const copy = $('#odaCopy');
    const pin = $('#odaPin');
    const W = 2048;
    const H = 1152;
    const SCR = { x: 756, y: 406, w: 540, h: 292 }; // monitörün ekranı
    const WIN = { x: 805.5, y: 421, w: 441, h: 274.4 }; // ekrandaki kurgu programı penceresi
    const PANEL = { x: 805.5, y: 437.7, w: 131.3, h: 257.7 }; // penceredeki Makas paneli
    const MAIN = { x: 936.8, y: 437.7, w: 309.7, h: 257.7 }; // izleme penceresi + zaman çizelgesi
    const DOCKED = { x: 926, y: 558, w: 200, h: 140 }; // rıhtım (telefonda programı açmak için)
    const FOCUS = { x: SCR.x + SCR.w / 2, y: SCR.y + SCR.h / 2 };
    // Dar ya da dik ekran: sahne ortada durur, yazı üstte ve altta (kurgu.css'teki sorguyla aynı)
    const narrow = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');
    const phone = () => narrow.matches;
    // Yazı sütununun sağ kenarı: monitör geniş çekimde bunun hemen sağında durur
    let edge = 0;
    const measure = () => {
      edge = copy.offsetLeft + copy.offsetWidth + 34;
      pin.style.setProperty('--edge', `${edge}px`);
    };
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

    /** Uzak çekim: oda görünür; monitör sağda (telefonda ortada) durur, solda yazıya yer kalır. */
    const wide = () => {
      const vw = innerWidth;
      const vh = pin.clientHeight;
      if (phone()) {
        // Telefon: monitör ve hoparlörler genişliğe sığar; görselin üstü ve altı zemine erir
        const sp = vw / 709;
        return { s: sp, tx: vw / 2 - FOCUS.x * sp, ty: vh * 0.47 - FOCUS.y * sp };
      }
      // Oda yüksekliği kaplar ve sağ kenara kadar uzanır; sol kenarı yazının arkasında zemine erir.
      // Ölçek küçük tutulur ki masa lambası kadrajda kalsın.
      const s = Math.max((vh / H) * 1.01, (vw - edge) / (W - SCR.x));
      return { s, tx: edge - SCR.x * s, ty: clamp(vh * 0.52 - 560 * s, vh - H * s, 0) };
    };
    /** Bir dikdörtgeni (sahne ölçüsünde) üst çubukla alt denetimlerin arasına sığdıran kamera. */
    const frame = (r) => {
      const vw = innerWidth;
      const vh = pin.clientHeight;
      const top = 72 + 14;
      const bottom = 70;
      const s = Math.min((vw * 0.95) / r.w, (vh - top - bottom) / r.h);
      return { s, tx: vw / 2 - (r.x + r.w / 2) * s, ty: top + (vh - top - bottom) / 2 - (r.y + r.h / 2) * s };
    };
    /** İki kamera arası: ölçek üstel, ekranın merkezi ise görüntüde doğrusal ilerler (düzgün bir yaklaşma). */
    const mix = (a, b, e) => {
      const sc = a.s * (b.s / a.s) ** e;
      const px = a.tx + FOCUS.x * a.s + (b.tx + FOCUS.x * b.s - a.tx - FOCUS.x * a.s) * e;
      const py = a.ty + FOCUS.y * a.s + (b.ty + FOCUS.y * b.s - a.ty - FOCUS.y * a.s) * e;
      return { s: sc, tx: px - FOCUS.x * sc, ty: py - FOCUS.y * sc };
    };

    const RECT = { screen: SCR, win: WIN, panel: PANEL, main: MAIN, dock: DOCKED };
    let view = 'screen'; // masadaki kadraj
    const target = () => frame(RECT[view] ?? SCR);
    let desk = target(); // masadaki kadrajın o anki değeri (kadraj değişince yumuşakça kayar)
    let p = 0; // sayfanın kaydırma ilerlemesi (0: oda, 1: masa)
    let ps = 0; // yumuşatılmış ilerleme: fare tekerleğinin basamakları kameraya yansımaz
    let atDesk = false;
    let tween = 0;
    let openT = 0;
    let restT = 0;
    let loop = 0;
    let seen = false; // ziyaretçi masaya en az bir kez oturdu
    const draw = () => {
      // Hareket sürerken ayrı katman (akıcı), durunca kaldır (net)
      cam.classList.add('mv');
      clearTimeout(restT);
      restT = setTimeout(() => cam.classList.remove('mv'), 200);
      const e = reduce ? 0 : ease(clamp((ps - 0.03) / 0.87, 0, 1));
      const c = mix(wide(), desk, e);
      cam.style.transform = `translate3d(${c.tx.toFixed(2)}px, ${c.ty.toFixed(2)}px, 0) scale(${c.s.toFixed(4)})`;
      const vis = clamp(1 - ps / 0.14, 0, 1);
      pin.style.setProperty('--copy', vis.toFixed(3));
      pin.style.setProperty('--vig', (e * 0.9).toFixed(3)); // yaklaştıkça oda kararır, göz ekranda kalır
      // Masadan kalkınca ekran uykuya geçer; yeniden yaklaşınca uyanır (ilk gelişte ekran zaten açıktır)
      pin.style.setProperty('--sleep', (seen ? clamp(1 - e / 0.62, 0, 1) : 0).toFixed(3));
      copy.classList.toggle('off', vis < 0.5);
    };
    const glide = (ms = 700) => {
      cancelAnimationFrame(tween);
      const from = desk;
      const to = target();
      if (reduce) {
        desk = to;
        return draw();
      }
      const t0 = performance.now();
      const tick = (now) => {
        const k = clamp((now - t0) / ms, 0, 1);
        const e = ease(k);
        desk = { s: from.s + (to.s - from.s) * e, tx: from.tx + (to.tx - from.tx) * e, ty: from.ty + (to.ty - from.ty) * e };
        draw();
        if (k < 1) tween = requestAnimationFrame(tick);
      };
      tween = requestAnimationFrame(tick);
    };
    const setView = (v, ms) => {
      if (view === v) return;
      view = v;
      for (const b of $$('#odaView button')) b.classList.toggle('on', b.dataset.v === v);
      glide(ms);
    };
    const isOpen = () => oda.classList.contains('app-open');
    const baseView = () => (phone() ? (isOpen() ? 'panel' : 'dock') : isOpen() ? 'win' : 'screen');

    const openApp = () => {
      clearTimeout(openT);
      if (isOpen()) return;
      oda.classList.add('app-open');
      setTimeout(() => setView(baseView(), 900), 380);
    };
    const span = () => Math.max(1, oda.offsetHeight - pin.clientHeight);
    const state = () => {
      const now = ps > 0.93;
      if (now === atDesk) return;
      atDesk = now;
      oda.classList.toggle('at-desk', now);
      if (now && !seen) {
        seen = true;
        oda.classList.add('seen');
        // İşaret artık "masaya dönün" der (hidden özniteliğiyle: eski bir stil dosyası ikisini birden gösteremez)
        for (const el of $$('#odaSpot > span')) el.hidden = !el.classList.contains('s2');
      }
      clearTimeout(openT);
      // Ziyaretçi tıklamazsa program kendiliğinden açılır
      if (now && !isOpen()) openT = setTimeout(openApp, 2600);
    };
    const step = () => {
      loop = 0;
      const d = p - ps;
      ps = Math.abs(d) < 0.0006 ? p : ps + d * 0.16;
      state();
      draw();
      if (ps !== p) loop = requestAnimationFrame(step);
    };
    const update = () => {
      p = reduce ? 0 : clamp(-oda.getBoundingClientRect().top / span(), 0, 1);
      if (!loop) loop = requestAnimationFrame(step);
    };
    // overflow: clip'i tanımayan eski tarayıcılarda sahne kutusu içten kaydırılabilir: hep başa döndür
    pin.addEventListener('scroll', () => {
      if (pin.scrollLeft || pin.scrollTop) pin.scrollTo(0, 0);
    });
    measure();
    view = baseView();
    desk = target();
    p = ps = reduce ? 0 : clamp(-oda.getBoundingClientRect().top / span(), 0, 1);
    state();
    draw();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => {
      measure();
      view = phone() && (view === 'main' || view === 'panel') ? view : baseView();
      desk = target();
      update();
    });

    // Sahne: ışıklar yanar, ekran uyanır, "tıkla" işareti belirir
    const clock = $('#scrClock');
    if (clock) clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    if (reduce) oda.classList.add('lamp-on', 'on', 'app-open');
    else {
      setTimeout(() => oda.classList.add('lamp-on'), 450);
      setTimeout(() => oda.classList.add('on'), 1700);
      setTimeout(() => oda.classList.add('ready'), 4200);
    }

    // Masaya yürü: tarayıcının kendi kaydırması yerine süresi ve eğrisi belli bir hareket (sinematik yaklaşma).
    // Ziyaretçi tekerleği çevirir ya da ekrana dokunursa hareket ona bırakılır.
    let walk = 0;
    const stopWalk = () => cancelAnimationFrame(walk);
    const go = () => {
      if (reduce) return $('#play')?.scrollIntoView();
      stopWalk();
      const from = scrollY;
      const to = oda.getBoundingClientRect().top + scrollY + span();
      const dist = to - from;
      if (Math.abs(dist) < 4) return;
      const ms = clamp(900 + Math.abs(dist) * 0.9, 1400, 2400);
      const t0 = performance.now();
      const tick = (now) => {
        const k = clamp((now - t0) / ms, 0, 1);
        scrollTo({ top: from + dist * ease(k), behavior: 'instant' });
        if (k < 1) walk = requestAnimationFrame(tick);
      };
      walk = requestAnimationFrame(tick);
    };
    addEventListener('wheel', stopWalk, { passive: true });
    addEventListener('touchstart', stopWalk, { passive: true });
    $('#odaGo')?.addEventListener('click', (e) => {
      e.preventDefault();
      go();
    });
    $('#odaSpot')?.addEventListener('click', go);
    for (const b of $$('.scr-app', oda)) b.addEventListener('click', openApp);
    for (const b of $$('#odaView button')) b.addEventListener('click', () => setView(b.dataset.v));

    // ---------- Ekrandaki panel: ziyaretçi seçeneklere tıklar ----------
    const ed = $('#ed');
    if (ed) {
      ed.removeAttribute('role');
      const rows = $$('.mk-row', ed);
      const KEYS = ['sil', 'fil', 'cap', 'col'];
      const WAIT = { sil: 950, fil: 650, cap: 750, col: 700 };
      const st = { sil: false, fil: false, cap: false, col: false };
      const status = $('#edStatus');
      const tcEl = $('#edTc');
      const words = $$('.v-cap span', ed);
      const str = (k) => window.makasEd?.str?.(k) ?? '';
      let capT = 0;
      let frames = 12 * FPS + 8;
      let busy = false;
      let backT = 0;
      const render = () => {
        ed.classList.toggle('s-cut', st.sil);
        ed.classList.toggle('s-cap', st.cap);
        ed.classList.toggle('s-col', st.col);
        ed.classList.toggle('s-done', st.sil && st.fil && st.cap);
        rows.forEach((r, i) => r.classList.toggle('done', st[KEYS[i]]));
        status.textContent = st.sil && st.fil && st.cap ? str('ed.s5') : st.col ? str('ed.s4') : st.cap ? str('ed.s3') : st.sil || st.fil ? str('ed.s2') : '';
        clearInterval(capT);
        words.forEach((w) => w.classList.remove('hot'));
        if (st.cap && words.length) {
          let w = 0;
          words[0].classList.add('hot');
          capT = setInterval(() => {
            words.forEach((x) => x.classList.remove('hot'));
            words[++w % words.length].classList.add('hot');
            frames += 11;
            tcEl.textContent = timecode(frames);
          }, 460);
        }
      };
      /** Telefonda: sonucu görmek için kamera ekrana kayar, sonra panele döner. */
      const peek = () => {
        if (!phone() || !atDesk) return;
        clearTimeout(backT);
        setView('main', 650);
        backT = setTimeout(() => setView('panel', 650), 2600);
      };
      const act = (key) =>
        new Promise((done) => {
          oda.classList.add('touched');
          const row = rows[KEYS.indexOf(key)];
          if (st[key]) {
            st[key] = false;
            render();
            return done();
          }
          row.classList.add('run');
          if (key === 'sil') ed.classList.add('s-find');
          if (key === 'sil' || key === 'cap' || key === 'col') peek();
          setTimeout(() => {
            row.classList.remove('run');
            ed.classList.remove('s-find');
            st[key] = true;
            render();
            done();
          }, WAIT[key]);
        });
      const runAll = async () => {
        if (busy) return;
        busy = true;
        ed.classList.add('s-busy');
        let n = 0;
        for (const key of ['sil', 'fil', 'cap']) {
          ed.style.setProperty('--prog', (++n / 3).toFixed(2));
          if (!st[key]) await act(key);
        }
        ed.classList.remove('s-busy');
        busy = false;
      };
      const reset = () => {
        if (busy) return;
        for (const k of KEYS) st[k] = false;
        frames = 12 * FPS + 8;
        tcEl.textContent = timecode(frames);
        ed.classList.remove('s-find', 's-busy');
        ed.style.setProperty('--prog', '0');
        rows.forEach((r) => r.classList.remove('run'));
        oda.classList.remove('touched');
        render();
      };
      rows.forEach((r, i) => r.addEventListener('click', () => !busy && act(KEYS[i])));
      $('#mkBtn')?.addEventListener('click', runAll);
      const tools = $$('.mk-tool', ed);
      tools[0]?.addEventListener('click', () => !busy && act('sil'));
      tools[1]?.addEventListener('click', () => !busy && act('cap'));
      $('#odaReset')?.addEventListener('click', reset);
      $('#lang')?.addEventListener('click', () => setTimeout(render, 60));
      if (reduce) {
        st.sil = st.fil = st.cap = true;
      }
      render();
    }
  }

  // ---------- Alt ray: sayfanın zaman çizelgesi ----------
  const track = $('#kTrack');
  const secs = $$('[data-hud]');
  if (track && secs.length) {
    const ph = $('#kPh');
    const tcEl = $('#kTc');
    const now = $('#kNow');
    const segs = secs.map((sec) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'k-seg';
      b.tabIndex = -1;
      b.addEventListener('click', () => sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
      track.append(b);
      return b;
    });
    let lang = null;
    const label = (sec) => (sec.dataset.hud || '').split('|')[isTr() ? 1 : 0] || '';
    const relabel = () => {
      lang = isTr();
      segs.forEach((b, i) => (b.textContent = label(secs[i])));
    };
    const weigh = () => segs.forEach((b, i) => (b.style.flexGrow = Math.max(1, Math.round(secs[i].offsetHeight))));
    let cur = -1;
    let queued = false;
    const update = () => {
      queued = false;
      if (lang !== isTr()) relabel();
      const vh = innerHeight;
      const mid = scrollY + vh * 0.45;
      let i = 0;
      const tops = secs.map((s) => s.getBoundingClientRect().top + scrollY);
      for (let j = 0; j < secs.length; j++) if (tops[j] <= mid) i = j;
      const end = i + 1 < secs.length ? tops[i + 1] : tops[i] + secs[i].offsetHeight;
      const frac = clamp((mid - tops[i]) / Math.max(1, end - tops[i]), 0, 1);
      const tr = track.getBoundingClientRect();
      const sr = segs[i].getBoundingClientRect();
      ph.style.transform = `translateX(${(sr.left - tr.left + frac * sr.width).toFixed(1)}px)`;
      const max = document.documentElement.scrollHeight - vh;
      tcEl.textContent = timecode(Math.round(clamp(scrollY / Math.max(1, max), 0, 1) * 154 * FPS));
      if (i !== cur) {
        cur = i;
        segs.forEach((b, j) => {
          b.classList.toggle('on', j === i);
          b.classList.toggle('past', j < i);
        });
        now.textContent = label(secs[i]);
      } else if (now.textContent !== label(secs[i])) now.textContent = label(secs[i]);
    };
    const ask = () => !queued && ((queued = true), requestAnimationFrame(update));
    relabel();
    weigh();
    update();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', () => (weigh(), ask()));
    addEventListener('load', () => (weigh(), ask()));
    $('#lang')?.addEventListener('click', () => setTimeout(() => ((cur = -1), ask()), 60));
    if (window.ResizeObserver) new ResizeObserver(() => (weigh(), ask())).observe(document.body);
  }

  // ---------- Bölüm başlıkları: görünce serilir ----------
  // İçerik bir sarmalayıcıya alınır: kırpma ona uygulanır, gözlemci başlığın kendisini izler.
  const heads = $$('h2');
  for (const h of heads) {
    if (h.hasAttribute('data-i18n')) continue; // metni çeviri değiştiriyor: sarmalanırsa dil değişince kaybolur
    const w = document.createElement('span');
    w.className = 'k-hw';
    w.append(...h.childNodes);
    h.append(w);
  }
  if (reduce || !window.IntersectionObserver) heads.forEach((h) => h.classList.add('k-in'));
  else {
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('k-in');
          io.unobserve(e.target);
        }
      },
      { threshold: 0.35 },
    );
    heads.forEach((h) => io.observe(h));
  }
})();
