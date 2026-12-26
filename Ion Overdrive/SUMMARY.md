# Ion Overdrive: Summary

What this game is and where it stands. Read this first in a new session, together with `INSTRUCTIONS.md`.

## The game

- **Name:** Ion Overdrive.
- **Kind:** a racing game.
- **Approach:** keep it simple for now. Work started with the map (the race track). Then came one very simple car you drive with WASD or the arrow keys. There is no racing, opponents, laps or menus yet.
- **Not decided yet:** the number of tracks, laps and timing, opponents, and the visual style beyond the first track.

## Status (December 26, 2026)

- The folder, the first track and the car exist but have **not been committed or pushed**.
- The user asked to undo one change: richer colors (color management and tone mapping). That change is undone, so the track uses the plain three.js color setup.

## Files

- **`index.html`:** a full-screen canvas, the title "ION OVERDRIVE" at the top, a speed readout (km/h) at the bottom right, and a help line with the keys at the bottom. It loads `lib/three.min.js`, then `src/map.js`, then `src/car.js`.
- **`src/map.js`:** builds the track and runs the frame loop (started on window `load`, so `src/car.js` is ready). Each frame it calls `updateCar(dt)`.
- **`src/car.js`:** the car, the keys and the chase camera.
- **`lib/three.min.js`:** three.js r149 (UMD build), copied from Hyperspace Destruction. It is loaded with a classic script tag and runs straight from `file://`, with no build step and no server.
- **`INSTRUCTIONS.md`:** the user's instructions, in the order given.

## The track (`src/map.js`)

- **Shape:** one closed loop built as a centripetal Catmull-Rom curve through 13 points. It spans roughly x −230 to 230 and z −160 to 240, in meters. The curve is cut into 600 evenly spaced pieces.
- **Road:** 14 m wide, dark gray, with a white dashed center line.
- **Curbs:** red-and-white blocks along both edges, 1.6 m wide.
- **Start/finish:** a checkered line where the curve starts, under a gantry. The gantry has two steel posts and an "ION OVERDRIVE" banner.
- **Grandstand:** beside the start, with blue and gray seat steps rising away from the track and a white roof on posts.
- **Field:** a flat green grass plane, 1,400 m across.
- **Trees:** 420 trees (trunk and round top, drawn as instanced meshes). None are within 12 m of the track edge or within 60 m of the start.
- **Light and sky:**
  - Hemisphere light plus a sun that casts shadows.
  - Light blue sky with fog from 300 m to 900 m.
- **Camera:** follows the car (see below). The old orbiting camera (drag and zoom) was removed when the car was added.

## The car (`src/car.js`)

- **Look:** a light blue box body, a dark glass cabin, a small rear spoiler and four black wheels. Wheels spin, and the front wheels turn when steering.
- **Start:** 10 m behind the start/finish line, facing along the track.
- **Keys:** W or Up for gas, S or Down to brake and then reverse, A D or Left Right to steer.
- **Driving:** top speed 45 m/s (about 160 km/h) on the road and curbs, 16 m/s on the grass, 10 m/s in reverse. It rolls to a stop with no keys pressed, and can't turn while standing still. It can't leave the 1,300 m field.
- **No crashes yet:** it drives through trees and the grandstand.
- **Camera:** 11 m behind and 4.5 m above the car, catching up smoothly.

## Repo rules (from CLAUDE.md and the user's preferences)

- Each game has its own folder with an `index.html` and an `INSTRUCTIONS.md`. Add every new instruction to `INSTRUCTIONS.md`, in the order given.
- Explain one thing at a time, clearly and briefly, with the most important point first.
- After a change, open the game, explain it briefly, and ask "Should I push it?". Commit and push only when the user says yes.
- When committing, add only this game's folder (plus `CLAUDE.md` if it changed). Never commit `README.md` or `robot-rampage/index.html`: they have changes the assistant didn't make.
- Keep games original: similar mechanics are fine, but don't copy a specific existing game.
