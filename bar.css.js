// CSS da barra. Vai dentro do Shadow DOM, por isso é string e não o "css" do manifest.

var IGVC_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }

.wrap {
  position: fixed;
  pointer-events: none;
  font: 600 13px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #fff;
}
.wrap.off { display: none; }

/* Linha fina — sempre visível no vídeo-alvo quando a barra está recolhida */
.thin {
  position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
  background: rgba(255,255,255,.28);
  transition: opacity .2s;
}
.thin-fill { height: 100%; width: 0; background: #fff; }
.wrap.open .thin { opacity: 0; }

/* Barra completa */
.bar {
  position: absolute; left: 0; right: 0; bottom: 0;
  padding: 28px 12px 8px;
  background: linear-gradient(to top, rgba(0,0,0,.65), rgba(0,0,0,0));
  opacity: 0; visibility: hidden;
  transition: opacity .2s, visibility .2s;
}
.wrap.open .bar { opacity: 1; visibility: visible; }

.track {
  pointer-events: auto;
  position: relative; height: 16px; cursor: pointer;
  touch-action: none;
}
.track.disabled { cursor: default; }
.rail {
  position: absolute; left: 0; right: 0; top: 6px; height: 4px; border-radius: 2px;
  background: rgba(255,255,255,.3);
  transition: height .1s, top .1s;
}
.track:hover .rail, .track.drag .rail { top: 5px; height: 6px; }
.fill { height: 100%; width: 0; border-radius: inherit; background: #fff; }
.knob {
  position: absolute; top: 2px; left: 0; width: 12px; height: 12px; margin-left: -6px;
  border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.5);
  transition: transform .1s;
}
.track:hover .knob, .track.drag .knob { transform: scale(1.25); }
.track.disabled .knob { display: none; }

.row {
  display: flex; align-items: center; gap: 10px; margin-top: 4px;
  pointer-events: none;
}
.row > * { pointer-events: auto; }

button {
  all: unset; cursor: pointer; color: #fff;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 6px;
}
button:focus-visible { outline: 2px solid #fff; outline-offset: 1px; }

.play { width: 28px; height: 28px; }
.play:hover { background: rgba(255,255,255,.15); }
.play svg { width: 18px; height: 18px; fill: #fff; }

.time {
  pointer-events: none;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0,0,0,.6);
  white-space: nowrap;
}

.speed-box { position: relative; }
.speed {
  min-width: 40px; height: 24px; padding: 0 8px;
  background: rgba(255,255,255,.18);
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.speed:hover { background: rgba(255,255,255,.3); }

.menu {
  position: absolute; left: 0; bottom: calc(100% + 6px);
  display: none; flex-direction: column; min-width: 64px; padding: 4px;
  background: rgba(28,28,28,.95); border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0,0,0,.5);
}
.menu.show { display: flex; }
.menu button { padding: 7px 10px; justify-content: flex-start; font-variant-numeric: tabular-nums; }
.menu button:hover { background: rgba(255,255,255,.14); }
.menu button.active { color: #0095f6; }

/* Stories: camada de clique sobre as barrinhas do topo */
.segs {
  position: fixed; pointer-events: auto; cursor: pointer;
  font: 600 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #fff;
}
.segs.off { display: none; }
.segs.busy { cursor: progress; }
.seg-hl {
  position: absolute; border-radius: 2px;
  background: rgba(255,255,255,.85); box-shadow: 0 0 4px rgba(0,0,0,.4);
  opacity: 0; transition: opacity .1s;
}
.seg-tip {
  position: absolute; top: calc(100% + 4px); transform: translateX(-50%);
  padding: 4px 7px; border-radius: 6px; white-space: nowrap;
  background: rgba(28,28,28,.9); font-variant-numeric: tabular-nums;
  opacity: 0; transition: opacity .1s; pointer-events: none;
}
.segs.hover .seg-hl, .segs.hover .seg-tip { opacity: 1; }
`;
