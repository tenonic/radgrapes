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

## Tech and running

- 3D is drawn with Three.js, loaded from the web (no install).
- Code is split into files in `src/`, one file per job (player, guns, robots, shots, station, levels, HUD, sounds...).
- Run it with a local server: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Progress

- First playable version: all 10 levels, robots with any of the 10 guns, falling apart with an awkward sound, dropped guns to equip with E, a 3-gun inventory, reloading with R, health bars, the K.O. view and 3-second countdown, "LEVEL n" between levels, the fire-breathing boss on level 10, "YOU WIN" and the credits.
- The title screen and browser tab show the game's name, "Robot Rampage".
- Music (`src/music.js`, songs in `src/songs.js`): "Station Rush" for levels 1–9 (A minor, 150 BPM, pumping off-beat bass, arpeggios, a lead melody with echo) and "Firebreather" for the boss (D minor, 168 BPM, rolling 16th-note bass, heavier drums, an aggressive riff). The song keeps playing from level to level, stops on a K.O. and starts over when the level restarts. The credits play the main song. Press M to turn music on or off.
