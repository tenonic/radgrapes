# Ion Overdrive: Summary

What this game is and where it stands. Read this first in a new session, together with `INSTRUCTIONS.md`.

## The game

- **Name:** Ion Overdrive.
- **Kind:** a racing game.
- **Approach:** keep it simple for now. Work started with the map (the race track). Then came one very simple car you drive with WASD or the arrow keys, then three simple AI racers and a 3, 2, 1, GO! countdown, then a 3-lap race with your position and a finish result, then drifting (for style and tight corners, no speed burst), then three tracks with a menu to pick one, then a map in the corner, then a song for each track, then online multiplayer.
- **Not decided yet:** what comes next.

## Status (December 26, 2026)

- The track and the car are on GitHub main (PR 2, merged). The AI racers are on main too (PR 3). Laps and the finish are on main too (PR 4). Drifting is on main too (PR 5). The three tracks and the track menu are on main too (PR 6), and the menu-on-refresh fix (PR 7). The map is on main too (PR 8). The songs are on main too (PR 9). Online multiplayer was added after that.
- The user asked to undo one change: richer colors (color management and tone mapping). That change is undone, so the track uses the plain three.js color setup.

## Files

- **`index.html`:** a full-screen canvas, the title "ION OVERDRIVE" at the top, a speed readout (km/h) at the bottom right, and a help line with the keys at the bottom. A big countdown in the middle, the lap / position / time box at the top left, and the result in the middle at the finish. A track menu (`#menu`) over the game at the start. It loads `lib/three.min.js`, `lib/peerjs.min.js`, then `src/tracks.js`, `src/garage.js`, `src/map.js`, `src/car.js`, `src/racers.js`, `src/race.js`, `src/bestlap.js`, `src/online.js`, `src/minimap.js`, `src/music.js` and `src/sfx.js`. The map is a 200 x 200 canvas (`#minimap`) at the bottom left.
- **`src/tracks.js`:** the list of tracks (`TRACKS`), the picked one (`TRACK`, from `?track=N` in the address) and the track menu.
- **`src/map.js`:** builds the picked track and runs the frame loop (started on window `load`, so `src/car.js` is ready). Each frame it calls `updateCar(dt)`, `updateRacers(dt)`, `updateRace(dt)` and `updateMinimap()`.
- **`src/car.js`:** `makeCar(color)` (shared by all cars), your car, the keys, the countdown, the starting grid (`gridSpot`) and the chase camera.
- **`src/racers.js`:** the AI racers, `nearestPiece` and the bumping between cars.
- **`src/race.js`:** laps, positions, the race clock and the finish.
- **`src/online.js`:** online races.
- **`lib/peerjs.min.js`:** PeerJS 1.5.5 (MIT, license in `lib/LICENSE-peerjs.txt`), for online races.
- **`src/minimap.js`:** the map in the corner.
- **`src/music.js`:** the songs (Web Audio, no sound files).
- **`src/garage.js`:** the garage: the three cars, the colors and the garage screen in the menu.
- **`src/bestlap.js`:** best lap times.
- **`src/sfx.js`:** the sound effects (engine, countdown beeps, drift squeal).
- **`lib/three.min.js`:** three.js r149 (UMD build), copied from Hyperspace Destruction. It is loaded with a classic script tag and runs straight from `file://`, with no build step and no server.
- **`INSTRUCTIONS.md`:** the user's instructions, in the order given.

## The tracks (`src/tracks.js` and `src/map.js`)

- **1. Green Valley:** the first track (below). Grass and round trees. About 1,530 m.
- **2. Desert Canyon:** long and fast, with two hairpins. Sand, a sandy sky and cactuses (a column with two arms). About 1,940 m.
- **3. Snow Peak:** short and twisty. Snow, a gray-blue sky and pine trees (cones). About 1,270 m.
- **Menu:** at the start, "Choose a track" with three buttons (click, or press 1, 2 or 3). Picking the track that is already built just starts the countdown; another track reloads the page with `?track=N&go`. The countdown waits while the menu is open (`menuOpen`). The menu shows on every refresh: right after a `&go` load, `history.replaceState` takes `&go` out of the address.
- After the finish, R races the same track again (no menu) and T goes back to the menu.
- Every track keeps the same parts: 14 m road, curbs, gantry, grandstand. In a test the AI racers stayed on the road on all three.

## Neon City

- The 4th track: a glowing city at night (to match the name Ion Overdrive). About 1490 m, street-circuit corners.
- Night (`night: true` in tracks.js): a dim blue sky light and a moonlight, dark fog, a dark ground with faint glowing grid lines, and a slightly darker road.
- Curbs glow cyan and pink (`curbs` colors, unlit material).
- Instead of trees: 240 buildings in 4 heights (24, 40, 64, 96 m), with lit windows (yellow, cyan, pink) and glowing edges around the roofs of every other one.
- Street lights every 14 track pieces on alternate sides, with a soft pool of light on the road.
- Song: "Midnight Circuit", 128 BPM, E minor, sawtooth lead.
- Checked: the AI cars stay on the road (0 off-road frames), your car finishes, the track never comes closer than 109 m to itself.

## Green Valley in detail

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

- **Look:** the car and color you picked in the garage (see below): a box body, a dark glass cabin, a spoiler or wing and four black wheels. Wheels spin, and the front wheels turn when steering.
- **Start:** front row of the grid, left side, 10 m behind the start/finish line. Nobody can move until GO.
- **Keys:** W or Up for gas, S or Down to brake and then reverse, A D or Left Right to steer, Space while steering to drift.
- **Driving:** top speed 45 m/s (about 160 km/h) on the road and curbs, 16 m/s on the grass, 10 m/s in reverse. It rolls to a stop with no keys pressed, and can't turn while standing still. It can't leave the 1,300 m field.
- **No crashes yet:** it drives through trees and the grandstand. Cars do bump each other apart.
- **Camera:** 11 m behind and 4.5 m above the car, catching up smoothly. It follows the way the car moves (`moveDir`), not the way it points, so you see it slide.
- **Drifting:** hold Space while steering at more than 15 m/s. The car turns 1.4 times sharper and slides: it moves along `moveDir`, which trails behind `heading` (at most 35 degrees, so no spinning out). A drift costs 3 m/s each second. It ends when you let go of Space, stop steering or drop below 10 m/s.
- **No speed burst:** drifting is just for style and tight corners (the user asked to take the burst out). Gray tire smoke puffs come from the rear wheels, and the screen shows "DRIFT ||||" while drifting.

## The AI racers (`src/racers.js`)

- Three cars: red (front row, right; top speed 44 m/s), yellow (second row, left; 41 m/s) and green (second row, right; 38 m/s). Your top speed is 45 m/s, so you can beat them all.
- Each aims at a point up to 10 track pieces ahead (fewer when slow, so it doesn't cut across hairpins) on its own side of the road (3.2 m from the middle) and steers toward it.
- They slow down before curves: up to 22% slower, depending on how much the track bends in the next 25 to 35 pieces, and up to 35% more for hairpins.
- The track is about 1,530 m long. A lap takes red about 38 seconds and the others about 42 to 43. A good lap for you is about 34 seconds. In a test they never left the road.
- Cars closer than 3.4 m are pushed apart, and the one behind loses a little speed.

## Difficulty levels (`LEVELS` in `src/tracks.js`)

- The menu has an "AI cars: Easy / Medium / Hard / Insane / Extreme / Ultra" row under the garage; D changes it. Saved in localStorage (`ionOverdriveLevel`), Medium by default. Online, the host's level counts (the host drives the AI cars).
- Each level scales the AI cars (in `updateRacers`): top speed (Easy 0.86, Medium 1, Hard 1.09), speeding up (0.85, 1, 1.25), braking for curves (1.2, 1, 0.95) and turning (1.2, 1.2, 1.45). The look-ahead grows with speed relative to the level's top speed, so Hard cars don't cut corners.
- Insane, Extreme and Ultra (added 2026-12-30, Insane and Ultra made harder the same day at Misha's ask) go further: top speed 1.23 / 1.27 / 1.5, speeding up 1.65 / 1.8 / 2.7, braking for curves 0.86 / 0.85 / 0.72, turning 1.85 / 1.95 / 2.6. Green Valley red car on Ultra: 75.8 s, with 0 off-road frames.
- Checked (AI only, 3 laps): Green Valley red car 150 s on Easy, 122 s on Medium, 110 s on Hard; all levels and tracks stay on the road (Hard on Desert Canyon touches the edge for a sixth of a second).

## Power-ups (`src/powerups.js`)

- Item boxes (glowing yellow "?" cubes): three across the road at 1/4, 1/2 and 3/4 of the way round. Driving through one gives an item if you have none; the box comes back after 4 s. The AI cars pick them up too.
- Items, used with E or Shift (shown at the top right):
  - **Turbo:** 2 s with top speed +12 m/s and extra speeding up (AI: +10 m/s, only on fairly straight bits).
  - **Shield:** 6 s in a see-through bubble. Oil can't spin you, and you push other cars away harder.
  - **Oil slick:** dropped 4.5 m behind the car (3.2 m wide, lasts 20 s). A car without a shield that drives over it spins round once in 1 s, slows to 45 % and can't steer meanwhile. The AI drop oil when a car is close behind them (or after 8 s).
- Effects live in `playerFx` (car.js) and each AI car's `fx` (racers.js); `updatePowerups` counts them down.
- The menu row "Power-ups: On / Off" (P) is saved in localStorage (`ionOverdrivePowerups`). Online races have no power-ups (the two computers would need to share the boxes and oil).
- Checked: in a 3-lap autopilot race, items are picked up and used by you and the AI, and cars spin on oil.

## Levels (29 tracks)

- The user asked for 15 more main levels, all in a button named "Levels". The menu now shows the title, the Garage and Track maker buttons, the AI cars / power-ups row, a big **Levels** button (L), "Your track" if there is one, and the online buttons.
- Levels opens a grid of all tracks (4 across). Each shows its name, a tag (easy 5-9, medium 10-14, hard 15-19, insane 20-23, extreme 24-26, ultra 27-28, bonus 29 (`levelTag(n)`); the tag is a label, the AI level is still the one picked in the menu) and its best lap, or its description. Keys 1-9 pick from the grid. Esc or Back goes back. "Host online race" opens the same grid.
- The 15 new levels (5-19): Autumn Forest, Sunset Beach, Cherry Hills, Ice Lake, Red Mesa, Tropical Island, Midnight Dunes, Jungle Run, Glacier Pass, Volcano Ridge, Neon Harbor, Frozen Night, Moon Base, Crystal Caverns, Thunder Peak. They get twistier as they go (tightest corner radius from 80 m on level 5 down to 16 m).
- Levels 20-29 (2026-12-30), each with its own song in `src/music.js`: Sandstorm Run, Emerald Swamp, Coral Reef Road, Storm Coast (insane), Inferno Pass, Aurora Fields, Cyber Grid (extreme), Black Ice, Starfall (ultra), Hyper Core (bonus). The Insane and Ultra tracks were then swapped for twistier ones (Insane now about as twisty as Extreme). Checked: AI cars on each level's own difficulty finish with 0 off-road frames.
- Hyper Core (29), the final level, is one-way: one long road (about 11 km, around 5 minutes) from the start to a FINISH gantry far away. It has sharp turns, squiggles and 3 cliff jumps over lava (`kind: "cliff"` in `src/stunts.js`, with a slow-motion movie clip while you fly). How a one-way level works (`TRACK.finishAt`, the fraction of the loop where the finish is, as `FIN` in `src/map.js`): the track is still a closed loop, but the part from the finish back round to the start is far away, never driven and not drawn (`shown(i)`). The race ends when you reach piece FIN (`src/race.js`), AI cars stop after the finish, power-up boxes are spread before the finish, the ground, mountains and clouds follow you, the 650 m field edge is off, and the map shows the 900 m around you with the finish as a gold square. `pieces: 8966` keeps each piece about 3 m long; `big: true` makes the sun and shadows follow your car. The road was made with a small turtle script (straights, turns, squiggles). More movie clips there (`updateShots` in `src/stunts.js`): a "SHARP TURN!" drone shot (slow motion, camera high on the outside) on the 4 sharpest turns, found from the road shape, and a "FINISH!" shot from just past the finish gate, looking back as you drive through it. Its song "Overdrive Max" is 5 times longer than the others (160 bars, about 3.5 minutes before it repeats): a song can list its own `parts`, use tunes A-D (4 bars each in `melody`), and go up in key with `up` (semitones).
- Shapes were made by a small script (points around a loop with random wobble) and kept only if the road never comes within 60 m of itself, no corner is tighter than 15 m, and the length is 1000-2300 m.
- New scenery (`src/map.js`): palm trees, rocks and glowing crystals besides round trees, cactuses, pines and buildings. Night tracks without buildings get glowing curbs but no city grid on the ground. Each level has its own song (the user asked for a different song on every level): 15 more songs in `src/music.js`, each with its own key, tempo, chords and lead sound.
- Checked: AI cars on Hard and Easy stay on the road on every new level (0 off-road frames) and finish.

## Championship (`src/championship.js`)

- A "Championship" button (C) under Levels opens 3 cups of 4 tracks: Rookie Cup (1, 5, 6, 7), Pro Cup (2, 10, 12, 13), Master Cup (16, 17, 18, 19). Each shows its best trophy so far.
- Points per race: 1st 10, 2nd 6, 3rd 3, 4th 1, given when you finish (cars still racing are ranked by how far they got). The result shows the standings. Enter goes to the next race; R doesn't work in a cup (no retries). T goes to the menu, and the menu offers "Continue" for the cup in progress.
- After race 4: "CHAMPION!" or your overall place, and a gold, silver or bronze trophy for 1st to 3rd overall (ties go your way). The HUD shows the cup and race number under the track name.
- Cup races load with `&cup` in the address; `CUP_RACE` is set only if that track is the cup's next one. No cups online.
- Saved in localStorage: `ionOverdriveCup` (cup in progress) and `ionOverdriveTrophies` (best place in each cup).
- Checked: a whole Rookie Cup (points add up, gold trophy saved), leaving and continuing a cup, R blocked in a cup, normal races unchanged.

## Weather (`src/weather.js`)

- Weather row in the menu: Clear, Rain, Snow or Random (a surprise each race); Y cycles it. Saved as `ionOverdriveWeather`. Changing it rebuilds the track on the next pick. No weather online or on Moon Base.
- Rain: falling streaks around the camera (2600 drops in a 70 m box that follows you), a grayer sky, closer fog, dimmer sun, darker ground, a wet shiny road, and a soft rain sound (with the sound effects, N).
- Snow: soft round flakes drifting down, a white misty sky, a frosty field and a lighter road.
- Driving (`WX`): rain turns 0.9x and grips back slower (follow 0.4x), top speed 0.97x; snow turns 0.84x, follow 0.28x, top speed 0.93x. AI cars use the same turn and speed factors and brake more for corners (1.15x rain, 1.3x snow). The HUD shows the weather under the song.
- Checked: AI cars stay on the road (0 off-road frames) on Hard in rain and snow, including Snow Peak, Desert Canyon, Neon City, Crystal Caverns and Thunder Peak.

## Daily level (`makeDaily` in `src/tracks.js`, stunts in `src/stunts.js`)

- The user asked for daily levels with cool things like loop-the-loops and ramps over spikes. A "Daily level · <date>" button in the menu. It is always track 50 (`DAILY_NUM`), so R and T work as usual. Its best lap is saved for that day only (`ionOverdriveDaily<YYYYMMDD>`).
- The track is made from the date (same for everyone): a wobbly loop of 7-10 points, 1200-2200 m, never closer than 60 m to itself, with the look and song of one of the levels (not Moon Base).
- 2 to 4 stunts go on the straightest parts (bend under 0.15 rad over 70 m), away from the start and the power-up boxes, alternating loops and jumps.
- Ramp over spikes: a 10 m orange ramp up (2.4 m high), a 22 m pit of spikes, a ramp down. At least 18 m/s (65 km/h) at the top of the ramp flies over (about 4 m higher); slower, or from the side, falls in: "Ouch! Spikes!" and you restart 55 m before it, standing still.
- Loop-the-loop: a real road loop (9 m radius, 6.5 m wide, pink edges) that shifts one lane as it goes round, so you come out beside where you went in. The whole road goes into it. Enter at 21 m/s (75 km/h) or more and you go all the way round (the camera watches from the side). Slower: you slide back after a fifth of the way: "Too slow for the loop!" and restart before it.
- An invisible barrier (as high as 120 cars) on both sides of the road from 100 m before every stunt to just after it, following the road edge, so nobody can drive around (the user asked for it instead of yellow walls); touching it keeps you on the road and slows you a little (`barrier`).
- No skipping at all: every stunt is also a checkpoint. A car that gets past one without doing it (on the grass, say) is sent back before it: "No skipping the loop!" / "No skipping the spikes!" (`checkSkips`: each car's track piece, and the stunts done since it last came up to them).
- The AI cars do the stunts too. Cars in the air or in a loop don't bump. The camera rises with the car.
- Checked: the AI cars finish the daily level (0 off-road frames, no restarts); your car flies over the spikes, goes round the loop and lands; too slow restarts for both.

## More detail: the cars (`makeCar` in `src/car.js`)

- The user asked for more detail; the cars came first. The body is now a side shape pushed out across the car (a sloping nose, a flat top, a slanted tail) with rounded edges, instead of a box.
- The cabin has a sloped windshield and back window (dark glass) and a roof in the car's color. Side mirrors, a dark underside and side skirts, a grille, glowing headlights and red taillights, and two chrome exhaust pipes.
- Wheels have a rim and five spokes (gray, chrome or glowing), which you can see turn. Racing stripes sit on the flat top and the roof. All sizes from the car maker still work.

## More detail: the scenery (`src/map.js` trees, `src/scenery.js`)

- Trees are made of several parts: round trees have a bumpy top of three balls, pines three stacked cones, cactuses arms that bend up, palms a leaning trunk with drooping leaves and coconuts, rocks and crystals extra small pieces. Each tree is turned a different way and its leaves are a slightly different shade (flat-shaded, low-poly look).
- The field has a soft patchy pattern. Mountains stand far away all around (colored partly like the sky, snowy tops on snowy and pine tracks). Clouds drift slowly by day; stars shine at night.
- Near the road: grass tufts and colorful flowers on green fields, small pebbles everywhere. The cities keep their own look (stars only).

## More detail: the road (`src/map.js` asphalt, corner details in `src/scenery.js`)

- The road has an asphalt picture repeated every 14 m (`ribbon` now takes a `tile` size for texture coordinates): light and dark specks, a few cracks and patched spots, darker tire tracks in the lanes, and white lines along both edges.
- At every corner (the road turning more than 0.3 radians over 12 pieces, not near the start or a stunt): two dark skid marks through the corner, two yellow chevron signs on the outside pointing the way it turns, and a metal guardrail on posts 14 m outside the road (not in the cities).

## More detail: the grandstand and the crowd (`src/map.js` stand, `src/crowd.js` fans)

- The grandstand by the start has 8 rows of little seats in team colors, 3 stairways with yellow step edges, railings, side walls, a back wall, and a slanted roof on steel posts with a glowing sign ("ION OVERDRIVE", "GO GO GO!", the track's name).
- About 7 of every 10 seats have a fan (shirt, head, two arms); every 9th fan waves a flag. The fans bounce a little all the time, jump and wave during the countdown, and cheer hardest when a car is within 45 m of the stand. Everything is instanced, so it stays fast.

## More detail: tire smoke, dust, skid marks and sparks (`src/effects.js`)

- Tire smoke (soft round sprites) from the rear wheels when you drift, brake hard at speed or spin on oil; the AI cars smoke in their hardest turns.
- Dust in the ground's color (white on snow) when a car drives fast on the grass.
- Dark skid marks stay on the road while drifting or braking hard (the newest 900 pieces).
- Orange sparks fly and fall when cars bump into each other, scrape the invisible barrier by a stunt, or land after a jump. (The old drift puffs in `src/car.js` are gone.)

## More daily level stunts (`src/stunts.js`, chosen in `makeDaily` in `src/tracks.js`)

- Each daily level now picks its stunts from four kinds, in an order that changes every day: ramp over spikes, loop-the-loop, barrel roll jump and bumps.
- Barrel roll jump: purple ramps over spikes with a glowing spinning ring in the middle; in the air the car spins once round (rotation.z), finishing just before it lands.
- Bumps: 5 striped humps (6 m long, 1.1 m high, 3 m apart). The car falls with gravity and the humps throw it up (`userData.vy`), so it hops from hump to hump; skipping them sends you back like the other stunts.
- Boost pads (`TRACK.boosts`, up to 3 on straight bits away from the stunts): glowing arrows across the road; driving over one gives a 1.5 s turbo (for the AI cars too). Without power-ups, `updateBoosts` wears the turbo off itself.

## The race (`src/race.js`)

- 3 laps. Cars start just behind the line, so the first time they cross it starts lap 1, and the 4th crossing is the finish.
- A crossing counts when a car's nearest track piece jumps from the last 60 pieces to the first 60. Crossing backwards takes a lap away.
- Position: finished cars by finish order, then the others by laps and how far along the track they are.
- Top left: "Lap 1 / 3", "Position 2 / 4" and the race clock (starts at GO, stops when you finish).
- When you finish: "YOU WIN!" or "FINISHED 2ND" etc., with your time. Press R to race again, or T to pick another track. The AI cars keep driving.

## The map (`src/minimap.js`)

- Bottom left, 200 x 200 pixels, on a dark see-through square with a light blue border.
- The whole track from above, fitted to the square, north (+z) at the top, so +x is on the left (not mirrored). A short white bar marks the start/finish line.
- You: an arrow in your car's color, with a white edge, pointing the way your car points. The AI racers: dots in their own colors.
- The track is drawn once into a hidden canvas and copied each frame; only the cars are redrawn.

## The songs (`src/music.js`)

- One original upbeat electronic, chiptune-style song per track, made in the browser with Web Audio (oscillators and noise, no sound files). The user asked for songs "similar to Geometry Dash's Stereo Madness": same style, but the melodies are our own.
- Green Valley: "Neon Meadow", 150 BPM, C major (C G Am F), square-wave lead.
- Desert Canyon: "Dune Runner", 160 BPM, A minor (Am F G E), sawtooth lead.
- Snow Peak: "Frostbyte", 140 BPM, B minor (Bm G D A), triangle-wave lead.
- Each song has melody parts A and B (4 bars each, 16 steps per bar), 4 chords and a bass note per bar.
- Song parts (`PARTS`): intro 4 bars (pad, arpeggio, hi-hats), verse 8 (drums, bass, lead A), chorus 8 (everything, lead B with a harmony an octave below), break 4 (pad, arpeggio, chime playing A, drum fill), drop 8 (everything plus a chime playing B). 32 bars, about 48 to 55 seconds, then it loops from the verse.
- Instruments: kick, snare, closed and open hi-hats, crash at the start of a part, drum fills at the end of a part, square bass, lead, triangle harmony, square arpeggio over the chord, soft sawtooth chord pad, sine chime.
- Starts at GO. Browsers only allow sound after a click or key press, so after a reload it may start with your first key. M turns the music off and on. The song name shows under the race clock ("♪ Neon Meadow").

## The track maker (`src/trackmaker.js`)

- Opened from the "Track maker" button next to the garage at the top of the menu, or K. Esc or Back goes back.
- A 560 x 560 drawing of the field seen from above (same way round as the corner map: +x to the left), 640 m across; points stay within 300 m of the middle (`MAP_LIMIT`).
- Click to add a point; near the road it goes in between the two points there. Drag to move, right-click to remove. Up to 40 points. Point 1 (green) is the start line; an arrow shows the driving direction.
- The road is drawn at its real width, smoothed the same way as `src/map.js` (centripetal Catmull-Rom).
- Checks (`analyzeTrack`): at least 5 points; no two parts of the road (more than 60 pieces apart) closer than 26 m (shown red); no corner tighter than a 12 m radius over 20 m (shown orange; the built-in tracks are at least 14.5 m); 500 to 3000 m long. "Race it!" only works when all pass.
- Look: borrows sky, ground, trees or buildings, curbs and song from one of the 4 tracks.
- Saved in localStorage: `ionOverdriveMyTrack` (the raced track, `{ points, look }`) and `ionOverdriveTrackDraft` (what's being drawn). Saving a changed track clears its best lap.
- The saved track becomes track 30, "Your track" (`trackFromData` in tracks.js), after the 29 levels, and works like the others (best lap, AI cars). It has its own button in the menu, under Levels. Its look comes from one of the first 4 tracks (`MAKER_LOOKS`). (It used to be track 5, then track 20; its best lap was moved each time, flags `ionOverdriveLevels19` and `ionOverdriveLevels29`.)
- Online: the host's hello carries `custom` (the track). The guest checks it (`checkTrackData`), keeps it in sessionStorage (`ionOverdriveSharedTrack`) and reloads with `&shared`, racing it as "Friend's track". No best laps are saved on a friend's track.
- Checked: drawing, inserting, dragging, removing, the crossing warning, racing it (AI cars 0 off-road frames), and an online race on a drawn track.

## The garage and the car maker (`src/garage.js`)

- Opened from the top button of the menu ("Garage: <car>") or with G. Esc or Done goes back. Keys 1-4 don't pick a track while it's open (`inGarage`).
- While it's open, the panel sits on the left, the race box, map and title hide, the AI cars hide, and the camera circles your car on the right (the showroom, in `updateCar`).
- Four cards: three ready-made cars in `CARS` plus **Custom**. Their driving values reach `src/car.js` through `ride` (`myRide()`):
  - **Rocket:** top 50 m/s, turn 1.4, drift turn 1.35, slide 0.55. Long and low, pointy front, low spoiler.
  - **Gecko:** top 43, accel 17, turn 2.0, grass top 19, slide 0.45. Wide and boxy, flat spoiler.
  - **Slider:** top 45, turn 1.6, drift from 12 m/s, drift turn 1.8, slide 0.85, slow to come out of slides (1.8), loses only 1 m/s each second while drifting. Tall wing on posts. The default car.
- Colors: six swatches in `PAINTS` (no red, yellow or green, the AI colors) plus a color picker for any color (`myColor`).
- **Car maker** (button, or E in the garage): picks for body (classic, long and low, wide; picking one resets the sizes to that body), sliders for the body's length (3.6 to 5.6 m), width (1.7 to 2.7 m) and height (0.4 to 1.0 m) and the wheel size (0.3 to 0.65 m, normal 0.42; looks only, it doesn't change the driving), wing (none, small, low, flat, tall), stripe (none, white, black, gold) and wheels (black, chrome hubs, glowing hubs in the car's color). Speed, grip and drift share 10 points, 1 to 5 each (`customRide`): top = 40 + 2·speed; grip sets turning, speeding up and grass speed; drift sets the slide, drift turning, drift speed loss and the speed needed to start a drift.
- A car's look is `{ body, wing, stripe, wheels, len, wid, hgt, wsize }` or a ready-made name (`LOOKS` in car.js; the AI cars use "basic"). `makeCar(color, look)` draws it (the body sits on the wheels, the cabin and wheels follow the body's size); `restyleCar` changes it in place. `BODIES` and `SIZES` are in garage.js (it loads before car.js).
- Saved in localStorage: `ionOverdriveCar` (rocket, gecko, slider or custom), `ionOverdriveColor`, `ionOverdriveCustom` (look and points). An older `ionOverdrivePaint` save is turned into a color.
- Online: "hello" (host) and "ready" (guest) carry `look` and `color`; the other computer checks them (`cleanLook`) and restyles the friend's car. On the map each arrow has its car's color; yours has a white edge.

## Best laps (`src/bestlap.js`)

- Every lap is timed, from one forward crossing of the line to the next (lap 1 starts at the first crossing just after GO). Going back over the line cancels the lap.
- Your fastest lap on each track is saved in localStorage (`ionOverdriveBest1..3`): its time, your car and color. `loadBest`, `bestKey` and `bestLapText` are in tracks.js.
- The best lap shows in the race box ("Best lap 0:42.0"), on each track's menu button and in the result. A new record shows "New best lap!" in the middle of the screen for 3 seconds.
- There is no ghost car: one was tried, and Misha asked to remove it.

## Sound effects (`src/sfx.js`)

- Made with Web Audio like the songs (no sound files). They use the same `audio` and noise buffer as `music.js`, with their own volume (`sfx` gain, 0.4), silent while the menu is open.
- Engine: sounds like a real car with 5 gears (`GEARS`). The rpm climbs with speed and drops a bit at each shift (idle 900 rpm). It's a sawtooth at the firing rate (rpm / 30) through a soft lowpass, a triangle rumble on the same note, and a little filtered noise for the air. A little louder while you press gas or brake. Kept quiet, under the music.
- Countdown: a 440 Hz beep on 3, 2 and 1, and an 880 Hz beep on GO (not while waiting for an online friend).
- Drift: looping noise through a narrow bandpass (about 1 kHz, slow wobble) and a lowpass, so it squeals without being sharp. It fades in while `drifting` is true.
- N turns the sound effects on and off. M is still only the music.

## Online races (`src/online.js`)

- Added next to the solo race (the user was clear: add, don't replace; and no split screen). Each player uses their own computer and screen.
- Menu: "Host online race" (then pick a track) gives a 4-letter room code. "Join online race" shows a box to type the code. The address then has `?online=host` or `?online=join&room=CODE`.
- The computers connect directly with WebRTC through PeerJS. PeerJS's free public server (0.peerjs.com) only introduces them: room code ABCD is the peer name `ion-overdrive-race-ABCD`. Needs internet; some strict networks may block direct connections.
- The guest loads the host's track (one automatic reload if it differs), then both start the countdown together.
- Cars: each player sees the car and color the other picked in the garage, on the screen and on the map.
- Each computer sends its car 20 times a second (position, heading, speed, steering, drifting, laps, finished and time). The other car glides smoothly to the received spot. The host drives the AI racers and sends them too; the guest only shows them.
- Laps of the friend come from their computer. Finishers rank by finish time. 5 cars in the race. If the friend leaves, their car disappears and a message says so.
- After an online race: T goes back to the menu (no "race again").
- Testing: `&peerhost=127.0.0.1&peerport=9000` in the address uses a local PeerJS server instead of the public one.

## Repo rules (from CLAUDE.md and the user's preferences)

- Each game has its own folder with an `index.html` and an `INSTRUCTIONS.md`. Add every new instruction to `INSTRUCTIONS.md`, in the order given.
- Explain one thing at a time, clearly and briefly, with the most important point first.
- After a change, open the game, explain it briefly, and ask "Should I push it?". Commit and push only when the user says yes.
- When committing, add only this game's folder (plus `CLAUDE.md` if it changed). Never commit `README.md` or `robot-rampage/index.html`: they have changes the assistant didn't make.
- Keep games original: similar mechanics are fine, but don't copy a specific existing game.

## Coins and the Car Shop (`src/coins.js`, `src/coinimg.js`, `src/garage.js`)

- Finishing a race gives 50 / 30 / 20 / 10 coins for 1st to 4th, times 1 (Easy), 1.5 (Medium), 2 (Hard), 3 (Insane), 4 (Extreme) or 5 (Ultra), plus 20 on the daily level. The result shows them, and a counter with Misha's coin picture sits in the top right (the power-up box is just below it). Saved as `ionOverdriveCoins`.
- The coin picture (`src/coinimg.js`) is Misha's image cut into a 256 px round WebP, kept in the file as a data URL so it works from file://.
- The Car Shop (menu button, or B in the menu or Garage; `showShop` in `src/garage.js`): 24 cars to buy (`SHOP_CARS`), from Pixel (100) to Blizzard (2000). Click a car to see it spin on the right with its stats, then buy it or drive it. Each has its own look (put into LOOKS in `src/car.js`) and paint; picking one gives you its paint (change it in the Garage). Bolt, Viper, Phantom and Titan have their own driving numbers; the other 20 drive from their stats (`superRide`: like a custom car up to 5, then a little more for each upgrade bar). The last seven cars have upgrade bars above 5 (shown as 10 bars, the extra ones in glowing cyan), up to Blizzard with 10 / 10 / 10 (about 208 km/h). Bought cars are saved as `ionOverdriveOwned`, and the Garage shows only the cars you own.
- Freestyle City (a big city with a Car Shop) was built and then removed at Misha's ask on 2026-12-29, before it was pushed. A copy (a patch plus `freestyle.js`) is in the project files under `ion-overdrive/freestyle-backup/`.

## Accounts and names (`src/accounts.js`)

- A "Sign in" button sits in the top left of the menu (or press A). Make an account with a name (2 to 12 letters or numbers) and a password (at least 4 characters), log in, or log out. Enter in the form logs in.
- Accounts are kept in this browser only (`ionOverdriveAccounts`, signed-in name in `ionOverdriveUser`). The password is never saved as typed: only a salted SHA-256 hash (500 rounds, written in the file so it works from file://). The form tells players to make up a new password just for the game.
- Each account has its own coins and bought cars (`acctKey` adds the account name to `ionOverdriveCoins` / `ionOverdriveOwned`). The first account ever made takes over the coins and cars from before accounts. Logging in or out reloads the page.
- Online, each player's name ("Player" without an account) floats above their car as a sprite (`nameTag` in `src/online.js`), and the friend's name shows in the standings. Only the name is sent, never the password.
- Level prizes (`raceReward` in `src/coins.js`): Insane, Extreme, Ultra and Bonus levels pay at least 150, 200, 220 and 450 coins for 1st place (3/5, 2/5, 1/5 of that for 2nd-4th), whatever racers you picked. If the menu difficulty pays more (Ultra racers pay 250), you get that instead.
- Boss races (`src/boss.js`, menu button "Bosses", key X): 6 bosses, one after each group of levels: Rusty (Easy, Red Mesa), Jade (Medium, Volcano Ridge), Thor-Max (Hard, Thunder Peak), Viper Queen (Insane, Storm Coast), Inferno (Extreme, Cyber Grid), Nova (Ultra, Starfall). A boss unlocks once you have finished its track. It's one on one (`racers` holds just the boss), the boss has its own speed (`level` and `top`), and a movie clip circles the boss car before the countdown (Enter or Space skips it). Win and you get the boss's car (`BOSS_CARS` in `src/garage.js`, shown in the Garage once won) and its coin prize (200 to 800).
- Police chase (`src/chase.js`, menu button "Police chase", key H), on Green Valley: no laps. Police cars (the `racers`, with `police: true`, driven by `policeDrive`) chase you: 2 at the start, one more every 20 s up to 6 (every other one comes at you from up the road ahead). They are as fast as your car and get up to 12% faster over time; far away they follow the road, close up they drive straight at you. The BUSTED bar fills while one is within 6.5 m (faster if you're slow) and empties when you get away. 2 coins for every second free; the longest escape is saved (ionOverdriveChaseBest, per account). Flashing red and blue lights and a soft siren.
- The main menu is neat icon buttons (`src/menu.js`, runs last): a racing look: dark slanted panels with neon edges, a big PLAY button (Levels) between Garage and Track maker, then a row of small slanted buttons with glowing line icons (SVG, no emojis), and a big slanted ION OVERDRIVE title (Shop, Cups, Bosses, Chase, Daily, Host, Join, Settings). Settings (the gear) opens the AI cars / Power-ups / Weather choices; a line under the buttons shows what is picked. Hover a button to see what it does and its key; all the keys still work.
- Achievements (`src/achievements.js`, menu button "Badges", key J): 25 badges with coin prizes (50 to 600), each paid once: wins on Hard/Insane/Extreme/Ultra, rain or snow wins, Hyper Core, all 29 levels, daily level, 5 loops in a race, a cliff jump, a 5 s drift, 200 km/h, spinning a car with oil, a gold cup, bosses, police escapes (1 and 3 minutes), buying a car, owning Blizzard, 5000 coins, an online race, your own track. A gold banner slides in at the top when you earn one. Reset on the Badges screen (click twice) locks them all again; coins are paid only the first time (ionOverdriveBadgesPaid). Saved per account (ionOverdriveBadges).
- Secret shortcuts (`src/shortcuts.js`; the path `SC`, `onShortcut` in `src/map.js`; `shortcut: [from, to, round]` in `src/tracks.js`): on 7 levels (Green Valley, Snow Peak, Neon Harbor, Coral Reef Road, Inferno Pass, Black Ice, and Hyper Core after its last cliff jump; never where it could skip a stunt). A 7 m wide dirt path (a smooth Bezier curve with a small wiggle) cuts from one part of the road to a later part, about 110 to 170 m shorter. Hidden by a hedge of soft bushes where it leaves and joins the road (drive through; they shake). Dirt top speed is 88% of the road. 4 rocks on it, left and right in turn: hitting one cuts your speed to 30%. Trees, buildings, grass tufts, guardrails and chevron signs stay off it. While on it, `shortcutIdx` in race.js moves your place along the road it skips, so laps count. The AI don't use it. Finding one earns the "Secret Finder" badge (150 coins).
- Hyper Core's shortcut is a secret tunnel (`shortcut[3] = "tunnel"`, `buildTunnel`/`updateTunnel`/`tunCamFix` in `src/shortcuts.js`): solid blue crystal rocks hide the hole (wide gap on the right of the path). Smooth ramps (48 m) go down 9 m into a glowing tunnel (11 m wide, walls keep you in, roof 1 m under the ground) and back up near the road. The holes are really cut out of the ground with a stencil mask drawn before the ground (`ground` gets a stencil test), and the camera is kept inside the walls, above the floor and under the roof (`tunCamFix`, called from car.js). (Misha's first version glitched at the start, where the camera went inside the ground; a version with no ramps fixed it but he wanted the smooth ramps back.) `tunUnder` is set once you drive in through a hole, so driving over the roof doesn't drop you in. Four rows of spikes, each with a wide gap; touching one teleports you, stopped, back to the start of the shortcut. The tunnel floor is as fast as the road. It comes after the last cliff jump.
- Online levels (`src/onlinelevels.js`, menu button "Online", key O). Misha couldn't set up Firebase, and he wanted no codes, so it works with no setup and no secrets. **Share** in the track maker asks for a name (24 letters) and shows the difficulty the game picked, and "Made by: <user name>" (only the sign-in user name goes online, or "Player"). **Publish** opens a GitHub "new issue" page with the level packed in it (`ION1-...`). Pressing Create (signed in to GitHub) runs `.github/workflows/ion-levels.yml`, which checks the level in JavaScript (never runs issue text), only ever ADDS it to `online-levels.json` in this folder, comments and closes the issue. The name is the issue title after "Level:" if the person changed it there, else the packed name. It also sweeps all open issues with a level when run by hand, when the workflow file changes, and every 6 hours (so issues made before the robot existed get added). The game reads that file from raw.githubusercontent.com (CORS allowed, works from file://; about a 5 minute cache). The Online levels screen: difficulty tabs (All/Easy/.../Extreme), search by name, Random (6 random levels from the picked tab), and click to race (`?track=30&shared`, named "<name> by <maker>"; best laps aren't kept). Levels you published also show on your own computer at once ("yours, going online soon" until the online list has them). If the list can't be reached, the 12 starter levels built into the game (`OLV_STARTER`) show instead. Names are cleaned and shown as plain text; tracks that fail the maker's check are hidden. 12 starter levels by "Ion Team".
- Online level difficulty is picked by the game (Misha: "the game chooses"), the same way the main levels get harder: `olvRate(points)` scores 4.2 + the extra turning per km beyond one plain loop (so a small loop isn't harder) + 0.3 per sharp corner (turns over 0.7 rad within 30 m). Easy < 4.8, Medium < 7.2, Hard < 9.6, Insane < 12, else Extreme. That matches the main Easy/Medium/Hard levels (all but one). The game always works it out again when loading the list, so the "diff" stored in online-levels.json (and sent by the robot) doesn't matter. The 12 starter levels were remade so each difficulty has 2-3 (Easy: Sunny Loop, Lazy River, Neon Noodle; Medium: Pebble Path, Twisty Town, Hill Hopper; Hard: Snake Bend, Frosty Hook; Insane: Turbo Tangle, Rocket Ring; Extreme: Mega Knot, Last Lap Laser). The AI finishes all of them.
- Track maker upgrade, part 1: **backgrounds and foregrounds** (Misha's "Ultimate Upgrade of the track maker", like a toy-car track set; he wanted these first). The look buttons are now two rows: Background (`BACKGROUNDS` in src/tracks.js: Blue Sky, Sunset, Golden Dunes, Snowy Peaks, Ocean, Starry Night, Neon Skyline, Volcano, Outer Space, Brick Land, Giant Mountain) picks the sky, day or night, and the horizon (`TRACK.horizon`, drawn in src/scenery.js: mountains, dunes, ocean with sails, far skyline, volcanoes with lava and smoke, planets with a ring, toy-brick towers, or one giant snowy mountain with a road winding round it). Foreground (`FOREGROUNDS`: Meadow, Autumn Forest, Cherry Blossoms, Jungle, Snowy Pines, Ice, Cactus Desert, Palm Beach, Red Rocks, Moon Rocks, Crystals, City, Brick Land) borrows the ground, roadside things and song from a level. Brick Land has its own "bricks" trees in map.js (stacked bricks with studs, in bright colors): our own toy-brick look, no real brand. Track data gets `bg` and `fg` (a track without them keeps its old look exactly); `look` is still saved as the nearest of the old 4 looks. Shared levels carry bg/fg at the end of the ION1 code, the robot stores them, and the online cards show them. Custom tracks no longer inherit a level's secret shortcut. Next parts: track pieces and accessories (Misha's idea: a loop around the mountain, then a spring that launches the car down).

