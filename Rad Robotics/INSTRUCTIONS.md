# Rad Robotics Instructions

Instructions for the game, recorded in the order they were given.

## Game design

- The game is called "Rad Robotics".
- Main idea: a defense game, kind of like "Plants vs. Zombies". The player puts shooters on a platform made of squares, and robots come at the player.
- Keep it original: similar mechanics, but our own characters, look, levels and music.
- The platform has rows. Robots come in from the right side, and each one walks straight along its row all the way to the left. (The user's example picture shows 4 rows and 5 columns of wooden-plank squares, with one arrow per row pointing left. The final size isn't decided yet.)
- If even one robot gets all the way to the left, the player loses the level right away.
- The player buys shooters with energy.
- Energy rains down from the sky every 8.5 seconds.
- There is a special shooter that can't shoot. It has a lid on its head and produces energy. It costs 50 energy.
- Energy lands on the platform, and the player clicks it to collect it before it disappears.
- Each piece of energy gives 25 energy when clicked.
- The basic shooter fires electricity. It costs 100 energy.
- The double shooter fires 2 shots at a time. It costs 200 energy.
- The boxer has boxing gloves and a white mask taped to its face, with 2 angry eyes drawn on the mask. It punches robots 1–2 squares away. If another shooter is in the way, it punches over it. It costs 150 energy.
- The laser shooter has laser eyes. Its lasers do twice the damage of the basic shooter's shots, and go through robots, so one laser hits every robot in the row. It costs 300 energy.
- The big shooter fires at robots rapidly, with a 500 ms cooldown between shots. It costs 350 energy. It is the last shooter for now (6 in total).
- The basic robot walks slowly. When it overlaps a shooter, it starts punching it slowly.
- The tough robot has heavy armor and takes many more hits than the basic one.
- The first version was too hard. Make the game easier.
- Make more shooters. (Claude picked these three; the user can change them.)
  - The shield can't shoot. It hides behind a thick metal shield and takes more than 5 times as many punches as the basic shooter. It costs 75 energy.
  - The freezer fires ice. A frozen robot walks and punches at half speed for 4 seconds. It costs 175 energy.
  - The rocket shooter fires a rocket every 3 seconds. It explodes and hits every robot close by, also in the rows above and below. It costs 275 energy.
- The boxer's punches knock the robot backward. (About a third of a square per punch.)
- Add a song with a feeling similar to "Loonboon" from Plants vs. Zombies. (It must be our own original tune, not a copy.)
- Add a hammer tool. When the player puts a shooter in the wrong place, they can use it to get rid of it.
- The hammer gives no energy back.
- Add a boss fight at the end of level 5. The boss shoots laser projectiles at the player's shooters. Its bottom opens, and robots come out of it.
- Make the song more dynamic and "instant". (Claude took this as: the boss fight gets its own song, which starts at full strength right away and has quiet and loud parts.)
- The boss was too hard. Make it easier.
- Add a main menu.
- Add an area where the player types a code. The code "supernova" unlocks another robot for the player, which costs 25, and a new arena.
- Nova must not appear in the main menu before the code is unlocked.
- The game doesn't remember the code. Nova and the new arena are locked again every time the game is opened.
- Remove Levels from the main menu. The levels show up when the player presses Play.
- Add a secret invisible button in the upper left corner of the main menu. It gives the player a new shooter, the Minigun, which costs 350. Clicking a placed Minigun lets the player aim it: hold the mouse on a square and it fires 2 bullets per second there. Clicking it again goes back to normal mode.
- When the mouse pointer is on the boss, an aimed Minigun aims at the center of the boss, and clicking fires at it.
- Add more levels in the Supernova arena.
- The Supernova boss is a big star with cool glasses. It fires a big row of stars at a shooter, and it can dodge.
- After the code is unlocked, Boss Fight in the main menu also offers the Supernova boss fight.
- Make the Supernova star 2.5 times as strong as the Robot Factory, and give it 4 more different attacks. (The user let Claude choose them.)
- The Supernova star was too hard. Give it 1.3 times less health.
- Add another arena called "Violence". Its enemies look like robot spiders, with exactly the same speed and attacks as the regular robots. The armored spider is blackish-purple. Its boss looks like a giant version of the main spider. (The user let Claude choose the boss's attacks.)
- The Violence arena doesn't need unlocking: it shows up just by pressing Play.
- Add 3 more arenas. One of them is called "Gl1TcH". (The user let Claude choose the other two and everything else about them.)
- Add 3 more arenas. One of them is called "FINAL BOSS". (Again, the user let Claude choose the rest.)
- Make the Robot King look evil and a bit scary. Make the Lava Dragon not look like it's biting a sausage.
- When the player beats the Robot King in normal mode, the credits from Robot Rampage come out:
  - Game idea: radgrapes
  - Code: Claude
  - Graphics: Claude
  - Sound effects: Claude
  - Music: Claude
  - Level design: Claude
  - (Claude's choices, like in Robot Rampage: "YOU WIN!" shows for 3 seconds, then the credits roll up over 16 seconds with the main song and end with "Thanks for playing!". Then the win screen shows. A click or Esc skips the credits. Beating the Robot King from Boss Fight doesn't show them.)
- Add an Endless mode (Claude's idea, which the user picked).
- When the Lava Dragon is beaten, it falls down onto the ground, dizzy, with its tail pointing straight up.

## Tech and running

- 2D, drawn in code on a canvas (no image or sound files, no install).
- Run it by double-clicking `index.html`.
- Code is split into files in `src/`, one file per job: `config.js` (all the numbers), `levels.js` (the waves), `game.js` (the rules), `art.js` (how characters look), `render.js` (draws the screen), `sounds.js`, `main.js` (mouse, keyboard, game loop).

## Progress

- First playable version: the first 6 shooters, both robots, falling energy and 5 levels.
- Choices made by Claude, which the user can change:
  - The platform is 4 rows by 8 columns.
  - The player starts each level with 150 energy. Energy on the floor disappears after 14 seconds.
  - The lid shooter makes 25 energy every 9 seconds. It looks like a yellow ball with a pot lid that pops up.
  - The basic, double and laser shooters attack every 1.5 seconds, and the boxer every second. A boxer punch does twice the basic damage.
  - The basic robot takes 8 basic hits and the tough robot takes 20. A robot needs at least 8 punches to break a shooter. A robot crosses the platform in a little under a minute. The tough robot's armor falls off partway.
  - Robots fall apart when beaten. The last wave of each level is announced with "BIG WAVE!".
  - After losing, the player retries the same level. After level 5, "YOU WIN!" appears.
  - Controls: click to collect, pick and place; keys 1-9 pick a shooter; H picks the hammer; Esc cancels or pauses; P pauses; M turns sound on or off.
- Made easier after the user's first try: more energy, slower and weaker robots, and fewer, later waves.
- The hammer is next to the energy counter. Pick it, then click a shooter to remove it. It is free to use and works once per pick (Claude's choice; the user can change it).
- The boss (all choices by Claude, which the user can change): a flying robot factory that comes after the last robot of level 5, with a warning first. It covers 2 rows at a time and moves between rows. Each laser hits the first shooter in its row for a bit more than half of a robot's punch. Every few seconds the hatch opens and drops 1 robot. At half health it gets angry: it turns red, acts faster and drops 2 robots. It can't be frozen or knocked back. When it's beaten, the robots on the platform fall apart too.
- The main menu has buttons for Play (pick any level; none are locked), Secret Code, Boss Fight, How to Play, and Sound. The pause, win and lose screens have a Main Menu button too. Enter presses the first button, and Esc goes back.
- Boss Fight in the menu goes straight to the boss (or, after the code is unlocked, lets the player pick which boss), with 2500 energy and 25 seconds to get ready.
- The secret code (choices by Claude, which the user can change): "Secret Code" in the main menu. Capital letters don't matter.
  - Nova is a small star robot. It charges up for 5 seconds, then explodes when a robot touches it and is used up. The explosion does 10 times the basic damage, also in the rows above and below. It can be used in every level (key 0).
  - The Supernova arena is a glass platform in space, in front of an exploding star. It has 5 levels (Supernova 1–5) that get harder, and the boss comes at the end of Supernova 5. They show up in a second row after pressing Play once it's unlocked.
- The Minigun (choices by Claude, which the user can change): each bullet does twice the basic damage and hits the first robot it touches, in any row. In normal mode it shoots by itself along its row every 1.5 seconds. Only one Minigun can be aimed at a time. Esc, a right click, or picking a shooter or the hammer also stops aiming. It is locked again every time the game is opened.
- The star boss (choices by Claude, which the user can change): it ends Supernova 5. Each row is 5 stars, fired one after another at one shooter it picks, anywhere on the platform. When a shot or bullet is about to hit it, it zips to other rows, but then it has to wait a few seconds before it can dodge again. It has no hatch: robots keep coming out of the portals during the fight instead. At half health it turns orange and does everything faster.
  - Its health is the Robot Factory's times 2.5, divided by 1.3 (about 1.9 times as much). It takes turns with 5 attacks, never the same one twice in a row: the row of stars; Star Rain (stars fall on 3 shooters, with glowing marks first); Comet Dash (a row flashes red, then it rams along it to column 2, hitting every shooter on the way); Sunglasses Flash (it lifts its glasses and the shooters in its rows can't shoot for 3 seconds); and Supernova Blast (it swells up, then a ring hits every shooter within 3 squares).
- The Violence arena (choices by Claude, which the user can change): a dark cave with cracked stone squares, cobwebs, green doors, and tunnels with red eyes. It has 5 levels like Supernova, and the giant spider comes at the end of Violence 5. The giant spider can also be picked from Boss Fight. Its 4 attacks, one at a time and never the same twice in a row:
  - Web: a web ball at one shooter, which then can't shoot for 4 seconds.
  - Eggs: it lays 2 eggs that hatch into spiders after 3 seconds.
  - Stomp: it lifts its front legs, then stomps every shooter within 2.5 squares in its rows.
  - Goo: a blob flies in an arc and splashes a shooter and the ones next to it.
  - Spiders also keep coming out of the tunnels. At half health it gets red spikes and does everything faster.
- The 3 newest arenas (choices by Claude, which the user can change): Frostbite, Abyss and Gl1TcH, after Violence. Like Violence, they show up just by pressing Play. Each has 5 levels with the same waves as Violence, and its robots have the same speed and attacks as the regular ones; only their look changes. Each boss can also be picked from Boss Fight. Like the giant spider, each boss takes turns with 4 attacks, robots keep coming during the fight, and at half health it gets angry and does everything faster.
  - Frostbite: an ice platform on a snowy night, with igloo doors and ice caves. The enemies are snowbots (robot snowmen on treads, with bucket helmets and carrot noses); the armored ones wear ice armor. The boss, the Ice Yeti, has: Snowball (it splashes a shooter and the ones next to it), Icy Breath (shooters in its rows are frozen for 3 seconds), Icicles (they fall on 3 shooters) and Snowbots (it builds 2 new ones).
  - Abyss: deep under the sea, on sandy tiles, with seaweed, bubbles and dark caves. The enemies are robot crabs; the armored ones are blue with a barnacle shell. The boss, the Robo Kraken, has: Tentacle Slam (a row flashes red, then a tentacle hits every shooter in it from column 3 on), Ink (the screen goes dark and shooters in its rows can't shoot for 3 seconds), Bubble (traps one shooter for 4 seconds) and Whirlpool (hits every shooter within 3 squares).
  - Gl1TcH: a broken computer world with neon lines, broken squares and error windows, and the screen tears now and then. The enemies are dark neon robots that split into color copies. The boss, The Gl1TcH, is a giant broken computer screen with a pixel face. It jumps between rows instead of moving. It has: Pixel Rain (on 4 shooters), LAG (3 shooters anywhere freeze for 3 seconds), Copy-Paste (it copies 2 robots that are on the platform) and Pixel Beam (a row of 6 pixels at one shooter).
- Jungle, Volcano and FINAL BOSS (choices by Claude, which the user can change): they come after Gl1TcH and work the same way: 5 levels each, open from the start, same waves and robot stats, and each boss is in Boss Fight.
  - Jungle: mossy stone tiles among big leaves and vines. The enemies are robot monkeys; the armored ones wear a jungle-green helmet and chest plate. The boss, the Mecha Gorilla, has: Coconut (it splashes a shooter and the ones next to it), Vine Whip (a row flashes red, then a vine hits every shooter in it from column 3 on), Chest Pound (hits every shooter within 3 squares) and Monkey Call (2 monkeys slide down vines).
  - Volcano: dark rock with glowing cracks, lava rivers and a volcano. The enemies are lava robots; the armored ones have shiny obsidian plates. The boss, the Lava Dragon (a pointed snout with sharp teeth, and a jaw that opens with fire inside), has: Fireball (splashes), Fire Breath (a whole row, like the vine), Meteors (they fall on 3 shooters) and Eruption (hits every shooter within 3 squares).
  - FINAL BOSS: the Robot King's throne room, with banners and portals in every arena's color. Its robots come from every arena, mixed. The boss, the Robot King, is dark and evil-looking: horns, a spiked crown, glowing red eyes, a jagged grin, a torn cape and a spiked scepter. It has more health than any other boss (5000), attacks a bit more often, and has 8 attacks, one from each of the other new bosses: Snowball, Icicles, Tentacle Slam, Bubble, LAG, Copy-Paste, Fireball and Chest Pound. Beating it says "You beat the Robot King, and the whole game!"
  - The level picker shows the arenas in three columns, and Boss Fight shows the bosses in two columns.
- Endless mode (choices by Claude, which the user can change): "Endless" in the main menu. Waves of robots keep coming until one gets in. Robots come from every arena, mixed. The first wave comes after 20 seconds, then a new wave every 16 seconds or so (sooner when every robot is beaten). Each wave has more robots, tough ones from wave 3 on, and the robots get 10% more health every wave. Every 5th wave is a boss, one arena's boss after another (Supernova's only after the code). After each boss, the place changes to that boss's arena. Once every boss has come, they come back with more health. The screen shows the wave and how many robots were beaten. "GAME OVER" shows how many waves the player lasted and their best. The best isn't saved when the game is closed, like the secret code.
- The beaten Lava Dragon tips forward and falls flat on its belly. It has X eyes, its tongue out, dizzy stars around its head, and its tail pointing straight up. Then it fades away instead of blowing up.
- Boss music: "Full Power", an original song, 190 BPM. It plays higher and with faster drums when the boss is angry.
- Music (`src/music.js`): "Bolts and Bounces", an original song. D minor, 168 BPM, fast, bouncy and goofy: oom-pah tuba, marimba, a toy-like lead, robot bleeps and slide whistles. It starts again with each level, waits while paused, stops on a win or loss, and gets extra drums during the big wave. M turns music and sounds off.
