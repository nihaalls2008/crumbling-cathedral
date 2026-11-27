/* Host (projector) screen */
(() => {
  const socket = io();
  const app = document.getElementById('app');
  const LETTERS = { forces: 'T', wall: 'L', loadpath: 'A', glass: 'V', map: 'U' };
  const ORDER = ['forces', 'wall', 'loadpath', 'glass', 'map'];
  let S = null, offset = 0, minutes = 10, headKey = '';
  let saved = null; try { saved = JSON.parse(localStorage.getItem('ecc-host') || 'null'); } catch {}
  const lanes = new Map(); // teamId -> {el, parts}
  let headEl = null, lanesEl = null, extraEl = null;
  let prevEscaped = new Set(), prevStatus = null;

  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const now = () => Date.now() + offset;
  const pos = (i) => `calc(30px + ${i} * (100% - 60px) / 6)`;

  function create() {
    socket.emit('host:create', {}, (r) => { if (r.ok) { saved = { code: r.code, hostKey: r.hostKey }; localStorage.setItem('ecc-host', JSON.stringify(saved)); } });
  }
  socket.on('connect', () => { if (saved) socket.emit('host:resume', saved, (r) => { if (!r.ok) create(); }); else create(); });
  socket.on('host:state', (st) => {
    if (saved && st.code !== saved.code) return; // ignore any leftover updates from an old room
    S = st; offset = st.serverNow - Date.now();
    if (prevStatus === 'lobby' && st.status === 'running') FX.sound.start();
    for (const t of st.teams) if (t.escaped && !prevEscaped.has(t.id)) { FX.sound.win(); FX.confetti(120); }
    prevEscaped = new Set(st.teams.filter((t) => t.escaped).map((t) => t.id));
    if (prevStatus !== st.status) { lanes.clear(); if (lanesEl) lanesEl.replaceChildren(); }
    prevStatus = st.status;
    render();
  });
  document.addEventListener('click', () => FX.unlock(), { once: true });

  let lanPick = 0;
  function joinUrl() {
    if (S.publicUrl) return S.publicUrl;
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (!isLocal) return location.origin;
    const lan = S.lan || [];
    if (!lan.length) return location.origin;
    return `http://${lan[Math.min(lanPick, lan.length - 1)].address}:${S.port}`;
  }
  const pretty = (u) => u.replace(/^https?:\/\//, '');

  function copyText(text, btn) {
    const done = () => { const o = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => (btn.textContent = o), 1500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => prompt('Copy this link:', text));
    else prompt('Copy this link:', text);
  }

  function helpPanel(url, full) {
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const box = h('div', { class: 'card stack', style: 'margin-top:16px;padding:14px 18px;gap:8px' });
    const copyBtn = h('button', { class: 'btn ghost small', onclick: () => copyText(full, copyBtn) }, 'Copy join link');
    if (S.publicUrl) {
      box.append(h('div', { class: 'row', style: 'justify-content:space-between' },
        h('div', {}, h('span', { class: 'badge esc' }, 'ONLINE'), ' ', h('span', { style: 'font-size:18px' }, 'This link works on any network: school Wi-Fi, phone data, anything.')),
        copyBtn));
      return box;
    }
    const lan = S.lan || [];
    const row = h('div', { class: 'row', style: 'justify-content:space-between' },
      h('div', { style: 'font-size:18px' }, h('b', {}, 'QR code not working? '), 'Students must be on the ', h('b', {}, 'same Wi-Fi'), ' as this laptop.'), copyBtn);
    box.append(row);
    if (isLocal && lan.length > 1) {
      box.append(h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Try a different address:'),
        lan.map((a, i) => h('button', { class: 'btn small ' + (i === lanPick ? '' : 'ghost'), onclick: () => { lanPick = i; headKey = ''; render(); } }, `${a.address} (${a.name})`))));
    }
    box.append(h('div', { class: 'muted', style: 'font-size:16px' }, 'Still stuck? School Wi-Fi often blocks this. Stop the game (Ctrl + C) and run ', h('code', { style: 'color:var(--gold);font-size:17px' }, 'npm run online'), ' to get a link that works on any network.'));
    return box;
  }

  function header() {
    const url = joinUrl(), full = `${url}/${S.code}`;
    const escapedCount = S.teams.filter((t) => t.escaped).length;
    const controls = h('div', { class: 'row', style: 'margin-top:8px' });
    if (S.status === 'lobby') {
      const sel = h('select', { style: 'width:auto;min-height:56px', 'aria-label': 'Game length', onchange: (e) => { minutes = Number(e.target.value); headKey = ''; render(); } },
        [5, 6, 7, 8, 10, 12, 15].map((m) => h('option', { value: m, selected: m === minutes }, `${m} minutes`)));
      controls.append(sel, h('button', { class: 'btn green', disabled: !S.teams.length, onclick: () => { FX.unlock(); socket.emit('host:start', { minutes }); } }, S.teams.length ? 'Start the game!' : 'Waiting for teams…'));
    } else if (S.status === 'running') {
      controls.append(h('button', { class: 'btn danger small', onclick: () => { if (confirm('End the game now?')) socket.emit('host:end'); } }, 'End game'));
    } else {
      controls.append(h('button', { class: 'btn', onclick: () => socket.emit('host:reset') }, 'Play again (same teams)'),
        h('button', { class: 'btn ghost', onclick: () => { if (confirm('Start a brand-new game with a new code? Teams will need to rejoin.')) { localStorage.removeItem('ecc-host'); saved = null; create(); } } }, 'New game code'));
    }
    const left = S.status === 'running' ? (S.endsAt - now()) / 1000 : S.status === 'ended' ? 0 : minutes * 60;
    return h('div', { class: 'host-head' },
      h('div', { class: 'stack', style: 'gap:6px' },
        h('div', { class: 'gothic', style: 'color:var(--gold);font-size:15px' }, 'A GOTHIC ESCAPE ROOM'),
        h('h1', { class: 'host-title' }, 'Escape the Crumbling Cathedral'),
        S.status === 'lobby'
          ? h('div', { class: 'joinurl' }, 'Scan the QR code, or go to', h('div', { style: 'color:var(--gold);white-space:nowrap;font-size:' + (pretty(url).length > 40 ? '22px' : '30px') }, pretty(url)), 'and enter code')
          : h('div', { class: 'joinurl muted' }, `Code ${S.code} · ${S.teams.length} team${S.teams.length === 1 ? '' : 's'} · ${escapedCount} escaped`),
        S.status === 'lobby' ? h('div', { class: 'code' }, S.code) : null,
        controls),
      h('div', { class: 'row', style: 'align-items:flex-start;gap:26px' },
        h('div', { class: 'stack center', style: 'gap:4px' },
          h('div', { class: 'fun muted', style: 'font-size:20px' }, S.status === 'ended' ? 'GAME OVER' : 'ROOF FALLS IN'),
          h('div', { class: 'host-timer', id: 'htimer' }, fmt(left))),
        S.status === 'lobby' ? h('img', { class: 'qr', alt: `QR code for ${full}`, src: `/qr.svg?text=${encodeURIComponent(full)}` }) : null),
      S.status === 'lobby' ? h('div', { style: 'grid-column:1/-1' }, helpPanel(url, full)) : null);
  }

  function makeLane(t) {
    const parts = {
      rank: h('div', { class: 'rank' }),
      crest: h('span', {}),
      name: h('div', { class: 'nm' }),
      sub: h('div', { class: 'sub' }),
      track: h('div', { class: 'track' }),
      token: h('div', { class: 'token' }),
      marks: [],
      status: h('div', { class: 'status' }),
      kick: null,
    };
    ORDER.forEach((id, i) => { const m = h('div', { class: 'mk', style: `left:${pos(i + 1)}` }); parts.marks.push(m); parts.track.append(m); });
    const exit = h('div', { class: 'mk exit', style: `left:${pos(6)}` }, 'EXIT'); parts.marks.push(exit); parts.track.append(exit);
    parts.track.append(parts.token);
    const el = h('div', { class: 'lane' }, parts.rank,
      h('div', { class: 'who' }, parts.crest, h('div', { style: 'min-width:0' }, parts.name, parts.sub)),
      parts.track, parts.status);
    return { el, parts };
  }

  function updateLane(L, t, i) {
    const p = L.parts;
    p.rank.textContent = S.status === 'lobby' ? '' : i + 1;
    p.crest.innerHTML = FX.crest(t.crest, 48);
    p.name.textContent = t.name;
    p.sub.textContent = t.hints.length ? `${t.hints.length} hint${t.hints.length > 1 ? 's' : ''} used` : 'no hints';
    ORDER.forEach((id, k) => { const on = t.solved.includes(id); p.marks[k].classList.toggle('on', on); p.marks[k].textContent = on ? LETTERS[id] : ''; });
    p.marks[5].classList.toggle('on', t.escaped);
    p.token.innerHTML = FX.crest(t.crest, 52);
    p.token.style.left = pos(t.escaped ? 6 : t.solved.length);
    let status;
    if (t.escaped) status = h('span', { class: 'badge esc' }, `Escaped ${fmt(t.scoreS)}`);
    else if (!t.connected) status = h('span', { class: 'badge off' }, 'Offline');
    else if (t.lockedFor > 0 && S.status === 'running') status = h('span', { class: 'badge lock' }, 'KABOOM!');
    else if (S.status === 'lobby') status = h('button', { class: 'btn ghost small', 'aria-label': `Remove ${t.name}`, onclick: () => socket.emit('host:kick', { teamId: t.id }) }, 'Remove');
    else status = h('span', { class: 'badge go' }, `${t.solved.length}/5 doors`);
    p.status.replaceChildren(status);
  }

  function podium() {
    const ranked = S.teams.slice(0, 3);
    if (!ranked.length) return null;
    const spots = [[1, 'linear-gradient(180deg,#E8EDF7,#AEB8CC)', 150, 'Silver'], [0, 'linear-gradient(180deg,#FFE08A,#F5B82E)', 200, 'Gold'], [2, 'linear-gradient(180deg,#F2B27A,#C9773A)', 110, 'Bronze']];
    return h('div', { class: 'podium' }, spots.filter(([idx]) => ranked[idx]).map(([idx, bg, ht]) => {
      const t = ranked[idx];
      return h('div', { class: 'pod' },
        h('span', { class: 'bob', html: FX.crest(t.crest, idx === 0 ? 96 : 74) }),
        h('div', { class: 'nm' }, t.name),
        h('div', { class: 'tm' }, t.escaped ? fmt(t.scoreS) : `${t.solved.length}/5 doors`),
        h('div', { class: 'block', style: `background:${bg};height:${ht}px` }, idx + 1));
    }));
  }

  function answerKey() {
    return h('div', { class: 'card stack', style: 'margin-top:18px' },
      h('h2', { style: 'font-size:30px' }, 'Answer key'),
      h('div', { style: 'font-size:19px;line-height:1.65' },
        h('div', {}, h('b', {}, 'I. '), 'Squeeze: column, arch stone, pushing arms. Stretch: rope, bridge cable, rubber band.'),
        h('div', {}, h('b', {}, 'II. '), 'The pointed arch pushes out less; flying buttresses stop the walls bowing.'),
        h('div', {}, h('b', {}, 'III. '), 'Roof → ribs & pointed arches → flying buttresses → columns & foundations → ground.'),
        h('div', {}, h('b', {}, 'IV. '), 'THRUST: the sideways push at an arch’s feet.'),
        h('div', {}, h('b', {}, 'V. '), 'St. Mary’s: Kitchener · St. Michael’s: Toronto · Centre Block: Ottawa · Notre-Dame: Paris.'),
        h('div', {}, h('b', {}, 'Great Door: '), 'VAULT, a stone ceiling made of crossing ribs.')));
  }

  function render() {
    // Rebuild the header only when something in it changes (keeps the dropdown usable)
    const hk = [S.code, S.status, S.teams.length, S.teams.filter((t) => t.escaped).length, minutes, S.publicUrl, lanPick, (S.lan || []).map((a) => a.address).join()].join('|');
    if (hk !== headKey || !headEl) { headKey = hk; const n = header(); if (headEl) headEl.replaceWith(n); headEl = n; }
    if (!lanesEl) lanesEl = h('div', { class: 'lanes' });
    if (!extraEl) extraEl = h('div');
    if (!app.contains(headEl)) app.replaceChildren(headEl, lanesEl, extraEl);

    const ids = new Set(S.teams.map((t) => t.id));
    for (const [id, L] of lanes) if (!ids.has(id)) { L.el.remove(); lanes.delete(id); }
    if (!S.teams.length) lanesEl.replaceChildren(h('div', { class: 'card empty' }, 'No teams yet! Scan the QR code or type the address to join.'));
    else {
      if (lanesEl.querySelector('.empty')) lanesEl.replaceChildren();
      S.teams.forEach((t, i) => {
        let L = lanes.get(t.id);
        if (!L) { L = makeLane(t); lanes.set(t.id, L); }
        updateLane(L, t, i);
        lanesEl.append(L.el); // keeps rank order without recreating the lane
      });
    }
    extraEl.replaceChildren(...(S.status === 'ended' ? [podium(), answerKey()].filter(Boolean) : []));
  }

  setInterval(() => {
    if (!S) return;
    const el = document.getElementById('htimer');
    if (el && S.status === 'running') {
      const left = (S.endsAt - now()) / 1000;
      el.textContent = fmt(left);
      el.classList.toggle('low', left <= 60);
    }
  }, 250);
})();
