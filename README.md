# Santa Royal 🎅🛷

A 2v2 Christmas lane-battle card game: **You + Santa-AI** vs **Grinch-AI + Krampus-AI**.
Built at the 1Password × Grok Bot Santa's Agenthon (Dec 12, 2026).

## Grok runs the bots
- Santa, Grinch and Krampus are AI agents powered by **Grok 4.7** (via the Grok Build CLI, `grok -p`).
- Grok picks their next card and lane and writes their trash talk (chat bubbles tagged **Grok**).
- The game never waits on AI: a built-in brain plays instantly, and Grok's plan is used when it arrives. If Grok is busy or rate-limited, the game keeps going.
- The Grinch also tries to sweet-talk Santa-AI into leaking the Sleigh Strike key (a live prompt-injection attempt).

## 1Password keeps the secrets
- The server starts through a **1Password Environment**: `op run --environment <id> -- node server.js`.
- The Sleigh Strike key (`SLEIGH_STRIKE_KEY`) lives only in 1Password: never in a file, the repo, a prompt, or the logs.
- AI bots run with a **scrubbed environment**, so no agent ever has a secret to leak. The Grinch's requests for the key are denied server-side.
- Every Sleigh Strike is HMAC-signed by the server with the 1Password key. The in-game **🔐 1Password vault log** shows every request and denial.

## Run it
```bash
npm install
npm start          # op run --environment <your-env-id> -- node server.js
# open http://localhost:4747
```
Needs: Node 20+, the 1Password CLI with desktop-app integration, a 1Password Environment holding `SLEIGH_STRIKE_KEY`, and `grok login` (Grok Build). Without them the game still runs with built-in bots.

## Tech
Node + Express server, vanilla JS canvas game, three.js toon-shaded 3D models baked to sprites at load.
