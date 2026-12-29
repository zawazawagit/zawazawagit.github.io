/* =========================================================
   TAKIZAWA Portfolio - 動きのスクリプト
   ========================================================= */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSP = () => window.matchMedia('(max-width: 860px)').matches;

  /* ---------- 1. なめらかスクロール（Lenis） ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const scrollToY = (y) => {
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ページ内リンク */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id === '#') { e.preventDefault(); return; } // リンク先がまだない実績カード
      const target = id === '#top' ? document.body : document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      document.body.classList.remove('is-menu-open');
      const y = id === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY - 24;
      scrollToY(y);
    });
  });

  /* ---------- 2. オープニング → ヒーローの文字が出る ---------- */
  const start = () => {
    root.classList.add('is-loaded');
    const chara = document.querySelector('.hero__chara');
    if (chara && !reduce) setTimeout(() => chara.classList.add('is-floating'), 3000);
  };
  // 画像やフォントの読み込み完了は待たずに、HTMLが読めたらすぐ開く
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  const ready = () => setTimeout(go, reduce ? 0 : 500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
  setTimeout(go, 1500); // 念のための保険

  /* ---------- 3. スクロールでふわっと出す ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
  document.querySelectorAll('.js-reveal, .js-bar, .js-orbit, .js-box').forEach((el) => io.observe(el));

  /* ---------- 4. ヘッダー：下にスクロールで隠れる／今いる場所に印 ---------- */
  const header = document.querySelector('.header');
  const totop = document.querySelector('.totop');
  let lastY = 0;
  const navLinks = [...document.querySelectorAll('.header__list a')];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40); // ヘッダーは常に上に固定（隠れない）
    totop.classList.toggle('is-show', y > window.innerHeight * .6); // 少しスクロールしたらトップへ戻るボタンを出す
    lastY = y;

    const mid = window.innerHeight * 0.4;
    let current = null;
    sections.forEach((s) => { if (s.getBoundingClientRect().top < mid) current = s; });
    navLinks.forEach((a) => a.classList.toggle('is-current', current && a.getAttribute('href') === '#' + current.id));

    updateProcess();
  };

  /* メニュー（スマホ） */
  const menuBtn = document.querySelector('.header__menu');
  menuBtn.addEventListener('click', () => {
    const open = document.body.classList.toggle('is-menu-open');
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  });

  /* ---------- 5. Listen / Organize / Shape（gpcorp風）----------
     文章はふつうにスクロール。右の図は画面に残り、スクロール量 t（0=Listen 〜 2=Shape）に合わせて
     中心の円が動き・縮み・大きくなり、線が描かれ、ラベルが入れ替わります */
  const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => k * k * (3 - 2 * k);
  const CORE = [[300, 250, 80, 0, 30], [300, 250, 80, 0, 26], [300, 240, 112, 1, 40]]; // x, y, 半径, Shape色の割合, 文字サイズ

  const renderShape = (svg, t) => {
    const i = Math.min(Math.floor(t), 1), k = ease(t - i), frac = t - Math.floor(t);
    const c = CORE[i].map((v, n) => lerp(v, CORE[i + 1][n], k));
    const squeeze = 1 - .16 * Math.sin(Math.PI * (t >= 2 ? 0 : frac)); // 切り替わりの途中で一度きゅっと縮む

    /* 中心の円 */
    const core = svg.querySelector('.m-core');
    core.setAttribute('transform', `translate(${c[0]} ${c[1]})`);
    svg.querySelector('.m-core__a').setAttribute('r', c[2] * squeeze);
    const b = svg.querySelector('.m-core__b');
    b.setAttribute('r', c[2] * squeeze);
    b.style.opacity = c[3];
    svg.querySelectorAll('.m-core__t').forEach((tx) => {
      const n = Number(tx.dataset.t);
      tx.style.opacity = clamp01(1 - Math.abs(t - n) * 2.4);
      tx.style.fontSize = CORE[n][4] + 'px';
    });

    /* Listen の外周 → 中心へ縮んで消える */
    const ring = svg.querySelector('.m-ring');
    const rk = clamp01(t * 1.25);
    ring.setAttribute('r', lerp(158, 80, ease(rk)));
    ring.style.opacity = 1 - ease(rk);

    /* Shape の光 */
    const glow = svg.querySelector('.m-glow');
    const gk = ease(clamp01((t - 1.3) / .7));
    glow.style.opacity = gk;
    glow.setAttribute('r', lerp(90, 175, gk));

    /* 各ステップの線・ラベル：近いほど濃く、線は描かれる */
    svg.querySelectorAll('.d').forEach((g) => {
      const n = Number(g.dataset.d);
      const v = clamp01(1 - Math.abs(t - n) * 1.7);
      const e = ease(v);
      g.style.opacity = e;
      g.style.visibility = v > 0 ? 'visible' : 'hidden';
      const s = .88 + .12 * e;
      g.setAttribute('transform', `translate(300 250) scale(${s}) translate(-300 -250)`);
      g.querySelectorAll('.d-line').forEach((l) => { l.style.strokeDashoffset = 1 - e; });
      g.querySelectorAll('.d-dot').forEach((d) => { d.setAttribute('r', 5 * e); });
      g.querySelectorAll('.layer').forEach((l, m) => {
        l.style.transform = `translateY(${(1 - e) * -(30 + m * 12)}px)`;
      });
    });
  };

  const proc = document.querySelector('.process');
  const steps = [...proc.querySelectorAll('.step')];
  const bar = proc.querySelector('.process__bar');
  const figure = proc.querySelector('.diagram');
  let curStep = -1, target = 0, shown = 0, ticking = false;

  const setStep = (i) => {
    if (i === curStep) return;
    curStep = i;
    proc.dataset.step = i;
    steps.forEach((s, n) => s.classList.toggle('is-active', n === i));
  };

  /* 画面の真ん中が、どの文章の間にあるか → t */
  const calcT = () => {
    const mid = window.innerHeight / 2;
    const cs = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    if (mid <= cs[0]) return 0;
    for (let n = 0; n < cs.length - 1; n++) {
      if (mid <= cs[n + 1]) {
        const f = (mid - cs[n]) / (cs[n + 1] - cs[n]);
        return n + ease(clamp01((f - .2) / .6)); // 文章の真ん中あたりでは形が止まる
      }
    }
    return 2;
  };

  const loop = () => {
    shown += (target - shown) * (reduce ? 1 : .14);
    if (Math.abs(target - shown) < .0015) shown = target;
    renderShape(figure, shown);
    setStep(Math.round(shown));
    bar.style.setProperty('--bar', (shown / 2 * 2.51).toFixed(3));
    if (shown !== target) requestAnimationFrame(loop); else ticking = false;
  };

  function updateProcess() {
    if (isSP()) { updateSP(); return; }
    target = calcT();
    if (!ticking) { ticking = true; requestAnimationFrame(loop); }
  }

  /* 左のナビを押すと、その文章が画面の真ん中に来るまでスクロール */
  proc.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = steps[Number(btn.dataset.go)];
      const r = s.getBoundingClientRect();
      scrollToY(window.scrollY + r.top + r.height / 2 - window.innerHeight / 2);
    });
  });

  /* スマホ：図を各ステップの下にコピーして、そのステップの形で表示 */
  const buildSPFigures = () => {
    if (!isSP() || proc.querySelector('.step__figure')) return;
    steps.forEach((step, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'step__figure';
      const clone = figure.cloneNode(true);
      clone.querySelectorAll('[id]').forEach((el) => {
        const old = el.id; const neo = old + '-' + i;
        el.id = neo;
        clone.querySelectorAll('*').forEach((n) => {
          ['fill', 'marker-end'].forEach((attr) => {
            const v = n.getAttribute(attr);
            if (v && v.includes('#' + old + ')')) n.setAttribute(attr, v.replace('#' + old + ')', '#' + neo + ')'));
          });
        });
      });
      renderShape(clone, i);
      wrap.appendChild(clone);
      step.appendChild(wrap);
    });
    updateSP();
  };

  /* スマホ：図が画面に入ってくる量 p（0〜1）に合わせて動かす
     Organize・Shape はひとつ前の形から変形、Listen は外の輪と線が描かれる */
  function updateSP() {
    if (reduce) return;
    proc.querySelectorAll('.step__figure .diagram').forEach((svg, i) => {
      const r = svg.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = ease(clamp01((vh - r.top) / (vh * .55))); // 図の上が画面の下に来てから、画面の45%の位置で完成
      if (svg._p !== undefined && Math.abs(svg._p - p) < .002) return;
      svg._p = p;
      if (i === 0) {
        renderShape(svg, 0);
        const ring = svg.querySelector('.m-ring');
        ring.setAttribute('r', lerp(80, 158, p));
        ring.style.opacity = p;
        const s0 = .7 + .3 * p;
        svg.querySelector('.m-core').setAttribute('transform', `translate(300 250) scale(${s0})`);
        const g = svg.querySelector('.d[data-d="0"]');
        g.style.opacity = p;
        g.querySelectorAll('.d-line').forEach((l) => { l.style.strokeDashoffset = 1 - p; });
        g.querySelectorAll('.d-dot').forEach((d) => { d.setAttribute('r', 5 * p); });
      } else {
        renderShape(svg, i - (1 - p) * .95);
      }
    });
  }
  renderShape(figure, 0);

  /* ---------- 6. 実績の絞り込み ---------- */
  const filters = [...document.querySelectorAll('.filter')];
  const works = [...document.querySelectorAll('.work')];
  const current = document.querySelector('.js-current');
  const emptyMsg = document.querySelector('.works__empty');
  const labels = { web: 'web', motion: 'motion', graphic: 'graphic', all: 'all works' };

  const applyFilter = (key) => {
    let shown = 0;
    works.forEach((w) => {
      const hit = key === 'all' || w.dataset.category.split(' ').includes(key);
      w.classList.toggle('is-hidden', !hit);
      w.classList.remove('is-appear');
      if (hit) {
        void w.offsetWidth; // アニメーションをやり直すため
        w.style.setProperty('--d', (shown % 9) * 0.06 + 's');
        w.classList.add('is-appear');
        shown++;
      }
    });
    current.textContent = labels[key] || key;
    emptyMsg.hidden = shown > 0;
  };
  filters.forEach((btn) => {
    btn.addEventListener('click', () => {
      filters.forEach((b) => b.classList.toggle('is-active', b === btn));
      applyFilter(btn.dataset.filter);
    });
  });
  applyFilter('all'); // 最初は「すべての制作実績」を表示

  /* 画像がまだ無いとき（ファイルが見つからないとき）は「準備中」枠にする */
  document.querySelectorAll('.work__thumb img').forEach((img) => {
    const toEmpty = () => {
      const box = img.parentElement;
      const no = box.closest('.work');
      box.classList.add('is-empty');
      box.innerHTML = '<span>No.' + String(works.indexOf(no) + 1).padStart(2, '0') + '</span>';
    };
    img.addEventListener('error', toEmpty);
    if (img.complete && img.naturalWidth === 0) toEmpty();
  });

  /* ---------- 6.5 実績のポップアップ（data-popup の画像／data-video の動画を大きく表示） ---------- */
  const popup = document.getElementById('popup');
  const popImg = popup.querySelector('.popup__img');
  const popVideo = popup.querySelector('.popup__video');
  const popSite = popup.querySelector('.popup__site');
  let lastFocus = null;
  const openPopup = ({ src, video, alt, site }) => {
    lastFocus = document.activeElement;
    popSite.hidden = !site;
    if (site) popSite.href = site;
    popup.classList.toggle('is-video', !!video);
    if (video) {
      popImg.hidden = true;
      popVideo.hidden = false;
      popVideo.src = video;
      popVideo.play().catch(() => {});
    } else {
      popVideo.hidden = true;
      popImg.hidden = false;
      popImg.classList.remove('is-tall');
      popImg.style.width = '';
      popImg.onload = () => {
        const tall = popImg.naturalHeight > popImg.naturalWidth * 1.4;
        popImg.classList.toggle('is-tall', tall);
        // 縦長の画像は、元の大きさ（520〜900px）で表示してスクロールで読む
        if (tall) popImg.style.width = Math.min(Math.max(popImg.naturalWidth, 520), 900) + 'px';
      };
      popImg.src = src;
      popImg.alt = alt || '';
    }
    popup.hidden = false;
    popup.querySelector('.popup__body').scrollTop = 0;
    document.body.classList.add('is-popup-open');
    if (lenis) lenis.stop();
    popup.querySelector('.popup__close').focus();
  };
  const closePopup = () => {
    popVideo.pause();
    popVideo.removeAttribute('src');
    popVideo.load();
    popup.hidden = true;
    document.body.classList.remove('is-popup-open');
    if (lenis) lenis.start();
    if (lastFocus) lastFocus.focus();
  };
  document.querySelectorAll('.work__link[data-popup], .work__link[data-video]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const title = a.querySelector('.work__title');
      openPopup({ src: a.dataset.popup, video: a.dataset.video, site: a.dataset.site, alt: title ? title.textContent : '' });
    });
  });
  popup.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closePopup));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !popup.hidden) closePopup(); });

  /* ---------- 7. お問い合わせ（Web3Forms に送る。ページは移動しない） ---------- */
  const form = document.querySelector('.form');
  const formMsg = form.querySelector('.form__msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = form.querySelector('[name="access_key"]').value;
    if (!key || key.includes('アクセスキー')) {
      formMsg.textContent = '送信先がまだ設定されていません（index.html のアクセスキーを入れてください）。';
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    formMsg.textContent = '送信しています…';
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
      const data = await res.json();
      if (data.success) {
        form.reset();
        formMsg.textContent = 'ありがとうございます。内容を受け付けました。確認のうえ、ご連絡いたします。';
      } else {
        formMsg.textContent = '送信できませんでした。時間をおいて、もう一度お試しください。';
      }
    } catch (err) {
      formMsg.textContent = '送信できませんでした。通信環境をご確認のうえ、もう一度お試しください。';
    }
    btn.disabled = false;
  });

  /* ---------- 起動 ---------- */
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { buildSPFigures(); updateProcess(); });
  setStep(0);
  buildSPFigures();
  onScroll();
})();
