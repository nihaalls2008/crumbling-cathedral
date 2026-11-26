# Escape the Crumbling Cathedral

A multiplayer escape room for the CIVE 104 Gothic cathedrals lesson. You run the host screen on the projector; each team joins on one phone, tablet or Chromebook with a 4-letter code.

**The story:** it's 1250, a storm has cracked the cathedral, and the roof is about to fall. Teams open five doors in any order. Each door is a puzzle based on the lesson and gives them one letter. When all five are open, they unscramble the letters (T L A V U) to spell **VAULT** and open the Great Door.

| Door | Puzzle | Tests |
| --- | --- | --- |
| I. The Mason's Test | Sort 6 objects into squeeze or stretch | Compression vs. tension |
| II. The Bowing Wall | Pick the arch that pushes out less, then pick the fix | Pointed arches, flying buttresses |
| III. The Falling Weight | Put the steps of the load path in order | How weight reaches the ground |
| IV. The Glassmaker's Code | Decode a stained-glass window with a colour key (THRUST) | Thrust |
| V. The Pilgrim's Map | Match 4 buildings to their cities | Real-life examples |

**What makes it feel like a game:**
- Teams design a crest (colour + symbol) that races across the projector as they open doors.
- A "roof strength" bar drains as time runs out, and the screen pulses red in the last minute.
- Sound effects (made in code, no audio files), phone vibration, confetti, and a falling-rock screen for wrong answers. Each device has a mute button.
- A podium for the top 3 teams at the end.

**Rules built in:**
- A wrong answer locks that team out for 15 seconds, so guessing doesn't pay.
- Each door has one hint, which adds 30 seconds to the team's final time.
- The host screen shows every team's progress live and ranks them, then shows the answer key when the game ends.
- If a device refreshes or drops off Wi-Fi, the team rejoins automatically with its progress.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. On Windows PowerShell, type `npm.cmd` instead of `npm`.

```bash
npm install        # once
npm run online     # recommended: works on ANY network
```

`npm run online` starts the game and opens a free Cloudflare link (no account needed), something like `https://kingston-inside-best-graphic.trycloudflare.com`. The terminal prints it in a box.

1. Open **that link + `/host`** on the projector laptop. The QR code automatically uses the online link.
2. Students scan the QR code, or type the link + the 4-letter code (e.g. `.../ELTG`), which jumps straight into the game with the code filled in.
3. Pick a game length (10 minutes works well) and press **Start the game!**

The link changes every time you run the command, so start it right before class. Keep the terminal window open; closing it ends the game.

### Same-Wi-Fi mode (no internet needed)

```bash
npm start
```

Open **http://localhost:3000/host**. Players must be on the **same Wi-Fi** as the laptop. If the QR code doesn't work:
- **Use the address buttons** under the QR code. Laptops often have hidden virtual network adapters, so the first address might be the wrong one.
- **Windows firewall:** when Windows asks about Node.js, allow it on **Private and Public** networks. If you clicked Cancel, run this once in an admin PowerShell:
  `New-NetFirewallRule -DisplayName "Escape Room" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow`
- **School Wi-Fi** usually blocks devices from talking to each other. Use `npm run online`, or a phone hotspot.

### Hosting it permanently (optional)

Deploy to [Render](https://render.com) (New, then Web Service; build `npm install`, start `npm start`). Free services sleep after 15 minutes idle, so open the host page 5 minutes early.

## Testing

```bash
npm start          # in one terminal
npm test           # in another: plays a full game with a fake host and 2 teams
```

## Changing the puzzles

- Answers, letters and hints live in `PUZZLES` in `server.js`.
- What players see lives in `renderPuzzle()` in `public/player.js`.
- If you change a door's letter, also update `SCRAMBLE` in `player.js`, `LETTERS` in `host.js`, and `FINAL_WORD` in `server.js`.
