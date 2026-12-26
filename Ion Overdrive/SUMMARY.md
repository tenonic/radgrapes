# Ion Overdrive: Summary

What this game is and where it stands. Read this first in a new session, together with `INSTRUCTIONS.md`.

## The game

- **Name:** Ion Overdrive.
- **Kind:** a racing game.
- **Approach:** keep it simple for now. Work started with the map (the race track). Then came one very simple car you drive with WASD or the arrow keys, then three simple AI racers and a 3, 2, 1, GO! countdown, then a 3-lap race with your position and a finish result, then drifting with a speed burst. There are no menus yet. Next planned: more tracks.
- **Not decided yet:** the number of tracks, and the visual style beyond the first track.

## Status (December 26, 2026)

- The track and the car are on GitHub main (PR 2, merged). The AI racers are on main too (PR 3). Laps and the finish are on main too (PR 4). Drifting was added after that.
- The user asked to undo one change: richer colors (color management and tone mapping). That change is undone, so the track uses the plain three.js color setup.

## Files

- **`index.html`:** a full-screen canvas, the title "ION OVERDRIVE" at the top, a speed readout (km/h) at the bottom right, and a help line with the keys at the bottom. A big countdown in the middle, the lap / position / time box at the top left, and the result in the middle at the finish. It loads `lib/three.min.js`, then `src/map.js`, `src/car.js`, `src/racers.js` and `src/race.js`.
- **`src/map.js`:** builds the track and runs the frame loop (started on window `load`, so `src/car.js` is ready). Each frame it calls `updateCar(dt)`, `updateRacers(dt)` and `updateRace(dt)`.
- **`src/car.js`:** `makeCar(color)` (shared by all cars), your car, the keys, the countdown, the starting grid (`gridSpot`) and the chase camera.
- **`src/racers.js`:** the AI racers, `nearestPiece` and the bumping between cars.
- **`src/race.js`:** laps, positions, the race clock and the finish.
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
- **Keys:** W or Up for gas, S or Down to brake and then reverse, A D or Left Right to steer, Space while steering to drift.
- **Driving:** top speed 45 m/s (about 160 km/h) on the road and curbs, 16 m/s on the grass, 10 m/s in reverse. It rolls to a stop with no keys pressed, and can't turn while standing still. It can't leave the 1,300 m field.
- **No crashes yet:** it drives through trees and the grandstand. Cars do bump each other apart.
- **Camera:** 11 m behind and 4.5 m above the car, catching up smoothly. It follows the way the car moves (`moveDir`), not the way it points, so you see it slide.
- **Drifting:** hold Space while steering at more than 15 m/s. The car turns 1.4 times sharper and slides: it moves along `moveDir`, which trails behind `heading` (at most 35 degrees, so no spinning out). A drift costs 3 m/s each second. It ends when you let go of Space, stop steering or drop below 10 m/s.
- **Speed burst:** a drift longer than 0.4 s gives +4 m/s for each second of drifting (up to 2.5 s), and top speed goes up to 54 m/s (about 195 km/h) for a moment, on the road only. Gray tire smoke puffs come from the rear wheels, and the screen shows "DRIFT ||||" and then "BOOST!".
- In a test, a lap with drifting in the curves was about 1.5 seconds faster than without.

## The AI racers (`src/racers.js`)

- Three cars: red (front row, right; top speed 44 m/s), yellow (second row, left; 41 m/s) and green (second row, right; 38 m/s). Your top speed is 45 m/s, so you can beat them all.
- Each aims at a point 10 track pieces ahead on its own side of the road (3.2 m from the middle) and steers toward it.
- They slow down before curves: up to 22% slower, depending on how much the track bends in the next 25 pieces.
- The track is about 1,530 m long. A lap takes red about 38 seconds and the others about 42 to 43. A good lap for you is about 34 seconds. In a test they never left the road.
- Cars closer than 3.4 m are pushed apart, and the one behind loses a little speed.

## The race (`src/race.js`)

- 3 laps. Cars start just behind the line, so the first time they cross it starts lap 1, and the 4th crossing is the finish.
- A crossing counts when a car's nearest track piece jumps from the last 60 pieces to the first 60. Crossing backwards takes a lap away.
- Position: finished cars by finish order, then the others by laps and how far along the track they are.
- Top left: "Lap 1 / 3", "Position 2 / 4" and the race clock (starts at GO, stops when you finish).
- When you finish: "YOU WIN!" or "FINISHED 2ND" etc., with your time. Press R to reload and race again. The AI cars keep driving.

## Repo rules (from CLAUDE.md and the user's preferences)

- Each game has its own folder with an `index.html` and an `INSTRUCTIONS.md`. Add every new instruction to `INSTRUCTIONS.md`, in the order given.
- Explain one thing at a time, clearly and briefly, with the most important point first.
- After a change, open the game, explain it briefly, and ask "Should I push it?". Commit and push only when the user says yes.
- When committing, add only this game's folder (plus `CLAUDE.md` if it changed). Never commit `README.md` or `robot-rampage/index.html`: they have changes the assistant didn't make.
- Keep games original: similar mechanics are fine, but don't copy a specific existing game.
