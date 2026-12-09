// Funções puras — sem DOM. Carregadas antes do content.js e testadas no Node.

var IGVC = (function () {
  const SPEEDS = [0.5, 1, 1.5, 2];

  function formatTime(sec) {
    if (!Number.isFinite(sec)) return '--:--';
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }

  function nextSpeed(current) {
    const next = SPEEDS.find((s) => s > current + 1e-9);
    return next === undefined ? SPEEDS[0] : next;
  }

  function ratioFromX(x, rect) {
    if (!rect.width) return 0;
    return Math.min(1, Math.max(0, (x - rect.left) / rect.width));
  }

  function visibleArea(rect, vp) {
    const w = Math.min(rect.right, vp.width) - Math.max(rect.left, 0);
    const h = Math.min(rect.bottom, vp.height) - Math.max(rect.top, 0);
    return w > 0 && h > 0 ? w * h : 0;
  }

  // videos: [{ rect, playing, ... }]  pointer: {x, y} | null  vp: {width, height}
  function pickTarget(videos, pointer, vp) {
    const visible = videos.filter((v) => visibleArea(v.rect, vp) > 0);

    if (pointer) {
      const under = visible.filter((v) =>
        pointer.x >= v.rect.left && pointer.x <= v.rect.right &&
        pointer.y >= v.rect.top && pointer.y <= v.rect.bottom);
      if (under.length) {
        return under.reduce((a, b) => (b.rect.width * b.rect.height < a.rect.width * a.rect.height ? b : a));
      }
    }

    let best = null;
    let bestArea = 0;
    for (const v of visible) {
      if (!v.playing) continue;
      const area = visibleArea(v.rect, vp);
      if (area > bestArea) { best = v; bestArea = area; }
    }
    return best;
  }

  // Quanto subir a barra para não cobrir campos na base do vídeo (caixa de responder dos Stories).
  // obstacles: retângulos dos campos; considera só os que cruzam o vídeo na horizontal e cujo topo
  // fica na metade de baixo da parte visível. Sem nenhum → opts.fallback.
  function barLift(videoRect, obstacles, viewportHeight, opts) {
    const bottom = Math.min(videoRect.bottom, viewportHeight);
    const middle = videoRect.top + (bottom - videoRect.top) / 2;
    let lift = null;
    for (const o of obstacles) {
      if (o.right <= videoRect.left || o.left >= videoRect.right) continue;
      if (o.top < middle || o.top >= bottom) continue;
      const need = bottom - o.top + opts.margin;
      if (lift === null || need > lift) lift = need;
    }
    return lift === null ? opts.fallback : lift;
  }

  // Ponteiro dentro da faixa de `band` px na base de `box` ({left, right, bottom}).
  function inBottomBand(pointer, box, band) {
    if (!pointer) return false;
    return pointer.x >= box.left && pointer.x <= box.right &&
      pointer.y <= box.bottom && pointer.y >= box.bottom - band;
  }

  // Recorta `rect` pelos retângulos de quem o esconde (ancestrais com overflow ≠ visible,
  // ex. o carrossel do feed, que deixa os próximos slides fora da área visível).
  function clipRect(rect, clips) {
    let { left, top, right, bottom } = rect;
    for (const c of clips) {
      if (c.x) { left = Math.max(left, c.rect.left); right = Math.min(right, c.rect.right); }
      if (c.y) { top = Math.max(top, c.rect.top); bottom = Math.min(bottom, c.rect.bottom); }
    }
    right = Math.max(left, right);
    bottom = Math.max(top, bottom);
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  // Stories: índice da barrinha sob x (a mais próxima, se cair num vão). segs: [{left, right}]
  function segmentAt(x, segs) {
    let best = -1;
    let bestDist = Infinity;
    segs.forEach((s, i) => {
      const d = x < s.left ? s.left - x : x > s.right ? x - s.right : 0;
      if (d < bestDist) { best = i; bestDist = d; }
    });
    return best;
  }

  // Stories: qual é o atual, pelo preenchimento (0..1) de cada barrinha. Os já vistos estão
  // cheios; o atual é o primeiro que não está. Todos cheios → o último.
  function currentSegment(fills) {
    if (!fills.length) return -1;
    const i = fills.findIndex((f) => f < 0.98);
    return i === -1 ? fills.length - 1 : i;
  }

  return { SPEEDS, formatTime, nextSpeed, ratioFromX, pickTarget, barLift, inBottomBand, clipRect, segmentAt, currentSegment };
})();

if (typeof module !== 'undefined') module.exports = IGVC;
