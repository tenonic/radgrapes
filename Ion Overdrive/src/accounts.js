// Ion Overdrive: accounts. Make an account with a name and a password, or log in to one you made before.
//  - The "Sign in" button is at the top of the menu (or press A there).
//  - Each account has its own coins and its own bought cars (src/coins.js). The very first account you make
//    gets the coins and cars you had before you had an account.
//  - Accounts are saved in this browser on this computer only (the game has no server). The password is never
//    saved as it is: only a scrambled "hash" of it, so nobody can read it back. Still: make up a new password
//    just for the game.
//  - Online, your friend sees your name floating above your car (src/online.js). Your password is never sent.
// Uses menuEl, showMenu, inGarage from src/tracks.js and screen from src/garage.js (at click time).

// ---- SHA-256: scrambles a password into a code that can't be turned back into the password ----
function sha256(text) {
  const K = [], H = [];
  const isPrime = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  for (let n = 2, i = 0; i < 64; n++) if (isPrime(n)) {
    if (i < 8) H[i] = (Math.pow(n, 1 / 2) % 1) * 2 ** 32 | 0;
    K[i++] = (Math.pow(n, 1 / 3) % 1) * 2 ** 32 | 0;
  }
  const bytes = Array.from(new TextEncoder().encode(text)), bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      else {
        const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}
function passHash(salt, password) {                         // (scrambled 500 times, with a random "salt" for each account)
  let h = salt + password;
  for (let i = 0; i < 500; i++) h = sha256(salt + h);
  return h;
}

// ---- The saved accounts: { "name in lowercase": { name, salt, hash } } ----
function loadAccounts() { try { const a = JSON.parse(localStorage.getItem("ionOverdriveAccounts")); return a && typeof a === "object" ? a : {}; } catch (e) { return {}; } }
let accounts = loadAccounts();
let userName = (() => { try { return localStorage.getItem("ionOverdriveUser") || ""; } catch (e) { return ""; } })();
if (userName && !accounts[userName.toLowerCase()]) userName = "";
const cleanName = (s) => String(s || "").replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
// The place an account keeps something (like its coins): the name of the account goes on the end.
const acctKey = (key) => (userName ? key + ":" + userName.toLowerCase() : key);

function signIn(name) {                                    // (then the page loads again, with that account's coins and cars)
  try { localStorage.setItem("ionOverdriveUser", name); } catch (e) {}
  location.reload();
}
function makeAccount(name, password) {
  name = cleanName(name);
  if (name.length < 2) return "Your name needs at least 2 letters or numbers.";
  if (password.length < 4) return "Your password needs at least 4 characters.";
  if (accounts[name.toLowerCase()]) return "That name is taken. Log in, or pick another name.";
  const first = Object.keys(accounts).length === 0;
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  accounts[name.toLowerCase()] = { name, salt, hash: passHash(salt, password) };
  try {
    localStorage.setItem("ionOverdriveAccounts", JSON.stringify(accounts));
    if (first) for (const k of ["ionOverdriveCoins", "ionOverdriveOwned"]) {   // (the first account keeps what you had)
      const v = localStorage.getItem(k);
      if (v !== null) { localStorage.setItem(k + ":" + name.toLowerCase(), v); localStorage.removeItem(k); }
    }
  } catch (e) { return "Your browser could not save the account."; }
  signIn(name);
  return "";
}
function logIn(name, password) {
  const a = accounts[cleanName(name).toLowerCase()];
  if (!a || passHash(a.salt, password) !== a.hash) return "That name and password don't match.";
  signIn(a.name);
  return "";
}
function logOut() { try { localStorage.removeItem("ionOverdriveUser"); } catch (e) {} location.reload(); }

// ---- The menu: a button at the top, and the sign-in screen ----
function accountButton() {
  return userName
    ? `<button class="acct-btn" data-act="account"><b>👤 ${userName}</b><span>Signed in (A)</span></button>`
    : `<button class="acct-btn" data-act="account"><b>👤 Sign in</b><span>Make an account or log in (A)</span></button>`;
}
function showAccount(msg = "") {
  inGarage = true; screen = "account";
  menuEl.innerHTML = "<h2>" + (userName ? "Your account" : "Sign in") + "</h2>" + (userName
    ? `<p>You are signed in as <b>${userName}</b>. Your coins and cars are saved with your account.</p>` +
      `<div class="btn-row"><button class="small" data-acct="logout"><b>Log out</b></button><button class="small" data-acct="back"><b>Back</b></button></div>`
    : `<div class="acct-form"><label>Name <input id="acct-name" maxlength="12" autocomplete="off" spellcheck="false"></label>` +
      `<label>Password <input id="acct-pass" type="password" maxlength="40" autocomplete="off"></label></div>` +
      `<p class="acct-msg">${msg}</p>` +
      `<div class="btn-row"><button class="small" data-acct="login"><b>Log in</b></button><button class="small" data-acct="make"><b>Make account</b></button><button class="small" data-acct="back"><b>Back</b></button></div>` +
      `<p class="acct-note">Accounts are saved on this computer only. Make up a new password just for this game, not one you use anywhere else.</p>`);
  const n = document.getElementById("acct-name"); if (n) n.focus();
}
function closeAccount() { inGarage = false; screen = ""; showMenu(); }

if (menuEl) {
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "account") { showAccount(); return; }
    const act = b.dataset.acct; if (!act) return;
    if (act === "back") return closeAccount();
    if (act === "logout") return logOut();
    const name = document.getElementById("acct-name").value, pass = document.getElementById("acct-pass").value;
    const msg = act === "make" ? makeAccount(name, pass) : logIn(name, pass);
    if (msg) { showAccount(msg); document.getElementById("acct-name").value = name; }
  });
  menuEl.addEventListener("keydown", (e) => {             // (Enter in the form logs in; keys typed here don't drive the game)
    if (e.target.id !== "acct-name" && e.target.id !== "acct-pass") return;
    e.stopPropagation();
    if (e.key === "Enter") menuEl.querySelector('[data-acct="login"]').click();
    if (e.key === "Escape") closeAccount();
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || e.target.tagName === "INPUT") return;
    if (e.code === "KeyA" && !inGarage && !inTrackMaker && !hosting && !levelsOpen && !(typeof cupsOpen !== "undefined" && cupsOpen)) showAccount();
    else if (e.key === "Escape" && screen === "account") closeAccount();
  });
}
