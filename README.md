# Devansh - Portfolio

Video editor · Cinematographer · Web designer.

Static site (HTML / CSS / JS, no build step). All content lives in `data.js`.

- `index.html` - page structure
- `style.css` - styles
- `script.js` - sections, video player, camera intro, contact brief
- `hero.js` - the orbit of films around the portrait (WebGL2, falls back to the plain photo)
- `motion.js` - scroll motion (uses Lenis from `vendor/`)
- `timeline.js` - the timeline bar: play, scrub, jump. Keys: K play/pause, J/L previous/next
- `assets/` - portrait, film frames, logos, website recordings (`assets/web/*.mp4`)

Add a website: copy a block in `websites` inside `data.js`. Every section with `data-clip` in `index.html` becomes a clip on the timeline.

Run locally: `python3 -m http.server 8765` then open http://localhost:8765
