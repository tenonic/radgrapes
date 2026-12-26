# Ion Overdrive: Summary

What this game is and where it stands. Read this first in a new session, together with `INSTRUCTIONS.md`.

## The game

- **Name:** Ion Overdrive.
- **Kind:** a racing game.
- **Approach:** keep it simple for now. Work started with the map (the race track). Then came one very simple car you drive with WASD or the arrow keys, then three simple AI racers and a 3, 2, 1, GO! countdown. There are no laps, positions, finish or menus yet.
- **Not decided yet:** the number of tracks, laps and timing, and the visual style beyond the first track.

## Status (December 26, 2026)

- The track and the car are on GitHub main (PR 2, merged). The AI racers were added after that.
- The user asked to undo one change: richer colors (color management and tone mapping). That change is undone, so the track uses the plain three.js color setup.

## Files

- **`index.html`:** a full-screen canvas, the title "ION OVERDRIVE" at the top, a speed readout (km/h) at the bottom right, and a help line with the keys at the bottom. A big countdown in the middle. It loads `lib/three.min.js`, then `src/map.js`, `src/car.js` and `src/racers.js`.
- **`src/map.js`:** builds the track and runs the frame loop (started on window `load`, so `src/car.js` is ready). Each frame it calls `updateCar(dt)` and then `updateRacers(dt)`.
- **`src/car.js`:** `makeCar(color)` (shared by all cars), your car, the keys, the countdown, the starting grid (`gridSpot`) and the chase camera.
- **`src/racers.js`:** the AI racers and the bumping between cars.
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
- **Start:** front row of the grid, left side, 10 m behind the start/finish line. Nobody can move until GO.
- **Keys:** W or Up for gas, S or Down to brake and then reverse, A D or Left Right to steer.
- **Driving:** top speed 45 m/s (about 160 km/h) on the road and curbs, 16 m/s on the grass, 10 m/s in reverse. It rolls to a stop with no keys pressed, and can't turn while standing still. It can't leave the 1,300 m field.
- **No crashes yet:** it drives through trees and the grandstand. Cars do bump each other apart.
- **Camera:** 11 m behind and 4.5 m above the car, catching up smoothly.

## The AI racers (`src/racers.js`)

- Three cars: red (front row, right; top speed 42 m/s), yellow (second row, left; 39 m/s) and green (second row, right; 36 m/s). Your top speed is 45 m/s, so you can beat them all.
- Each aims at a point 8 track pieces ahead on its own side of the road (3.2 m from the middle) and steers toward it.
- They slow down before curves: up to half speed, depending on how much the track bends in the next 25 pieces.
- A lap takes them about 47 to 54 seconds. In a test they never left the road.
- Cars closer than 3.4 m are pushed apart, and the one behind loses a little speed.

## Repo rules (from CLAUDE.md and the user's preferences)

- Each game has its own folder with an `index.html` and an `INSTRUCTIONS.md`. Add every new instruction to `INSTRUCTIONS.md`, in the order given.
- Explain one thing at a time, clearly and briefly, with the most important point first.
- After a change, open the game, explain it briefly, and ask "Should I push it?". Commit and push only when the user says yes.
- When committing, add only this game's folder (plus `CLAUDE.md` if it changed). Never commit `README.md` or `robot-rampage/index.html`: they have changes the assistant didn't make.
- Keep games original: similar mechanics are fine, but don't copy a specific existing game.
