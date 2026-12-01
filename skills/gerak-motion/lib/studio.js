/**
 * Gerak Motion Studio Runtime (studio.js)
 * Deterministic frame-accurate motion graphics runtime for HTML5 + SVG + Canvas.
 * Supports BOTH interactive browser preview (with Play/Pause + Audio + Scrubber)
 * AND headless frame-by-frame MP4 capture via window.__GERAK_SEEK__(t).
 */
(function () {
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a)));

  const ease = {
    linear: (t) => clamp(t),
    outCubic: (t) => 1 - Math.pow(1 - clamp(t), 3),
    inCubic: (t) => Math.pow(clamp(t), 3),
    inOutCubic: (t) => {
      const x = clamp(t);
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    },
    outExpo: (t) => {
      const x = clamp(t);
      return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    },
    outQuart: (t) => 1 - Math.pow(1 - clamp(t), 4),
    outBack: (t, s = 1.55) => {
      const x = clamp(t) - 1;
      return 1 + (s + 1) * x * x * x + s * x * x;
    },
    spring: (t, damping = 6.2, freq = 10.5) => {
      const x = clamp(t);
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      return 1 - Math.exp(-damping * x) * Math.cos(freq * x);
    },
  };

  /** Segment progress [0..1] for an event starting at `start` sec with length `dur` sec. */
  function seg(t, start, dur = 0.6, fn = ease.outExpo) {
    return fn(invLerp(start, start + dur, t));
  }

  /** Smooth fade-in then fade-out envelope for a scene or element. */
  function windowEnv(t, start, end, fadeIn = 0.4, fadeOut = 0.35) {
    if (t < start || t > end) return 0;
    const a = fadeIn > 0 ? ease.outCubic(invLerp(start, start + fadeIn, t)) : 1;
    const b = fadeOut > 0 ? ease.outCubic(invLerp(end, end - fadeOut, t)) : 1;
    return Math.min(a, b);
  }

  /** Deterministic seeded PRNG (mulberry32). */
  function makeRng(seed = 42) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Injects 4 deterministic SVG hand-drawn boil filters (#boil-0..3) into the document. */
  function ensureBoilFilters(scale = 2.2) {
    if (document.getElementById('gerak-boil-defs')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.id = 'gerak-boil-defs';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.style.pointerEvents = 'none';
    const defs = document.createElementNS(ns, 'defs');
    for (let i = 0; i < 4; i++) {
      const f = document.createElementNS(ns, 'filter');
      f.id = `boil-${i}`;
      f.setAttribute('x', '-8%');
      f.setAttribute('y', '-8%');
      f.setAttribute('width', '116%');
      f.setAttribute('height', '116%');
      const turb = document.createElementNS(ns, 'feTurbulence');
      turb.setAttribute('type', 'fractalNoise');
      turb.setAttribute('baseFrequency', '0.022');
      turb.setAttribute('numOctaves', '2');
      turb.setAttribute('seed', String(i * 19 + 7));
      turb.setAttribute('result', 'noise');
      const disp = document.createElementNS(ns, 'feDisplacementMap');
      disp.setAttribute('in', 'SourceGraphic');
      disp.setAttribute('in2', 'noise');
      disp.setAttribute('scale', String(scale));
      disp.setAttribute('xChannelSelector', 'R');
      disp.setAttribute('yChannelSelector', 'G');
      f.appendChild(turb);
      f.appendChild(disp);
      defs.appendChild(f);
    }
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  /** Apply deterministic 6 fps hand-drawn line boil to all `.boil` elements. */
  function updateBoil(t, fps = 6) {
    const idx = Math.floor(Math.max(0, t) * fps) % 4;
    const filterVal = `url(#boil-${idx})`;
    document.querySelectorAll('.boil').forEach((el) => {
      el.style.filter = filterVal;
    });
  }

  /** Draw an SVG path/circle/line progressively using pathLength="1" or real length. */
  function drawPath(el, progress) {
    if (!el) return;
    const p = clamp(progress);
    let len = Number(el.dataset.gerakLen);
    if (!len) {
      len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 1000;
      el.dataset.gerakLen = String(len);
    }
    el.style.strokeDasharray = String(len);
    el.style.strokeDashoffset = String(len * (1 - p));
    el.style.opacity = p <= 0.001 ? '0' : '1';
  }

  /** Seamless horizontal parallax strip translation. */
  function scrollStrip(el, speedPxPerSec, t, loopWidth) {
    if (!el) return;
    const x = -(((t * speedPxPerSec) % loopWidth) + loopWidth) % loopWidth;
    el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  }

  /**
   * 2-Tone Active-Word Kinetic Captions (explainer style).
   * Groups words into punchy 2-3 word beats so captions NEVER clutter the frame.
   */
  function buildCaptionCues(words, maxWords = 3) {
    if (!Array.isArray(words) || words.length === 0) return [];
    const cues = [];
    let bucket = [];
    const flush = () => {
      if (!bucket.length) return;
      cues.push({
        start: bucket[0].start,
        end: bucket[bucket.length - 1].end,
        words: bucket,
      });
      bucket = [];
    };
    for (const w of words) {
      const prev = bucket[bucket.length - 1];
      const gap = prev ? w.start - prev.end : 0;
      const endsSentence = prev ? /[.!?]$/.test(prev.word) : false;
      const endsClause = prev && bucket.length >= 2 ? /[,;:]$/.test(prev.word) : false;
      const totalChars = bucket.reduce((a, b) => a + b.word.length + 1, 0) + w.word.length;
      if (bucket.length >= maxWords || totalChars > 24 || (bucket.length > 0 && (gap > 0.42 || endsSentence || endsClause))) {
        flush();
      }
      bucket.push(w);
    }
    flush();
    return cues;
  }

  function renderCaptions(container, cues, t) {
    if (!container) return;
    const cue = cues.find((c) => t >= c.start - 0.04 && t <= c.end + 0.14);
    if (!cue) {
      container.innerHTML = '';
      container.style.opacity = '0';
      return;
    }
    const pop = ease.outBack(invLerp(cue.start - 0.04, cue.start + 0.14, t), 1.3);
    const fadeOut = t > cue.end ? 1 - invLerp(cue.end, cue.end + 0.14, t) : 1;
    container.style.opacity = String(clamp(pop * fadeOut));
    container.style.transform = `translateY(${((1 - clamp(pop)) * 10).toFixed(1)}px) scale(${(0.95 + 0.05 * clamp(pop)).toFixed(4)})`;

    let html = '';
    for (const w of cue.words) {
      const active = t >= w.start - 0.03 && t <= w.end + 0.05;
      const spoken = t > w.end + 0.05;
      const cls = active ? 'cap-word is-active' : spoken ? 'cap-word is-spoken' : 'cap-word is-upcoming';
      html += `<span class="${cls}">${w.word.replace(/</g, '&lt;')}</span> `;
    }
    if (container.dataset.lastHtml !== html) {
      container.innerHTML = html;
      container.dataset.lastHtml = html;
    }
  }

  /**
   * Main bootstrapper called by each generated video HTML:
   *   GerakStudio.init({ duration, fps, width, height, timings, boilScale, onFrame })
   */
  // Prepended to <head> so the page's own CSS overrides any of it.
  // Caption rows are usually flex containers, which drop the literal spaces between word spans,
  // so each word keeps a small margin. The rest is a readable lower-third fallback for pages that
  // forget to style #gerak-captions, which otherwise render as tiny black text in the top-left.
  function ensureBaseStyles() {
    if (document.getElementById('gerak-base-styles')) return;
    const style = document.createElement('style');
    style.id = 'gerak-base-styles';
    style.textContent = [
      '#gerak-captions{position:absolute;left:6%;right:6%;bottom:12%;z-index:50;pointer-events:none;',
      'text-align:center;font-size:5.4vmin;font-weight:800;line-height:1.15;color:#fff;',
      'text-shadow:0 0.06em 0.18em rgba(0,0,0,.65),0 0 0.04em rgba(0,0,0,.9)}',
      '#gerak-captions .cap-word{margin-inline:0.12em;display:inline-block}',
      '#gerak-captions .cap-word.is-active{color:#ffd23f}',
    ].join('');
    document.head.prepend(style);
  }

  function init(config) {
    ensureBaseStyles();
    const duration = Number(config.duration || 16);
    const fps = Number(config.fps || 30);
    const boilScale = config.boilScale ?? 2.0;
    const cues = buildCaptionCues(config.words || [], config.maxCaptionWords || 3);
    const captionEl = document.getElementById('gerak-captions');
    const isCapture = new URLSearchParams(location.search).get('capture') === '1';

    ensureBoilFilters(boilScale);

    function seek(t) {
      const clamped = clamp(t, 0, duration);
      updateBoil(clamped, 6);
      if (typeof config.onFrame === 'function') {
        config.onFrame(clamped, { duration, fps, progress: duration > 0 ? clamped / duration : 0 });
      }
      renderCaptions(captionEl, cues, clamped);
    }

    window.__GERAK_META__ = { duration, fps, width: config.width, height: config.height };
    window.__GERAK_SEEK__ = seek;
    window.__GERAK_READY__ = document.fonts ? document.fonts.ready.then(() => { seek(0); return true; }) : Promise.resolve(true);

    seek(0);

    // Interactive browser preview HUD (hidden automatically in ?capture=1 headless export)
    if (!isCapture) {
      mountPreviewControls({ duration, seek, audioSrc: config.audioSrc });
    }
  }

  function mountPreviewControls({ duration, seek, audioSrc }) {
    const bar = document.createElement('div');
    bar.id = 'gerak-preview-hud';
    bar.style.cssText =
      'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:12px;padding:8px 14px;border-radius:999px;background:rgba(10,14,26,0.82);backdrop-filter:blur(10px);color:#F8FAFC;font:600 13px/1 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.14);';
    bar.innerHTML =
      '<button id="gk-play" style="all:unset;cursor:pointer;padding:6px 12px;border-radius:999px;background:#FCD966;color:#0F172A;font-weight:800;">▶ Play</button>' +
      `<input id="gk-scrub" type="range" min="0" max="${duration.toFixed(3)}" step="0.033" value="0" style="width:220px;accent-color:#FCD966;cursor:pointer;" />` +
      `<span id="gk-time" style="font-variant-numeric:tabular-nums;min-width:78px;text-align:right;">0.0 / ${duration.toFixed(1)}s</span>`;
    document.body.appendChild(bar);

    const playBtn = bar.querySelector('#gk-play');
    const scrub = bar.querySelector('#gk-scrub');
    const timeEl = bar.querySelector('#gk-time');
    const audio = audioSrc ? new Audio(audioSrc) : null;
    let playing = false;
    let curT = 0;
    let startWall = 0;
    let raf = 0;

    function updateHud(t) {
      scrub.value = String(t);
      timeEl.textContent = `${t.toFixed(1)} / ${duration.toFixed(1)}s`;
    }

    function tick(now) {
      if (!playing) return;
      curT = audio && !audio.paused && Number.isFinite(audio.currentTime) ? audio.currentTime : (now - startWall) / 1000;
      if (curT >= duration) {
        curT = duration;
        playing = false;
        playBtn.textContent = '▶ Replay';
        if (audio) audio.pause();
        seek(curT);
        updateHud(curT);
        return;
      }
      seek(curT);
      updateHud(curT);
      raf = requestAnimationFrame(tick);
    }

    playBtn.addEventListener('click', () => {
      if (playing) {
        playing = false;
        cancelAnimationFrame(raf);
        if (audio) audio.pause();
        playBtn.textContent = '▶ Play';
      } else {
        if (curT >= duration - 0.05) curT = 0;
        playing = true;
        startWall = performance.now() - curT * 1000;
        if (audio) {
          audio.currentTime = curT;
          audio.play().catch(() => {});
        }
        playBtn.textContent = '⏸ Pause';
        raf = requestAnimationFrame(tick);
      }
    });

    scrub.addEventListener('input', () => {
      curT = Number(scrub.value);
      if (audio) audio.currentTime = curT;
      if (playing) startWall = performance.now() - curT * 1000;
      seek(curT);
      updateHud(curT);
    });
  }

  /**
   * True 30-degree Isometric 3D Canvas Toolkit (`GerakStudio.iso`)
   * Deterministic painter-sorted 3D isometric projection for buildings, servers,
   * exploded machines, cities, and architectural cutaways.
   */
  const ISO_COS = Math.cos(Math.PI / 6); // 0.8660254
  const ISO_SIN = 0.5;

  const iso = {
    /** Project 3D world coords (x right-down, y left-down, z up) to 2D canvas (sx, sy). */
    project(x, y, z, ox = 540, oy = 960, scale = 1) {
      return {
        x: ox + (x - y) * ISO_COS * scale,
        y: oy + (x + y) * ISO_SIN * scale - z * scale,
      };
    },

    /** Draw a crisp isometric blueprint floor grid on Canvas 2D. */
    drawGrid(ctx, { cols = 8, rows = 8, tile = 54, ox = 540, oy = 1120, color = 'rgba(92, 225, 230, 0.14)', lineWidth = 1.4 } = {}) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      const halfC = (cols * tile) / 2;
      const halfR = (rows * tile) / 2;
      for (let i = 0; i <= cols; i++) {
        const x = -halfC + i * tile;
        const a = iso.project(x, -halfR, 0, ox, oy);
        const b = iso.project(x, halfR, 0, ox, oy);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let j = 0; j <= rows; j++) {
        const y = -halfR + j * tile;
        const a = iso.project(-halfC, y, 0, ox, oy);
        const b = iso.project(halfC, y, 0, ox, oy);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    },

    /** Draw a 3-face directionally-lit 3D isometric box with optional soft shadow & rim highlight. */
    drawBox(ctx, opts) {
      const {
        x = 0,
        y = 0,
        z = 0,
        w = 80,
        d = 80,
        h = 80,
        ox = 540,
        oy = 960,
        scale = 1,
        top = '#E2E8F0',
        left = '#94A3B8',
        right = '#475569',
        stroke = 'rgba(255,255,255,0.22)',
        shadow = false,
      } = opts;
      const P = (px, py, pz) => iso.project(px, py, pz, ox, oy, scale);

      ctx.save();
      if (shadow && z >= 0) {
        const s0 = P(x + 8, y + 8, 0);
        const s1 = P(x + w + 8, y + 8, 0);
        const s2 = P(x + w + 8, y + d + 8, 0);
        const s3 = P(x + 8, y + d + 8, 0);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.lineTo(s3.x, s3.y);
        ctx.closePath();
        ctx.fill();
      }

      const b0 = P(x, y, z);
      const b1 = P(x + w, y, z);
      const b2 = P(x + w, y + d, z);
      const b3 = P(x, y + d, z);
      const t0 = P(x, y, z + h);
      const t1 = P(x + w, y, z + h);
      const t2 = P(x + w, y + d, z + h);
      const t3 = P(x, y + d, z + h);

      // Left face (y + d front-left)
      ctx.beginPath();
      ctx.moveTo(b3.x, b3.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t3.x, t3.y);
      ctx.closePath();
      ctx.fillStyle = left;
      ctx.fill();

      // Right face (x + w front-right)
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.closePath();
      ctx.fillStyle = right;
      ctx.fill();

      // Top face
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t3.x, t3.y);
      ctx.closePath();
      ctx.fillStyle = top;
      ctx.fill();

      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Crisp specular ridge on front vertical edge
        ctx.beginPath();
        ctx.moveTo(t2.x, t2.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.stroke();
      }
      ctx.restore();
    },

    /** Draw a smooth metallic 3D isometric vertical cylinder (tank, tower, rotor, server core). */
    drawCylinder(ctx, opts) {
      const {
        x = 0,
        y = 0,
        z = 0,
        r = 42,
        h = 90,
        ox = 540,
        oy = 960,
        scale = 1,
        top = '#E2E8F0',
        sideLight = '#94A3B8',
        sideDark = '#334155',
        stroke = 'rgba(255,255,255,0.28)',
      } = opts;
      const bot = iso.project(x, y, z, ox, oy, scale);
      const topC = iso.project(x, y, z + h, ox, oy, scale);
      const rx = r * ISO_COS * scale;
      const ry = r * ISO_SIN * scale;

      ctx.save();
      const grad = ctx.createLinearGradient(bot.x - rx, bot.y, bot.x + rx, bot.y);
      grad.addColorStop(0, sideDark);
      grad.addColorStop(0.32, sideLight);
      grad.addColorStop(0.62, sideDark);
      grad.addColorStop(1, '#0F172A');

      // Cylinder body
      ctx.beginPath();
      ctx.ellipse(bot.x, bot.y, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(topC.x - rx, topC.y);
      ctx.ellipse(topC.x, topC.y, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Top cap ellipse
      ctx.beginPath();
      ctx.ellipse(topC.x, topC.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = top;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    },

    /** Draw an animated glowing energy/data pulse traveling between two 3D isometric points. */
    drawFlow(ctx, { from, to, t, speed = 0.65, count = 3, color = '#5CE1E6', ox = 540, oy = 960, scale = 1, width = 4 } = {}) {
      const a = iso.project(from[0], from[1], from[2] || 0, ox, oy, scale);
      const b = iso.project(to[0], to[1], to[2] || 0, ox, oy, scale);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = width * 0.75;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < count; i++) {
        const p = ((t * speed) + i / count) % 1;
        const px = lerp(a.x, b.x, p);
        const py = lerp(a.y, b.y, p);
        ctx.globalAlpha = Math.sin(p * Math.PI);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, width * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    /** Painter's algorithm sort key for isometric objects: back-to-front rendering. */
    sortPainter(items) {
      return [...items].sort((a, b) => (a.x + a.y + (a.z || 0) * 0.01) - (b.x + b.y + (b.z || 0) * 0.01));
    },
  };

  window.GerakStudio = {
    clamp,
    lerp,
    invLerp,
    ease,
    seg,
    windowEnv,
    makeRng,
    drawPath,
    scrollStrip,
    buildCaptionCues,
    iso,
    init,
  };
})();
