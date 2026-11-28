// pddthing for the web: the same buttons, cue chime and voice clips as the iPhone app, laid out
// from the same commands.json. Added to the home screen it runs offline and updates itself (sw.js).
'use strict';

// SF Symbol names from commands.json → 24×24 stroke icons drawn to match.
const ICONS = {
  'checklist': '<path d="M10 6h11M10 12h11M10 18h11M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  'play': '<path d="M7 4.5v15l12-7.5z"/>',
  'car.2': '<path d="M4 16v-4l2.2-4.5h11.6L20 12v4zM4 12h16"/><circle cx="7.5" cy="16.5" r="1.6"/><circle cx="16.5" cy="16.5" r="1.6"/>',
  'bolt.slash.fill': '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12zM3 3l18 18"/>',
  'signpost.right': '<path d="M12 3v18M5 6h12l3 3-3 3H5z"/>',
  'octagon': '<path d="M8.2 2.5h7.6l5.7 5.7v7.6l-5.7 5.7H8.2l-5.7-5.7V8.2z"/>',
  'road.lanes': '<path d="M6 3 4 21M18 3l2 18M12 3v18"/>',
  'speedometer': '<path d="M3.5 18a9 9 0 1 1 17 0M12 14l4.5-4.5"/>',
  'figure.walk': '<circle cx="13" cy="4.5" r="2"/><path d="m9 21 2.5-6 3 3v3M7 11.5 10 9l4 .5 2 3 3 1M11.5 15l-1-5.5"/>',
  'arrow.up.arrow.down': '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
  'exclamationmark.triangle': '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
  'light.beacon.max': '<rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="7" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="17" r="1.6"/>',
  'arrow.turn.up.left': '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v5"/>',
  'arrow.left.arrow.right': '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  'xmark.circle': '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  'arrow.turn.up.right': '<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0-6 6v5"/>',
  'checkmark.circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6.5"/>',
  'arrow.counterclockwise': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  'arrow.up': '<path d="M12 19V5M5 12l7-7 7 7"/>',
  'arrow.clockwise': '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  'arrow.left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  'steeringwheel': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 14v7M10 12H3.5M14 12h6.5"/>',
  'arrow.right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  'arrow.uturn.backward': '<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>',
  'arrow.down': '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  'pause.fill': '<path d="M9 5v14M15 5v14"/>',
  'hand.raised.fill': '<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0"/>',
};

const screen = document.getElementById('screen');
const audio = new (window.AudioContext || window.webkitAudioContext)();
// iOS: play through the silent switch, like the app's .playback audio session.
if (navigator.audioSession) navigator.audioSession.type = 'playback';

const decode = (name) => fetch(name).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
  .then((b) => audio.decodeAudioData(b));
const cue = decode('cue.wav');
const clips = {};
let live = [];      // sources still playing; a new tap cuts them off
let lit = null;     // the button whose phrase is playing
let used = false;   // tapped at least once: don't reload under the instructor's thumb

function icon(name) {
  const limit = /^(\d+)\.circle$/.exec(name);   // "20.circle": a speed-limit sign, the number in a ring
  const body = limit ? `<circle cx="12" cy="12" r="10"/><text x="12" y="15.5" text-anchor="middle">${limit[1]}</text>` : ICONS[name];
  if (!body) console.warn('no icon for', name);
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${body || '<circle cx="12" cy="12" r="9"/>'}</svg>`;
}

function light(button) {
  if (lit) lit.classList.remove('on');
  lit = button;
  if (button) button.classList.add('on');
}

async function say(command, button) {
  audio.resume();   // must run inside the tap: iOS keeps audio locked until a gesture
  used = true;
  keepAwake();
  live.forEach((s) => { s.onended = null; try { s.stop(); } catch (e) {} });
  live = [];
  speechSynthesis.cancel();
  light(button);

  const chime = await cue;
  const start = audio.currentTime + 0.02;
  const play = (buffer, at) => {
    const s = audio.createBufferSource();
    s.buffer = buffer;
    s.connect(audio.destination);
    s.start(at);
    live.push(s);
    return s;
  };
  play(chime, start);
  const clip = await clips[command.id];
  if (clip) {
    play(clip, start + chime.duration).onended = () => lit === button && light(null);
  } else {
    // No clip: the system Russian voice, as in the app.
    const u = new SpeechSynthesisUtterance(command.text);
    u.lang = 'ru-RU';
    u.onend = () => lit === button && light(null);
    setTimeout(() => speechSynthesis.speak(u), chime.duration * 1000);
  }
}

function render(sections) {
  const rows = [];
  for (const section of sections) {
    if (section.title) {
      const h = document.createElement('h2');
      h.textContent = section.title;
      h.style.color = section.tint;
      screen.append(h);
      rows.push('14px');
    }
    // Rows share the height in the proportions commands.json sets, like the app.
    rows.push(`${section.rows.length * section.height}fr`);
    const stop = section.style === 'stop';
    const panel = document.createElement('div');
    panel.className = stop ? '' : 'panel';
    panel.style.display = 'grid';
    for (const row of section.rows) {
      const line = document.createElement('div');
      line.className = 'row';
      for (const command of row) {
        clips[command.id] = decode(`${command.id}.wav`).catch(() => null);
        const b = document.createElement('button');
        b.className = stop ? 'stop' : 'cell';
        b.style.setProperty('--c', command.tint || section.tint);
        b.setAttribute('aria-label', command.text);
        b.innerHTML = icon(command.symbol);
        b.append(command.title);
        b.addEventListener('click', () => say(command, b));
        line.append(b);
      }
      panel.append(line);
    }
    screen.append(panel);
  }
  screen.style.gridTemplateRows = rows.join(' ');
}

// The phone stays in the instructor's hand for the whole drive.
function keepAwake() {
  if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').catch(() => {});
}
document.addEventListener('visibilitychange', keepAwake);

fetch('commands.json').then((r) => r.json()).then(({ sections }) => render(sections))
  .catch((e) => { screen.textContent = `Не загрузилось: ${e}`; screen.style.color = '#f2f2f5'; });

// Opened from a link in Safari, not from the home screen: show how to put it there.
// (iOS has no install prompt of its own; iPadOS reports itself as a Mac with touch.)
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (iOS && !standalone) {
  const hint = document.getElementById('install');
  hint.hidden = false;
  document.getElementById('install-ok').addEventListener('click', () => { hint.hidden = true; });
}

if ('serviceWorker' in navigator) {
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Check for a new version whenever the app comes back to the screen.
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update());
  });
  // A new version took over: show it now if nothing was tapped yet, else on the next launch.
  navigator.serviceWorker.addEventListener('controllerchange', () => updating && !used && location.reload());
}
