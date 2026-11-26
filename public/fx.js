/* Shared art, sounds and effects for player and host screens */
window.FX = (() => {
  const COLORS = { ruby: '#E04563', sapphire: '#3F86F0', emerald: '#22B573', gold: '#F5B82E', purple: '#9363E6', orange: '#F07C35' };
  const ICONS = {
    star: '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/>',
    crown: '<path d="M3 18.5 4.6 7.5l4.6 4.2L12 4.5l2.8 7.2 4.6-4.2L21 18.5z"/>',
    flame: '<path d="M12 2.5c.8 3.7 6 5.9 6 11.8a6 6 0 0 1-12 0c0-3.2 1.9-5.2 3.1-7.1.2 2.1 1 3.3 2.2 3.6-.2-3.2-.5-5.5.7-8.3z"/>',
    bolt: '<path d="M13.5 2 4.5 13.5h6.2L9.5 22l10-12.3h-6.3z"/>',
    key: '<path d="M7.5 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 11h10v3h-2v3h-3v-3h-1.5v2H13v-2h-1z" fill-rule="evenodd"/>',
    arch: '<path d="M5 22V12.5C5 7.5 8 4.5 12 2.5c4 2 7 5 7 10V22h-4v-8c0-2-1.3-3.6-3-4.6-1.7 1-3 2.6-3 4.6v8z"/>',
  };
  function crest(c, size = 48) {
    const col = COLORS[c && c.color] || COLORS.gold;
    const icon = ICONS[c && c.icon] || ICONS.star;
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 48 48"><path d="M24 3 42 9v13c0 11-7.6 19.5-18 23C13.6 41.5 6 33 6 22V9z" fill="${col}" stroke="#FFF6DA" stroke-width="2.5"/><path d="M24 7.5 38 12.3V22c0 8.6-5.8 15.5-14 18.7C15.8 37.5 10 30.6 10 22v-9.7z" fill="rgba(0,0,0,.14)"/><g transform="translate(12 11) scale(1)" fill="#FFFFFF">${icon}</g></svg>`;
  }

  // Door icons (stroke)
  const DOOR_ICONS = {
    forces: '<path d="M2 12h7M6 8l4 4-4 4M22 12h-7M18 8l-4 4 4 4"/>',
    wall: '<path d="M5 21V11c0-4 3-7 7-9 4 2 7 5 7 9v10"/><path d="M9 21v-7c0-2 1.5-3.5 3-4.5 1.5 1 3 2.5 3 4.5v7"/>',
    loadpath: '<path d="M12 2v18M6 14l6 6 6-6"/><path d="M4 22h16"/>',
    glass: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
    map: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    open: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6"/>',
    hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  };
  function icon(name, size = 24, stroke = 2) {
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${DOOR_ICONS[name] || ''}</svg>`;
  }

  // Cathedral illustration for the join / lobby screens
  const cathedral = `<svg class="cathedral" aria-hidden="true" viewBox="0 0 320 200" width="100%">
    <defs><radialGradient id="rg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFE7A3" stop-opacity=".9"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/></radialGradient></defs>
    <circle cx="160" cy="96" r="70" fill="url(#rg)" class="glow"/>
    <path d="M52 200V70l18-30 18 30v130z" fill="#2A3566"/><path d="M232 200V70l18-30 18 30v130z" fill="#2A3566"/>
    <path d="M88 200V100c0-30 32-58 72-74 40 16 72 44 72 74v100z" fill="#33407A"/>
    <path d="M20 200v-60l32-10v70zM300 200v-60l-32-10v70z" fill="#222C57"/>
    <path d="M20 140 52 118M300 140 268 118" stroke="#4A578F" stroke-width="5"/>
    <g class="rose"><circle cx="160" cy="92" r="30" fill="#141B33"/>
      <path d="M160 92 160 62A30 30 0 0 1 181 71z" fill="#E04563"/><path d="M160 92 181 71A30 30 0 0 1 190 92z" fill="#3F86F0"/>
      <path d="M160 92 190 92A30 30 0 0 1 181 113z" fill="#22B573"/><path d="M160 92 181 113A30 30 0 0 1 160 122z" fill="#F5B82E"/>
      <path d="M160 92 160 122A30 30 0 0 1 139 113z" fill="#9363E6"/><path d="M160 92 139 113A30 30 0 0 1 130 92z" fill="#F07C35"/>
      <path d="M160 92 130 92A30 30 0 0 1 139 71z" fill="#3F86F0"/><path d="M160 92 139 71A30 30 0 0 1 160 62z" fill="#E04563"/>
      <circle cx="160" cy="92" r="30" fill="none" stroke="#F5C451" stroke-width="4"/><circle cx="160" cy="92" r="8" fill="#F5C451"/></g>
    <path d="M136 200v-42c0-12 11-22 24-28 13 6 24 16 24 28v42z" fill="#141B33" stroke="#F5C451" stroke-width="3"/>
    <path d="M62 120c0-8 4-14 8-17 4 3 8 9 8 17v20H62zM242 120c0-8 4-14 8-17 4 3 8 9 8 17v20h-16z" fill="#F5B82E" opacity=".8"/>
    <path d="M70 40V22M250 40V22M160 26V8" stroke="#F5C451" stroke-width="3"/><path d="M154 14h12" stroke="#F5C451" stroke-width="3"/>
    <path class="crack" d="M120 70l10 12-6 10 9 14" fill="none" stroke="#FF8A9E" stroke-width="2.5" stroke-linecap="round"/>
    <path class="crack c2" d="M206 110l-8 10 7 8-6 12" fill="none" stroke="#FF8A9E" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;

  // Confetti
  function confetti(amount = 140) {
    const c = document.createElement('canvas');
    c.className = 'confetti-canvas';
    c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
    document.body.appendChild(c);
    const ctx = c.getContext('2d'); ctx.scale(devicePixelRatio, devicePixelRatio);
    const cols = Object.values(COLORS);
    const parts = Array.from({ length: amount }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.45,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6, r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4, w: 8 + Math.random() * 8, h: 6 + Math.random() * 10, col: cols[Math.floor(Math.random() * cols.length)],
    }));
    const t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) { p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      if (t - t0 < 3200) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  // Sounds (generated, no audio files)
  let ac = null, muted = false;
  try { muted = localStorage.getItem('ecc-muted') === '1'; } catch {}
  function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} }
  function tone(freq, start, dur, type = 'sine', vol = 0.18, slideTo) {
    if (!ac || muted) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime + start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + start + dur);
    g.gain.setValueAtTime(0.0001, ac.currentTime + start);
    g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
    o.connect(g).connect(ac.destination); o.start(ac.currentTime + start); o.stop(ac.currentTime + start + dur + 0.05);
  }
  const sound = {
    correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.16)); },
    wrong() { tone(140, 0, 0.5, 'sawtooth', 0.12, 55); tone(90, 0.05, 0.6, 'square', 0.06, 40); },
    tick() { tone(1200, 0, 0.05, 'square', 0.05); },
    click() { tone(660, 0, 0.06, 'triangle', 0.08); },
    hint() { tone(880, 0, 0.15, 'sine', 0.12); tone(1320, 0.12, 0.25, 'sine', 0.1); },
    win() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.4, 'triangle', 0.17)); },
    start() { tone(196, 0, 0.6, 'sawtooth', 0.08, 392); tone(392, 0.5, 0.5, 'triangle', 0.14); },
  };
  function setMuted(m) { muted = m; try { localStorage.setItem('ecc-muted', m ? '1' : '0'); } catch {} }
  function buzz(pattern) { try { navigator.vibrate && navigator.vibrate(pattern); } catch {} }

  return { COLORS, ICONS, crest, icon, cathedral, confetti, unlock, sound, isMuted: () => muted, setMuted, buzz };
})();
