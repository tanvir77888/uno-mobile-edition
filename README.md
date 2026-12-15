# UNO Mobile Edition

Portrait mobile web game (HTML5, CSS3, Vanilla JavaScript).

- **Play:** https://uno-mobile-edition.tanvir778.workers.dev
- **Android app:** https://uno-mobile-edition.tanvir778.workers.dev/download/

## Structure
- `public/` — game site served by Cloudflare Workers static assets (`index.html`, `css/`, `js/`, `manifest.json`, `download/`)
- `wrangler.toml` — Cloudflare Worker config (`uno-mobile-edition`)

## Deploy
Cloudflare Workers Builds connected to this repository, or locally:

```bash
npx wrangler deploy
```

Note: this build is front-end only — account, coins and rooms are stored in the player's own browser (localStorage); there is no game server yet.
