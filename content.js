// Barra única flutuante, fora da árvore do Instagram (Shadow DOM preso ao <html>).
// Ela se posiciona a cada quadro sobre o vídeo-alvo (ver pickTarget em core.js).

(function () {
  if (window.__igvcLoaded) return;
  window.__igvcLoaded = true;

  const { SPEEDS, formatTime, nextSpeed, ratioFromX, pickTarget, barLift, inBottomBand, clipRect } = IGVC;

  const MIN_W = 160;          // ignora miniaturas
  const MIN_H = 120;
  const HIDE_DELAY = 1500;    // ms até recolher depois que o mouse sai
  const HOLD_MS = 500;        // segurar o botão de velocidade = alternar
  const STORY_LIFT = { margin: 12, fallback: 64 };  // Stories: barra acima da caixa de responder
  const STORY_BAND = 40;      // Stories: faixa na base que abre a barra (fechada, só a linha fina)

  const ICON_PLAY  = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';

  const speedLabel = (s) => `${s}x`;

  // ── Montagem ──────────────────────────────────────────────────────────────

  const host = document.createElement('div');
  host.id = 'igvc-host';
  host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `
    <style>${IGVC_CSS}</style>
    <div class="wrap off">
      <div class="thin"><div class="thin-fill"></div></div>
      <div class="bar">
        <div class="track" title="">
          <div class="rail"><div class="fill"></div></div>
          <div class="knob"></div>
        </div>
        <div class="row">
          <button class="play" aria-label="Reproduzir">${ICON_PLAY}</button>
          <span class="time">0:00 / --:--</span>
          <div class="speed-box">
            <button class="speed" aria-label="Velocidade" title="Clique: escolher · Clique direito ou segurar: alternar">1x</button>
            <div class="menu" role="menu">
              ${SPEEDS.map((s) => `<button data-speed="${s}" role="menuitemradio">${speedLabel(s)}</button>`).join('')}
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const wrap = $('.wrap');
  const thinFill = $('.thin-fill');
  const bar = $('.bar');
  const track = $('.track');
  const fill = $('.fill');
  const knob = $('.knob');
  const playBtn = $('.play');
  const timeEl = $('.time');
  const speedBtn = $('.speed');
  const menu = $('.menu');
  const menuItems = [...root.querySelectorAll('.menu button')];

  document.documentElement.appendChild(host);

  // Nada que acontece na barra deve chegar ao Instagram.
  for (const type of ['click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'contextmenu', 'wheel']) {
    root.addEventListener(type, (e) => e.stopPropagation());
  }

  // ── Estado ────────────────────────────────────────────────────────────────

  let video = null;           // vídeo-alvo atual
  let pointer = null;         // {x, y} ou null
  let lastHover = 0;          // última vez que o mouse esteve sobre o alvo
  let dragging = false;
  let dragRatio = 0;
  let menuOpen = false;
  let holdTimer = null;
  let heldFired = false;
  let last = {};              // último estilo aplicado (evita escrever no DOM à toa)

  // ── Entrada ───────────────────────────────────────────────────────────────

  window.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });
  document.documentElement.addEventListener('mouseleave', () => { pointer = null; });
  window.addEventListener('blur', () => { pointer = null; });

  // Clique fora da barra fecha o menu.
  window.addEventListener('pointerdown', (e) => {
    if (menuOpen && !e.composedPath().includes(host)) setMenu(false);
  }, true);

  // ── Trilha (clicar pula, arrastar move) ───────────────────────────────────

  function canSeek() {
    return video && Number.isFinite(video.duration) && video.duration > 0;
  }

  function seekTo(ratio) {
    dragRatio = ratio;
    video.currentTime = ratio * video.duration;
  }

  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canSeek()) return;
    e.preventDefault();
    dragging = true;
    track.classList.add('drag');
    track.setPointerCapture(e.pointerId);
    seekTo(ratioFromX(e.clientX, track.getBoundingClientRect()));
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging && canSeek()) seekTo(ratioFromX(e.clientX, track.getBoundingClientRect()));
  });
  const endDrag = () => { dragging = false; track.classList.remove('drag'); };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  // ── Play / pause ──────────────────────────────────────────────────────────

  playBtn.addEventListener('click', () => {
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });

  // ── Velocidade: clique abre lista; clique direito ou segurar alterna ──────

  function setMenu(open) {
    menuOpen = open;
    menu.classList.toggle('show', open);
  }

  function setSpeed(s) {
    if (video) video.playbackRate = s;
  }

  speedBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    heldFired = false;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      heldFired = true;
      setMenu(false);
      if (video) setSpeed(nextSpeed(video.playbackRate));
    }, HOLD_MS);
  });
  const cancelHold = () => clearTimeout(holdTimer);
  speedBtn.addEventListener('pointerup', cancelHold);
  speedBtn.addEventListener('pointerleave', cancelHold);

  speedBtn.addEventListener('click', () => {
    if (heldFired) { heldFired = false; return; }
    setMenu(!menuOpen);
  });

  speedBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    setMenu(false);
    if (video) setSpeed(nextSpeed(video.playbackRate));
  });

  for (const item of menuItems) {
    item.addEventListener('click', () => {
      setSpeed(Number(item.dataset.speed));
      setMenu(false);
    });
  }

  // ── Loop de quadro ────────────────────────────────────────────────────────

  // Ancestrais que cortam o conteúdo (overflow ≠ visible). Guardados por 1 s por vídeo,
  // para não chamar getComputedStyle na árvore inteira a cada quadro.
  const clipCache = new WeakMap();
  function clippers(v, now) {
    const hit = clipCache.get(v);
    if (hit && now - hit.at < 1000) return hit.list;
    const list = [];
    for (let el = v.parentElement; el && el !== document.documentElement; el = el.parentElement) {
      const cs = getComputedStyle(el);
      const x = cs.overflowX !== 'visible';
      const y = cs.overflowY !== 'visible';
      if (x || y) list.push({ el, x, y });
    }
    clipCache.set(v, { at: now, list });
    return list;
  }

  // Retângulo visível do vídeo (recortado pelo carrossel etc.).
  function visibleRect(v, now) {
    const clips = clippers(v, now).map((c) => ({ x: c.x, y: c.y, rect: c.el.getBoundingClientRect() }));
    return clipRect(v.getBoundingClientRect(), clips);
  }

  function candidates(now) {
    const out = [];
    for (const v of document.querySelectorAll('video')) {
      const rect = visibleRect(v, now);
      if (rect.width < MIN_W || rect.height < MIN_H) continue;
      out.push({ el: v, rect, playing: !v.paused && !v.ended, inDialog: !!v.closest('[role="dialog"]') });
    }
    // Post aberto em janela (modal): os vídeos do feed continuam atrás dela e não podem ser o alvo.
    return out.some((c) => c.inDialog) ? out.filter((c) => c.inDialog) : out;
  }

  const isStories = () => location.pathname.startsWith('/stories/');

  // Campos de texto dos Stories (caixa de responder). Usa o <form> em volta quando existe,
  // porque a borda da caixa é maior que o campo em si.
  function storyFields() {
    const out = [];
    for (const el of document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]')) {
      const rect = (el.closest('form') || el).getBoundingClientRect();
      if (rect.width && rect.height) out.push(rect);
    }
    return out;
  }

  function write(key, value, apply) {
    if (last[key] !== value) { last[key] = value; apply(value); }
  }

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now();
    const vp = { width: window.innerWidth, height: window.innerHeight };

    // Alvo fica travado enquanto o usuário mexe na barra.
    const locked = video && video.isConnected && (dragging || menuOpen);
    if (!locked) {
      const picked = pickTarget(candidates(now), pointer, vp);
      const next = picked ? picked.el : null;
      if (next !== video) {
        video = next;
        lastHover = 0;
        setMenu(false);
        write('open', false, (v) => wrap.classList.toggle('open', v));   // vídeo novo vem fechado
      }
    }

    if (!video || !video.isConnected) {
      video = null;
      write('off', true, (v) => wrap.classList.toggle('off', v));
      return;
    }
    write('off', false, (v) => wrap.classList.toggle('off', v));

    // Posição: retângulo do vídeo recortado pela janela (a barra fica sempre na base visível).
    // Nos Stories a base sobe para não cobrir a caixa de responder.
    const r = visibleRect(video, now);
    const top = Math.max(r.top, 0);
    const lift = isStories() ? barLift(r, storyFields(), vp.height, STORY_LIFT) : 0;
    const bottom = Math.max(top, Math.min(r.bottom, vp.height) - lift);
    write('box', `${r.left}|${top}|${r.width}|${bottom - top}`, () => {
      wrap.style.left = `${r.left}px`;
      wrap.style.top = `${top}px`;
      wrap.style.width = `${r.width}px`;
      wrap.style.height = `${Math.max(0, bottom - top)}px`;
    });

    // Feed/Reels: abre com o mouse em qualquer parte do vídeo.
    // Stories: só na faixa da base (a barra inteira, quando já está aberta) — assim, ao passar
    // para o próximo Stories com o mouse no meio da tela, ela continua fechada.
    // Fecha HIDE_DELAY depois que o mouse sai.
    const box = { left: r.left, right: r.right, bottom };
    const hovering = isStories()
      ? inBottomBand(pointer, box, last.open ? Math.max(STORY_BAND, bar.offsetHeight) : STORY_BAND)
      : pointer && pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
    if (hovering) lastHover = now;
    const open = dragging || menuOpen || (lastHover && now - lastHover < HIDE_DELAY);
    write('open', !!open, (v) => wrap.classList.toggle('open', v));

    // Tempo e progresso.
    const dur = video.duration;
    const seekable = Number.isFinite(dur) && dur > 0;
    const ratio = dragging ? dragRatio : seekable ? video.currentTime / dur : 0;
    const pct = `${(Math.min(1, Math.max(0, ratio)) * 100).toFixed(2)}%`;
    write('pct', pct, (p) => { fill.style.width = p; knob.style.left = p; thinFill.style.width = p; });
    write('seekable', seekable, (v) => track.classList.toggle('disabled', !v));
    const cur = seekable ? ratio * dur : video.currentTime;
    write('time', `${formatTime(cur)} / ${formatTime(dur)}`, (t) => { timeEl.textContent = t; });

    write('paused', video.paused, (p) => {
      playBtn.innerHTML = p ? ICON_PLAY : ICON_PAUSE;
      playBtn.setAttribute('aria-label', p ? 'Reproduzir' : 'Pausar');
    });

    const rate = video.playbackRate;
    write('rate', rate, (s) => {
      speedBtn.textContent = speedLabel(s);
      for (const item of menuItems) item.classList.toggle('active', Number(item.dataset.speed) === s);
    });
  }

  requestAnimationFrame(frame);
})();
