# Robot Rampage Instructions

Instructions for the game, recorded in the order they were given.

## Instructions

1. After each successful code change, ask the user whether to push the code.

## Game design

- The game is called "Robot Rampage".
- Main idea: a first-person shooter without violence or blood.
- The player shoots at enemies that look kind of like robots.
- When a robot's health runs out, it falls apart and falls backward, with an awkward sound.
- The robots have guns too. When one is destroyed, its gun drops to the floor and the player can pick it up.
- The robots use their guns to try to shoot the player.
- When a robot's shot hits the player, the player loses some health.
- Each robot has a health bar floating above it. The player has their own health bar on screen.
- When the player's health runs out, the view turns to the robot that knocked them out, and "K.O." appears on the screen in red letters.
- After the K.O. screen, a 3-second countdown plays, then the level restarts.
- The player wins a level by knocking out every robot. Then "LEVEL" and the next level's number appear on the screen (for example "LEVEL 2").
- The player starts each level with a classic pistol.
- The game takes place on a space station.
- Controls: WASD to move, the mouse to aim, left-click to shoot.
- To pick up a dropped gun, walk up to it and press E ("equip").
- The player can carry up to 3 guns.
- Press R to reload. Reloading has no limit (the player never runs out of spare ammo).
- Switch between guns with keys 1, 2 and 3, or the mouse scroll wheel.
- If all 3 slots are full, pressing E on a dropped gun swaps it with the gun in the player's hand, which drops to the floor.
- The game has 10 different guns. A robot can carry any of the 10.
- The 10 guns:
  1. Badlands Burner: a gritty flamethrower or fire weapon.
  2. Obsidian Sniper: a dark, heavy long-range rifle.
  3. Pulse Eraser: a high-tech energy rifle or blaster.
  4. Trench Sweeper: a hard-hitting close-range shotgun.
  5. Bringer of Despair: a heavy, intimidating "boss" weapon.
  6. Scrapper: a makeshift, cobbled-together gun.
  7. Flux Cannon: an experimental heavy weapon.
  8. Widowmaker: a high-impact rifle or sidearm.
  9. Velvet Mercy: a fast, sneaky, high-precision gun.
  10. Skybreaker: an explosive, high-caliber heavy gun.
- The classic pistol is an extra gun, not one of the 10. Only the player starts with it.
- The game has 10 levels. Level 10 has a boss bot.
- The boss bot is much bigger than the normal robots and has a lot more health. Instead of a gun, it attacks by breathing fire.
- After the boss is beaten, "YOU WIN" appears, then the credits roll. The credits are:
  - Game idea: radgrapes
  - Code: Claude
  - Graphics: Claude
  - Sound effects: Claude
  - Music: Claude
  - Level design: Claude
- The game has music: an original song made in code (no music file), like dash-3d. Style: fast, energetic electronic.
- Levels 1–9 share one song. The boss on level 10 has its own song.
- Every level is split into stages. To move to the next stage, 2 doors open and the player walks through them. Levels 1–9 have 3 stages each. The boss level (10) does not.
- The stage doors are double doors: one door split into two halves that slide apart.
- Every 5th level has a boss (levels 5 and 10).
- The first boss (level 5) floats, has its own song, looks like a UFO with very smooth edges, and shoots lasers.
- The UFO should look less complex.
- Every 10 seconds, the UFO flies to a spot 2 m behind the player. (For scale: a single robot is half a metre wide.)
- Levels 7–9 should be easier.
- The space pictures on the walls should only be on the side walls, nowhere else, and should look like windows looking out to space.

## Tech and running

- 3D is drawn with Three.js, loaded from the web (no install).
- Code is split into files in `src/`, one file per job (player, guns, robots, shots, station, levels, HUD, sounds...).
- Run it with a local server: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Progress

- First playable version: all 10 levels, robots with any of the 10 guns, falling apart with an awkward sound, dropped guns to equip with E, a 3-gun inventory, reloading with R, health bars, the K.O. view and 3-second countdown, "LEVEL n" between levels, the fire-breathing boss on level 10, "YOU WIN" and the credits.
- The title screen and browser tab show the game's name, "Robot Rampage".
- Music (`src/music.js`, songs in `src/songs.js`): "Station Rush" for levels 1–9 (A minor, 150 BPM, pumping off-beat bass, arpeggios, a lead melody with echo) and "Firebreather" for the boss (D minor, 168 BPM, rolling 16th-note bass, heavier drums, an aggressive riff). The song keeps playing from level to level, stops on a K.O. and starts over when the level restarts. The credits play the main song. Press M to turn music on or off.
- Stages: levels 1–9 are 3 rooms in a row, joined by double doors. Each door is locked (red light) until every robot in the room is down. Then it turns green, the two halves slide apart with a hiss (the doorway has its own metal floor plate with a glowing line), "STAGE n" shows, and the player walks through to the next room. The top of the screen shows "LEVEL n · STAGE s/3" and the robots left in this stage. Boss levels (5 and 10) are one big room. A K.O. restarts the level from stage 1.
- UFO boss (level 5): a simple flying saucer built from one smooth curve spun into a round shape (very smooth edges): a silver body, a glass dome and a glowing core underneath, where the lasers come from. It hovers and bobs, keeps its distance, and dodges sideways. Every 10 seconds it swoops (0.7 s, with a "vwoooom") to a spot 2 m behind the player, kept inside the room, and charges its lasers right away. It charges up (the core glows and a "woooOOO" plays), then fires a volley of 6 green lasers. It has 1000 health (the level 10 boss has 1500), with 2 robot guards. Its song is "Saucer Attack" (E minor, 160 BPM, spacey and bouncy). When it's beaten, it breaks apart in a green burst. Level 5's old 3 stages were replaced by this boss room.
- Levels 7–9 made easier: robots have less health (110/115/120 instead of 130/140/150), walk slower and aim worse (about like level 4–5), and each level has fewer robots (12 each instead of 13, 14 and 16).
- Windows: only the side walls have windows (one per 8 m). Each is a real opening through the wall, with a dark metal frame, a sill, a bar down the middle, a glowing line under it and faintly shiny glass. Through them you see the space all around the station (stars, a purple nebula and a small moon on the left, a big blue planet on the right). The view shifts as you walk past, like a real window.
