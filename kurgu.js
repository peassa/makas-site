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
    const COLORS = { word: '#3ddc97', fill: '#ffcf33', gap: '#ff3b5c' };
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

  // ---------- Oda: lamba, kapak, kamera ve ekrandaki program ----------
  // Sahne 1600×900 sabit ölçülüdür. Kamera, sahneyi ölçekleyip kaydırır: uzak çekimde odayı kaplar,
  // sayfa kaydırıldıkça laptop ekranına yaklaşır. Masadayken ziyaretçi programı açar ve seçeneklere tıklar.
  const oda = $('.oda');
  if (oda) {
    const cam = $('#odaCam');
    const copy = $('#odaCopy');
    const pin = $('#odaPin');
    const W = 1600;
    const H = 900;
    const SCR = { x: 875, y: 352, w: 450, h: 280 }; // laptop ekranı
    const PANEL = { x: 875, y: 369, w: 134, h: 263 }; // ekrandaki Makas paneli
    const MAIN = { x: 1009, y: 369, w: 316, h: 263 }; // izleme penceresi + zaman çizelgesi
    const DOCKED = { x: 1000, y: 470, w: 200, h: 160 }; // rıhtım (telefonda programı açmak için)
    const FOCUS = { x: SCR.x + SCR.w / 2, y: SCR.y + SCR.h / 2 };
    const phone = () => innerWidth <= 760;
    const dockH = () => parseFloat(getComputedStyle(root).getPropertyValue('--dock')) || 44;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

    /** Uzak çekim: sahne ekranı kaplar; laptop sağda (telefonda ortada) durur. */
    const wide = () => {
      const vw = innerWidth;
      const vh = pin.clientHeight;
      if (phone()) {
        // Telefon: sahne ekranı kaplamaz; laptop ve lamba (sahnede 800–1490) genişliğe sığar.
        // Sahnenin üstü duvar, altı masa rengiyle sürer (.oda-pin zemini).
        const sp = vw / 690;
        return { s: sp, tx: vw / 2 - 1145 * sp, ty: vh * 0.6 - 642 * sp };
      }
      const s = Math.max(vw / W, vh / H);
      const ax = phone() ? 0.5 : vw < 1200 ? 0.7 : 0.66;
      return { s, tx: clamp(ax * vw - 1100 * s, vw - W * s, 0), ty: clamp((vh - H * s) / 2, vh - H * s, 0) };
    };
    /** Bir dikdörtgeni (sahne ölçüsünde) üst çubukla alt denetimlerin arasına sığdıran kamera. */
    const frame = (r) => {
      const vw = innerWidth;
      const vh = pin.clientHeight;
      const top = 72 + 12;
      const bottom = dockH() + 64;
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

    let view = 'screen'; // masadaki kadraj: screen | dock | panel | main
    const target = () => (view === 'panel' ? frame(PANEL) : view === 'main' ? frame(MAIN) : view === 'dock' ? frame(DOCKED) : frame(SCR));
    let desk = target(); // masadaki kadrajın o anki değeri (kadraj değişince yumuşakça kayar)
    let p = 0;
    let atDesk = false;
    let tween = 0;
    let openT = 0;
    let restT = 0;
    const draw = () => {
      // Hareket sürerken ayrı katman (akıcı), durunca kaldır (net)
      cam.classList.add('mv');
      clearTimeout(restT);
      restT = setTimeout(() => cam.classList.remove('mv'), 180);
      const e = reduce ? 0 : ease(clamp((p - 0.04) / 0.86, 0, 1));
      const c = mix(wide(), desk, e);
      cam.style.transform = `translate3d(${c.tx.toFixed(2)}px, ${c.ty.toFixed(2)}px, 0) scale(${c.s.toFixed(4)})`;
      const vis = clamp(1 - p / 0.16, 0, 1);
      pin.style.setProperty('--copy', vis.toFixed(3));
      copy.classList.toggle('off', vis < 0.5);
    };
    const glide = (ms = 700) => {
      cancelAnimationFrame(tween);
      const from = desk;
      const to = target();
      const t0 = performance.now();
      const tick = (now) => {
        const k = clamp((now - t0) / ms, 0, 1);
        const e = ease(k);
        desk = { s: from.s + (to.s - from.s) * e, tx: from.tx + (to.tx - from.tx) * e, ty: from.ty + (to.ty - from.ty) * e };
        draw();
        if (k < 1) tween = requestAnimationFrame(tick);
      };
      if (reduce) {
        desk = to;
        return draw();
      }
      tween = requestAnimationFrame(tick);
    };
    const setView = (v, ms) => {
      if (view === v) return;
      view = v;
      for (const b of $$('#odaView button')) b.classList.toggle('on', b.dataset.v === v);
      glide(ms);
    };
    const isOpen = () => oda.classList.contains('app-open');
    const baseView = () => (phone() ? (isOpen() ? 'panel' : 'dock') : 'screen');

    const openApp = () => {
      clearTimeout(openT);
      if (isOpen()) return;
      oda.classList.add('app-open');
      if (phone()) setTimeout(() => setView('panel', 800), 450);
    };
    let queued = false;
    const update = () => {
      queued = false;
      const r = oda.getBoundingClientRect();
      p = reduce ? 0 : clamp(-r.top / Math.max(1, r.height - pin.clientHeight), 0, 1);
      const now = p > 0.93;
      if (now !== atDesk) {
        atDesk = now;
        oda.classList.toggle('at-desk', now);
        clearTimeout(openT);
        // Ziyaretçi tıklamazsa program kendiliğinden açılır
        if (now && !isOpen()) openT = setTimeout(openApp, 2600);
      }
      draw();
    };
    const ask = () => !queued && ((queued = true), requestAnimationFrame(update));
    view = baseView();
    desk = target();
    update();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', () => {
      const v = phone() ? (view === 'main' || view === 'panel' ? view : baseView()) : 'screen';
      view = v;
      desk = target();
      ask();
    });

    // Sahne: lamba yanar, kapak açılır
    const clock = $('#scrClock');
    if (clock) clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    if (reduce) oda.classList.add('lamp-on', 'lid-open', 'lid-flat', 'app-open');
    else {
      setTimeout(() => oda.classList.add('lamp-on'), 500);
      setTimeout(() => oda.classList.add('lid-open'), 1500);
      setTimeout(() => oda.classList.add('lid-flat'), 1500 + 1900);
    }

    // "Masaya otur": kamerayı sonuna kadar yürüt
    $('#odaGo')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (reduce) return $('#play')?.scrollIntoView();
      const top = oda.getBoundingClientRect().top + scrollY + oda.offsetHeight - pin.clientHeight;
      scrollTo({ top, behavior: 'smooth' });
    });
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
