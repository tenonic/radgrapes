// Ion Overdrive: online races. Two players on two computers race each other (and the AI cars).
//  - One player presses "Host online race" and picks a track. They get a 4-letter room code.
//  - The other presses "Join online race" and types the code. Their game loads the host's track.
//  - When both are there, the countdown starts for both. Each player sees the car and color the other picked in the garage.
//  - Each player's name (from their account, src/accounts.js, or "Player") floats above their car.
//  - The computers talk straight to each other (WebRTC, using the PeerJS library in lib/peerjs.min.js).
//    PeerJS's free public server only helps them find each other; the game itself needs no server of its own.
//  - The host's computer drives the AI racers and sends where they are.
//  - Each computer sends its car (where it is, which way it points, its speed, its laps) 20 times a second.
// Uses ONLINE, ROOM from src/tracks.js, makeCar, gridSpot, car from src/car.js, racers from src/racers.js
// and runners, you from src/race.js.

const PEER_PREFIX = "ion-overdrive-race-";                 // (room code "ABCD" is the peer name "ion-overdrive-race-ABCD")
let friend = null;                                         // your online friend's car, when racing online
let updateOnline = () => {};                               // (called every frame by src/map.js; does nothing offline)

if (ONLINE) {
  const isHost = ONLINE === "host";
  const panel = document.getElementById("online");
  const say = (html) => { panel.innerHTML = html; panel.style.display = html ? "block" : "none"; };
  const peerOpts = params.has("peerhost")                   // (for testing with a server on this computer)
    ? { host: params.get("peerhost"), port: +params.get("peerport"), path: "/", secure: false, config: { iceServers: [] } } : {};

  // ---- Your friend's car, and its place in the race. It changes to the car and color your friend picked
  // in the garage as soon as their computer tells yours (in the "hello" and "ready" messages). ----
  const fc = makeCar(0x888888, "basic");
  fc.group.position.copy(gridSpot(0, isHost ? -1 : 1));
  friend = { ...fc, heading: Math.atan2(st.x, st.z), speed: 0, steer: 0, target: null, color: 0x888888 };
  fc.group.rotation.y = friend.heading;
  const fr = { pos: fc.group.position, name: "Friend", idx: nearestPiece(fc.group.position, 0, N), crossings: 0,
    finished: false, finishTime: 0, finishOrder: 0, remote: true };
  runners.push(fr);

  let peer, conn = null, started = false, sendTimer = 0;

  function startRace() {
    if (started) return;
    started = true; onlineWaiting = false;
    say("Connected! Race!");
    setTimeout(() => say(""), 2500);
  }
  function friendLeft() {
    conn = null;
    if (!started && isHost) { say(waitingText); return; }  // (the friend reloads once to load the track: keep waiting)
    friend.group.visible = false;
    const i = runners.indexOf(fr); if (i >= 0) runners.splice(i, 1);
    say("Your friend left the race.");
    setTimeout(() => say(""), 4000);
  }
  function setup(c, onOpen) {
    c.on("open", () => onOpen && onOpen());
    c.on("data", (m) => { if (c === conn) onData(m); });
    c.on("close", () => { if (c === conn) friendLeft(); });   // (an old connection closing late doesn't count)
  }

  // ---- Names floating above the cars: yours (from your account, src/accounts.js) and your friend's ----
  function nameTag(text, color) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64;
    const g = cv.getContext("2d");
    g.font = "bold 34px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = Math.min(248, g.measureText(text).width + 28);
    g.fillStyle = "rgba(10, 16, 32, 0.72)"; g.beginPath(); if (g.roundRect) g.roundRect(128 - w / 2, 8, w, 48, 22); else g.rect(128 - w / 2, 8, w, 48); g.fill();
    g.fillStyle = color; g.fillText(text, 128, 33);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }));
    sp.scale.set(4, 1, 1); sp.position.y = 3.2; sp.renderOrder = 10;
    sp.userData.keep = true;                               // (stays when the car changes, see restyleCar in src/car.js)
    return sp;
  }
  const myName = userName || "Player";
  let friendTag = null;
  car.add(nameTag(myName, "#9ff0ff"));
  function friendName(m) {
    const n = cleanName(m.name) || "Friend";
    fr.name = n;
    if (friendTag) fc.group.remove(friendTag);
    friendTag = nameTag(n, "#ffb0ee"); fc.group.add(friendTag);
  }
  friendName({});

  const lookMsg = () => ({ look: myLook(), color: myColor, name: myName });   // (your name goes along, never your password)
  function friendLook(m) {                                 // (make your friend's car look like the one they picked or made)
    if (!(m.color >= 0 && m.color <= 0xffffff)) return;
    const look = typeof m.look === "string" ? (m.look in CARS ? m.look : "basic") : cleanLook(m.look);
    friend.color = Math.floor(m.color);
    restyleCar(friend, look, friend.color);
    friendName(m);
  }

  // ---- Messages from the other computer ----
  function onData(m) {
    if (m.type === "hello") {                              // (the guest learns the host's track)
      if (m.custom) {                                      // (the host drew this track: race it as "Friend's track")
        const d = checkTrackData(m.custom);
        if (!d) { say("Your friend's track could not be loaded.<br><small>T: back to the menu</small>"); return; }
        if (!(TRACK.shared && JSON.stringify(TRACK.custom) === JSON.stringify(d))) {
          sessionStorage.setItem("ionOverdriveSharedTrack", JSON.stringify(d)); sessionStorage.removeItem("ionOverdriveSharedName");
          location.search = `?track=${MY_TRACK_NUM}&online=join&room=${ROOM}&shared&go${extra}`; return;
        }
      } else if (m.track !== TRACK_NUM || TRACK.custom) { location.search = `?track=${m.track}&online=join&room=${ROOM}&go${extra}`; return; }
      friendLook(m);
      conn.send({ type: "ready", ...lookMsg() });
    } else if (m.type === "ready" && isHost) {
      friendLook(m);
      conn.send({ type: "start" }); startRace();
    } else if (m.type === "start") {
      startRace();
    } else if (m.type === "s") {                           // where your friend's car is
      friend.target = m;
      fr.crossings = m.cr; fr.idx = m.idx;
      if (m.fin && !fr.finished) { fr.finished = true; fr.finishTime = m.ft; fr.finishOrder = ++finishers; }
      if (!isHost && m.ai) m.ai.forEach((a, i) => { racers[i].target = a; });
    }
  }

  // ---- Making or joining the room ----
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";              // (no I or O, they look like 1 and 0)
  let code = "", waitingText = "";
  function host() {
    code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
    peer = new Peer(PEER_PREFIX + code, peerOpts);
    peer.on("open", () => {
      waitingText = `<b>Room code: ${code}</b><br>Tell your friend to open Ion Overdrive, press "Join online race" and type this code.<br><small>Waiting for your friend… &nbsp;·&nbsp; T: back to the menu</small>`;
      if (!conn) say(waitingText);
    });
    peer.on("connection", (c) => {
      if (conn && conn.open && started) { c.on("open", () => c.close()); return; }   // (only one friend at a time)
      conn = c;
      setup(c, () => c.send({ type: "hello", track: TRACK_NUM, custom: TRACK.custom || null, ...lookMsg() }));
    });
    peer.on("error", (e) => {
      if (e.type === "unavailable-id") { peer.destroy(); host(); }        // (that code is taken: make another)
      else if (!started) say(`Could not go online (${e.type}). Check the internet connection.<br><small>T: back to the menu</small>`);
    });
  }
  function join() {
    say(`Joining room ${ROOM}…`);
    peer = new Peer(peerOpts);
    peer.on("open", () => { conn = peer.connect(PEER_PREFIX + ROOM); setup(conn); });
    peer.on("error", (e) => {
      if (started) return;
      say(e.type === "peer-unavailable"
        ? `No race found with the code ${ROOM}. Check the code with your friend.<br><small>T: back to the menu</small>`
        : `Could not go online (${e.type}). Check the internet connection.<br><small>T: back to the menu</small>`);
    });
  }
  say("Going online…");
  if (isHost) host(); else join();

  window.addEventListener("keydown", (e) => { if (e.code === "KeyT" && !started) location.search = "?track=" + TRACK_NUM; });
  window.addEventListener("beforeunload", () => peer && peer.destroy());

  // ---- Every frame: send your car, and move your friend's car (and, for the guest, the AI cars) smoothly ----
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  function glide(obj, x, z, h, dt) {                       // move a car smoothly toward where the other computer says it is
    const k = 1 - Math.exp(-dt * 12), pos = obj.group.position;
    pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k;
    obj.heading += Math.atan2(Math.sin(h - obj.heading), Math.cos(h - obj.heading)) * k;
    obj.group.rotation.y = obj.heading;
  }
  updateOnline = (dt) => {
    sendTimer -= dt;
    if (conn && conn.open && sendTimer <= 0) {
      sendTimer = 0.05;
      conn.send({ type: "s", x: r2(car.position.x), z: r2(car.position.z), h: r2(heading), v: r1(speed), st: r2(steer), d: drifting,
        cr: you.crossings, idx: you.idx, fin: you.finished, ft: you.finishTime,
        ai: isHost ? racers.map((r) => [r2(r.group.position.x), r2(r.group.position.z), r2(r.heading), r1(r.speed), r2(r.steer)]) : undefined });
    }
    const t = friend.target;
    if (t && friend.group.visible) {
      glide(friend, t.x, t.z, t.h, dt);
      friend.group.rotation.z = t.d ? -t.st * 0.06 : 0;
      animateWheels(friend, t.v, t.st, dt);
      // Bump: if your car touches your friend's, yours gets pushed away (theirs is moved by their computer).
      const dx = car.position.x - friend.group.position.x, dz = car.position.z - friend.group.position.z, d = Math.hypot(dx, dz);
      if (d < CAR_GAP && d > 0.001) { car.position.x += dx / d * (CAR_GAP - d); car.position.z += dz / d * (CAR_GAP - d); }
    }
    if (!isHost) for (const r of racers) if (r.target) {
      const a = r.target;
      glide(r, a[0], a[1], a[2], dt);
      r.speed = a[3]; r.steer = a[4];
    }
  };
}
