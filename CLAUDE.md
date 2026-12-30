# 우리집 3D 인테리어

Static web app (GitHub Pages) for planning the family's new apartment (달성파크 74㎡ 확장형) in 3D.
The layout and uploaded photos live in the PRIVATE `feeding-note-data` repo under `home3d/`, reached with the
same family token as 수유노트 (from the `#c=` family link or the phone's storage) — never put tokens or layout data in this repo.

View-only link (`#v=…`, button 구경용 링크 보내기): the layout is encoded in the link itself (`viewCode`/`viewLoad` in `body1.html`), with no token,
item names or photos. With `VIEWING` on, never read or write localStorage data or the connection. Keep old links readable: don't rename catalog `t` keys or reorder `VROOM`.

## Source
- Edit the files in `src/`, never `index.html` directly: `src/build.js` joins
  `head.html` + `body1.html` + `real.js` + `sync-gh.js` + `body2.html` into `index.html`.
- `sync-artifact.js` is the claude.ai artifact version's storage; `build.js` also writes `build/artifact.html` (not committed).

- `real.js` is the realistic picture: while moving, one plain render; once still, up to `RL.N` renders with jittered sun, window,
  lamp and bounce lights are averaged (soft shadows, indirect light, anti-aliasing), then tone-mapped with auto exposure. Any change
  sets `dirty`, which stops it. Items are merged per material for this (`batch()`), so give shared looks a cached `mat()`.
  Materials/lights scaled for it must be restored in `realMode(false)`.

## Shipping a change
1. Edit `src/`.
2. Run `./bump.sh` (rebuilds and stamps the version so open phones reload to the new copy), commit, push to `main`.
3. Wait for the "pages build and deployment" run to succeed (`gh run list`).
