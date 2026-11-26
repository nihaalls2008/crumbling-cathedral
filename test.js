// End-to-end check: host + 2 teams play a full game against a running server.
const { io } = require('socket.io-client');
const URL = process.env.URL || 'http://localhost:3000';
const call = (s, ev, data) => new Promise((r) => s.emit(ev, data, r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok -', m); };

(async () => {
  const host = io(URL); let hs = null; host.on('host:state', (s) => (hs = s));
  const created = await call(host, 'host:create', {});
  assert(created.ok && /^[A-Z]{4}$/.test(created.code), 'host creates a 4-letter room');

  const a = io(URL), b = io(URL); let as = null; a.on('player:state', (s) => (as = s));
  assert(!(await call(a, 'player:join', { code: 'ZZZZ', name: 'x' })).ok, 'bad code rejected');
  const ja = await call(a, 'player:join', { code: created.code.toLowerCase(), name: 'Flying Buttresses' });
  assert(ja.ok, 'team A joins (lowercase code ok)');
  assert(!(await call(b, 'player:join', { code: created.code, name: 'flying buttresses' })).ok, 'duplicate team name rejected');
  assert((await call(b, 'player:join', { code: created.code, name: 'Gargoyles' })).ok, 'team B joins');
  await wait(100);
  assert(hs.teams.length === 2, 'host sees 2 teams');

  assert(!(await call(a, 'player:answer', { puzzleId: 'forces', answer: ['C', 'T', 'C', 'T', 'C', 'T'] })).ok, 'answers refused before start');
  host.emit('host:start', { minutes: 5 }); await wait(100);
  assert(hs.status === 'running' && as.status === 'running', 'game running for host and player');

  const wrong = await call(a, 'player:answer', { puzzleId: 'forces', answer: ['T', 'T', 'C', 'T', 'C', 'T'] });
  assert(wrong.ok && !wrong.correct, 'wrong answer marked wrong');
  const locked = await call(a, 'player:answer', { puzzleId: 'forces', answer: ['C', 'T', 'C', 'T', 'C', 'T'] });
  assert(locked.locked, 'team locked out after wrong answer');

  // Team B plays a clean game
  const answers = {
    forces: ['C', 'T', 'C', 'T', 'C', 'T'],
    wall: { arch: 'pointed', fix: 'buttress' },
    loadpath: ['roof', 'ribs', 'buttress', 'columns', 'ground'],
    glass: ' thrust ',
    map: { stmary: 'kitchener', stmichael: 'toronto', centre: 'ottawa', notredame: 'paris' },
  };
  assert(!(await call(b, 'player:answer', { puzzleId: 'final', answer: 'VAULT' })).ok, 'final door refused before all doors');
  const hint = await call(b, 'player:hint', { puzzleId: 'glass' });
  assert(hint.ok && hint.hint.length > 10, 'hint returned');
  let letters = '';
  for (const [id, ans] of Object.entries(answers)) {
    const r = await call(b, 'player:answer', { puzzleId: id, answer: ans });
    assert(r.correct, `door ${id} opens with letter ${r.letter}`); letters += r.letter;
  }
  assert(letters === 'TLAVU', 'letters come out scrambled (TLAVU)');
  const fin = await call(b, 'player:answer', { puzzleId: 'final', answer: 'vault' });
  assert(fin.correct, 'team B escapes');
  await wait(100);
  const tb = hs.teams.find((t) => t.name === 'Gargoyles');
  assert(tb.escaped && tb.scoreS >= 30 && hs.teams[0].name === 'Gargoyles', 'host ranks escaped team first with hint penalty');

  // Reconnect keeps progress
  a.disconnect(); await wait(100);
  assert(hs.teams.find((t) => t.name === 'Flying Buttresses').connected === 0, 'host shows disconnect');
  const a2 = io(URL); let a2s = null; a2.on('player:state', (s) => (a2s = s));
  assert((await call(a2, 'player:join', { code: created.code, teamId: ja.teamId })).ok, 'team A rejoins with saved id');
  await wait(100);
  assert(a2s.team.name === 'Flying Buttresses', 'rejoined team keeps its name');

  host.emit('host:end'); await wait(100);
  assert(hs.status === 'ended' && a2s.status === 'ended', 'host ends game for everyone');
  host.emit('host:reset'); await wait(100);
  assert(hs.status === 'lobby' && hs.teams.every((t) => !t.solved.length), 'reset clears progress, keeps teams');

  // Host resume after page refresh
  const host2 = io(URL);
  assert((await call(host2, 'host:resume', { code: created.code, hostKey: created.hostKey })).ok, 'host can resume after refresh');
  assert(!(await call(host2, 'host:resume', { code: created.code, hostKey: 'nope' })).ok, 'wrong host key rejected');

  const res = await fetch(URL + '/qr.svg?text=hello'); const svg = await res.text();
  assert(res.ok && svg.includes('<svg'), 'QR code endpoint works');
  for (const p of ['/', '/host', '/player.js', '/host.js', '/style.css', '/socket.io/socket.io.js']) {
    const r = await fetch(URL + p); assert(r.ok, `GET ${p}`);
  }
  console.log('\nAll checks passed.'); process.exit(0);
})();
