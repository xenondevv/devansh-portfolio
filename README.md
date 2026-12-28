# Devansh - Portfolio

Video editor · Cinematographer · Web designer.

Static site (HTML / CSS / JS, no build step). All content lives in `data.js`.

- `index.html` - page structure
- `style.css` - styles
- `script.js` - sections, video player, camera intro, contact brief
- `hero.js` - the orbit of films around the portrait (WebGL2, falls back to the plain photo)
- `motion.js` - scroll motion (uses Lenis from `vendor/`)
- `timeline.js` - the timeline bar: play, scrub, jump. Keys: K play/pause, J/L previous/next
- `stage/` - the 3D film set (see below)
- `assets/` - portrait, film frames, logos, website recordings (`assets/web/*.mp4`)

## The 3D film set

The page opens as a film set in 3D. Scrolling walks through it: studio, film tower, lens, one set per website, road cases, darkroom, finale. Films, stills, brands and services come from `data.js`, so new ones show up in 3D too.

- `stage/main.js` - the director: opening, camera path, light, pointer, jumps
- `stage/world.js` - picture: lamps, shadows, focus blur, film look. Lowers the resolution by itself on slow devices
- `stage/sets/*.js` - one file per set, each with its own camera path
- `stage/rec.js` - Rec, the little camera that walks along
- `stage/kit.js`, `props.js`, `shapes.js`, `dust.js`, `screen.js`, `sound.js`, `panels.js` - building blocks, and the text on top

Uses three.js 0.169 from jsDelivr (address at the top of `index.html`). Without WebGL2, with reduced motion, or if anything fails to load, visitors get the flat page instead. They can also switch in the menu; `?flat` opens it directly.

The two website sets (`stage/sets/worlds.js`) are made for Bare Essence and Strategist's Cut. Another website in `data.js` appears on the flat page, but needs its own set in 3D.

Add a website: copy a block in `websites` inside `data.js`. Every section with `data-clip` in `index.html` becomes a clip on the timeline.

Run locally: `python3 -m http.server 8765` then open http://localhost:8765
