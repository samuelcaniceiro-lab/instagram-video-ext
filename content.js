// Barra única flutuante, fora da árvore do Instagram (Shadow DOM preso ao <html>).
// Ela se posiciona a cada quadro sobre o vídeo-alvo (ver pickTarget em core.js).

(function () {
  if (window.__igvcLoaded) return;
  window.__igvcLoaded = true;

  const { SPEEDS, formatTime, nextSpeed, ratioFromX, pickTarget, barLift, inBottomBand, clipRect, segmentAt, currentSegment } = IGVC;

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
    </div>
    <div class="segs off"><div class="seg-hl"></div><div class="seg-tip"></div></div>`;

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
  const segsEl = $('.segs');
  const segHl = $('.seg-hl');
  const segTip = $('.seg-tip');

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

  // ── Stories: clicar numa barrinha do topo pula para aquele story ───────────
  // O Instagram não deixa pular direto, então a extensão aperta "avançar"/"voltar"
  // quantas vezes for preciso, esperando cada troca antes da próxima.

  const SEG_SCAN_MS = 400;    // de quanto em quanto tempo procurar a fileira de barrinhas
  const SEG_PAD_TOP = 8;      // área de clique acima/abaixo das barrinhas (são finíssimas)
  const SEG_PAD_BOTTOM = 6;
  const STEP_WAIT_MS = 2500;  // espera máxima pela troca de story a cada passo
  const NEXT_LABELS = ['avançar', 'próximo', 'proximo', 'seguinte', 'next'];
  const PREV_LABELS = ['voltar', 'anterior', 'previous', 'back'];

  let segRow = null;          // elemento da fileira atual
  let segScanAt = 0;
  let jumpTarget = -1;        // story pedido (-1 = nenhum)
  let jumping = false;

  // Uma fileira de barrinhas: ≥ 2 filhos finos (1–6 px), na mesma altura, lado a lado,
  // de larguras parecidas. Entre várias (prévias dos lados), fica a mais larga.
  function isSegRow(el) {
    const kids = el.children;
    if (kids.length < 2) return null;
    const rects = [];
    for (const k of kids) {
      const r = k.getBoundingClientRect();
      if (r.height < 1 || r.height > 6 || r.width < 2) return null;
      rects.push(r);
    }
    for (let i = 1; i < rects.length; i++) {
      if (Math.abs(rects[i].top - rects[0].top) > 1.5) return null;
      if (rects[i].left < rects[i - 1].right - 1) return null;
      if (Math.abs(rects[i].width - rects[0].width) > 3) return null;
    }
    const first = rects[0];
    const lastR = rects[rects.length - 1];
    if (first.top < 0 || first.top > window.innerHeight / 3) return null;
    return { width: lastR.right - first.left };
  }

  function findSegRow() {
    let best = null;
    let bestW = 0;
    for (const el of document.querySelectorAll('div')) {
      if (el.childElementCount < 2 || el.firstElementChild.tagName !== 'DIV') continue;
      const h = el.firstElementChild.offsetHeight;
      if (h < 1 || h > 6) continue;
      const hit = isSegRow(el);
      if (hit && hit.width > bestW) { best = el; bestW = hit.width; }
    }
    return best;
  }

  // Opacidade da cor de fundo (0 = transparente). "rgb(…)" → 1, "rgba(…, a)" → a.
  function bgAlpha(el) {
    const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (!m || m.length < 3) return 0;
    return m.length >= 4 ? Number(m[3]) : 1;
  }

  // Lê a fileira: retângulo de cada barrinha e quanto ela está preenchida.
  function readSegs(row) {
    if (!row || !row.isConnected) return null;
    const segs = [];
    const fills = [];
    const solid = [];
    let withFill = 0;
    for (const k of row.children) {
      const r = k.getBoundingClientRect();
      segs.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
      // Já vistos: no Instagram a própria barrinha fica sólida (sem preenchimento dentro);
      // as outras são translúcidas, e a atual tem um bloco branco que desliza por dentro.
      const isSolid = bgAlpha(k) >= 0.9;
      solid.push(isSolid);
      if (k.firstElementChild) withFill++;
      let f = isSolid ? 1 : 0;
      for (const d of k.querySelectorAll('*')) {
        const dr = d.getBoundingClientRect();
        // Recortado pela barrinha: o preenchimento pode ser feito deslizando um bloco cheio.
        const w = Math.min(dr.right, r.right) - Math.max(dr.left, r.left);
        if (dr.height > 0 && r.width > 0 && w > 0) f = Math.max(f, w / r.width);
      }
      fills.push(f);
    }
    // Jeito do Instagram (só a atual tem preenchimento dentro): a atual é a primeira
    // translúcida, mesmo já cheia no fim do story. Outro jeito: pelo preenchimento.
    if (withFill <= 1) {
      const i = solid.indexOf(false);
      return { segs, current: i === -1 ? segs.length - 1 : i };
    }
    return { segs, current: currentSegment(fills) };
  }

  function currentSegRow(now) {
    if (!isStories()) return null;
    if (now - segScanAt > SEG_SCAN_MS || (segRow && !segRow.isConnected)) {
      segScanAt = now;
      segRow = findSegRow();
    }
    return segRow;
  }

  // Botão de avançar (dir = 1) ou voltar (-1) do story aberto: o de rótulo certo mais perto
  // da fileira, do lado certo dela.
  function navButton(dir, segs) {
    const labels = dir > 0 ? NEXT_LABELS : PREV_LABELS;
    const left = segs[0].left;
    const right = segs[segs.length - 1].right;
    const y = segs[0].top;
    let best = null;
    let bestD = Infinity;
    for (const el of document.querySelectorAll('[aria-label]')) {
      const label = el.getAttribute('aria-label').trim().toLowerCase();
      if (!labels.includes(label)) continue;
      const btn = el.closest('button, [role="button"]') || el;
      const r = btn.getBoundingClientRect();
      if (!r.width || !r.height || r.top < y) continue;
      const cx = r.left + r.width / 2;
      if (dir > 0 ? cx < right - 40 : cx > left + 40) continue;
      const d = Math.abs(dir > 0 ? cx - right : cx - left);
      if (d < bestD) { best = btn; bestD = d; }
    }
    return best;
  }

  function step(dir, segs) {
    const btn = navButton(dir, segs);
    if (btn) { btn.click(); return; }
    // Sem botão: as setas do teclado também trocam o story.
    const key = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
    const init = { key, code: key, keyCode: dir > 0 ? 39 : 37, which: dir > 0 ? 39 : 37, bubbles: true, cancelable: true };
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', init));
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keyup', init));
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const log = (...a) => console.info('[IG Video Controls]', ...a);
  const storyUser = () => location.pathname.split('/')[2] || '';

  // Procura a fileira de novo (o Instagram pode recriá-la a cada story) e lê.
  function freshSegs() {
    segRow = findSegRow();
    segScanAt = performance.now();
    return segRow ? readSegs(segRow) : null;
  }

  async function jumpTo(target) {
    jumpTarget = target;
    if (jumping) return;           // já está andando: só muda o destino
    jumping = true;
    const user = storyUser();
    const first = freshSegs();
    const count = first ? first.segs.length : 0;
    let cur = first ? first.current : -1;
    let segs = first ? first.segs : null;
    log(`pular do ${cur + 1} para o ${target + 1} (de ${count})`);
    try {
      for (let guard = 0; guard < 200 && cur >= 0 && cur !== jumpTarget; guard++) {
        const dir = jumpTarget > cur ? 1 : -1;
        const path = location.pathname;
        step(dir, segs);

        // Espera a troca: muda a URL do story e/ou a barrinha atual.
        const t0 = performance.now();
        let info = null;
        let moved = false;
        while (performance.now() - t0 < STEP_WAIT_MS) {
          await sleep(50);
          info = freshSegs();
          if (location.pathname !== path || (info && info.current !== cur)) { moved = true; break; }
        }
        if (!moved) { log(`parou no ${cur + 1}: o story não trocou`); break; }
        if (storyUser() !== user) { log('parou: mudou de pessoa'); break; }

        await sleep(60);           // a fileira pode atualizar um instante depois da URL
        info = freshSegs();
        if (!info || info.segs.length !== count) { log('parou: a fileira de barrinhas mudou'); break; }
        segs = info.segs;
        // Confia nas barrinhas se andaram no sentido certo; senão conta o passo dado.
        cur = info.current !== cur && Math.sign(info.current - cur) === dir ? info.current : cur + dir;
      }
    } finally {
      jumping = false;
      jumpTarget = -1;
    }
  }

  let segInfo = null;         // última leitura (para o clique e o destaque)

  segsEl.addEventListener('pointermove', (e) => {
    if (!segInfo) return;
    const i = segmentAt(e.clientX, segInfo.segs);
    if (i < 0) return;
    const s = segInfo.segs[i];
    const box = segsEl.getBoundingClientRect();
    segHl.style.left = `${s.left - box.left}px`;
    segHl.style.width = `${s.right - s.left}px`;
    segTip.textContent = `${i + 1} / ${segInfo.segs.length}`;
    const mid = (s.left + s.right) / 2 - box.left;
    segTip.style.left = `${Math.min(Math.max(mid, 24), box.width - 24)}px`;
    segsEl.classList.add('hover');
  });
  segsEl.addEventListener('pointerleave', () => segsEl.classList.remove('hover'));
  segsEl.addEventListener('click', (e) => {
    if (!segInfo || e.button !== 0) return;
    const i = segmentAt(e.clientX, segInfo.segs);
    if (i >= 0) jumpTo(i);
  });

  function updateSegs(now) {
    const row = currentSegRow(now);
    segInfo = row ? readSegs(row) : null;
    if (!segInfo || segInfo.segs.length < 2) {
      segInfo = null;
      write('segsOff', true, (v) => { segsEl.classList.toggle('off', v); segsEl.classList.remove('hover'); });
      return;
    }
    write('segsOff', false, (v) => segsEl.classList.toggle('off', v));
    const { segs } = segInfo;
    const left = segs[0].left;
    const right = segs[segs.length - 1].right;
    const top = segs[0].top - SEG_PAD_TOP;
    const height = segs[0].bottom - segs[0].top + SEG_PAD_TOP + SEG_PAD_BOTTOM;
    write('segsBox', `${left}|${top}|${right - left}|${height}`, () => {
      segsEl.style.left = `${left}px`;
      segsEl.style.top = `${top}px`;
      segsEl.style.width = `${right - left}px`;
      segsEl.style.height = `${height}px`;
      segHl.style.top = `${SEG_PAD_TOP - 1}px`;
      segHl.style.height = `${segs[0].bottom - segs[0].top + 2}px`;
    });
    write('segsBusy', jumping, (v) => segsEl.classList.toggle('busy', v));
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
    updateSegs(now);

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
