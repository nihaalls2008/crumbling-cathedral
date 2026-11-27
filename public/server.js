// Escape the Crumbling Cathedral - multiplayer escape room server
// Run: npm install && npm start   then open http://localhost:3000/host
const path = require('path');
const http = require('http');
const os = require('os');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/host', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));
app.get('/health', (_req, res) => res.send('ok'));
// Short join links: /ABCD  ->  join page with the code filled in
app.get('/:code', (req, res, next) => {
  if (/^[A-Za-z]{4}$/.test(req.params.code)) return res.redirect('/?code=' + req.params.code.toUpperCase());
  next();
});
app.get('/qr.svg', async (req, res) => {
  try {
    const svg = await QRCode.toString(String(req.query.text || '').slice(0, 300), { type: 'svg', margin: 1, color: { dark: '#141B33', light: '#FFFFFF' } });
    res.type('image/svg+xml').send(svg);
  } catch { res.status(400).end(); }
});
const server = http.createServer(app);
const io = new Server(server);

// ---------- Puzzles (answers stay on the server) ----------
const WRONG_LOCKOUT_MS = 15000; // wait after a wrong answer
const HINT_PENALTY_S = 30;      // seconds added to final time per hint
const FINAL_WORD = 'VAULT';
const CREST_COLORS = ['ruby', 'sapphire', 'emerald', 'gold', 'purple', 'orange'];
const CREST_ICONS = ['star', 'crown', 'flame', 'bolt', 'key', 'arch'];
function cleanCrest(c) {
  const color = c && CREST_COLORS.includes(c.color) ? c.color : CREST_COLORS[Math.floor(Math.random() * CREST_COLORS.length)];
  const icon = c && CREST_ICONS.includes(c.icon) ? c.icon : CREST_ICONS[Math.floor(Math.random() * CREST_ICONS.length)];
  return { color, icon };
}

const PUZZLES = [
  {
    id: 'forces', letter: 'T',
    check: (a) => Array.isArray(a) && a.join(',') === 'C,T,C,T,C,T',
    hint: 'Compression = squeezed or pushed together. Tension = pulled or stretched. Which ones are being pulled?',
  },
  {
    id: 'wall', letter: 'L',
    check: (a) => a && a.arch === 'pointed' && a.fix === 'buttress',
    hint: 'The steeper the arch, the more weight goes straight down. And the outside stone "arm" that pushes back has a flying name...',
  },
  {
    id: 'loadpath', letter: 'A',
    check: (a) => Array.isArray(a) && a.join(',') === 'roof,ribs,buttress,columns,ground',
    hint: 'Start at the very top of the building and follow the weight all the way down to the dirt.',
  },
  {
    id: 'glass', letter: 'V',
    check: (a) => typeof a === 'string' && a.trim().toUpperCase() === 'THRUST',
    hint: 'Use the colour key to turn each pane into a letter, left to right. It is the sideways push at the feet of an arch.',
  },
  {
    id: 'map', letter: 'U',
    check: (a) => a && a.stmary === 'kitchener' && a.stmichael === 'toronto' && a.centre === 'ottawa' && a.notredame === 'paris',
    hint: 'The closest one is just down the road from your school. The government one is in Canada’s capital.',
  },
];

// ---------- Rooms ----------
const rooms = new Map(); // code -> room

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do { code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join(''); }
  while (rooms.has(code) || code === 'HOST');
  return code;
}
function rid() { return Math.random().toString(36).slice(2, 10); }

// Find this computer's Wi-Fi/Ethernet address, ranked so virtual adapters
// (WSL, Hyper-V, VirtualBox, VPNs, Docker) don't end up in the QR code.
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family !== 'IPv4' && n.family !== 4) continue;
      if (n.internal || n.address.startsWith('169.254.')) continue;
      let score = 0;
      if (/wi-?fi|wlan|wireless|airport|^en0$|^wl/i.test(name)) score += 30;
      if (/ethernet|^eth|^en\d|^eno|^enp/i.test(name)) score += 20;
      if (/^192\.168\./.test(n.address)) score += 10;
      if (/^10\./.test(n.address)) score += 8;
      if (/^172\.(1[6-9]|2\d|3[01])\./.test(n.address)) score += 2;
      if (/vEthernet|virtual|vmware|vbox|hyper-v|wsl|docker|^br-|^veth|utun|tun|tap|tailscale|zerotier|hamachi|vpn|bluetooth|loopback/i.test(name)) score -= 50;
      out.push({ name, address: n.address, score });
    }
  }
  return out.sort((a, b) => b.score - a.score).map(({ name, address }) => ({ name, address }));
}

// Public link (set by `npm run online`, or PUBLIC_URL for hosted deploys)
// Render sets RENDER_EXTERNAL_URL automatically, so the QR code just works there.
let publicUrl = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '') || null;
function setPublicUrl(url) {
  publicUrl = url ? String(url).replace(/\/$/, '') : null;
  for (const room of rooms.values()) broadcast(room);
}

function teamView(room, t) {
  const now = Date.now();
  return {
    id: t.id, name: t.name, crest: t.crest, solved: t.solved, hints: t.hints, escaped: t.escaped,
    connected: t.connected,
    elapsedS: t.escapedAt && room.startedAt ? Math.round((t.escapedAt - room.startedAt) / 1000) : null,
    scoreS: t.escapedAt && room.startedAt ? Math.round((t.escapedAt - room.startedAt) / 1000) + t.hints.length * HINT_PENALTY_S : null,
    lockedFor: Math.max(0, Math.ceil((t.lockoutUntil - now) / 1000)),
  };
}

function hostState(room) {
  const teams = [...room.teams.values()].map((t) => teamView(room, t));
  teams.sort((a, b) => {
    if (a.escaped && b.escaped) return a.scoreS - b.scoreS;
    if (a.escaped !== b.escaped) return a.escaped ? -1 : 1;
    return b.solved.length - a.solved.length;
  });
  return {
    code: room.code, status: room.status, endsAt: room.endsAt, durationS: room.durationS,
    serverNow: Date.now(), teams, puzzleCount: PUZZLES.length, lan: lanAddresses(), port: PORT, publicUrl,
  };
}

function playerState(room, t) {
  return {
    code: room.code, status: room.status, endsAt: room.endsAt, durationS: room.durationS, serverNow: Date.now(),
    teamsCount: room.teams.size,
    team: { ...teamView(room, t), letters: PUZZLES.filter((p) => t.solved.includes(p.id)).map((p) => ({ id: p.id, letter: p.letter })),
      hintText: Object.fromEntries(t.hints.map((id) => [id, PUZZLES.find((p) => p.id === id).hint])),
      lockoutUntil: t.lockoutUntil },
    hintPenaltyS: HINT_PENALTY_S,
  };
}

function broadcast(room) {
  io.to(`host:${room.code}`).emit('host:state', hostState(room));
  for (const t of room.teams.values()) io.to(`team:${room.code}:${t.id}`).emit('player:state', playerState(room, t));
}

function endGame(room) {
  if (room.status !== 'running') return;
  room.status = 'ended';
  clearTimeout(room.timer);
  broadcast(room);
}

function maybeAllEscaped(room) {
  const ts = [...room.teams.values()];
  if (ts.length && ts.every((t) => t.escaped)) endGame(room);
}

io.on('connection', (socket) => {
  // ----- Host -----
  // A host screen only ever watches one room: leaving the old one (and closing it)
  // stops its updates from flipping the projector back to the old leaderboard.
  function leaveOldHostRoom(keepCode) {
    const old = socket.data?.role === 'host' ? socket.data.code : null;
    if (!old || old === keepCode) return;
    socket.leave(`host:${old}`);
    const room = rooms.get(old);
    if (room) {
      clearTimeout(room.timer);
      for (const t of room.teams.values()) io.to(`team:${room.code}:${t.id}`).emit('player:kicked');
      rooms.delete(old);
    }
  }

  socket.on('host:create', (_p, cb) => {
    leaveOldHostRoom(null);
    const code = makeCode();
    const room = { createdAt: Date.now(), code, hostKey: rid(), status: 'lobby', teams: new Map(), durationS: 600, endsAt: null, startedAt: null, timer: null };
    rooms.set(code, room);
    socket.join(`host:${code}`);
    socket.data = { role: 'host', code };
    cb && cb({ ok: true, code, hostKey: room.hostKey });
    broadcast(room);
  });

  socket.on('host:resume', ({ code, hostKey } = {}, cb) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room || room.hostKey !== hostKey) return cb && cb({ ok: false });
    leaveOldHostRoom(room.code);
    socket.join(`host:${room.code}`);
    socket.data = { role: 'host', code: room.code };
    cb && cb({ ok: true, code: room.code });
    broadcast(room);
  });

  function hostRoom() {
    if (socket.data?.role !== 'host') return null;
    return rooms.get(socket.data.code) || null;
  }

  socket.on('host:start', ({ minutes } = {}) => {
    const room = hostRoom(); if (!room || room.status === 'running') return;
    const m = Math.min(30, Math.max(2, Number(minutes) || 10));
    room.durationS = Math.round(m * 60);
    room.status = 'running';
    room.startedAt = Date.now();
    room.endsAt = room.startedAt + room.durationS * 1000;
    for (const t of room.teams.values()) Object.assign(t, { solved: [], hints: [], escaped: false, escapedAt: null, lockoutUntil: 0 });
    room.timer = setTimeout(() => endGame(room), room.durationS * 1000);
    broadcast(room);
  });

  socket.on('host:end', () => { const room = hostRoom(); if (room) endGame(room); });

  socket.on('host:reset', () => {
    const room = hostRoom(); if (!room) return;
    clearTimeout(room.timer);
    room.status = 'lobby'; room.endsAt = null; room.startedAt = null;
    for (const t of room.teams.values()) Object.assign(t, { solved: [], hints: [], escaped: false, escapedAt: null, lockoutUntil: 0 });
    broadcast(room);
  });

  socket.on('host:kick', ({ teamId } = {}) => {
    const room = hostRoom(); if (!room) return;
    room.teams.delete(teamId);
    io.to(`team:${room.code}:${teamId}`).emit('player:kicked');
    broadcast(room);
  });

  // ----- Players -----
  socket.on('player:join', ({ code, name, teamId, crest } = {}, cb) => {
    const room = rooms.get(String(code || '').trim().toUpperCase());
    if (!room) return cb && cb({ ok: false, error: 'No game with that code. Check the big screen!' });
    let team = teamId && room.teams.get(teamId);
    if (!team) {
      const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!clean) return cb && cb({ ok: false, error: 'Pick a team name first.' });
      if ([...room.teams.values()].some((t) => t.name.toLowerCase() === clean.toLowerCase())) return cb && cb({ ok: false, error: 'That team name is taken. Try another!' });
      if (room.teams.size >= 20) return cb && cb({ ok: false, error: 'This game is full.' });
      team = { id: rid(), name: clean, crest: cleanCrest(crest), solved: [], hints: [], escaped: false, escapedAt: null, lockoutUntil: 0, connected: 0 };
      room.teams.set(team.id, team);
    }
    team.connected += 1;
    socket.join(`team:${room.code}:${team.id}`);
    socket.data = { role: 'player', code: room.code, teamId: team.id };
    cb && cb({ ok: true, code: room.code, teamId: team.id });
    broadcast(room);
  });

  function playerCtx() {
    if (socket.data?.role !== 'player') return {};
    const room = rooms.get(socket.data.code); const team = room && room.teams.get(socket.data.teamId);
    return { room, team };
  }

  socket.on('player:answer', ({ puzzleId, answer } = {}, cb) => {
    const { room, team } = playerCtx();
    if (!room || !team) return cb && cb({ ok: false, error: 'Not in a game.' });
    if (room.status !== 'running') return cb && cb({ ok: false, error: 'The game is not running.' });
    const now = Date.now();
    if (team.lockoutUntil > now) return cb && cb({ ok: false, locked: true });

    if (puzzleId === 'final') {
      if (team.solved.length < PUZZLES.length) return cb && cb({ ok: false, error: 'Unlock every door first.' });
      if (String(answer || '').trim().toUpperCase() === FINAL_WORD) {
        team.escaped = true; team.escapedAt = now;
        cb && cb({ ok: true, correct: true });
        broadcast(room); maybeAllEscaped(room); return;
      }
      team.lockoutUntil = now + WRONG_LOCKOUT_MS;
      cb && cb({ ok: true, correct: false }); broadcast(room); return;
    }

    const p = PUZZLES.find((x) => x.id === puzzleId);
    if (!p) return cb && cb({ ok: false, error: 'Unknown puzzle.' });
    if (team.solved.includes(p.id)) return cb && cb({ ok: true, correct: true, letter: p.letter });
    let correct = false;
    try { correct = !!p.check(answer); } catch { correct = false; }
    if (correct) { team.solved.push(p.id); cb && cb({ ok: true, correct: true, letter: p.letter }); }
    else { team.lockoutUntil = now + WRONG_LOCKOUT_MS; cb && cb({ ok: true, correct: false }); }
    broadcast(room);
  });

  socket.on('player:hint', ({ puzzleId } = {}, cb) => {
    const { room, team } = playerCtx();
    if (!room || !team || room.status !== 'running') return cb && cb({ ok: false });
    const p = PUZZLES.find((x) => x.id === puzzleId); if (!p) return cb && cb({ ok: false });
    if (!team.hints.includes(p.id)) team.hints.push(p.id);
    cb && cb({ ok: true, hint: p.hint });
    broadcast(room);
  });

  socket.on('disconnect', () => {
    if (socket.data?.role === 'player') {
      const { room, team } = playerCtx();
      if (team) { team.connected = Math.max(0, team.connected - 1); broadcast(room); }
    }
  });
});

// Clean up rooms older than 6 hours
setInterval(() => {
  const cutoff = Date.now() - 6 * 3600 * 1000;
  for (const [code, r] of rooms) if (r.createdAt < cutoff) rooms.delete(code);
}, 3600 * 1000).unref();

server.listen(PORT, () => {
  console.log(`\n  Escape the Crumbling Cathedral is running!`);
  console.log(`  Host screen:   http://localhost:${PORT}/host`);
  const lan = lanAddresses();
  if (lan[0]) console.log(`  Players join:  http://${lan[0].address}:${PORT}   (same Wi-Fi only)`);
  for (const a of lan.slice(1)) console.log(`        or try:  http://${a.address}:${PORT}   (${a.name})`);
  if (!process.env.ESCAPE_ONLINE) console.log(`\n  Phones can't connect? Use  npm run online  to get a link that works on any network.`);
  console.log('');
});

module.exports = { setPublicUrl, PORT };
