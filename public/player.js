/* Player client: Escape the Crumbling Cathedral */
(() => {
  const socket = io();
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const overlayBox = document.getElementById('overlayBox');
  const topbar = document.getElementById('topbar');

  const DOORS = [
    { id: 'forces', num: 'DOOR I', name: 'The Mason’s Test', color: '#D93B5C' },
    { id: 'wall', num: 'DOOR II', name: 'The Bowing Wall', color: '#2F74E0' },
    { id: 'loadpath', num: 'DOOR III', name: 'The Falling Weight', color: '#D88A0C' },
    { id: 'glass', num: 'DOOR IV', name: 'The Glassmaker’s Code', color: '#8152DA' },
    { id: 'map', num: 'DOOR V', name: 'The Pilgrim’s Map', color: '#169E62' },
  ];
  const SCRAMBLE = ['T', 'L', 'A', 'V', 'U'];
  const CREST_COLORS = Object.keys(FX.COLORS);
  const CREST_ICONS = Object.keys(FX.ICONS);

  let S = null, offset = 0, session = loadSession();
  let view = 'join', currentKey = '', prevStatus = null, slotsKey = null, lastTick = -1;
  let crestPick = { color: CREST_COLORS[Math.floor(Math.random() * 6)], icon: CREST_ICONS[Math.floor(Math.random() * 6)] };

  // ---------- helpers ----------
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
  const svg = (html, cls) => h('span', { class: cls || 'ico', html });
  const now = () => Date.now() + offset;
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function loadSession() { try { return JSON.parse(localStorage.getItem('ecc-session') || 'null'); } catch { return null; } }
  function saveSession(v) { session = v; try { v ? localStorage.setItem('ecc-session', JSON.stringify(v)) : localStorage.removeItem('ecc-session'); } catch {} }
  function showOverlay(...kids) { overlayBox.replaceChildren(...kids); overlay.classList.remove('hidden'); }
  function hideOverlay() { overlay.classList.add('hidden'); overlay.querySelectorAll('.rock').forEach((r) => r.remove()); }
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  function screenShake() { document.body.classList.remove('screen-shake'); void document.body.offsetWidth; document.body.classList.add('screen-shake'); }
  const solved = (id) => !!S && S.team.solved.includes(id);
  const letterOf = (id) => (S.team.letters.find((l) => l.id === id) || {}).letter;

  // ---------- connection ----------
  socket.on('connect', () => {
    if (session && session.code && session.teamId) {
      socket.emit('player:join', { code: session.code, teamId: session.teamId }, (r) => {
        if (!r.ok) { saveSession(null); S = null; view = 'join'; render(true); }
      });
    }
  });
  socket.on('player:state', (st) => {
    S = st; offset = st.serverNow - Date.now();
    if (prevStatus === 'lobby' && st.status === 'running') startSplash();
    if (st.status === 'running' && prevStatus !== 'running') view = 'doors';
    prevStatus = st.status;
    if (st.status !== 'running' && (view.startsWith('puzzle') || view === 'final')) view = 'doors';
    render(false);
  });
  socket.on('player:kicked', () => { saveSession(null); S = null; view = 'join'; hideOverlay(); render(true); });

  function startSplash() {
    FX.sound.start(); FX.buzz([80, 60, 80]);
    showOverlay(h('div', { class: 'card stack' },
      h('div', { class: 'big' }, 'GO!'),
      h('div', { class: 'fun', style: 'font-size:24px' }, 'The roof is cracking!'),
      h('div', {}, 'Open all 5 doors and escape before it falls.')));
    setTimeout(() => { if (!document.getElementById('lockCount')) hideOverlay(); }, 1800);
  }

  // ---------- render ----------
  function render(force) {
    let key;
    if (!S) key = 'join';
    else if (S.team.escaped) key = 'escaped';
    else if (S.status === 'lobby') key = 'lobby';
    else if (S.status === 'ended') key = 'ended';
    else key = view;
    updateTopbar();
    if (!force && key === currentKey && key !== 'doors' && key !== 'lobby') return;
    const changed = key !== currentKey;
    currentKey = key;
    if (changed) window.scrollTo(0, 0);
    document.body.classList.toggle('danger', false);
    if (key === 'join') return renderJoin();
    if (key === 'lobby') return renderLobby();
    if (key === 'escaped') return renderEscaped(changed);
    if (key === 'ended') return renderEnded(changed);
    if (key === 'doors') return renderDoors();
    if (key === 'final') return renderFinal();
    if (key.startsWith('puzzle:')) return renderPuzzle(key.slice(7));
  }

  function updateTopbar() {
    const running = S && S.status === 'running' && !S.team.escaped;
    topbar.classList.toggle('hidden', !running);
    if (!running) { document.body.classList.remove('danger'); return; }
    const k = S.team.letters.map((l) => l.id).join(',');
    if (k !== slotsKey) {
      slotsKey = k;
      document.getElementById('tbSlots').replaceChildren(...DOORS.map((d) => {
        const got = letterOf(d.id);
        return h('div', { class: 'slot' + (got ? ' got' : ''), 'aria-label': got ? `Letter ${got}` : 'Letter not found yet' }, got || '?');
      }));
    }
    const mb = document.getElementById('muteBtn');
    mb.innerHTML = FX.icon(FX.isMuted() ? 'mute' : 'sound', 22);
    mb.setAttribute('aria-label', FX.isMuted() ? 'Turn sound on' : 'Turn sound off');
    tick();
  }
  document.getElementById('muteBtn').addEventListener('click', () => { FX.unlock(); FX.setMuted(!FX.isMuted()); updateTopbar(); });

  function tick() {
    if (!S) return;
    if (S.status === 'running' && S.endsAt && !S.team.escaped) {
      const left = (S.endsAt - now()) / 1000;
      const t = document.getElementById('tbTimer');
      t.textContent = fmt(left); t.classList.toggle('low', left <= 60);
      const pct = Math.max(0, Math.min(100, (left / (S.durationS || 600)) * 100));
      const bar = document.getElementById('roofFill');
      bar.style.width = pct + '%';
      bar.style.setProperty('--c', pct > 50 ? '#22B573' : pct > 20 ? '#F5B82E' : '#E04563');
      document.getElementById('roofPct').textContent = Math.ceil(pct) + '%';
      document.body.classList.toggle('danger', left <= 60 && left > 0);
      const sec = Math.ceil(left);
      if (sec <= 10 && sec > 0 && sec !== lastTick) { lastTick = sec; FX.sound.tick(); }
    }
    const lockLeft = Math.ceil((S.team.lockoutUntil - now()) / 1000);
    const lockEl = document.getElementById('lockCount');
    if (lockLeft > 0 && S.status === 'running' && !S.team.escaped) {
      if (!lockEl) {
        showOverlay(h('div', { class: 'card stack' },
          h('div', { class: 'fun', style: 'font-size:30px;color:#FF8FA3' }, 'CRACK! KABOOM!'),
          h('div', {}, 'Wrong answer! Falling stone is blocking the door. Huddle up and check your thinking.'),
          h('div', { class: 'big', id: 'lockCount' }, lockLeft),
          h('div', { class: 'small muted' }, 'seconds until the dust settles')));
        for (let i = 0; i < 14; i++) overlay.append(h('div', { class: 'rock', style: `left:${Math.random() * 100}%;--s:${10 + Math.random() * 22}px;--d:${1.1 + Math.random() * 1.4}s;--dl:${Math.random() * 1.2}s` }));
      } else lockEl.textContent = lockLeft;
    } else if (lockEl) hideOverlay();
  }
  setInterval(tick, 250);

  // ---------- screens ----------
  function crestPickerUI(onChange) {
    const preview = h('div', { class: 'crest-preview' });
    const colorRow = h('div', { class: 'crest-picker', role: 'group', 'aria-label': 'Crest colour' });
    const iconRow = h('div', { class: 'crest-picker', role: 'group', 'aria-label': 'Crest symbol' });
    function draw() {
      colorRow.replaceChildren(...CREST_COLORS.map((c) => h('button', { type: 'button', class: 'swatch-btn', 'aria-label': c, 'aria-pressed': String(crestPick.color === c), onclick: () => { crestPick.color = c; FX.unlock(); FX.sound.click(); draw(); onChange(); } }, h('span', { style: `background:${FX.COLORS[c]}` }))));
      iconRow.replaceChildren(...CREST_ICONS.map((i) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': i, 'aria-pressed': String(crestPick.icon === i), onclick: () => { crestPick.icon = i; FX.unlock(); FX.sound.click(); draw(); onChange(); } }, svg(`<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="#fff">${FX.ICONS[i]}</svg>`, ''))));
    }
    draw();
    return { preview, colorRow, iconRow };
  }

  function renderJoin() {
    const params = new URLSearchParams(location.search);
    const err = h('div', { class: 'error', role: 'alert' });
    const code = h('input', { type: 'text', id: 'code', class: 'code-input', maxlength: '4', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', placeholder: 'ABCD', value: (params.get('code') || '').toUpperCase() });
    const name = h('input', { type: 'text', id: 'team', maxlength: '24', autocomplete: 'off', placeholder: 'e.g. The Flying Buttresses' });
    const picker = crestPickerUI(drawPreview);
    function drawPreview() {
      picker.preview.replaceChildren(svg(FX.crest(crestPick, 64), 'bob'),
        h('div', {}, h('div', { class: 'small muted' }, 'Your team crest'), h('div', { class: 'name' }, name.value.trim() || 'Your team name')));
    }
    name.addEventListener('input', drawPreview); drawPreview();
    const btn = h('button', { class: 'btn', type: 'submit', style: 'width:100%' }, 'Enter the cathedral!');
    const form = h('form', { class: 'card stack', onsubmit: (e) => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true; FX.unlock();
      socket.emit('player:join', { code: code.value, name: name.value, crest: crestPick }, (r) => {
        btn.disabled = false;
        if (!r.ok) { err.textContent = r.error; shake(form); FX.sound.wrong(); FX.buzz(120); return; }
        FX.sound.correct(); saveSession({ code: r.code, teamId: r.teamId }); view = 'doors';
      });
    } },
      h('label', { for: 'code' }, '1. Game code (look at the big screen)'), code,
      h('label', { for: 'team' }, '2. Team name'), name,
      h('div', { style: 'font-weight:700;font-size:15px' }, '3. Design your crest'),
      picker.colorRow, picker.iconRow, picker.preview, err, btn);
    app.replaceChildren(
      h('div', { class: 'hero' },
        h('div', { class: 'gothic kicker' }, 'A GOTHIC ESCAPE ROOM'),
        h('h1', {}, 'Escape the Crumbling Cathedral'),
        h('div', { html: FX.cathedral })),
      form);
  }

  function renderLobby() {
    app.replaceChildren(
      h('div', { class: 'hero stack', style: 'align-items:center' },
        svg(FX.crest(S.team.crest, 110), 'bob'),
        h('h1', { style: 'font-size:clamp(30px,8vw,44px)' }, `${S.team.name} is in!`),
        h('div', { class: 'fun', style: 'font-size:20px;color:var(--gold)' }, 'Waiting for the master builder', h('span', { class: 'dots' }, h('span', {}, '.'), h('span', {}, '.'), h('span', {}, '.'))),
        h('div', { class: 'muted' }, `${S.teamsCount} team${S.teamsCount === 1 ? '' : 's'} in the cathedral`)),
      h('div', { class: 'card stack' },
        h('div', { class: 'story' }, h('b', {}, 'The year is 1250. '), 'You are apprentice builders inside a giant stone cathedral. A storm has cracked the walls, and the roof is about to fall! Solve the puzzle behind each door to earn a letter, then unscramble your letters to open the Great Door.'),
        h('div', { class: 'rules' },
          h('div', { class: 'rule' }, h('span', { class: 'fun' }, '5 doors'), 'any order'),
          h('div', { class: 'rule' }, h('span', { class: 'fun' }, '15 sec'), 'stuck after a wrong answer'),
          h('div', { class: 'rule' }, h('span', { class: 'fun' }, `+${S.hintPenaltyS} sec`), 'for each hint'))));
  }

  function renderDoors() {
    const all = DOORS.every((d) => solved(d.id));
    const doors = DOORS.map((d) => {
      const done = solved(d.id);
      return h('button', { class: 'door ' + (done ? 'solved' : 'locked'), style: `--c:${d.color}`, 'aria-label': `${d.num}: ${d.name}, ${done ? 'unlocked, letter ' + letterOf(d.id) : 'locked'}`, onclick: () => { FX.unlock(); FX.sound.click(); view = 'puzzle:' + d.id; render(true); } },
        done ? h('div', { class: 'medal' }, letterOf(d.id)) : null,
        h('div', { class: 'dico', html: FX.icon(d.id, 30, 2.2) }),
        h('div', { class: 'num' }, d.num), h('div', { class: 'name' }, d.name),
        h('div', { class: 'lock', html: FX.icon(done ? 'open' : 'lock', 14, 2.5) + (done ? ' Open' : ' Locked') }));
    });
    if (all) doors.push(h('button', { class: 'door final', onclick: () => { FX.sound.click(); view = 'final'; render(true); } },
      h('div', { class: 'dico', html: FX.icon('trophy', 30, 2.2) }),
      h('div', { class: 'num' }, 'THE GREAT DOOR'), h('div', { class: 'name', style: 'font-size:24px' }, 'Unscramble your letters to escape!'),
      h('div', { class: 'lock' }, 'Tap to open')));
    app.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'progress-note' },
        h('h1', { style: 'font-size:30px' }, all ? 'Every door is open!' : 'Pick a door'),
        h('span', { class: 'ptag', style: '--c:#2E3A88' }, svg(FX.crest(S.team.crest, 22), ''), `${S.team.solved.length}/5`)),
      h('div', { class: 'muted small' }, all ? 'Run to the Great Door!' : 'Any order works. Split up the thinking!'),
      h('div', { class: 'doors' }, doors)));
  }

  function puzzleShell(door, intro, body, getAnswer) {
    const card = h('div', { class: 'card stack puzzle' });
    const err = h('div', { class: 'error', role: 'alert' });
    const hintArea = h('div');
    function drawHint() {
      const text = S && S.team.hintText[door.id];
      hintArea.replaceChildren(text
        ? h('div', { class: 'hintbox' }, svg(FX.icon('hint', 22), ''), h('div', {}, h('b', {}, 'Hint: '), text))
        : h('button', { class: 'btn ghost small', type: 'button', style: 'width:100%', onclick: askHint }, svg(FX.icon('hint', 20)), `Need a hint? (+${S.hintPenaltyS} sec)`));
    }
    function askHint() {
      showOverlay(h('div', { class: 'card stack' },
        h('div', { class: 'fun', style: 'font-size:28px' }, 'Use a hint?'),
        h('div', {}, `It adds ${S.hintPenaltyS} seconds to your final time.`),
        h('div', { class: 'choice-grid' },
          h('button', { class: 'btn ghost', onclick: hideOverlay }, 'Keep trying'),
          h('button', { class: 'btn', onclick: () => { hideOverlay(); socket.emit('player:hint', { puzzleId: door.id }, (r) => { if (r.ok) { FX.sound.hint(); S.team.hintText[door.id] = r.hint; drawHint(); } }); } }, 'Show hint'))));
    }
    const submit = h('button', { class: 'btn green', type: 'button', style: 'width:100%', html: FX.icon('lock', 22, 2.5).replace('<svg', '<svg class="ico" style="margin-right:8px;vertical-align:-4px"') + 'Try the lock' });
    submit.addEventListener('click', () => {
      err.textContent = '';
      const ans = getAnswer();
      if (ans === undefined) { err.textContent = 'Finish every part before you try the lock!'; shake(card); return; }
      submit.disabled = true;
      socket.emit('player:answer', { puzzleId: door.id, answer: ans }, (r) => {
        submit.disabled = false;
        if (!r.ok) { if (!r.locked) err.textContent = r.error || 'Try again.'; return; }
        if (!r.correct) { FX.sound.wrong(); FX.buzz([200, 80, 200]); screenShake(); return; }
        celebrate(r.letter);
      });
    });
    drawHint();
    card.append(
      h('div', { class: 'row', style: 'justify-content:space-between' },
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => { view = 'doors'; render(true); } }, '← Doors'),
        h('span', { class: 'ptag gothic', style: `--c:${door.color}` }, svg(FX.icon(door.id, 16, 2.5), ''), door.num)),
      h('h2', {}, door.name), h('div', { class: 'story' }, intro), body, err,
      solved(door.id) ? h('div', { class: 'hintbox' }, `Already unlocked! Your letter is ${letterOf(door.id)}.`) : submit,
      solved(door.id) ? null : hintArea);
    app.replaceChildren(card);
  }

  function celebrate(letter) {
    FX.sound.correct(); FX.buzz(60); FX.confetti(110);
    showOverlay(h('div', { class: 'card stack' },
      h('div', { class: 'fun', style: 'font-size:30px' }, 'The door creaks open!'),
      h('div', {}, 'Carved above the doorway is the letter…'),
      h('div', { class: 'letter-reveal' }, letter),
      h('button', { class: 'btn', onclick: () => { hideOverlay(); view = 'doors'; render(true); } }, 'Back to the doors')));
  }

  // ---------- puzzles ----------
  function renderPuzzle(id) {
    const door = DOORS.find((d) => d.id === id);
    if (id === 'forces') {
      const items = ['A stone column holding up the roof', 'A rope lifting a bucket of stone', 'A wedge-shaped stone in an arch', 'A suspension bridge cable', 'Your arms when you push against a wall', 'A stretched rubber band'];
      const picks = items.map(() => null);
      const rows = items.map((label, i) => {
        const bC = h('button', { class: 'opt sq', type: 'button', 'aria-pressed': 'false', html: FX.icon('forces', 18, 2.5) + '<span>Squeeze</span>' });
        const bT = h('button', { class: 'opt st', type: 'button', 'aria-pressed': 'false', html: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 12H2M5 8l-4 4 4 4M14 12h8M19 8l4 4-4 4"/></svg><span>Stretch</span>' });
        const set = (v) => { FX.sound.click(); picks[i] = v; bC.classList.toggle('on', v === 'C'); bT.classList.toggle('on', v === 'T'); bC.setAttribute('aria-pressed', v === 'C'); bT.setAttribute('aria-pressed', v === 'T'); };
        bC.onclick = () => set('C'); bT.onclick = () => set('T');
        return h('div', { class: 'item' }, h('div', { class: 'label' }, `${i + 1}. ${label}`), h('div', { class: 'toggle' }, bC, bT));
      });
      return puzzleShell(door, h('span', {}, 'The master mason blocks the door: ', h('b', {}, '“Prove you know your forces!”'), ' Is each thing being SQUEEZED (compression) or STRETCHED (tension)?'),
        h('div', { class: 'stack' }, rows), () => (picks.includes(null) ? undefined : picks));
    }

    if (id === 'wall') {
      let arch = null, fix = null;
      const roundSvg = '<svg aria-hidden="true" width="110" height="90" viewBox="0 0 110 90"><path d="M10 88V50a45 45 0 0 1 90 0v38" fill="none" stroke="#F5C451" stroke-width="9" stroke-linecap="round"/><path d="M2 84l8-6M108 84l-8-6" stroke="#FF8FA3" stroke-width="4" stroke-linecap="round"/></svg>';
      const pointSvg = '<svg aria-hidden="true" width="110" height="90" viewBox="0 0 110 90"><path d="M10 88V48C10 24 30 8 55 2C80 8 100 24 100 48v40" fill="none" stroke="#F5C451" stroke-width="9" stroke-linecap="round"/><path d="M55 20v20M49 34l6 6 6-6" stroke="#8FD6FF" stroke-width="4" stroke-linecap="round" fill="none"/></svg>';
      const a1 = h('button', { class: 'opt', type: 'button', html: roundSvg + '<span>Arch 1: round</span>' });
      const a2 = h('button', { class: 'opt', type: 'button', html: pointSvg + '<span>Arch 2: pointed</span>' });
      const setArch = (v) => { FX.sound.click(); arch = v; a1.classList.toggle('on', v === 'round'); a2.classList.toggle('on', v === 'pointed'); };
      a1.onclick = () => setArch('round'); a2.onclick = () => setArch('pointed');
      const fixes = [['window', 'Make the windows bigger'], ['buttress', 'Build flying buttresses outside'], ['roof', 'Pile more stone on the roof'], ['columns', 'Remove some columns']];
      const fixBtns = fixes.map(([v, label]) => h('button', { class: 'opt', type: 'button', onclick: () => { FX.sound.click(); fix = v; fixBtns.forEach((b, i) => b.classList.toggle('on', fixes[i][0] === v)); } }, label));
      return puzzleShell(door, h('span', {}, 'Uh oh! The walls of this hallway are ', h('b', {}, 'bowing OUTWARD'), ' and cracks are spreading. Answer both questions to save it!'),
        h('div', { class: 'stack' },
          h('div', { class: 'fun', style: 'font-size:19px' }, '1. Which arch pushes outward on the walls LESS?'),
          h('div', { class: 'arches' }, a1, a2),
          h('div', { class: 'fun', style: 'font-size:19px' }, '2. What should you build to stop the walls bowing out?'),
          h('div', { class: 'choice-grid' }, fixBtns)),
        () => (arch && fix ? { arch, fix } : undefined));
    }

    if (id === 'loadpath') {
      const steps = [['ground', 'The ground'], ['buttress', 'Flying buttresses catch the sideways push'], ['roof', 'Heavy roof and stone ceiling'], ['columns', 'Columns and foundations'], ['ribs', 'Stone ribs and pointed arches']];
      let order = [];
      const seq = h('div', { class: 'seq', 'aria-live': 'polite' });
      const pool = h('div', { class: 'stack' });
      function draw() {
        seq.replaceChildren(...(order.length ? [h('div', { class: 'muted small center' }, 'Tapped the wrong one? Tap it here to take it back.'), ...order.map((sid, i) => h('button', { class: 'chip', type: 'button', style: 'cursor:pointer;text-align:left;font:inherit;font-weight:700;width:100%;border:0;display:block', 'aria-label': `Remove step ${i + 1}: ${steps.find((s) => s[0] === sid)[1]}`, onclick: () => { FX.sound.click(); order = order.filter((x) => x !== sid); draw(); } }, `${i + 1}. ${steps.find((s) => s[0] === sid)[1]}`, h('span', { 'aria-hidden': 'true', style: 'float:right;opacity:.6;margin-left:10px' }, '✕')))] : [h('div', { class: 'muted small center', style: 'padding:8px' }, 'Tap the steps below in order, starting at the TOP of the building')]));
        pool.replaceChildren(...steps.filter((s) => !order.includes(s[0])).map(([sid, label]) => h('button', { class: 'opt', type: 'button', onclick: () => { FX.sound.click(); order.push(sid); draw(); } }, label)));
      }
      draw();
      return puzzleShell(door, h('span', {}, 'A huge stone just crashed down from the ceiling! To survive, trace the path the cathedral’s ', h('b', {}, 'weight'), ' takes from the very top all the way to the ground.'),
        h('div', { class: 'stack' }, seq, pool, h('button', { class: 'btn ghost small', type: 'button', onclick: () => { order = []; draw(); } }, 'Start over')),
        () => (order.length === steps.length ? order : undefined));
    }

    if (id === 'glass') {
      const key = [['#E04563', 'T'], ['#F07C35', 'A'], ['#F5B82E', 'U'], ['#22B573', 'R'], ['#2BC0CC', 'E'], ['#3F86F0', 'H'], ['#9363E6', 'S'], ['#EE6AC0', 'N']];
      const panes = ['#E04563', '#3F86F0', '#22B573', '#F5B82E', '#9363E6', '#E04563'];
      const input = h('input', { type: 'text', class: 'word-input', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'SECRET WORD' });
      return puzzleShell(door, h('span', {}, 'The glassmaker hid a ', h('b', {}, 'secret word'), ' in this window. Use the colour key to read the panes from left to right. It names a force you learned today!'),
        h('div', { class: 'stack' },
          h('div', { class: 'glass', role: 'img', 'aria-label': 'Window panes, left to right: red, blue, green, gold, purple, red' }, panes.map((c) => h('div', { class: 'pane', style: `background:${c}` }))),
          h('div', { class: 'small muted' }, 'Colour key'),
          h('div', { class: 'key' }, key.map(([c, l]) => h('div', { class: 'keyitem' }, h('span', { class: 'swatch', style: `background:${c}` }), l))),
          input),
        () => (input.value.trim() ? input.value : undefined));
    }

    if (id === 'map') {
      const cities = [['', 'Pick a city…'], ['ottawa', 'Ottawa, Canada'], ['paris', 'Paris, France'], ['kitchener', 'Kitchener, Canada'], ['london', 'London, England'], ['toronto', 'Toronto, Canada'], ['montreal', 'Montreal, Canada']];
      const builds = [['stmary', 'St. Mary’s Church', 'Gothic Revival, near your school!'], ['notredame', 'Notre-Dame Cathedral', 'begun 1163, rebuilt after the 2019 fire'], ['centre', 'Parliament’s Centre Block', 'home of Canada’s government'], ['stmichael', 'St. Michael’s Cathedral Basilica', 'built 1845–1848']];
      const sels = {};
      const rows = builds.map(([bid, label, sub]) => {
        const sel = h('select', { id: 'm-' + bid, onchange: () => FX.sound.click() }, cities.map(([v, l]) => h('option', { value: v }, l)));
        sels[bid] = sel;
        return h('div', { class: 'item' }, h('label', { for: 'm-' + bid }, label, h('div', { class: 'small muted', style: 'font-weight:400' }, sub)), sel);
      });
      return puzzleShell(door, h('span', {}, 'A pilgrim’s map shows Gothic buildings around the world, but the rain ', h('b', {}, 'washed the labels away'), '! Match each building to its city.'),
        h('div', { class: 'stack' }, rows),
        () => { const a = {}; for (const [bid] of builds) { if (!sels[bid].value) return undefined; a[bid] = sels[bid].value; } return a; });
    }
  }

  function renderFinal() {
    const card = h('div', { class: 'card stack puzzle' });
    const err = h('div', { class: 'error', role: 'alert' });
    const input = h('input', { type: 'text', class: 'word-input', maxlength: '8', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: '_ _ _ _ _', 'aria-label': 'Final password' });
    const btn = h('button', { class: 'btn', type: 'button', style: 'width:100%' }, 'Open the Great Door!');
    btn.addEventListener('click', () => {
      err.textContent = '';
      if (!input.value.trim()) { shake(card); return; }
      btn.disabled = true;
      socket.emit('player:answer', { puzzleId: 'final', answer: input.value }, (r) => {
        btn.disabled = false;
        if (!r.ok) { if (!r.locked) err.textContent = r.error || 'Try again.'; return; }
        if (!r.correct) { FX.sound.wrong(); FX.buzz([200, 80, 200]); screenShake(); }
      });
    });
    card.append(
      h('button', { class: 'btn ghost small', type: 'button', style: 'align-self:flex-start', onclick: () => { view = 'doors'; render(true); } }, '← Doors'),
      h('h2', {}, 'The Great Door'),
      h('div', { class: 'story' }, 'Your five letters are scrambled! Rearrange them to spell the name of a ', h('b', {}, 'stone ceiling made of crossing ribs'), '. Say it out loud, then type it.'),
      h('div', { class: 'tiles' }, SCRAMBLE.map((l) => h('div', { class: 'tile' }, l))),
      input, err, btn);
    app.replaceChildren(card);
  }

  function renderEscaped(first) {
    const t = S.team;
    if (first) { FX.sound.win(); FX.buzz([100, 50, 100, 50, 300]); FX.confetti(220); setTimeout(() => FX.confetti(160), 900); }
    app.replaceChildren(h('div', { class: 'card stack center', style: 'margin-top:24px;align-items:center' },
      h('div', { class: 'trophy bob', html: FX.icon('trophy', 96, 1.8) }),
      h('h1', { style: 'font-size:44px' }, 'You escaped!'),
      h('div', { class: 'row', style: 'justify-content:center' }, svg(FX.crest(t.crest, 44), ''), h('span', { class: 'fun', style: 'font-size:24px' }, t.name)),
      h('div', { class: 'big' }, fmt(t.scoreS)),
      h('div', { class: 'muted' }, t.hints.length ? `${fmt(t.elapsedS)} + ${t.hints.length} hint${t.hints.length > 1 ? 's' : ''} × ${S.hintPenaltyS} sec` : 'No hints used. True master builders!'),
      h('div', { class: 'story' }, 'The cathedral held because every arch was braced. Look at the big screen to see where your team ranks!')));
  }

  function renderEnded(first) {
    if (first) { FX.sound.wrong(); screenShake(); }
    app.replaceChildren(h('div', { class: 'card stack center', style: 'margin-top:24px' },
      h('h1', { style: 'font-size:38px' }, 'CRASH! The roof fell…'),
      h('div', { class: 'big' }, `${S.team.solved.length}/5`),
      h('div', {}, 'doors unlocked. Nice effort, apprentices! Look at the big screen and let’s go over the answers together.')));
  }

  render(true);
})();
