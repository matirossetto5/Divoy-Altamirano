// Brújula de amigos — prototipo web.
// Cada celular comparte su posición GPS cifrada (AES-GCM, clave derivada del
// código de sala) a través de un broker MQTT público. La flecha combina el
// rumbo hacia la persona elegida con la orientación de la brújula del celular.
(() => {
  'use strict';

  // Broker público y gratuito. Con ?broker=ws://... se puede usar otro (pruebas).
  const BROKER = new URLSearchParams(location.search).get('broker') || 'wss://broker.hivemq.com:8884/mqtt';
  const TOPIC_PREFIX = 'brujula-proto-v1/';
  const SEND_EVERY_MS = 3000;
  const STALE_MS = 30000;      // más viejo que esto: se muestra en gris
  const FORGET_MS = 10 * 60000; // más viejo que esto: se borra de la lista
  const ON_TARGET_DEG = 15;     // tolerancia para "vas bien"

  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  // ---------- Estado ----------
  const state = {
    id: loadId(),
    name: '',
    room: '',
    me: null,               // {lat, lon, acc, t}
    heading: null,          // grados, 0 = norte
    headingSource: null,
    peers: new Map(),       // id -> {name, lat, lon, acc, t, kind}
    targetId: null,
    meet: null,             // {lat, lon, t, by}
    key: null,
    topic: null,
    client: null,
    demo: false,
    lastBuzz: 0,
    shownArrow: 0,          // ángulo acumulado para animar sin saltos
    shownRose: 0,
  };

  function loadId() {
    try {
      let id = localStorage.getItem('brujula.id');
      if (!id) { id = randomId(10); localStorage.setItem('brujula.id', id); }
      return id;
    } catch { return randomId(10); }
  }
  function randomId(n) {
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const b = crypto.getRandomValues(new Uint8Array(n));
    return Array.from(b, (x) => a[x % a.length]).join('');
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch {} }
  function recall(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }

  // ---------- Pantalla inicial ----------
  $('name').value = recall('brujula.name');
  const hashRoom = new URLSearchParams(location.hash.slice(1)).get('sala');
  $('room').value = hashRoom || recall('brujula.room');
  $('newRoom').onclick = () => {
    const c = randomId(8);
    $('room').value = `${c.slice(0, 4)}-${c.slice(4)}`;
  };
  $('start').onclick = () => start(false);
  $('demo').onclick = () => start(true);

  function setupMsg(t) { $('setupMsg').textContent = t; $('setupMsg').hidden = !t; }

  async function start(demo) {
    const name = $('name').value.trim();
    let room = $('room').value.trim().toUpperCase();
    if (!name) return setupMsg('Poné tu nombre.');
    if (!demo && room.length < 6) return setupMsg('El código de sala tiene que tener al menos 6 caracteres. Tocá "Nueva" para generar uno.');
    if (!window.isSecureContext) return setupMsg('Esta página tiene que abrirse con https:// para acceder al GPS y la brújula.');
    setupMsg('');

    state.name = name; state.room = room; state.demo = demo;
    store('brujula.name', name);
    if (!demo) store('brujula.room', room);

    // iOS pide permiso para la brújula y tiene que ser dentro del toque.
    await askOrientationPermission();
    startOrientation();
    startGps();
    keepAwake();

    $('setup').hidden = true;
    $('compass').hidden = false;
    $('hint').textContent = 'Sostené el celular horizontal. Si la flecha baila, hacé un "8" en el aire para calibrar.';

    if (demo) startDemo();
    else await connect(room);

    setInterval(tick, 1000);
    render();
  }

  // ---------- Brújula ----------
  async function askOrientationPermission() {
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') {
      try { await D.requestPermission(); } catch {}
    }
  }

  function startOrientation() {
    const handler = (e) => {
      let h = null;
      if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
        h = e.webkitCompassHeading;              // iOS: ya viene respecto del norte
        state.headingSource = 'ios';
      } else if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) {
        h = (360 - e.alpha) % 360;               // Android: alpha crece antihorario
        state.headingSource = 'abs';
      } else {
        return;                                  // orientación relativa: no sirve como brújula
      }
      const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      h = (h + so + 360) % 360;
      // Suavizado circular para que no tiemble.
      if (state.heading == null) state.heading = h;
      else state.heading = (state.heading + Geo.angleDiff(h, state.heading) * 0.25 + 360) % 360;
      render();
    };
    if ('ondeviceorientationabsolute' in window) {
      window.addEventListener('deviceorientationabsolute', handler);
    } else {
      window.addEventListener('deviceorientation', handler);
    }
  }

  // ---------- GPS ----------
  function startGps() {
    if (!navigator.geolocation) { pill('stGps', 'Sin GPS', false); return; }
    navigator.geolocation.watchPosition(
      (p) => {
        state.me = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
        render();
      },
      (err) => {
        pill('stGps', err.code === 1 ? 'GPS sin permiso' : 'Buscando GPS…', false);
        if (err.code === 1) toast('Activá el permiso de ubicación para esta página.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
    );
  }

  // ---------- Pantalla siempre encendida ----------
  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } catch {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !$('compass').hidden) keepAwake();
  });

  // ---------- Cifrado ----------
  async function deriveKey(code) {
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode('brujula-proto-v1'), iterations: 150000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }
  async function topicFor(code) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('topic:' + code)));
    return TOPIC_PREFIX + Array.from(h.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const b64 = (u8) => btoa(String.fromCharCode(...u8));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, state.key, enc.encode(JSON.stringify(obj))));
    return b64(iv) + '.' + b64(ct);
  }
  async function open(text) {
    const [iv, ct] = text.split('.');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, state.key, unb64(ct));
    return JSON.parse(dec.decode(pt));
  }

  // ---------- Red ----------
  async function connect(room) {
    pill('stNet', 'Conectando…', false);
    state.key = await deriveKey(room);
    state.topic = await topicFor(room);
    if (!window.mqtt) { pill('stNet', 'Sin librería', false); toast('No se pudo cargar la conexión. Revisá internet.'); return; }

    const c = window.mqtt.connect(BROKER, {
      clientId: 'brj_' + state.id + '_' + randomId(4),
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
      will: { topic: state.topic, payload: '', qos: 0, retain: false },
    });
    state.client = c;
    c.on('connect', () => {
      pill('stNet', 'Conectado', true);
      c.subscribe(state.topic);
      send();
    });
    c.on('reconnect', () => pill('stNet', 'Reconectando…', false));
    c.on('offline', () => pill('stNet', 'Sin conexión', false));
    c.on('error', () => pill('stNet', 'Error de red', false));
    c.on('message', async (_t, payload) => {
      const text = payload.toString();
      if (!text) return;
      try { handle(await open(text)); } catch { /* otra sala o mensaje corrupto */ }
    });
    setInterval(send, SEND_EVERY_MS);
  }

  async function send(extra) {
    const c = state.client;
    if (!c || !c.connected) return;
    const msg = extra || { k: 'pos', id: state.id, n: state.name };
    if (!extra) {
      if (!state.me) return;
      Object.assign(msg, { lat: round(state.me.lat), lon: round(state.me.lon), acc: Math.round(state.me.acc) });
      if (state.meet && state.meet.by === state.id) msg.meet = state.meet;
    }
    c.publish(state.topic, await seal(msg));
  }
  const round = (x) => Math.round(x * 1e6) / 1e6;

  function handle(m) {
    if (!m || m.id === state.id) return;
    if (m.k === 'bye') { state.peers.delete(m.id); if (state.targetId === m.id) state.targetId = null; render(); return; }
    if (m.k === 'pos' && typeof m.lat === 'number') {
      state.peers.set(m.id, { name: String(m.n || '?').slice(0, 20), lat: m.lat, lon: m.lon, acc: m.acc, t: Date.now(), kind: 'peer' });
      if (m.meet && (!state.meet || m.meet.t > state.meet.t)) {
        const isNew = !state.meet || state.meet.t !== m.meet.t;
        state.meet = m.meet;
        if (isNew) { toast(`${m.n} marcó un punto de encuentro`); buzz([80, 60, 80]); }
      }
      if (!state.targetId) state.targetId = m.id;
      render();
    }
  }

  // ---------- Modo demo ----------
  function startDemo() {
    pill('stNet', 'Demo', true);
    let ang = 45;
    const step = () => {
      if (!state.me) return;
      ang = (ang + 2) % 360;
      const p = Geo.destination(state.me.lat, state.me.lon, ang, 140 + 60 * Math.sin(ang / 30));
      state.peers.set('demo', { name: 'Amigo demo', lat: p.lat, lon: p.lon, acc: 8, t: Date.now(), kind: 'peer' });
      if (!state.targetId) state.targetId = 'demo';
      render();
    };
    setInterval(step, 2000);
    step();
  }

  // ---------- Acciones ----------
  $('meet').onclick = () => {
    if (!state.me) return toast('Todavía no hay señal de GPS.');
    state.meet = { lat: round(state.me.lat), lon: round(state.me.lon), t: Date.now(), by: state.id, n: state.name };
    toast('Punto de encuentro marcado. Tu grupo lo va a ver.');
    send();
    render();
  };
  $('share').onclick = async () => {
    const url = `${location.origin}${location.pathname}#sala=${encodeURIComponent(state.room)}`;
    const text = `Sumate a mi grupo en la Brújula de amigos. Código: ${state.room}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Brújula de amigos', text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Link copiado.'); }
    } catch {}
  };
  $('leave').onclick = async () => {
    try { await send({ k: 'bye', id: state.id }); } catch {}
    location.hash = '';
    location.reload();
  };
  window.addEventListener('pagehide', () => { send({ k: 'bye', id: state.id }); });

  // ---------- Bucle y dibujo ----------
  function tick() {
    const now = Date.now();
    for (const [id, p] of state.peers) if (now - p.t > FORGET_MS) state.peers.delete(id);
    render();
  }

  function targets() {
    const list = [];
    if (state.meet) list.push({ id: 'meet', name: '📍 Encuentro', lat: state.meet.lat, lon: state.meet.lon, acc: 0, t: Date.now(), kind: 'meet' });
    for (const [id, p] of state.peers) list.push({ id, ...p });
    return list;
  }

  function render() {
    if ($('compass').hidden) return;
    const now = Date.now();

    // Estado de sensores
    if (state.me) pill('stGps', `GPS ±${Math.round(state.me.acc)} m`, state.me.acc < 30);
    pill('stCompass', state.heading == null ? 'Sin brújula' : 'Brújula OK', state.heading != null);

    // Chips
    const list = targets();
    const chips = $('peers');
    chips.replaceChildren(...list.map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (p.id === state.targetId ? ' sel' : '');
      b.textContent = p.name;
      if (p.kind === 'peer') {
        const s = document.createElement('span');
        s.className = 'age';
        s.textContent = age(now - p.t);
        b.append(s);
      }
      b.onclick = () => { state.targetId = p.id; render(); };
      return b;
    }));
    if (!list.length) {
      const s = document.createElement('span');
      s.className = 'muted small';
      s.textContent = state.demo ? 'Esperando GPS…' : 'Nadie más en la sala todavía. Tocá "Invitar".';
      chips.replaceChildren(s);
    }

    // Rosa de los vientos: el norte gira con el celular
    if (state.heading != null) state.shownRose = rotateTo('rose', state.shownRose, -state.heading);

    const t = list.find((p) => p.id === state.targetId);
    const arrow = $('arrow');
    if (!t || !state.me) {
      $('tName').textContent = t ? t.name : 'Esperando a tu grupo…';
      $('tDist').textContent = '—';
      $('tInfo').textContent = state.me ? '' : 'Buscando tu posición GPS…';
      arrow.setAttribute('class', 'arrow');
      return;
    }

    const dist = Geo.distance(state.me.lat, state.me.lon, t.lat, t.lon);
    const brg = Geo.bearing(state.me.lat, state.me.lon, t.lat, t.lon);
    const rel = state.heading == null ? brg : Geo.angleDiff(brg, state.heading);
    state.shownArrow = rotateTo('arrow', state.shownArrow, rel);

    const stale = t.kind === 'peer' && now - t.t > STALE_MS;
    const off = Math.abs(Geo.angleDiff(rel, 0));
    let cls = 'arrow';
    if (stale) cls += ' stale';
    else if (state.heading != null && off <= ON_TARGET_DEG) cls += ' on';
    else if (state.heading != null && off <= 60) cls += ' warm';
    else if (state.heading != null) cls += ' cold';
    arrow.setAttribute('class', cls);

    if (!stale && state.heading != null && off <= ON_TARGET_DEG && now - state.lastBuzz > 4000) {
      buzz(40); state.lastBuzz = now;
    }

    const uncertain = (state.me.acc || 0) + (t.acc || 0);
    $('tName').textContent = t.name;
    $('tDist').textContent = dist < 15 && uncertain > 15 ? '¡Muy cerca!' : Geo.formatDistance(dist);
    const bits = [];
    if (stale) bits.push(`última posición hace ${age(now - t.t)}`);
    if (uncertain > 25) bits.push(`precisión ±${Math.round(uncertain)} m`);
    if (state.heading == null) bits.push(`sin brújula: la flecha marca el rumbo respecto del norte (${Math.round(brg)}°)`);
    $('tInfo').textContent = bits.join(' · ');
  }

  // Rota sin dar la vuelta larga al pasar de 359° a 0°.
  function rotateTo(id, current, target) {
    const next = current + Geo.angleDiff(target, current);
    $(id).style.transform = `rotate(${next}deg)`;
    return next;
  }

  function age(ms) {
    const s = Math.round(ms / 1000);
    if (s < 5) return 'ahora';
    if (s < 60) return `${s}s`;
    return `${Math.round(s / 60)}min`;
  }

  function pill(id, text, ok) {
    const el = $(id);
    el.textContent = text;
    el.className = 'pill ' + (ok ? 'ok' : 'bad');
  }

  function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }

  let toastTimer;
  function toast(t) {
    const el = $('toast');
    el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }
})();
