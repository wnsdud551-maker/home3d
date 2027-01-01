# 우리집 3D 인테리어

Static web app (GitHub Pages) for planning the family's new apartment (달성파크 74㎡ 확장형) in 3D.
The layout and uploaded photos live in the PRIVATE `feeding-note-data` repo under `home3d/`, reached with the
same family token as 수유노트 (from the `#c=` family link or the phone's storage) — never put tokens or layout data in this repo.

View-only link (`#v=…`, button 구경용 링크 보내기): the layout is encoded in the link itself (`viewCode`/`viewLoad` in `body1.html`), with no token,
item names or photos. With `VIEWING` on, never read or write localStorage data or the connection. Keep old links readable: don't rename catalog `t` keys or reorder `VROOM`.

## Source
- Edit the files in `src/`, never `index.html` directly: `src/build.js` joins
  `head.html` + `body1.html` + `gear.js` + `home.js` + `cam.js` + `real.js` + `sync-gh.js` + `body2.html` into `index.html`. All share one scope, so names must be unique.
- `sync-artifact.js` is the claude.ai artifact version's storage; `build.js` also writes `build/artifact.html` (not committed).

- `gear.js`: builders for appliances and storage furniture (`B.*`), made of real door panels, gaps, handles, glass and steel. Keep each item's
  size, position and colour. Give shared looks a cached `mat()`/`mt()` material so items merge.
- `home.js`: builders for the other furniture and lamps, plus the doors, front door, windows and switches of full-height walls
  (`doorSet`, `frontDoor`, `winSet`, `plateSet`; low cut walls keep simple boxes in `body1.html`). Shared shapes: `soft` (cushions, in `body1.html`),
  `loft`, `rod`, `rim`, `drape`. It runs before `cam.js`/`real.js`, so its top-level code must not use names defined there.
- `cam.js`: the camera. Fingers move a goal (`CAM.G` overview, `CAM.Q` inside) and the view follows it smoothly; `goEye`/`setView` fly in and out,
  `route()` walks between rooms through the doors. Overview has no mode buttons: a finger that starts
  on the house (`onHouse`) pans, outside it orbits; two fingers pan, pinch, twist and (side by side, vertically) tilt.
- `real.js`: the picture. Items and walls are merged per material and room (`assemble()`); the original groups are only for picking.
  Light is baked per vertex into a texture (`bakeStep`, `RL.NB` steps) and used while moving; once still, `RL.N` renders with jittered sun, window,
  lamp and bounce lights are averaged. Both must keep the same brightness. `userData.solid` puts a hidden light blocker inside a mesh so light
  does not leak where it touches the floor. Without WebGL2 or on an error it falls back to plain rendering (`offReal`).
  Mirrors use `mirM()`: the one mirror that looks largest (`pickMirror`) is really rendered (`wallMirror`), others use the room's environment map.
  Any change sets `dirty`; a changed item needs a new `g.userData.ver` (`buildItem` does this).

- `thumbs.json`: the small pictures beside each name in the catalogue, made by `node tools/thumbs.js` (only new items or ones whose size or
  colour changed; `all` or `type,type` to redo). `build.js` warns when a visible item has none. Look at new pictures before shipping.

## Shipping a change
1. Edit `src/`. After adding a catalogue item or changing its shape, run `tools/thumbs.js` for it.
2. Run `./bump.sh` (rebuilds and stamps the version so open phones reload to the new copy), commit, push to `main`.
3. Wait for the "pages build and deployment" run to succeed (`gh run list`).
