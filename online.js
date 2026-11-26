// npm run online
// Starts the game AND opens a free Cloudflare "quick tunnel", which gives the game a
// public https://....trycloudflare.com link. Students can join from any network
// (school Wi-Fi, phone data) because nobody has to reach your laptop directly.
process.env.ESCAPE_ONLINE = '1';
const { setPublicUrl, PORT } = require('./server');

let cf;
try { cf = require('cloudflared'); } catch {
  console.log('\n  The online helper is not installed. Run  npm install  again, then  npm run online.\n');
  return;
}
const fs = require('fs');

async function start(attempt = 1) {
  try {
    if (!fs.existsSync(cf.bin)) {
      console.log('  Downloading the Cloudflare helper (one time only)...');
      await cf.install(cf.bin);
    }
  } catch (e) {
    console.log('\n  Could not download the Cloudflare helper:', e.message);
    console.log('  The game still works on the same Wi-Fi at the addresses above.\n');
    return;
  }
  console.log('  Opening a public link (takes about 10 seconds)...');
  // http2 runs over normal web traffic, so it gets through school firewalls more often than the default.
  const t = new cf.Tunnel(['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', `http://localhost:${PORT}`]);
  let got = false;
  const timer = setTimeout(() => { if (!got) { console.log('  Still waiting for Cloudflare... (slow network?)'); } }, 20000);
  // Only accept a real quick-tunnel address (never Cloudflare's own api.trycloudflare.com from an error message)
  const isGameLink = (u) => /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(u) && !/^https:\/\/api\./.test(u);
  const onOutput = (text) => {
    const m = String(text).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g) || [];
    const url = m.find(isGameLink);
    if (url && !got) announce(url);
    if (/failed to request quick Tunnel|error="/i.test(text) && !got && process.env.VERBOSE) console.log(text.trim());
  };
  t.on('stdout', onOutput); t.on('stderr', onOutput);
  function announce(url) {
    got = true; clearTimeout(timer);
    setPublicUrl(url);
    const line = '='.repeat(Math.max(40, url.length + 22));
    console.log(`\n  ${line}`);
    console.log(`   ONLINE! Open the host screen at:  ${url}/host`);
    console.log(`   Students join at:                 ${url}`);
    console.log(`  ${line}`);
    console.log('   The QR code on the host screen now uses this link.');
    console.log('   It can take ~30 seconds before the link starts working. Keep this window open.\n');
  }
  t.on('error', (e) => console.log('  Tunnel error:', e.message));
  t.on('exit', (code) => {
    clearTimeout(timer);
    setPublicUrl(null);
    if (!got && attempt < 3) { console.log(`  Tunnel did not start (code ${code}). Retrying...`); setTimeout(() => start(attempt + 1), 2000); }
    else if (!got) console.log('\n  Could not open a public link. This network may block Cloudflare. Try a phone hotspot,\n  or play on the same Wi-Fi using the addresses above.\n');
    else console.log('\n  The public link closed. Run  npm run online  again to get a new one.\n');
  });
  const stop = () => { try { t.stop(); } catch {} process.exit(0); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
start();
