// Every level in the game, in the order shown on the level selection screen.
// "load" brings in the map only when it's picked, so the menu shows up fast.
// A level without "load" is shown as "Coming soon" and can't be picked yet.
// "saveKey" is the name its best % is saved under. Renamed levels keep their old
// name here, so the best % saved before the rename isn't lost.
export const LEVELS = [
  { name: "easy dash", saveKey: "Map 1", difficulty: "Harder", load: () => import("./map1.js") },
  { name: "mega power ||", saveKey: "Map 2", difficulty: "Insane", load: () => import("./map2.js") },
  { name: "Overclocked", saveKey: "Map 3", difficulty: "Demon", load: () => import("./map3.js") },
  { name: "Cyber Gridlock", difficulty: "Hard Demon", load: () => import("./cyberGridlock.js") },
  { name: "Void Sovereign", difficulty: "Extreme Demon", load: () => import("./voidSovereign.js") },
  { name: "???", saveKey: "Map 4", difficulty: "???", load: () => import("./map4.js") }
];
