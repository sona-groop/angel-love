// SPDX-License-Identifier: AGPL-3.0-or-later
// Angel Love: the game. view(st) gives a screen: title, text, prompt (what is read after the voices), talk (voices and sounds), choices.
// Every choice has go(), which changes the game and gives the next screen. Nothing here knows about windows or web pages.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var MAX_KIDS = 8, MAX_PETS = 4;
var clockNow = function () { return new Date(); };   // tests put another clock here
function makeRng(seed) { return function () { seed = (seed + 0x6D2B79F5) >>> 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rnd(st) { var r = makeRng(st.seed)(); st.seed = (st.seed + 0x6D2B79F5) >>> 0; return r; }
function pick(st, list) { return list[Math.floor(rnd(st) * list.length)]; }
function shuffle(st, list) { var a = list.slice(), i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd(st) * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function byId(list, id) { return list.find(function (x) { return x.id === id; }); }
function clamp(n) { return Math.max(0, Math.min(100, n)); }
function plural(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }
function listing(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
function upper(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function dayKey() { var d = clockNow(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }

function newState(seed) {
  return fixState({ v: 1, seed: seed >>> 0, name: "", parent: "mom", page: "hello", arg: {}, coins: 5000, day: 1, min: 480, weather: 0, kids: [], pets: [], cur: 0, stock: Object.assign({}, STOCK_START) });
}
var BLANK = { v: 1, seed: 1, name: "", parent: "mom", page: "hello", arg: {}, coins: 5000, day: 1, min: 480, weather: 0, cur: 0, streak: 0, lastDate: 0, approved: false, live: null };
function fixState(st) {
  var k;
  if (!st || typeof st !== "object") return null;
  for (k in BLANK) if (st[k] === undefined) st[k] = k === "arg" ? {} : BLANK[k];
  ["kids", "pets", "badges", "petgear"].forEach(function (n) { if (!Array.isArray(st[n])) st[n] = []; });
  if (!Array.isArray(st.gear)) st.gear = GEAR.filter(function (g) { return g.start; }).map(function (g) { return g.id; });
  ["stats", "form", "places", "lv", "gr"].forEach(function (n) { if (!st[n] || typeof st[n] !== "object") st[n] = {}; });
  ["best", "seen"].forEach(function (n) { if (!st.gr[n] || typeof st.gr[n] !== "object") st.gr[n] = {}; });   // the Game Room
  st.stock = Object.assign({}, STOCK_START, st.stock);
  st.opts = Object.assign({ pace: "relaxed", grow: 2, steps: true, sick: true, nights: true }, st.opts);
  st.kids.forEach(function (c) { c.log = Object.assign(newLog(), c.log); if (!c.reports) c.reports = []; if (!c.mem) c.mem = []; });
  if (!PAGES[st.page]) { st.page = st.kids.length ? "home" : "hello"; st.arg = {}; }
  return st;
}
function newLog() { return { feed: 0, change: 0, nap: 0, bath: 0, acts: [], places: [], foods: [], sum: 0, n: 0, reported: false }; }

// ---- Children
function stageNo(k) { var i = STAGES.length - 1; while (k.weeks < STAGES[i].from) i--; return i; }
function ageText(w) { if (w < 1) return "born today"; if (w < 9) return plural(w, "week") + " old"; if (w < 104) return plural(Math.floor(w / 4.345), "month") + " old"; return plural(Math.floor(w / 52), "year") + " old"; }
function pounds(k) { var w = k.weeks; return k.born + Math.min(w, 26) * 0.35 + Math.max(0, Math.min(w, 52) - 26) * 0.17 + Math.max(0, w - 52) * 0.09; }
function inches(k) { var w = k.weeks; return 20 + Math.min(w, 26) * 0.25 + Math.max(0, Math.min(w, 52) - 26) * 0.13 + Math.max(0, w - 52) * 0.055; }
function he(k) { return k.sex === "girl" ? "she" : "he"; }
function him(k) { return k.sex === "girl" ? "her" : "him"; }
function T(s, k, p) { return s.replace(/NAME/g, k ? k.name : "").replace(/PET/g, p ? p.name : ""); }
function cur(st) { if (st.cur >= st.kids.length) st.cur = 0; return st.kids[st.cur]; }
function makeKid(st, sex, weeks, look) {
  var s = sex === "girl" ? "g" : "b", foods = shuffle(st, FOODS.map(function (f) { return f.id; })), k;
  look = look || {};
  k = { name: "", sex: sex, weeks: weeks, born: Math.round((5.8 + rnd(st) * 2.9) * 10) / 10, skin: look.skin !== undefined ? look.skin : Math.floor(rnd(st) * SKIN.length), hair: look.hair !== undefined ? look.hair : Math.floor(rnd(st) * (HAIR.length - (weeks > 60 ? 1 : 0))), hk: Math.floor(rnd(st) * 3), eyes: look.eyes !== undefined ? look.eyes : Math.floor(rnd(st) * EYES.length), trait: pick(st, TRAITS)[0], from: "hospital", since: st.day,
    needs: { food: 60, dry: 80, rest: 65, fun: 75, clean: 90, love: 70 }, theme: Math.floor(rnd(st) * THEMES.length), fav: foods.slice(0, 2), dis: foods[2], tried: {}, prac: {}, miles: [], mem: [], sick: null, checks: [], log: newLog(), reports: [], wear: {},
    clothes: CLOTHES.filter(function (c) { return c.start === "e" || c.start === s; }).map(function (c) { return c.id; }), toys: TOYS.filter(function (t) { return t.start; }).map(function (t) { return t.id; }), room: ROOM.filter(function (r) { return r.start; }).map(function (r) { return r.id; }) };
  k.wear = weeks < 156 ? { body: "plain_white_onesie", feet: "white_cotton_socks", head: "soft_cotton_hat" } : { body: "striped_t_shirt_and_shorts", feet: "tiny_red_sneakers" };
  if (sex === "girl" ? rnd(st) < 0.5 : false) k.wear.body = weeks < 156 ? "pink_heart_onesie" : "yellow_sunflower_dress";
  MILESTONES.forEach(function (x) { if (weeks > x[1] + 4) k.miles.push(x[0]); });
  CHECKUPS.forEach(function (c) { if (weeks > c[0]) k.checks.push(c[0]); });
  return k;
}
function lookText(k) { return SKIN[k.skin][0] + " skin, " + (HAIR[k.hair][1] ? HAIRKIND[k.hk] + " " + HAIR[k.hair][0] + " hair" : "hardly any hair") + " and " + EYES[k.eyes][0] + " eyes"; }
function traitText(k) { return TRAITS.find(function (t) { return t[0] === k.trait; })[1]; }
function low(k) { var best = null; NEEDS.forEach(function (n) { if (best === null || k.needs[n[0]] < k.needs[best]) best = n[0]; }); return best; }
function needWord(k, id) { return id === "dry" && stageNo(k) >= 5 ? "in need of the bathroom, and a toothbrush" : NEEDS.find(function (n) { return n[0] === id; })[1]; }
function mood(k) { var s = 0, m = 100; NEEDS.forEach(function (n) { s += k.needs[n[0]]; m = Math.min(m, k.needs[n[0]]); }); return (s / 6 + m) / 2; }
function moodWord(k) { var m = mood(k); return k.sick && !k.sick.over ? "not feeling well" : m > 72 ? "very happy" : m > 55 ? "content" : m > 38 ? "a little fussy" : "upset"; }
function statusText(k) {
  var a = NEEDS.filter(function (n) { return k.needs[n[0]] < 45; }).sort(function (x, y) { return k.needs[x[0]] - k.needs[y[0]]; }).map(function (n) { return needWord(k, n[0]); });
  return k.name + " is " + moodWord(k) + (a.length ? ", and " + listing(a.slice(0, 3)) : "") + "." + (k.sick ? " " + upper(he(k)) + " has " + SICK[k.sick.i][1] + (k.sick.seen ? ". Medicine given: " + k.sick.doses + " of 3." : ".") : "");
}
function needsText(k) { return NEEDS.map(function (n) { var v = Math.round(k.needs[n[0]] / 10); return { food: "Fed", dry: "Fresh", rest: "Rested", fun: "Entertained", clean: "Washed", love: "Cuddled" }[n[0]] + " " + v + " of 10"; }).join(", ") + "."; }
function wearText(k) {
  var a = ["body", "coat", "head", "feet", "extra"].filter(function (s) { return k.wear[s]; }).map(function (s) { var n = byId(CLOTHES, k.wear[s]).name; return /s$/.test(n) && s !== "body" ? lower(n) : (/^[aeiou]/i.test(n) ? "an " : "a ") + lower(n); });
  return a.length ? k.name + " is wearing " + listing(a) + "." : k.name + " is wearing only a diaper.";
}
function warmth(k) { var n = 0, s; for (s in k.wear) if (k.wear[s]) n += byId(CLOTHES, k.wear[s]).warm; return n; }
var WARM = { "-1": [0, 3], "0": [0, 6], "1": [1, 99], "2": [3, 99], "3": [6, 99] };
function warmCheck(st, k) { var w = WARM[WEATHER[st.weather][2]], n = warmth(k); return n < w[0] ? "cold" : n > w[1] ? "hot" : ""; }
function kidSound(k, kind) { var s = stageNo(k); return kind === "happy" ? (s === 0 ? "coo" : s < 4 ? "laugh" : "giggle") : kind === "talk" ? (s < 2 ? "coo" : s < 4 ? "gabble" : "babytalk") : s < 1 ? "newborn" : s < 4 ? "cry" : "fuss"; }
function remember(st, k, text) { k.mem.push([st.day, text]); if (k.mem.length > 60) k.mem.splice(5, 1); }

// ---- Messages: what just happened, in words, voices and sounds.
function msg() { return { t: "", p: "", k: [], badge: false }; }
function w(m, text) { if (text) { m.t += (m.t ? (/\n$/.test(m.t) ? "" : " ") : "") + text; m.p += (m.p ? " " : "") + text; } return m; }
function vo(st, m, group, n) {
  var L = LINES[group], i = n !== undefined ? n : Math.floor(rnd(st) * L[1].length);
  m.t += (m.t && !/\n$/.test(m.t) ? "\n" : "") + CAST[L[0]] + ": " + L[1][i] + "\n"; m.k.push({ v: group + "_" + (i + 1) }); return m;
}
function snd(m) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) m.k.push({ s: arguments[i], wait: true }); return m; }
function pv(st, m, kind) { return vo(st, m, st.parent + "_" + kind); }
function kidSays(st, m, k, small, big) { var s = stageNo(k); if (s >= 5) vo(st, m, big); else if (s >= 3 && small) vo(st, m, small); else snd(m, kidSound(k, "talk")); }

// ---- Time, goals, quests and badges
function timeText(min) { var h = Math.floor(min / 60), n = min % 60; return (h % 12 || 12) + ":" + ("0" + n).slice(-2) + (h < 12 ? " in the morning" : h < 18 ? " in the afternoon" : " in the evening"); }
function pass(st, mins, half) {
  mins = Math.min(mins, Math.max(0, 1410 - st.min)); st.min += mins;
  st.kids.forEach(function (k) { var s = STAGES[stageNo(k)], f = mins / 60 * (half ? 0.4 : 1) * (k.sick ? 1.2 : 1); NEEDS.forEach(function (n) { k.needs[n[0]] = clamp(k.needs[n[0]] - s[n[0]] * f); }); k.log.sum += mood(k); k.log.n++; });
  st.pets.forEach(function (p) { var f = mins / 60 * (half ? 0.4 : 1); p.food = clamp(p.food - 5 * f); p.fun = clamp(p.fun - 6 * f); p.clean = clamp(p.clean - 2 * f); p.love = clamp(p.love - 4 * f); });
}
function up(k, gains) { for (var n in gains) k.needs[n] = clamp(k.needs[n] + gains[n]); }
function badge(st, m, id) { if (st.badges.indexOf(id) >= 0) return; st.badges.push(id); st.coins += 150; m.badge = true; w(m, "New badge: " + BADGES[id][0] + "! " + BADGES[id][1] + ". You get 150 coins."); }
// Something was done. It counts for the goals, the quest, the badges and the milestones.
function did(st, m, ev, k) {
  var S = st.stats, t = st.today, g, q, step, moved;
  S[ev] = (S[ev] || 0) + 1;
  if (k) k.prac[ev] = (k.prac[ev] || 0) + 1;
  if (t) {
    t.goals.forEach(function (x) { g = GOALS[x.i]; if (g[0] === ev && x.n < g[1]) { x.n++; if (x.n === g[1]) { st.coins += 100; vo(st, m, "goal"); w(m, "Goal done: " + g[2] + ". You get 100 coins."); } } });
    if (!t.all && t.goals.every(function (x) { return x.n >= GOALS[x.i][1]; })) { t.all = true; st.coins += 500; vo(st, m, "goals"); w(m, "You get 500 coins more."); badge(st, m, "goals"); }
    // Things that were done earlier today count too, when the quest comes to them.
    q = QUESTS[t.quest]; t.did = t.did || {}; t.did[ev] = (t.did[ev] || 0) + 1; moved = false;
    while ((step = q[3][t.step]) && t.did[step[0]] > 0) {
      t.did[step[0]]--; t.step++; moved = true; w(m, "Quest, " + q[0] + ": " + step[2]);
      if (t.step === q[3].length) { st.coins += 400; S.quests = (S.quests || 0) + 1; vo(st, m, "qe" + (t.quest + 1)); w(m, "Quest finished! You get 400 coins."); badge(st, m, "quest"); if (S.quests >= 10) badge(st, m, "quest10"); }
    }
    if (moved && step) w(m, "Next: " + step[1]);
  }
  if (S.feed >= 50) badge(st, m, "feed50"); if (S.change >= 50) badge(st, m, "change50"); if (S.bath >= 20) badge(st, m, "bath20"); if (S.cuddle >= 100) badge(st, m, "cuddle100"); if (S.book >= 10) badge(st, m, "book10"); if (S.song >= 25) badge(st, m, "song25"); if (S.checkup >= 5) badge(st, m, "check5"); if (S.report >= 10) badge(st, m, "report10");
  if (k) milestones(st, m, k);
}
function milestones(st, m, k) {
  var x = MILESTONES.find(function (q) { return k.miles.indexOf(q[0]) < 0 && k.weeks >= q[1] && (k.prac[q[2]] || 0) >= q[3]; });
  if (!x) return;
  k.miles.push(x[0]); if (x[0] === "word") vo(st, m, st.parent === "mom" ? "kid_mom" : "kid_dad"); else snd(m, x[5]);
  vo(st, m, "milestone"); w(m, "A milestone for " + k.name + ": " + x[4] + "! You get 100 coins."); st.coins += 100; remember(st, k, upper(x[4]) + ", at " + ageText(k.weeks).replace(" old", "") + ".");
  if (x[0] === "steps") badge(st, m, "steps");
}
function newToday(st) {
  var key = dayKey(), ok = GOALS.map(function (g, i) { return i; }).filter(function (i) { return !GOALS[i][3] || st.pets.length; });
  st.today = { date: key, goals: shuffle(st, ok).slice(0, 5).map(function (i) { return { i: i, n: 0 }; }), quest: Math.floor(rnd(st) * QUESTS.length), step: 0, did: {}, all: false };
}
// A new real day: a gift, new goals and a new quest. Returns true when there is one.
function newDay(st, m) {
  var key = dayKey(), was = st.lastDate, y, coins, c, k;
  if (!st.kids.length || was === key) return false;
  y = clockNow(); y.setDate(y.getDate() - 1); st.streak = was === y.getFullYear() * 10000 + (y.getMonth() + 1) * 100 + y.getDate() ? st.streak + 1 : 1; st.lastDate = key; newToday(st);
  coins = 200 + Math.min(st.streak, 10) * 30; st.coins += coins; vo(st, m, "gift"); snd(m, "gift"); w(m, "Your gift today: " + coins + " coins");
  k = pick(st, st.kids); c = CLOTHES.filter(function (x) { return !x.start && k.clothes.indexOf(x.id) < 0; });
  if (c.length && rnd(st) < 0.6) { c = pick(st, c); k.clothes.push(c.id); w(m, "and something to wear for " + k.name + ": " + lower(c.name) + "."); } else { st.stock.diapers += 20; st.stock.milk += 10; w(m, "with 20 diapers and 10 bottles of milk."); }
  w(m, plural(st.streak, "day") + " in a row."); if (st.streak >= 7) badge(st, m, "streak7");
  vo(st, m, "quest"); vo(st, m, "q" + (st.today.quest + 1)); w(m, "The quest is called " + QUESTS[st.today.quest][0] + ". Press G to hear your goals and your quest.");
  return true;
}
function goalsText(st) {
  var t = st.today, q; if (!t) return "Your goals and your quest come when your first child is home.";
  q = QUESTS[t.quest];
  return "Daily goals.\n" + t.goals.map(function (x) { var g = GOALS[x.i]; return (x.n >= g[1] ? "Done: " : "") + g[2] + (g[1] > 1 && x.n < g[1] ? ". So far " + x.n : "") + "."; }).join("\n") + "\n\nDaily quest: " + q[0] + ".\n" + (t.step >= q[3].length ? "Finished! A new quest comes tomorrow." : q[2] + "\nStep " + (t.step + 1) + " of " + q[3].length + ": " + q[3][t.step][1]);
}
function moneyText(st) { return "You have " + st.coins + " coins. In the house: " + Object.keys(STOCK_NAMES).filter(function (n) { return st.pets.length || !/^pet|treat/.test(n); }).map(function (n) { return st.stock[n] + " " + STOCK_NAMES[n]; }).join(", ") + "."; }
function clockText(st) { return "It is " + timeText(st.min) + ", on day " + st.day + ". " + WEATHER[st.weather][1] + " outside."; }
function gameKey(st, key) {
  if (!st.kids.length || st.page === "live") return null;
  var t = key === "b" && tableText(st) ? tableText(st) : key === "b" ? st.kids.map(function (k) { return statusText(k) + " " + needsText(k); }).join("\n") + (st.pets.length ? "\n" + st.pets.map(petStatus).join("\n") : "") : key === "g" ? goalsText(st) : key === "m" ? moneyText(st) : key === "t" ? clockText(st) : null;
  return t ? { text: t, talk: [] } : null;
}

// ---- Going from page to page
function to(st, page, arg) { st.page = page; st.arg = arg || {}; }
function view(st) { return screen(st, msg()); }
// When a player opens the game. On a new real day the gift comes first.
function enterGame(st) { var m = msg(); if (st.kids.length && st.page === "home") newDay(st, m); return screen(st, m); }
function screen(st, m) {
  var o = PAGES[st.page](st, st.arg, m), list = o.choices && o.choices.length || o.input || o.live || !o.back ? o.choices || [] : [["Go back", o.back]], extra = [], go, all, page, scr;
  go = function (fn) { return function (v) { var n = msg(); fn(n, v); return screen(st, n); }; };
  all = list.map(function (c) { return { label: c[0], go: go(c[1]) }; });
  if (all.length > 10) {   // long lists come in pages of eight
    page = Math.max(0, Math.min(st.arg.pg || 0, Math.ceil(all.length / 8) - 1)); var full = all; all = full.slice(page * 8, page * 8 + 8);
    if ((page + 1) * 8 < full.length) all.push({ label: "More (" + (page + 2) + " of " + Math.ceil(full.length / 8) + ")", go: go(function () { st.arg.pg = page + 1; }) });
    if (page > 0) all.push({ label: "The page before", go: go(function () { st.arg.pg = page - 1; }) });
  }
  if (o.sw && st.kids.length > 1) extra.push({ key: "n", label: "N. Next child: " + st.kids[(st.cur + 1) % st.kids.length].name, go: go(function (n) { st.cur = (st.cur + 1) % st.kids.length; snd(n, kidSound(cur(st), mood(cur(st)) > 45 ? "talk" : "sad")); w(n, "Now with " + cur(st).name + "."); }) });
  scr = { title: T(o.title, cur(st), null), text: (m.t.trim() + "\n\n" + o.text).trim(), prompt: (m.p + " " + (o.prompt !== undefined ? o.prompt : o.text)).trim(), talk: m.k, choices: all.concat(extra), badge: m.badge, picture: true, info: st.page === "home", amb: o.amb === undefined ? "home" : o.amb,
    back: o.back ? go(o.back) : null, tail: o.tail || "", focus: o.focus || 0, live: !!o.live, pad: o.pad || null, auto: null };
  if (o.input) scr.input = { label: o.input[0], go: go(o.input[1]) };
  return scr;
}
function home(st, m) {
  if (!st.kids.length) { to(st, "hello2"); return; }
  if (newDay(st, m)) { to(st, "home"); return; }
  var k = st.kids.slice().sort(function (a, b) { return a.needs[low(a)] - b.needs[low(b)]; })[0], n = low(k), big = stageNo(k) >= 5;
  if (k.needs[n] < 28 && st.min - (k.cried || -999) >= 75 && st.min < 1350) {
    k.cried = st.min; st.cur = st.kids.indexOf(k);
    snd(m, kidSound(k, "sad")); to(st, "cry", { n: n, c: Math.floor(rnd(st) * (big ? CLUES_BIG : CLUES)[n].length), ord: shuffle(st, NEEDS.map(function (x) { return x[0]; })) }); return;
  }
  to(st, "home");
}
// The things a child may need lead to these pages.
function care(st, m, n) {
  var k = cur(st), s = stageNo(k);
  if (n === "food") to(st, "feed"); else if (n === "dry") startSteps(st, m, s >= 5 ? "potty" : "diaper"); else if (n === "rest") startSteps(st, m, "bed"); else if (n === "fun") to(st, "play"); else if (n === "clean") startSteps(st, m, "bath"); else to(st, "cuddle");
}
// Takes one thing out of the house. When there is none left, there is a page for that.
function use(st, m, what, again) { if (st.stock[what] > 0) { st.stock[what]--; return true; } to(st, "empty", { what: what, page: again || "home" }); return false; }

var PAGES = {};
// ---- The beginning
PAGES.hello = function (st) { return { title: "Welcome", text: "In this game you are a single parent. You adopt a child, and you take care of each other. First: what is your name?", input: ["Your name", function (m, v) { st.name = v.trim().slice(0, 24); vo(st, m, "welcome"); snd(m, "hello"); to(st, "parent"); }], amb: "", choices: [] }; };
PAGES.parent = function (st) {
  var f = function (p, word) { return function (m) { st.parent = p; pv(st, m, "love"); w(m, "Your child will call you " + word + "."); vo(st, m, "how", 0); to(st, "how"); }; };
  return { title: "Who are you?", text: "Nice to meet you, " + st.name + ". Are you a single mom or a single dad?", amb: "", choices: [["A single mom", f("mom", "Mama")], ["A single dad", f("dad", "Dada")]], back: function () { st.name = ""; to(st, "hello"); } };
};
PAGES.hello2 = PAGES.how = function (st) {
  return { title: st.kids.length ? "Adopt another child" : "How would you like to adopt?", text: (st.kids.length ? "You have " + plural(st.kids.length, "child", "children") + " at home. " : "") + "You can bring home a newborn baby, or two or three, from the hospital, starting on the very first day. Or you can go to the orphanage, fill out a form, answer some questions, and meet the children there.", amb: "",
    choices: [["A newborn baby from the hospital", function () { to(st, "count"); }], ["A child from the orphanage", function (m) { orphanage(st, m); }]], back: st.kids.length ? function (m) { home(st, m); } : function () { to(st, "parent"); } };
};
PAGES.count = function (st) {
  var room = MAX_KIDS - st.kids.length, f = function (n) { return function () { st.birth = { n: n, list: [] }; to(st, "sex", { i: 0 }); }; };
  return { title: "How many babies?", text: "How many babies would you like to adopt at once?", amb: "", choices: [["One baby", f(1)], ["Twins, two babies", f(2)], ["Triplets, three babies", f(3)]].slice(0, room), back: function () { to(st, "how"); } };
};
PAGES.sex = function (st, a) {
  var f = function (s) { return function () { st.birth.list[a.i] = { sex: s }; to(st, "look", { i: a.i }); }; }, nth = st.birth.n > 1 ? ["The first baby. ", "The second baby. ", "The third baby. "][a.i] : "";
  return { title: "A girl or a boy?", text: nth + "A girl, a boy, or a surprise?", amb: "", choices: [["A girl", f("girl")], ["A boy", f("boy")], ["Surprise me", f("")]], back: function () { if (a.i) to(st, "sex", { i: a.i - 1 }); else to(st, "count"); } };
};
PAGES.look = function (st, a) {
  var b = st.birth.list[a.i], done = function (m) { if (a.i + 1 < st.birth.n) to(st, "sex", { i: a.i + 1 }); else { snd(m, "phone"); vo(st, m, st.birth.n > 1 ? "calls" : "call"); to(st, "call"); } };
  var part = a.p === "skin" ? ["What color is the skin?", SKIN, "hair"] : a.p === "hair" ? ["What color is the hair?", HAIR, "eyes"] : a.p === "eyes" ? ["What color are the eyes?", EYES, null] : null;
  if (!part) return { title: "What will the baby look like?", text: "Do you want to be surprised, or choose the skin, the hair and the eyes?", amb: "", choices: [["Surprise me", done], ["I want to choose", function () { to(st, "look", { i: a.i, p: "skin" }); }]], back: function () { to(st, "sex", { i: a.i }); } };
  return { title: part[0], text: part[0], amb: "", choices: part[1].map(function (x, n) { return [upper(x[0]), function (m) { b[a.p] = n; if (part[2]) to(st, "look", { i: a.i, p: part[2] }); else done(m); }]; }), back: function () { to(st, "look", { i: a.i }); } };
};
PAGES.call = function (st) {
  return { title: "The telephone rings", text: "The hospital is ten minutes away. The car seat is ready.", amb: "", choices: [["Drive to the hospital", function (m) {
    st.birth.kids = st.birth.list.map(function (b) { return makeKid(st, b.sex || (rnd(st) < 0.5 ? "girl" : "boy"), 0, b); }); st.birth.list = null;
    snd(m, "drive", "door"); vo(st, m, "hosp"); snd(m, "coo"); to(st, "meet", { i: 0 }); }]] };
};
function namePage(st, k, label, done) {   // type a name, or choose one from the list
  var used = st.kids.map(function (x) { return x.name; });
  return { input: [label, function (m, v) { done(m, v.trim().slice(0, 20)); }], choices: NAMES[k.sex].filter(function (n) { return used.indexOf(n) < 0; }).slice(0, 8).map(function (n) { return [n, function (m) { done(m, n); }]; }) };
}
PAGES.meet = function (st, a) {
  var list = st.birth.kids, k = list[a.i], n = namePage(st, k, "The baby's name", function (m, v) {
    k.name = v; st.kids.push(k); st.cur = st.kids.length - 1; remember(st, k, "Born today, and adopted by " + st.name + ". " + k.born + " pounds."); snd(m, "coo"); w(m, "Hello, " + v + ". You are holding a tiny hand, and it holds on to you.");
    if (a.i + 1 < list.length) { vo(st, m, "hospname"); to(st, "meet", { i: a.i + 1 }); } else { vo(st, m, "hospready", 0); vo(st, m, "carseat", 0); st.birth = null; startSteps(st, m, "carseat"); }
  });
  return { title: "Meet your baby", text: (list.length > 1 ? "Baby number " + (a.i + 1) + ". " : "") + "It is a " + k.sex + "! " + upper(he(k)) + " was born this morning. " + upper(he(k)) + " weighs " + k.born + " pounds, and has " + lookText(k) + ". What is " + (k.sex === "girl" ? "her" : "his") + " name? Type a name, or choose one.", amb: "clinic", input: n.input, choices: n.choices };
};
function bringHome(st, m) {
  var first = st.kids.length === 1 || !st.homeOnce, n = st.kids.length; st.homeOnce = true;
  snd(m, "drive", "door"); if (first) vo(st, m, "homefirst", 0); if (stageNo(cur(st)) >= 5) vo(st, m, "big_home");
  w(m, "You carry " + cur(st).name + " over the doorstep. The closet and the dresser are full of clothes, the toy box is full of toys, and the nursery has everything.");
  badge(st, m, "home"); if (n >= 2) badge(st, m, "twins"); if (n >= 3) badge(st, m, "three");
  if (!st.today) { newToday(st); st.lastDate = dayKey(); st.streak = 1; }
  if (!st.pets.length) to(st, "petask"); else to(st, "home");
}
PAGES.petask = function (st) {
  return { title: "A pet for the family?", text: "Would you like a pet? You can also bring one home later, under Pets.", choices: ["puppy", "dog", "kitten", "cat"].map(function (t) { return ["Yes, a " + t, function () { to(st, "petkind", { t: t, free: 1 }); }]; }).concat([["Not now", function () { to(st, "home"); }]]) };
};

// ---- The orphanage
function orphanage(st, m) {
  snd(m, "drive", "kids");
  if (st.approved) { vo(st, m, "again", 0); makeOrphans(st); to(st, "orphans"); } else { vo(st, m, "form", 0); to(st, "form", { i: 0 }); }
}
PAGES.form = function (st, a) {
  var f = FORM[a.i], back = function (m) { if (a.i) to(st, "form", { i: a.i - 1 }); else { w(m, "The form stays on Mrs. Hart's desk."); if (st.kids.length) home(st, m); else to(st, "how"); } };
  if (!f) return { title: "The form: in your own words", text: "Name: " + st.name + ". A single " + (st.parent === "mom" ? "mom" : "dad") + ".\n" + FORM.map(function (x) { return x[1] + " " + st.form[x[0]] + "."; }).join("\n") + "\n\nThe last line of the form: write a few words to the child who will come home with you.", prompt: "The last line of the form: write a few words to the child who will come home with you.", amb: "play", input: ["Your words", function (m, v) { st.form.words = v.trim().slice(0, 200); snd(m, "write"); w(m, "You sign the form: " + st.name + "."); startInterview(st, m); }], choices: [["Leave it empty, and sign the form", function (m) { snd(m, "write"); startInterview(st, m); }]], back: back };
  return { title: "The adoption form, question " + (a.i + 1) + " of " + (FORM.length + 1), text: f[1], amb: "play", choices: f[2].map(function (x) { return [x, function (m) { st.form[f[0]] = x; snd(m, "write"); to(st, "form", { i: a.i + 1 }); }]; }), back: back };
};
function startInterview(st, m) { vo(st, m, "interview", 0); to(st, "ask", { i: 0, good: 0, qs: shuffle(st, QUESTIONS.map(function (q, i) { return i; })).slice(0, ASKED), ord: shuffle(st, [1, 2, 3]) }); }
PAGES.ask = function (st, a) {
  var q = QUESTIONS[a.qs[a.i]];
  return { title: "Mrs. Hart asks, question " + (a.i + 1) + " of " + ASKED, text: q[0], amb: "play", choices: a.ord.map(function (n) { return [q[n], function (m) {
    var ok = n === 1; snd(m, ok ? "right" : "write"); vo(st, m, ok ? "right" : "wrong"); w(m, q[4]); if (ok) a.good++;
    if (++a.i < ASKED) { a.ord = shuffle(st, [1, 2, 3]); return; }
    w(m, a.good + " of " + ASKED + " good answers.");
    if (a.good >= PASS) { st.approved = true; vo(st, m, "approved", 0); snd(m, "stamp"); makeOrphans(st); to(st, "orphans"); } else { vo(st, m, "notyet", 0); to(st, "notyet"); }
  }]; }) };
};
PAGES.notyet = function (st) { return { title: "Not yet", text: "You need " + PASS + " good answers of " + ASKED + ". Your form is safe.", amb: "play", choices: [["Try the questions again", function (m) { startInterview(st, m); }], ["Come back another day", function (m) { if (st.kids.length) home(st, m); else to(st, "how"); }]] }; };
// Six children live at Sunny Hill right now. Some of them have a brother or a sister, and stay together.
function makeOrphans(st) {
  if (st.orph && st.orph.day === st.day && st.orph.list.length) return;
  var ages = shuffle(st, [6, 20, 34, 60, 110, 170, 240, 330, 400]).slice(0, 6).sort(function (a, b) { return a - b; }), used = st.kids.map(function (k) { return k.name; });
  var one = function (age) { var sex = rnd(st) < 0.5 ? "girl" : "boy", k = makeKid(st, sex, age + Math.floor(rnd(st) * 10)); k.name = pick(st, NAMES[sex].filter(function (n) { return used.indexOf(n) < 0; })); used.push(k.name); k.from = "orphanage"; return k; };
  st.orph = { day: st.day, list: ages.map(function (a, i) { return { kids: i === 2 || i === 4 ? [one(a), one(a + 60)] : [one(a)], met: 0 }; }) };
}
function orphLine(e) { return e.kids.map(function (k) { return k.name + ", a " + k.sex + ", " + ageText(k.weeks); }).join(", and " + (e.kids.length > 1 ? (e.kids[1].sex === "girl" ? "sister " : "brother ") : "")); }
PAGES.orphans = function (st) {
  return { title: "Sunny Hill, the garden", text: "The children are playing in the garden. " + plural(st.orph.list.length, "little face looks", "little faces look") + " up at you. Brothers and sisters stay together. Who would you like to meet?", amb: "play", choices: st.orph.list.map(function (e, i) { return [orphLine(e), function (m) {
    if (st.kids.length + e.kids.length > MAX_KIDS) { w(m, "Your house has room for " + MAX_KIDS + " children, and it is nearly full."); return; }
    vo(st, m, "meet"); kidSays(st, m, e.kids[e.kids.length - 1], "kid_up", "big_hi"); to(st, "orphan", { i: i }); }]; }), back: function (m) { if (st.kids.length) home(st, m); else to(st, "how"); } };
};
PAGES.orphan = function (st, a) {
  var e = st.orph.list[a.i], big = stageNo(e.kids[e.kids.length - 1]) >= 5, names = listing(e.kids.map(function (k) { return k.name; })), them = e.kids.length > 1 ? "them" : him(e.kids[0]);
  var f = function (text, sound) { return function (m) { e.met++; snd(m, sound); w(m, T(text, { name: names })); if (e.met === 2) w(m, "You feel it, all at once. This could be your family."); }; };
  var c = [["Sit down and play together", f("You build a tower of blocks. NAME puts the last one on top, and looks at you to see if you saw it.", "wood")], ["Read a story", f("NAME moves a little closer at every page. At the end a small head leans on your arm.", "page")], ["Sing a song", f("You sing. NAME listens with a serious face, and then smiles.", "tune_boat")]];
  if (big) c.push(["Ask what makes " + them + " happy", f("NAME thinks for a long time. Pancakes, says NAME. And somebody who comes back.", "")]);
  if (e.met) c.push(["Adopt " + names, function (m) { snd(m, "write"); to(st, "papers", { i: a.i, n: 0 }); }]);
  return { title: "Meet " + names, text: e.kids.map(function (k) { return k.name + " is " + ageText(k.weeks) + ", " + traitText(k) + ", with " + lookText(k) + "."; }).join(" ") + (e.met ? "" : " Get to know each other first."), amb: "play", choices: c, back: function () { to(st, "orphans"); } };
};
PAGES.papers = function (st, a) {
  var e = st.orph.list[a.i], k = e.kids[a.n], next = function (m) {
    if (a.n + 1 < e.kids.length) { to(st, "papers", { i: a.i, n: a.n + 1 }); return; }
    vo(st, m, "adopted"); snd(m, "stamp"); w(m, "Adopted by " + st.name + ", today, and for always.");
    e.kids.forEach(function (x) { x.since = st.day; st.kids.push(x); remember(st, x, "Came home from Sunny Hill, " + ageText(x.weeks) + "." + (st.form.words ? " You wrote on the form: " + st.form.words : "")); }); st.cur = st.kids.length - e.kids.length; st.orph.list.splice(a.i, 1);
    badge(st, m, "orphan"); if (stageNo(cur(st)) < 5) startSteps(st, m, "carseat"); else { snd(m, "buckle"); bringHome(st, m); }
  };
  if (a.ren) { var n = namePage(st, k, "The new name", function (m, v) { k.name = v; w(m, "Hello, " + v + "."); next(m); }); return { title: "A new name", text: "Type a new name, or choose one.", amb: "play", input: n.input, choices: n.choices, back: function () { to(st, "papers", { i: a.i, n: a.n }); } }; }
  return { title: "The adoption papers", text: "The name on the paper is " + k.name + ". " + (stageNo(k) >= 5 ? "This name has been " + (k.sex === "girl" ? "hers" : "his") + " for a long time. " : "") + "Do you want to keep it?", amb: "play", choices: [["Keep the name " + k.name, next], ["Give a new name", function () { to(st, "papers", { i: a.i, n: a.n, ren: 1 }); }]], back: a.n ? null : function () { to(st, "orphan", { i: a.i }); } };
};

// ---- Home
PAGES.home = function (st) {
  var k = cur(st), s = stageNo(k), late = st.min >= 1320, c = [["Feed " + k.name, function (m) { care(st, m, "food"); }], [s >= 5 ? "Potty and teeth" : "Change the diaper", function (m) { care(st, m, "dry"); }], ["Get dressed: closet and dresser", function (m) { to(st, "dress"); }], ["Bath time", function (m) { care(st, m, "clean"); }], [st.min >= 1080 ? "Time for bed" : s >= 5 ? "Take a rest" : "Take a nap", function (m) { if (st.min >= 1080) to(st, "bedtime"); else care(st, m, "rest"); }],
    ["Play: toy box, books and games", function () { to(st, "play"); }], ["Cuddle and talk", function () { to(st, "cuddle"); }], ["Go out: shopping, doctor, park and more", function () { to(st, "out"); }], [st.pets.length ? "Pets: " + listing(st.pets.map(function (p) { return p.name; })) : "Pets", function () { to(st, "pets"); }], ["More: daily report, goals, nursery, rules", function () { to(st, "more"); }]];
  if (k.sick && k.sick.seen && st.day * 1440 + st.min >= (k.sick.next || 0)) c.splice(0, 1, ["Give " + k.name + " the medicine", function (m) { medicine(st, m, k); }], ["Feed " + k.name, function (m) { care(st, m, "food"); }]);
  if (late) c = [["Go to bed. It is late", function () { to(st, "bedtime"); }], c[0], c[1], ["Cuddle and talk", function () { to(st, "cuddle"); }], ["Do the daily report", function () { to(st, "reports"); }]];
  if (c.length > 10) c = c.slice(0, 5).concat(c.slice(6));   // medicine takes the place of the nap
  return { title: "NAME's room, day " + st.day, text: clockText(st) + "\n" + statusText(k) + " " + upper(he(k)) + " is a " + STAGES[s].name + ", " + ageText(k.weeks) + ".\n" + wearText(k) + (st.kids.length > 1 ? "\n" + st.kids.filter(function (x) { return x !== k; }).map(statusText).join(" ") : "") + (st.pets.length ? "\n" + st.pets.map(petStatus).join(" ") : ""), prompt: statusText(k) + " It is " + timeText(st.min) + ".", choices: c, sw: true };
};
PAGES.cry = function (st, a) {
  var k = cur(st), big = stageNo(k) >= 5, W = { food: "Hungry: get something to eat", dry: big ? "Needs the bathroom" : "Needs a clean diaper", rest: "Sleepy: time for a rest", fun: "Bored: let's play", clean: "Dirty: time for a bath", love: "Needs a cuddle" };
  return { title: big ? "NAME needs something" : "NAME is crying", text: k.name + " " + (big ? CLUES_BIG : CLUES)[a.n][a.c] + ". What is it?", choices: a.ord.map(function (n) { return [W[n], function (m) {
    if (n === a.n) { snd(m, "right"); pv(st, m, "shh"); st.coins += 25; up(k, { love: 8 }); w(m, "Yes! That is it. You know your child. You get 25 coins."); did(st, m, "soothe", k); care(st, m, n); }
    else { snd(m, kidSound(k, "sad")); w(m, "No, that is not it. Listen again."); }
  }]; }), back: function () { to(st, "home"); } };
};
PAGES.empty = function (st, a) {
  var x = STOCK.find(function (s) { return s[0] === a.what; });
  return { title: "All gone", text: "There are no " + STOCK_NAMES[a.what] + " left in the house.", choices: [["Order it now. " + x[1] + ", " + x[2] + " coins", function (m) { if (st.coins < x[2]) { w(m, "You do not have enough coins."); return; } st.coins -= x[2]; st.stock[a.what] += x[3]; snd(m, "doorbell"); w(m, "It is at your door."); to(st, a.page); }], ["Ask the neighbor for a few", function (m) { st.stock[a.what] += 3; snd(m, "door"); w(m, "Mr. Alder gives you three. That is what neighbors are for."); to(st, a.page); }]], back: function (m) { home(st, m); } };
};

// ---- Feeding
PAGES.feed = function (st) {
  var k = cur(st), s = stageNo(k), c = [];
  if (s < 2) return bottlePage(st, k);
  if (s < 5) c.push(["A bottle of milk", function () { to(st, "bottle"); }]);
  if (s >= 5) c.push(["A glass of milk and a snack", function (m) { if (!use(st, m, "milk", "feed")) return; snd(m, "drink"); w(m, k.name + " drinks it all, and has a milk mustache."); fed(st, m, k, 30, "milk"); home(st, m); }]);
  FOODS.filter(function (f) { return f.stage <= s && (s < 5 || f.stage >= 3); }).forEach(function (f) { var t = k.tried[f.id]; c.push([upper(f.name) + (t ? (k.fav.indexOf(f.id) >= 0 ? ", a favorite" : k.dis === f.id ? ", not a favorite" : "") : ", new"), function (m) { if (!use(st, m, "meals", "feed")) return; if (s >= 5) { snd(m, "dishes", "yum"); eaten(st, m, 3, { f: f.id }); } else { pv(st, m, "yum"); beginLive(st, m, "spoon", "eaten", { f: f.id }); } }]); });
  return { title: "Feed NAME", text: "What is on the menu? " + k.name + " is " + (k.needs.food < 45 ? "hungry." : k.needs.food > 85 ? "quite full." : "ready for a little something."), choices: c, back: function (m) { home(st, m); }, sw: true };
};
PAGES.bottle = function (st) { return bottlePage(st, cur(st)); };
var OUNCES = ["2 or 3 ounces", "4 or 5 ounces", "6 to 8 ounces"];
function bottlePage(st, k) {
  var a = st.arg, right = Math.max(0, STAGES[stageNo(k)].milk), back = function (m) { home(st, m); };
  if (!st.opts.steps) return { title: "A bottle for NAME", text: "The bottle is warm and ready.", choices: [["Feed " + k.name, function (m) { drinks(st, m, k); }]], back: back };
  if (a.t === undefined) return { title: "A bottle for NAME", text: k.name + " is " + ageText(k.weeks) + ". How much milk goes in the bottle?", choices: OUNCES.map(function (o, i) { return [o, function (m) { if (i !== right) { w(m, i < right ? "That is not enough for a child this age. Try a little more." : "That is too much for a tummy this small. Try a little less."); return; } snd(m, "pour"); w(m, "Just right."); a.t = Math.floor(rnd(st) * 3); }]; }), back: back };
  return { title: "Test the milk", text: "You put a few drops on the inside of your wrist. " + ["The drops feel cold.", "The drops feel nice and warm.", "Ouch! The drops are hot."][a.t], choices: [["Feed " + k.name + " now", function (m) { if (a.t !== 1) { snd(m, "fuss"); w(m, a.t ? "Wait! It is much too hot. Cool it first." : k.name + " makes a face, and pushes the cold bottle away. Warm it first."); return; } drinks(st, m, k); }], ["Warm the bottle a little", function (m) { snd(m, "kettle"); a.t = Math.min(2, a.t + 1); }], ["Cool the bottle under the tap", function (m) { snd(m, "water"); a.t = Math.max(0, a.t - 1); }]], back: back };
}
function drinks(st, m, k) {
  if (!use(st, m, "milk", "feed")) return;
  snd(m, "swallow"); w(m, k.name + " drinks, looks up at you, and drinks some more.");
  if (stageNo(k) <= 2) beginLive(st, m, "burp", "burped"); else { fed(st, m, k, 45, "milk"); home(st, m); }
}
function fed(st, m, k, n, what) { up(k, { food: n, love: 5, dry: -8 }); k.log.feed++; if (what && k.log.foods.indexOf(what) < 0) k.log.foods.push(what); pass(st, 20); did(st, m, "feed", k); }
function eaten(st, m, stars, a) {
  var k = cur(st), f = byId(FOODS, a.f), first = !k.tried[a.f], fav = k.fav.indexOf(a.f) >= 0, bad = k.dis === a.f; k.tried[a.f] = 1;
  if (bad) { snd(m, "fuss"); if (stageNo(k) >= 3 && stageNo(k) < 5) vo(st, m, "kid_no"); w(m, k.name + " does not like " + f.name + (first ? ". Now you know!" : ". Still not.")); } else if (fav) { kidSays(st, m, k, "kid_more", "big_yum"); w(m, upper(f.name) + " is a favorite! " + k.name + " wants more."); if (first) remember(st, k, "Found a favorite food: " + f.name + "."); } else { snd(m, "yum"); w(m, k.name + " eats " + f.name + (stars === 3 ? ", every last bite." : stars === 2 ? ", and wears a little of it." : ". Most of it is on the floor, but a good part went in.")); }
  up(k, { fun: fav ? 10 : 2, clean: stageNo(k) < 5 ? -8 : -2 }); fed(st, m, k, bad ? 20 : 30 + stars * 9, f.name); home(st, m);
}

// ---- Care, one step after the other
function stepList(st, set, k) { return STEPS[set].list.filter(function (x, i) { return !(set === "bed" && i === 2 && stageNo(k) >= 4); }); }
function startSteps(st, m, set) {
  var k = cur(st);
  if (set === "diaper" && !(st.stock.diapers > 0)) { to(st, "empty", { what: "diapers", page: "home" }); return; }
  if (set === "diaper" && !(st.stock.wipes > 0)) { to(st, "empty", { what: "wipes", page: "home" }); return; }
  if (set === "bath" && !(st.stock.soap > 0)) { to(st, "empty", { what: "soap", page: "home" }); return; }
  if (!st.opts.steps && set !== "carseat") { stepList(st, set, k).slice(0, 3).forEach(function (x) { snd(m, x[1]); }); stepsDone(st, m, set, 0); return; }
  to(st, "steps", { set: set, i: 0, bad: 0 }); mixSteps(st, k);
}
function mixSteps(st, k) { var a = st.arg, L = stepList(st, a.set, k), o = [["r", a.i]]; if (a.i + 1 < L.length) o.push(["l", a.i + 1 + Math.floor(rnd(st) * (L.length - a.i - 1))]); o.push(["s", Math.floor(rnd(st) * 3)]); a.ord = shuffle(st, o); }
PAGES.steps = function (st, a) {
  var k = cur(st), X = STEPS[a.set], L = stepList(st, a.set, k);
  return { title: X.title + ", step " + (a.i + 1) + " of " + L.length, text: "What comes " + (a.i ? "next?" : "first?"), amb: a.set === "carseat" ? "" : "home", choices: a.ord.map(function (o) { return [T(o[0] === "s" ? X.silly[o[1]] : L[o[1]][0], k), function (m) {
    if (o[0] === "r") { snd(m, L[a.i][1]); w(m, T(L[a.i][2], k)); a.i++; if (a.i < L.length) mixSteps(st, k); else stepsDone(st, m, a.set, a.bad); return; }
    a.bad++; if (o[0] === "s") { snd(m, kidSound(k, "happy")); w(m, "That would be funny! " + k.name + " looks at you. Try again."); } else w(m, "Good idea, but not yet. Something else comes first.");
  }]; }), back: a.set === "carseat" ? null : function (m) { home(st, m); } };
};
function stepsDone(st, m, set, bad) {
  var k = cur(st);
  if (set === "carseat") { vo(st, m, "carok"); bringHome(st, m); return; }
  if (set === "diaper") { st.stock.diapers--; st.stock.wipes--; pv(st, m, "all"); up(k, { dry: 100, love: 4 }); k.log.change++; pass(st, 10); did(st, m, "change", k); }
  if (set === "potty") { if (stageNo(k) >= 5) vo(st, m, "big_clean"); up(k, { dry: 100, clean: 10 }); k.log.change++; pass(st, 10); did(st, m, "change", k); }
  if (set === "bath") { st.stock.soap--; snd(m, kidSound(k, "happy")); pv(st, m, "all"); up(k, { clean: 100, fun: 12, love: 6 }); k.log.bath++; pass(st, 25); did(st, m, "bath", k); }
  if (set === "bed") { to(st, "lullaby"); return; }
  if (bad === 0 && st.opts.steps && rnd(st) < 0.4) vo(st, m, "granpraise");
  home(st, m);
}
PAGES.lullaby = function (st) {
  var k = cur(st);
  return { title: "A song for NAME", text: "Which song will you play and sing?", choices: SONGS.map(function (s) { return [s[1], function (m) { snd(m, s[0]); did(st, m, "song", k); if (stageNo(k) >= 5) asleep(st, m, 3); else beginLive(st, m, "rock", "asleep"); }]; }), back: function (m) { home(st, m); } };
};
function asleep(st, m, stars) {
  var k = cur(st), mins = stageNo(k) >= 5 ? 45 : 60 + stars * 15; k.log.nap++;
  if (stageNo(k) < 5) snd(m, "sleep"); w(m, k.name + " is asleep. You lay " + him(k) + (stageNo(k) >= 4 ? " down in the little bed" : " down on the back, in the empty crib") + ", and tiptoe out. " + (stars === 3 ? "You drink a cup of tea while it is still hot." : "The floor creaks, but nobody wakes up."));
  pass(st, mins, true); up(k, { rest: 45 + stars * 15, love: 8 }); did(st, m, "nap", k); home(st, m);
}

// ---- Clothes
PAGES.dress = function (st) {
  var k = cur(st), t = warmCheck(st, k), c = [["Open the closet", function (m) { snd(m, "closet"); to(st, "kinds", { where: "closet" }); }], ["Open the dresser", function (m) { snd(m, "drawer"); to(st, "kinds", { where: "dresser" }); }], ["Choose for me, for the weather", function (m) { autoDress(st, m, k); }]];
  ["coat", "head", "feet", "extra"].forEach(function (s) { if (k.wear[s]) c.push(["Take off the " + lower(byId(CLOTHES, k.wear[s]).name), function (m) { k.wear[s] = null; snd(m, "cloth"); }]); });
  return { title: "Dress NAME", text: wearText(k) + " " + WEATHER[st.weather][1] + " outside. " + (t === "cold" ? "That is too cold for going out." : t === "hot" ? "That is too warm for today." : "That is right for the weather."), choices: c, back: function (m) { home(st, m); }, sw: true };
};
PAGES.kinds = function (st, a) {
  var k = cur(st), ks = Object.keys(KINDS).filter(function (x) { return KINDS[x][1] === a.where && !(x === "onesie" && stageNo(k) >= 5); });
  return { title: "NAME's " + a.where, text: "The " + a.where + " is full. Where do you look?", choices: ks.map(function (x) { var n = k.clothes.filter(function (c) { return byId(CLOTHES, c).kind === x; }).length; return [KINDS[x][0] + ", " + n, function (m) { snd(m, a.where === "closet" ? "hangers" : "drawer"); to(st, "wear", { kind: x }); }]; }), back: function () { to(st, "dress"); } };
};
PAGES.wear = function (st, a) {
  var k = cur(st), slot = KINDS[a.kind][2], mine = k.clothes.map(function (c) { return byId(CLOTHES, c); }).filter(function (c) { return c && c.kind === a.kind; });
  return { title: KINDS[a.kind][0], text: mine.length ? "What will " + k.name + " wear?" : "Nothing here yet. The shopping center has some.", choices: mine.map(function (c) { return [c.name + (k.wear[slot] === c.id ? ", wearing it now" : ""), function (m) { k.wear[slot] = c.id; snd(m, "cloth", /shoe|boot|sneaker/i.test(c.name) ? "velcro" : "zip"); w(m, pick(st, ["Oh, look at you!", "That is adorable.", "One arm, the other arm, and pop, there is the face again.", "It fits just right.", "You take a step back. What a sight!"])); pass(st, 5); did(st, m, "dress", k); to(st, "dress"); }]; }), back: function () { to(st, "kinds", { where: KINDS[a.kind][1] }); } };
};
function autoDress(st, m, k) {
  var need = WEATHER[st.weather][2], own = k.clothes.map(function (c) { return byId(CLOTHES, c); }), best = function (kinds, warm) { var l = own.filter(function (c) { return kinds.indexOf(c.kind) >= 0 && c.warm === warm; }); return l.length ? pick(st, l).id : null; };
  k.wear = { body: best(["dress", "outfit"], need > 0 ? 1 : 0) || best(["outfit", "pj"], 1), coat: need >= 3 ? best(["coat"], 3) : need === 2 ? best(["coat"], 2) : need === 1 ? best(["coat"], 1) : null, feet: need >= 2 ? best(["shoes", "sock"], 2) : need < 0 ? null : best(["shoes", "sock"], 1), head: need >= 2 ? best(["hat"], 2) : need < 0 ? best(["hat"], 0) : null };
  snd(m, "hangers", "cloth"); w(m, "All dressed!"); pass(st, 5); did(st, m, "dress", k);
}

// ---- Play, books and songs
PAGES.play = function (st) {
  var k = cur(st), s = stageNo(k), c = [["The Game Room: trivia, matching and more", function (m) { toRoom(st, m); }], ["Open the toy box", function (m) { snd(m, "toybox"); to(st, "toys"); }]];
  if (s < 5) c.push(["Play peekaboo", function (m) { pv(st, m, "boo"); beginLive(st, m, "peek", "played", { ev: "peek", n: "peekaboo" }); }]);
  if (s < 4) c.push(["Tummy time on the rug", function (m) { snd(m, "carpet", kidSound(k, "talk")); w(m, pick(st, [k.name + " pushes up on both arms, wobbles, and looks around like an explorer.", "You lie down nose to nose. " + k.name + " lifts that heavy head, just to see you.", k.name + " reaches for a toy that is almost close enough. Almost!"])); up(k, { fun: 15, love: 5, rest: -5 }); pass(st, 10); played(st, m, 0, { ev: "tummy", n: "tummy time", quiet: 1 }); }]);
  if (k.weeks >= 39 && s < 5) c.push(["Practice walking", function (m) { beginLive(st, m, "walkprac", "played", { ev: "walkprac", n: "walking practice" }); }]);
  if (s >= 2) c.push(["Roll the ball", function (m) { beginLive(st, m, "roll", "played", { ev: "roll", n: "rolling the ball" }); }]);
  c.push(["Dance in the living room", function (m) { snd(m, "tune_mac"); beginLive(st, m, "dance", "played", { ev: "dance", n: "dancing" }); }], ["Read a book", function () { to(st, "books"); }], ["Sing a song", function () { to(st, "songs"); }]);
  if (st.pets.length) c.push(["Play with " + st.pets[0].name, function (m) { withPet(st, m, st.pets[0]); }]);
  return { title: "Play with NAME", text: "What will you play?", choices: c, back: function (m) { home(st, m); }, sw: true };
};
function played(st, m, stars, a) {
  var k = cur(st);
  if (!a.quiet) { up(k, { fun: 16 + stars * 6, love: 6, rest: -4 }); pass(st, 15); if (stars === 3) { kidSays(st, m, k, "kid_again", "big_again"); } else snd(m, kidSound(k, "happy")); }
  if (k.log.acts.indexOf(a.n) < 0) k.log.acts.push(a.n);
  did(st, m, a.ev, k); if (!a.quiet) st.coins += 5 * stars; to(st, "play");
}
PAGES.toys = function (st) {
  var k = cur(st), s = stageNo(k), mine = k.toys.map(function (t) { return byId(TOYS, t); }).filter(function (t) { return t && t.stage <= s; }), later = k.toys.length - mine.length;
  return { title: "NAME's toy box", text: plural(mine.length, "toy") + " to play with." + (later ? " " + later + " more are waiting until " + k.name + " is bigger." : ""), choices: mine.map(function (t) { return [t.name, function (m) { snd(m, t.sound, kidSound(k, rnd(st) < 0.6 ? "happy" : "talk")); w(m, k.name + " " + t.does + "."); up(k, { fun: t.fun, love: 4, rest: -3 }); if (k.log.acts.indexOf(t.name) < 0) k.log.acts.push(t.name); pass(st, 12); did(st, m, "toy", k); }]; }), back: function () { to(st, "play"); }, sw: true };
};
PAGES.books = function (st) { return { title: "The bookshelf", text: "Which book do you want to read together? Aunt Clara reads it aloud, and you turn the pages.", choices: BOOKS.map(function (b, i) { return [b[1], function (m) { snd(m, "page"); vo(st, m, "bk_" + b[0], 0); to(st, "book", { b: i, i: 0 }); }]; }), back: function () { to(st, "play"); } }; };
PAGES.book = function (st, a) {
  var b = BOOKS[a.b], k = cur(st), last = a.i + 1 >= b[2].length;
  return { title: b[1] + ", page " + (a.i + 1) + " of " + b[2].length, text: last ? "The end." : "Turn the page?", choices: [[last ? "Close the book" : "Turn the page", function (m) {
    snd(m, "page"); if (!last) { a.i++; vo(st, m, "bk_" + b[0], a.i); return; }
    snd(m, kidSound(k, "talk")); w(m, k.name + " " + pick(st, ["pats the last page, as if to say, again.", "is leaning on you, warm and heavy.", "looks at the picture on the back for a long time."])); up(k, { fun: 18, love: 14, rest: 5 }); if (k.log.acts.indexOf("the book " + b[1]) < 0) k.log.acts.push("the book " + b[1]); pass(st, 15); did(st, m, "book", k); to(st, "books"); }], ["Hear this page again", function (m) { vo(st, m, "bk_" + b[0], a.i); }]], back: function () { to(st, "books"); } };
};
PAGES.songs = function (st) {
  var k = cur(st);
  return { title: "Sing a song", text: "Which song?", choices: SONGS.map(function (s) { return [s[1], function (m) { snd(m, s[0], kidSound(k, "talk")); w(m, k.name + " " + pick(st, ["sings along, on one note.", "watches your mouth and forgets to blink.", "bounces, almost with the music.", "claps when it is over."])); up(k, { fun: 12, love: 10 }); pass(st, 6); did(st, m, "song", k); }]; }), back: function () { to(st, "play"); } };
};
var HUGS = [["Give a big cuddle", 18, ["NAME melts into your arms.", "NAME's breathing slows down, and so does yours.", "Two small hands hold on to your shirt."], "love"], ["Kiss both cheeks", 12, ["Kiss, kiss! NAME scrunches up that little nose.", "One kiss on the left, one kiss on the right, and one for the chin."], "kiss"], ["Tickle the tummy", 12, ["NAME laughs with the whole body.", "Tickle, tickle! NAME kicks both legs and squeals."], "laugh"], ["Tell NAME about your day", 14, ["NAME listens as if you were reading the news.", "You talk about the weather and about nothing at all. NAME likes your voice."], "talk"], ["Say, I love you", 16, ["NAME looks right at you. Yes. NAME knows.", "The best words there are."], "say"], ["A gentle massage", 14, ["You rub the little back in slow circles. NAME sighs.", "Ten toes, one after the other. NAME stretches like a cat."], "calm"], ["Look in the mirror together", 12, ["Who is that? NAME smiles at the baby in the mirror, and the baby smiles back.", "Two faces, side by side. A family."], "talk"], ["Hold NAME up high, like an airplane", 13, ["Up, up and away! NAME flies over the couch.", "NAME makes a landing on your tummy."], "laugh"]];
PAGES.cuddle = function (st) {
  var k = cur(st);
  return { title: "Time with NAME", text: k.name + " looks up at you.", choices: HUGS.map(function (h) { return [T(h[0], k), function (m) {
    if (h[3] === "love") { if (rnd(st) < 0.5) pv(st, m, "shh"); snd(m, kidSound(k, "talk")); } else if (h[3] === "kiss") snd(m, "kiss", kidSound(k, "happy")); else if (h[3] === "laugh") snd(m, kidSound(k, "happy")); else if (h[3] === "say") { pv(st, m, "love"); if (stageNo(k) >= 4) kidSays(st, m, k, "kid_love", "big_love"); else snd(m, "coo"); } else if (h[3] === "calm") snd(m, stageNo(k) < 5 ? "yawn" : "cloth"); else snd(m, kidSound(k, "talk"));
    w(m, T(pick(st, h[2]), k)); up(k, { love: h[1], fun: 4 }); pass(st, 5); did(st, m, "cuddle", k); }]; }), back: function (m) { home(st, m); }, sw: true };
};

// ---- Little games by ear
var PACE = { relaxed: [5, 1.0], normal: [3, 0.8], fast: [1.8, 0.6], off: [0, 0.8] };
function beginLive(st, m, kind, fin, a) {
  var L = LIVES[kind], i, c, last = -1, steps = [];
  for (i = 0; i < L.n; i++) { if (L.turn) c = i % 2; else do { c = Math.floor(rnd(st) * L.cues.length); } while (L.cues.length > 2 && c === last); if (kind === "spoon" && (i === 0 || (last === 1 && c === 1))) c = 0; last = c; steps.push(c); }
  st.live = { kind: kind, steps: steps, i: 0, t: 0, phase: "gap", hits: 0, all: steps.length, fin: fin, a: a || {}, pet: a && a.pet !== undefined ? a.pet : -1 };
  to(st, "live");
}
function liveText(st, s) { var v = st.live, p = st.pets[v.pet]; return T(s, cur(st), p); }
function liveSound(st, s) { var p = st.pets[st.live.pet]; return s.replace("PET", p ? PETS[p.type].sound : "puppy"); }
PAGES.live = function (st) {
  var L = LIVES[st.live.kind], known = st.lv[st.live.kind] || 0;
  return { title: liveText(st, L.title), text: liveText(st, L.how) + (st.opts.pace === "off" ? " There is no hurry. The game waits for you." : ""), prompt: known > 1 ? "Ready!" : liveText(st, L.how), live: true, pad: L.keys, back: function (m) { st.live = null; home(st, m); }, choices: [] };
};
function liveEnd(st, out) {
  var v = st.live, m = msg(), r = v.hits / v.all, stars = r >= 0.9 ? 3 : r >= 0.6 ? 2 : 1, FIN = { burped: burped, eaten: eaten, asleep: asleep, played: played, placed: placed, petted: petted };
  st.lv[v.kind] = (st.lv[v.kind] || 0) + 1; st.live = null; st.stats.games = (st.stats.games || 0) + 1;
  if (stars === 3) { st.stats.perfect = (st.stats.perfect || 0) + 1; if (st.stats.perfect >= 10) badge(st, m, "perfect"); }
  w(m, v.hits + " of " + v.all + ", " + plural(stars, "star") + "."); did(st, m, "game"); FIN[v.fin](st, m, stars, v.a);
  out.finished = true; out.screen = screen(st, m); return out;
}
function liveNext(st, out, hit) { var v = st.live; if (hit) v.hits++; v.i++; v.phase = "gap"; v.t = 0; return v.i >= v.all ? liveEnd(st, out) : out; }
function liveTick(st, dt) {
  var v = st.live, out = { msgs: [], finished: false }, pace = PACE[st.opts.pace] || PACE.relaxed, cue;
  if (!v) { out.finished = true; out.screen = view(st); return out; }
  v.t += dt; cue = LIVES[v.kind].cues[v.steps[v.i]];
  if (v.phase === "gap") { if (v.t >= pace[1]) { v.phase = "cue"; v.t = 0; out.msgs.push({ sound: liveSound(st, cue[1]), text: liveText(st, cue[2]), shown: !(v.i < 2 && (st.lv[v.kind] || 0) < 2) }); } return out; }
  if (!cue[0] && v.t >= Math.min(2.2, pace[0] || 2.2)) { out.msgs.push({ sound: "right", vol: 0.4 }); return liveNext(st, out, true); }
  if (cue[0] && pace[0] && v.t >= pace[0]) { out.msgs.push({ sound: "miss", vol: 0.6 }); return liveNext(st, out, false); }
  return out;
}
function liveKey(st, key) {
  var v = st.live, out = { msgs: [], finished: false }, cue, L;
  if (!v || v.phase !== "cue") return out;
  L = LIVES[v.kind]; cue = L.cues[v.steps[v.i]];
  if (L.keys.length === 1 && key === "kick") key = L.keys[0][0];   // one big button: Space works too
  if (!L.keys.some(function (x) { return x[0] === key; })) return out;
  if (key === cue[0]) { out.msgs.push({ sound: L.good || "right", vol: 0.7 }); return liveNext(st, out, true); }
  out.msgs.push({ sound: "miss", vol: 0.6 });
  if (st.opts.pace === "off") return out;   // without the clock you may try again
  return liveNext(st, out, false);
}
function robotKey(st) { var v = st.live; return v && v.phase === "cue" ? LIVES[v.kind].cues[v.steps[v.i]][0] || null : null; }   // for the tests: the right key
function burped(st, m, stars) { var k = cur(st); snd(m, stars > 1 ? "burp" : "hiccup"); w(m, stars > 1 ? "There it is! What a burp from such a small person." : "Just a hiccup. That is fine too."); fed(st, m, k, 36 + stars * 8, "milk"); home(st, m); }

// ---- Going out
PAGES.out = function (st) {
  var c = [["The shopping center", function (m) { travel(st, m, "shop"); }], ["The doctor's office", function (m) { travel(st, m, "doctor"); }]];
  Object.keys(PLACES).forEach(function (p) { c.push([upper(PLACES[p].name) + (PLACES[p].price ? ", " + PLACES[p].price + " coins" : ""), function (m) { travel(st, m, p); }]); });
  c.splice(3, 0, ["The vet and the animal shelter", function (m) { travel(st, m, "vet"); }]); if (st.kids.length < MAX_KIDS) c.push(["Adopt another child", function () { to(st, "how"); }]);
  return { title: "Where do you want to go?", text: clockText(st) + " " + st.kids.map(function (k) { var t = warmCheck(st, k); return t ? k.name + (t === "cold" ? " needs warmer clothes." : " is dressed too warmly.") : ""; }).filter(Boolean).join(" "), choices: c, back: function (m) { home(st, m); } };
};
function travel(st, m, p, anyway) {
  var x = PLACES[p], bad = st.kids.filter(function (k) { return warmCheck(st, k); });
  if (x && x.price && st.coins < x.price) { w(m, "You do not have enough coins for that today."); return; }
  if (x && x.outside && bad.length && !anyway) { to(st, "warm", { p: p }); return; }
  if (x && x.outside && anyway) bad.forEach(function (k) { up(k, { love: -8, fun: -8 }); if (st.opts.sick && !k.sick && rnd(st) < 0.35) k.sick = { i: 0, doses: 0, seen: false }; });
  if (x && x.price) st.coins -= x.price;
  snd(m, "buckle", "drive"); pass(st, 10); st.places[p] = (st.places[p] || 0) + 1; did(st, m, "out"); did(st, m, "place:" + p);
  st.kids.forEach(function (k) { var n = p === "shop" ? "the shopping center" : p === "doctor" ? "the doctor" : p === "vet" ? "the vet" : x.name; if (k.log.places.indexOf(n) < 0) k.log.places.push(n); });
  if (Object.keys(PLACES).every(function (q) { return st.places[q]; })) badge(st, m, "places");
  if (p === "shop") { snd(m, "shopdoor"); vo(st, m, "shophi"); to(st, "shop"); } else if (p === "doctor") { vo(st, m, "dochi"); to(st, "doctor"); } else if (p === "vet") { vo(st, m, "vethi", 0); to(st, "vet"); }
  else { vo(st, m, { gran: "granhi", clara: "clarahi", button: "shophi", ollie: "parkhi" }[x.who]); to(st, "place", { p: p }); }
}
PAGES.warm = function (st, a) {
  return { title: "Wait a moment", text: WEATHER[st.weather][1] + " outside. " + st.kids.map(function (k) { var t = warmCheck(st, k); return t ? wearText(k) + (t === "cold" ? " That is too cold." : " That is too warm.") : ""; }).filter(Boolean).join(" "), choices: [["Change clothes for the weather, and go", function (m) { st.kids.forEach(function (k, i) { if (warmCheck(st, k)) { var c = st.cur; st.cur = i; autoDress(st, m, k); st.cur = c; } }); travel(st, m, a.p, true); }], ["Choose the clothes myself", function () { to(st, "dress"); }], ["Go anyway", function (m) { travel(st, m, a.p, true); }]], back: function () { to(st, "out"); } };
};
PAGES.place = function (st, a) {
  var x = PLACES[a.p], k = cur(st), s = stageNo(k), home2 = function (m) { snd(m, "drive"); if (rnd(st) < 0.5) vo(st, m, "gohome"); if (s === 3 || s === 4) vo(st, m, "kid_bye"); pass(st, 10); home(st, m); };
  return { title: x.title, text: "What will you do?" + (st.min > 1140 ? " It is getting late." : ""), amb: x.amb, sw: true, choices: x.acts.filter(function (c) { return c[2] <= s; }).map(function (c) { return [T(c[1], k), function (m) {
    if (st.min >= 1260) { w(m, "It is dark now, and the gates are closing. Time to go home."); return; }
    if (c[7]) { beginLive(st, m, c[7], "placed", { p: a.p, act: c[0] }); return; }
    placed(st, m, 2, { p: a.p, act: c[0] }); }]; }).concat([["Go home", home2]]), back: home2 };
};
function placed(st, m, stars, a) {
  var x = PLACES[a.p], c = x.acts.find(function (q) { return q[0] === a.act; }), k = cur(st), name = lower(T(c[1], k));
  c[5].forEach(function (s) { snd(m, s); }); w(m, T(c[4], k)); if (c[7]) { if (stars === 3) kidSays(st, m, k, "kid_again", "big_again"); else snd(m, kidSound(k, "happy")); }
  st.kids.forEach(function (q) { up(q, c[6]); if (q.log.acts.indexOf(name) < 0) q.log.acts.push(name); });
  pass(st, c[3]); st.coins += c[7] ? 5 * stars : 0; to(st, "place", { p: a.p });
  if (a.p === "photo") { vo(st, m, "photo", 0); did(st, m, "photo", k); remember(st, k, "A picture at the photo studio, " + wearText(k).replace(k.name + " is ", "")); }
  did(st, m, "act:" + a.act, k);
}

// ---- The shopping center
PAGES.shop = function (st) {
  var k = cur(st), leave = function (m) { snd(m, "drive"); pass(st, 10); home(st, m); };
  return { title: "The shopping center", text: "You have " + st.coins + " coins. Clothes, toys and furniture are for " + k.name + ". Three floors: where do you want to go?", amb: "mall", sw: true, choices: [["Clothes, shoes and hats", function (m) { snd(m, "elevator"); to(st, "sclothes"); }], ["Toys", function (m) { snd(m, "elevator"); to(st, "stoys"); }], ["Diapers, milk and food", function () { to(st, "sstock"); }], ["Nursery furniture", function (m) { snd(m, "elevator"); to(st, "sroom"); }], ["Paint and wallpaper for the nursery", function () { to(st, "stheme"); }], ["Strollers and big things", function () { to(st, "sgear"); }], ["The pet shop", function (m) { snd(m, "puppy"); to(st, "spet"); }], ["The food court", function (m) { if (st.coins < 12) { vo(st, m, "shopno", 0); return; } st.coins -= 12; snd(m, "dishes", "yum"); w(m, "You share a lunch for 12 coins. " + k.name + " tries to eat the menu."); st.kids.forEach(function (q) { up(q, { food: 30, fun: 8 }); }); pass(st, 25); }], ["Watch the fountain and ride the escalator", function (m) { snd(m, "fountain", kidSound(k, "happy")); w(m, "Up, up, up, and down, down, down. " + k.name + " would do this all day."); st.kids.forEach(function (q) { up(q, { fun: 16 }); }); pass(st, 10); }], ["Go home", leave]], back: leave };
};
function buy(st, m, price, fn) { if (st.coins < price) { vo(st, m, "shopno", 0); return; } st.coins -= price; snd(m, "cash"); fn(); if (rnd(st) < 0.45) vo(st, m, "shopthanks"); w(m, "You have " + st.coins + " coins left."); pass(st, 3); did(st, m, "buy"); }
function shopList(st, title, list, back, sw) { return { title: title, text: (list.length ? "You have " + st.coins + " coins." : "You own everything on this shelf!"), amb: "mall", sw: sw, choices: list, back: function () { to(st, back); } }; }
PAGES.sclothes = function (st) { var k = cur(st); return shopList(st, "Clothes for NAME", Object.keys(KINDS).map(function (x) { var n = CLOTHES.filter(function (c) { return c.kind === x && k.clothes.indexOf(c.id) < 0; }).length; return [KINDS[x][0] + ", " + n + " to choose from", function () { to(st, "srack", { kind: x }); }]; }), "shop", true); };
PAGES.srack = function (st, a) { var k = cur(st); return shopList(st, KINDS[a.kind][0] + " for NAME", CLOTHES.filter(function (c) { return c.kind === a.kind && k.clothes.indexOf(c.id) < 0; }).map(function (c) { return [c.name + ", " + c.price + " coins", function (m) { buy(st, m, c.price, function () { k.clothes.push(c.id); w(m, c.name + " goes into " + k.name + "'s " + KINDS[c.kind][1] + "."); if (k.clothes.length >= 80) badge(st, m, "fashion"); }); }]; }), "sclothes", true); };
PAGES.stoys = function (st) { var k = cur(st); return shopList(st, "Toys for NAME", TOYS.filter(function (t) { return k.toys.indexOf(t.id) < 0; }).map(function (t) { return [t.name + ", " + t.price + " coins" + (t.stage > stageNo(k) ? ", for a " + STAGES[t.stage].name : ""), function (m) { buy(st, m, t.price, function () { snd(m, t.sound); k.toys.push(t.id); w(m, t.name + " goes into the toy box."); if (k.toys.length >= 30) badge(st, m, "toys30"); }); }]; }), "shop", true); };
PAGES.sstock = function (st) { return shopList(st, "Diapers, milk and food", STOCK.map(function (x) { return [x[1] + ", " + x[2] + " coins. At home: " + st.stock[x[0]], function (m) { buy(st, m, x[2], function () { st.stock[x[0]] += x[3]; w(m, "Now there are " + st.stock[x[0]] + " " + STOCK_NAMES[x[0]] + "."); }); }]; }), "shop"); };
PAGES.sroom = function (st) { var k = cur(st); return shopList(st, "Furniture for NAME", ROOM.filter(function (r) { return k.room.indexOf(r.id) < 0; }).map(function (r) { return [r.name + ", " + r.price + " coins", function (m) { buy(st, m, r.price, function () { k.room.push(r.id); snd(m, r.sound); w(m, r.name + ". " + r.does); up(k, { fun: 10 }); }); }]; }), "shop", true); };
PAGES.stheme = function (st) { var k = cur(st); return shopList(st, "A new look for NAME's nursery", THEMES.map(function (t, i) { return [t[0] + (k.theme === i ? ", the nursery now" : ", 60 coins"), function (m) { if (k.theme === i) { w(m, "The nursery looks like that already."); return; } buy(st, m, 60, function () { k.theme = i; snd(m, "brush"); w(m, "You paint until your arms are tired. The nursery is now " + t[0] + "."); }); }]; }), "shop", true); };
PAGES.sgear = function (st) { return shopList(st, "Strollers and big things", GEAR.filter(function (g) { return st.gear.indexOf(g.id) < 0; }).map(function (g) { return [g.name + ", " + g.price + " coins", function (m) { buy(st, m, g.price, function () { st.gear.push(g.id); snd(m, "stroller"); w(m, g.name + " is yours."); st.kids.forEach(function (k) { up(k, { fun: 12 }); }); }); }]; }), "shop"); };
PAGES.spet = function (st) { return shopList(st, "The pet shop", STOCK.filter(function (x) { return /^pet|treat/.test(x[0]); }).map(function (x) { return [x[1] + ", " + x[2] + " coins. At home: " + st.stock[x[0]], function (m) { buy(st, m, x[2], function () { st.stock[x[0]] += x[3]; }); }]; }).concat(PETGEAR.filter(function (g) { return st.petgear.indexOf(g.id) < 0; }).map(function (g) { return [g.name + ", " + g.price + " coins", function (m) { buy(st, m, g.price, function () { st.petgear.push(g.id); w(m, g.name + " is yours."); st.pets.forEach(function (p) { p.fun = clamp(p.fun + 15); }); }); }]; })), "shop"); };

// ---- The doctor
function nextCheck(k) { return CHECKUPS.find(function (c) { return k.checks.indexOf(c[0]) < 0 && k.weeks >= c[0]; }); }
var CHECK = [["Put NAME on the scale", "scale", function (k) { return k.name + " weighs " + pounds(k).toFixed(1) + " pounds."; }], ["Hold NAME still for the measuring tape", "paper", function (k) { return k.name + " is " + inches(k).toFixed(1) + " inches long."; }], ["Let the doctor listen to the heart", "heartbeat", function () { return ""; }], ["Let the doctor look in the ears", "lamp", function (k) { return "Two perfect ears. " + k.name + " tries to catch the little light."; }], null];
PAGES.doctor = function (st) {
  var k = cur(st), c = nextCheck(k), leave = function (m) { snd(m, "drive"); pass(st, 10); home(st, m); }, list = [];
  if (c) list.push(["Start " + c[1], function () { to(st, "check", { i: 0, wk: c[0] }); }]);
  list.push([k.sick ? "Say what is wrong: " + k.name + " has " + SICK[k.sick.i][1] : "Ask the doctor to have a look, just to be sure", function (m) { snd(m, "heartbeat"); if (k.sick) { k.sick.seen = true; vo(st, m, "docsick", 0); w(m, "The doctor says it is " + SICK[k.sick.i][2] + ", and gives you " + SICK[k.sick.i][3] + "."); } else vo(st, m, "docwell", 0); pass(st, 15); }]);
  list.push(["Look at the fish tank in the waiting room", function (m) { snd(m, "bubbles", kidSound(k, "talk")); w(m, "A small yellow fish looks out, and " + k.name + " looks in."); up(k, { fun: 10 }); pass(st, 8); }], ["Go home", leave]);
  return { title: "Doctor Maple's office", text: (c ? "It is time for " + c[1] + "." : "All the checkups are up to date.") + " " + statusText(k), amb: "clinic", choices: list, back: leave, sw: true };
};
PAGES.check = function (st, a) {
  var k = cur(st), x = CHECK[a.i];
  if (x) return { title: "Checkup, part " + (a.i + 1) + " of 5", text: ["First the weight.", "Now the length.", "Now the heart.", "Now the ears."][a.i], amb: "clinic", choices: [[T(x[0], k), function (m) { snd(m, x[1]); if (a.i === 2) vo(st, m, "docheart"); w(m, x[2](k)); a.i++; if (a.i === 4) vo(st, m, "docshot", 0); }]] };
  return { title: "Checkup, part 5 of 5", text: "One tiny shot, to stay healthy. How will you help " + k.name + "?", amb: "clinic", choices: [["Hold " + him(k) + " close and sing", 1, "tune_brahms"], ["Hold up the favorite toy", 1, "squeak"], ["Look away and hum nervously", 0, "fuss"]].map(function (q) { return [q[0], function (m) {
    snd(m, q[2], q[1] ? "" : kidSound(k, "sad")); w(m, q[1] ? "It is over before " + k.name + " notices. A star sticker for both of you!" : k.name + " notices that you are nervous, and cries a little. Then you hold " + him(k) + ", and all is well.");
    up(k, { love: q[1] ? 12 : 2 }); k.checks.push(a.wk); st.coins += 60; vo(st, m, "docgood"); remember(st, k, "Checkup: " + pounds(k).toFixed(1) + " pounds, " + inches(k).toFixed(1) + " inches."); pass(st, 30); to(st, "doctor"); did(st, m, "checkup", k); }]; }) };
};
function medicine(st, m, k) {
  k.sick.doses++; snd(m, "drop", kidSound(k, "talk")); pv(st, m, "shh"); w(m, "You give " + k.name + " the " + SICK[k.sick.i][3] + ".");
  if (k.sick.doses >= 3) { k.sick = null; snd(m, kidSound(k, "happy")); w(m, k.name + " is well again!"); } else { k.sick.next = st.day * 1440 + st.min + 120; w(m, "The next spoon is in two hours."); }
  up(k, { love: 10 }); pass(st, 10); home(st, m);
}

// ---- Pets
function petStatus(p) { var a = []; if (p.food < 40) a.push("hungry"); if (p.fun < 35) a.push("ready to play"); if (p.clean < 35) a.push("muddy"); if (p.love < 35) a.push("asking for attention"); return p.name + " the " + PETS[p.type].name + " is " + (a.length ? listing(a) : pick2(p.name, ["asleep in a patch of sun", "happy", "watching over everybody", "in a very good mood"])) + "."; }
function pick2(name, list) { return list[name.length % list.length]; }
PAGES.pets = function (st) { var c = st.pets.map(function (p, i) { return [p.name + ", the " + p.kind + " " + PETS[p.type].name, function (m) { snd(m, PETS[p.type].sound); to(st, "pet", { i: i }); }]; }); if (st.pets.length < MAX_PETS) c.push(["Bring home a new pet", function (m) { vo(st, m, "petadopt", 0); to(st, "pettype"); }]); return { title: "Pets", text: st.pets.length ? st.pets.map(petStatus).join(" ") : "There is no pet in the house yet.", choices: c, back: function (m) { home(st, m); } }; };
PAGES.pettype = function (st) { return { title: "Which pet?", text: "The animal shelter has puppies, dogs, kittens and cats. You have " + st.coins + " coins.", amb: "pets", choices: Object.keys(PETS).map(function (t) { return ["A " + PETS[t].name + ", " + PETS[t].price + " coins", function (m) { if (st.coins < PETS[t].price) { w(m, "You do not have enough coins."); return; } snd(m, PETS[t].sound); to(st, "petkind", { t: t }); }]; }), back: function () { to(st, "pets"); } }; };
PAGES.petkind = function (st, a) { return { title: "Choose your " + PETS[a.t].name, text: "Eight pairs of eyes look up at you. Which one?", amb: "pets", choices: PETS[a.t].kinds.map(function (x) { return [upper(x), function () { to(st, "petname", { t: a.t, kind: x, free: a.free }); }]; }), back: function () { if (a.free) to(st, "petask"); else to(st, "pettype"); } }; };
PAGES.petname = function (st, a) {
  var used = st.pets.map(function (p) { return p.name; }), done = function (m, n) {
    if (!a.free) st.coins -= PETS[a.t].price;
    st.pets.push({ name: n, type: a.t, kind: a.kind, food: 70, fun: 70, clean: 90, love: 80, days: 0, tricks: {}, wear: "" }); if (st.stock.petfood < 20) st.stock.petfood += 20; if (st.stock.treats < 10) st.stock.treats += 10;
    snd(m, PETS[a.t].sound); vo(st, m, "pethome", 0); if (stageNo(cur(st)) >= 3) kidSays(st, m, cur(st), "kid_pet", "big_again"); w(m, "Welcome home, " + n + "! You get 20 bowls of food and 10 treats to start with."); badge(st, m, "pet"); if (st.pets.length >= 4) badge(st, m, "pets4"); st.kids.forEach(function (k) { remember(st, k, n + " the " + PETS[a.t].name + " moved in."); }); to(st, "home");
  };
  return { title: "Name your " + PETS[a.t].name, text: "What is the name? Type one, or choose one.", input: ["The pet's name", function (m, v) { done(m, v.trim().slice(0, 20)); }], choices: PETNAMES.filter(function (n) { return used.indexOf(n) < 0; }).slice(0, 8).map(function (n) { return [n, function (m) { done(m, n); }]; }), back: function () { to(st, "petkind", { t: a.t, free: a.free }); } };
};
function petDone(st, m, p, mins, g, ev) { for (var n in g) p[n] = clamp(p[n] + g[n]); pass(st, mins); did(st, m, "pet"); if (ev) did(st, m, ev); }
function petted(st, m, stars, a) { var p = st.pets[a.pet]; snd(m, PETS[p.type].sound); pv(st, m, "pet"); w(m, stars === 3 ? p.name + " runs around you in circles. Again!" : p.name + " is out of breath, and very happy."); st.coins += 5 * stars; petDone(st, m, p, 15, { fun: 25 + stars * 8, love: 8, clean: -6 }); to(st, "pet", { i: a.pet }); }
function withPet(st, m, p) {
  var k = cur(st), i = st.pets.indexOf(p); snd(m, PETS[p.type].sound, kidSound(k, "happy")); if (stageNo(k) >= 3 && stageNo(k) < 5) vo(st, m, "kid_pet");
  w(m, T(pick(st, stageNo(k) < 2 ? ["PET lies down beside the blanket, very carefully, and keeps watch over NAME.", "PET sniffs NAME's tiny toes, and sneezes. NAME stares, amazed.", "NAME's fist opens, and touches one soft ear. You stay close the whole time."] : ["NAME throws a sock, and PET brings it back. This is the best game in the world.", "NAME and PET share the rug, the sun and one secret.", "NAME laughs, and PET wags or purrs, and nobody knows who started it."]), k, p));
  up(k, { fun: 20, love: 8 }); if (k.log.acts.indexOf("playing with " + p.name) < 0) k.log.acts.push("playing with " + p.name); petDone(st, m, p, 12, { fun: 20, love: 14 }); if (st.page !== "pet") to(st, "play"); return i;
}
PAGES.pet = function (st, a) {
  var p = st.pets[a.i], k = cur(st), dog = PETS[p.type].dog, live = function (kind) { return function (m) { snd(m, PETS[p.type].sound); beginLive(st, m, kind, "petted", { pet: a.i }); }; }, c = [];
  c.push(["Fill the food bowl", function (m) { if (!use(st, m, "petfood")) return; snd(m, "petbowl", "peteat"); w(m, p.name + " eats every crumb, and licks the bowl across the floor."); petDone(st, m, p, 5, { food: 60 }); }], ["Give fresh water", function (m) { snd(m, "water", "lap"); w(m, "Lap, lap, lap. " + p.name + " says thank you with a wet nose."); petDone(st, m, p, 3, { food: 8, love: 3 }); }]);
  c.push(dog ? ["Go for a walk", function (m) { snd(m, "leash", "steps", PETS[p.type].sound); w(m, pick(st, [p.name + " reads the news at every tree.", "You meet a very small dog with a very big opinion.", p.name + " finds the best stick in the world, and carries it home."])); up(k, { fun: 8 }); petDone(st, m, p, 25, { fun: 35, love: 8, clean: -10 }); }] : ["Chase the string", live("string")]);
  c.push([dog ? "Play fetch" : "Play fetch with a paper ball", live("fetch")], ["Hide and seek", live("seek")], ["Teach a trick", function () { to(st, "tricks", { i: a.i }); }], ["Give a treat", function (m) { if (!use(st, m, "treats")) return; snd(m, "crunch"); pv(st, m, "pet"); w(m, "Gone in one second."); petDone(st, m, p, 2, { food: 6, love: 12 }); }], ["Brush the fur", function (m) { snd(m, "brush", dog ? "pant" : "purr"); w(m, "The fur shines. There is now enough hair on the brush to make another " + PETS[p.type].name + "."); petDone(st, m, p, 10, { clean: 25, love: 12 }); }]);
  c.push(["Give " + p.name + " a bath", function (m) { snd(m, "water", "splash", dog ? "shake" : PETS[p.type].sound); w(m, dog ? p.name + " waits until the very end, and then shakes. Now you are wet too." : p.name + " gives you a look that says: I will remember this. But the fur is soft and clean."); petDone(st, m, p, 20, { clean: 100, fun: dog ? 10 : -8 }); }], ["Cuddle on the couch", function (m) { snd(m, dog ? "pant" : "purr"); pv(st, m, "pet"); w(m, "A warm chin lies on your knee. You cannot get up now. Those are the rules."); petDone(st, m, p, 15, { love: 35 }); }], ["Play with " + k.name, function (m) { withPet(st, m, p); }], ["Run the obstacle course", live("course")]);
  c.push(["Go to the pet park", function (m) { if (st.min >= 1200) { w(m, "The pet park is closed for the night."); return; } snd(m, "drive", "dog", PETS[p.type].sound); w(m, dog ? p.name + " runs and runs with twelve new friends." : "In the cat corner, " + p.name + " climbs the highest tree trunk, and rules over everyone."); did(st, m, "out"); petDone(st, m, p, 30, { fun: 50, clean: -15 }); }], ["Dress up", function () { to(st, "petwear", { i: a.i }); }], ["Take a picture", function (m) { snd(m, "camera", PETS[p.type].sound); w(m, "Click! " + p.name + (p.wear ? " in the " + p.wear : "") + ". That one goes on the refrigerator."); did(st, m, "photo"); petDone(st, m, p, 5, { love: 8 }); }], ["Take a nap together", function (m) { snd(m, dog ? "pant" : "purr"); w(m, "Twenty minutes, one blanket, and four paws in your back. Wonderful."); petDone(st, m, p, 20, { love: 20, fun: 5 }); }]);
  var known = TRICKS.filter(function (t) { return p.tricks[t[0]] >= 3; }).length;
  return { title: p.name, text: petStatus(p) + " " + p.name + " is " + "a " + p.kind + (PETS[p.type].dog || /tabby|Persian|Siamese|coon/.test(p.kind) ? "" : " " + PETS[p.type].name) + (p.wear ? ", wearing the " + p.wear : "") + ", and knows " + plural(known, "trick") + ". Fed " + Math.round(p.food / 10) + " of 10, played with " + Math.round(p.fun / 10) + ", clean " + Math.round(p.clean / 10) + ", loved " + Math.round(p.love / 10) + ".", prompt: petStatus(p), choices: c, back: function () { to(st, "pets"); } };
};
PAGES.tricks = function (st, a) {
  var p = st.pets[a.i], k = cur(st);
  return { title: "Tricks with " + p.name, text: "Every practice takes one treat. You have " + st.stock.treats + ". A trick is learned after three good tries.", choices: TRICKS.map(function (t) { var n = p.tricks[t[0]] || 0, name = T(t[1], k); return [name + (n >= 3 ? ", learned" : ", " + n + " of 3"), function (m) {
    if (n < 3 && !use(st, m, "treats", "pets")) return;
    if (n >= 3 || rnd(st) < 0.62 + n * 0.08) { snd(m, t[0] === "speak" ? PETS[p.type].sound : t[0] === "kiss" ? "kiss" : "paws", n >= 3 ? "applause" : "right"); p.tricks[t[0]] = Math.min(3, n + 1); if (n < 3) vo(st, m, "trickyes", 0); w(m, n >= 3 ? name + "! " + p.name + " does it perfectly, and " + k.name + " claps." : n === 2 ? p.name + " has learned it: " + lower(name) + "!" : "Yes! That was almost perfect."); if (n >= 3) up(k, { fun: 10 }); if (TRICKS.every(function (q) { return p.tricks[q[0]] >= 3; })) badge(st, m, "tricks"); }
    else { snd(m, PETS[p.type].sound); w(m, p.name + " " + pick(st, ["sits down and scratches an ear instead.", "brings you a shoe. That is not it, but thank you.", "looks at the treat, not at you. Try again!"])); }
    petDone(st, m, p, 5, { fun: 10, love: 6 }, "trick"); }]; }), back: function () { to(st, "pet", { i: a.i }); } };
};
PAGES.petwear = function (st, a) {
  var p = st.pets[a.i], mine = PETGEAR.filter(function (g) { return st.petgear.indexOf(g.id) >= 0 && /collar|bandana|sweater|tie|Raincoat|hat/.test(g.name); });
  return { title: "Dress up " + p.name, text: mine.length ? "What will " + p.name + " wear?" : "Nothing to wear yet. The pet shop in the shopping center has collars, sweaters and hats.", choices: mine.map(function (g) { return [g.name, function (m) { p.wear = lower(g.name); snd(m, "cloth", PETS[p.type].sound); w(m, "Very elegant."); petDone(st, m, p, 4, { love: 6 }); }]; }).concat(p.wear ? [["Take everything off", function () { p.wear = ""; }]] : []), back: function () { to(st, "pet", { i: a.i }); } };
};
PAGES.vet = function (st) {
  var leave = function (m) { snd(m, "drive"); pass(st, 10); home(st, m); };
  return { title: "The vet and the animal shelter", text: st.pets.length ? "Who gets a checkup?" : "You have no pet yet, but the shelter next door is full of them.", amb: "pets", choices: st.pets.map(function (p) { return ["A checkup for " + p.name, function (m) { snd(m, "heartbeat", PETS[p.type].sound); vo(st, m, "vetgood"); petDone(st, m, p, 20, { love: 10 }); }]; }).concat(st.pets.length < MAX_PETS ? [["Bring home a new pet", function (m) { vo(st, m, "petadopt", 0); to(st, "pettype"); }]] : [], [["Go home", leave]]), back: leave };
};

// ---- More: the report, goals, nursery, work, help and the rules
PAGES.more = function (st) {
  var k = cur(st), c = [["Do the daily report", function () { to(st, "reports"); }], ["Goals and quest for today", function () { to(st, "goals"); }], ["Look around the nursery", function () { to(st, "room"); }], ["My best scores in the Game Room", function () { to(st, "gscores"); }], ["Care for everybody at once", function (m) {
    var need = st.kids.length; if (st.stock.diapers < need || st.stock.milk < need) { w(m, "You need " + need + " diapers and " + need + " bottles of milk for that."); return; }
    st.kids.forEach(function (q) { st.stock.diapers--; st.stock.milk--; up(q, { food: 40, dry: 100, love: 10 }); q.log.feed++; q.log.change++; did(st, m, "feed", q); did(st, m, "change", q); }); snd(m, "swallow", "velcro", "giggle"); w(m, "One after the other: a bottle or a snack, something clean, and a kiss. Done!"); pass(st, 15 + 10 * need); home(st, m); }],
    ["Go to work for three hours, while Grandma is here", function (m) { if (st.min > 1020) { w(m, "It is too late to go to work today."); return; } vo(st, m, "granhelp", 0); snd(m, "door", "typing"); pass(st, 180, true); st.kids.forEach(function (q) { NEEDS.forEach(function (n) { q.needs[n[0]] = Math.max(q.needs[n[0]], 50); }); }); st.coins += 350; w(m, (st.form.work ? st.form.work.replace("I am", "You are").replace("I ", "You ").replace(" my ", " your ") + ". " : "") + "A good day's work. You earn 350 coins. And the best part is opening the front door again."); home(st, m); }],
    ["Ask Grandma for help", function (m) { if (st.granDay === st.day) { vo(st, m, "grantired", 0); w(m, "Grandma helped you today already. She comes again tomorrow."); return; } st.granDay = st.day; vo(st, m, "granhelp", 0); snd(m, "creak_l", "creak_r"); st.kids.forEach(function (q) { NEEDS.forEach(function (n) { q.needs[n[0]] = Math.max(q.needs[n[0]], 85); }); }); pass(st, 60, true); w(m, "You sleep for one whole hour. Everybody is clean, fed and happy."); home(st, m); }],
    ["Family rules: growing up, speed, sickness", function () { to(st, "rules"); }]];
  return { title: "More", text: "What else would you like to do? " + TIPS[(st.day + st.min) % TIPS.length], prompt: "What else would you like to do?", choices: c, back: function (m) { home(st, m); } };
};
PAGES.goals = function (st) { return { title: "Goals and quest", text: goalsText(st), choices: [["Hear the quest", function (m) { if (st.today) vo(st, m, "q" + (st.today.quest + 1)); }], ["Back home", function (m) { home(st, m); }]], back: function () { to(st, "more"); } }; };
PAGES.room = function (st) {
  var k = cur(st);
  return { title: "NAME's nursery", text: "The walls: " + THEMES[k.theme][0] + ". " + plural(k.room.length, "beautiful thing") + " in the room. What do you touch?", choices: k.room.map(function (r) { r = byId(ROOM, r); return [r.name, function (m) { snd(m, r.sound); w(m, r.does); up(k, { fun: 4 }); pass(st, 2); }]; }), back: function () { to(st, "more"); }, sw: true };
};
PAGES.rules = function (st) {
  var o = st.opts, set = function (key, list) { return function (m) { o[key] = list[(list.indexOf(o[key]) + 1) % list.length]; snd(m, "click"); }; };
  return { title: "Family rules", text: "Press a rule to change it.", prompt: "", choices: [["Growing up: " + { 1: "slowly, one week every night", 2: "two weeks every night", 4: "fast, a month every night", 0: "never, everybody stays this age" }[o.grow], set("grow", [2, 4, 0, 1])], ["The little games: " + { relaxed: "relaxed", normal: "normal speed", fast: "fast", off: "no clock, they wait for you" }[o.pace], set("pace", ["relaxed", "normal", "fast", "off"])], ["Care: " + (o.steps ? "step by step" : "quick, in one step"), set("steps", [true, false])], ["Children can get sick: " + (o.sick ? "yes" : "no"), set("sick", [true, false])], ["Babies wake up at night: " + (o.nights ? "yes" : "no"), set("nights", [true, false])]], back: function () { to(st, "more"); } };
};
// ---- The daily report: questions about the child's day.
PAGES.reports = function (st) {
  return { title: "The daily report", text: "Miss Joy from the adoption office likes to hear how the day was. Whose report will you do?", choices: st.kids.map(function (k, i) { return ["The report about " + k.name + (k.log.reported ? ", done today" : ""), function (m) {
    if (k.log.reported) { w(m, "You did that report today. The next one is tomorrow."); return; }
    st.cur = i; vo(st, m, "reporthi"); to(st, "report", { i: 0, good: 0, facts: 0, qs: makeReport(st, k), lines: [] }); }]; }).concat([["Read old reports", function () { to(st, "oldreports"); }]]), back: function (m) { home(st, m); } };
};
PAGES.oldreports = function (st) { var k = cur(st); return { title: "Reports about NAME", text: k.reports.length ? k.reports.slice().reverse().map(function (r) { return "Day " + r.day + ". " + r.lines.join(" "); }).join("\n\n") : "There are no reports yet.", choices: [["Back", function () { to(st, "reports"); }]], back: function () { to(st, "reports"); }, sw: true }; };
// Each question: [words, the choices, which one is true (or -1 when only you can know), the line for the report]
function makeReport(st, k) {
  var L = k.log, q = [], num = function (text, n, line) { var o = shuffle(st, [n, n + 1, n > 0 ? n - 1 : n + 2, n + 3]).slice(0, 4); q.push([text, o.map(function (x) { return x === 0 ? "Not once" : x === 1 ? "Once" : x + " times"; }), o.indexOf(n), line]); };
  var one = function (text, yes, others, line) { others = shuffle(st, others.filter(function (x) { return yes.indexOf(x) < 0; })).slice(0, 3); var t = yes.length ? pick(st, yes) : "None of these", o = shuffle(st, others.concat([t])); q.push([text, o, o.indexOf(t), line]); };
  num("How many times did " + k.name + " eat or drink milk today?", L.feed, "Meals: ANSWER.");
  num(stageNo(k) >= 5 ? "How many times did you help with potty and teeth?" : "How many diapers did you change for " + k.name + "?", L.change, stageNo(k) >= 5 ? "Potty and teeth: ANSWER." : "Diapers: ANSWER.");
  one("Which of these did " + k.name + " do today?", L.acts, ["flying a kite", "Rocking horse", "peekaboo", "build a sand castle", "Bubble wand", "feed the ducks", "Toy drum", "visit the elephants", "dancing", "tummy time"], "Activity: ANSWER.");
  one("Where did you go together?", L.places.length ? L.places : ["Nowhere, we stayed at home"], ["the park", "the zoo", "the beach", "the library", "the doctor", "the shopping center", "Grandma Rose's house", "Nowhere, we stayed at home"], "Out and about: ANSWER.");
  num("How many naps did " + k.name + " take?", L.nap, "Naps: ANSWER.");
  q.push(["How was " + k.name + "'s mood today?", ["Happy as a lark", "Mostly calm and content", "A little fussy", "It was a hard day"], -1, "Mood: ANSWER."]);
  q.push(["And you? How did you feel as a parent today?", ["Proud", "Happy and tired", "Very tired", "A bit worried", "Full of love"], -1, "The parent felt: ANSWER."]);
  q.push(["What was the best part of the day?", ["A smile I will not forget", "A quiet moment together", "A big laugh", "Learning something new", "When everybody was finally asleep"], -1, "The best part: ANSWER."]);
  return q;
}
PAGES.report = function (st, a) {
  var k = cur(st), q = a.qs[a.i], finish = function (m, v) {
    if (v) a.lines.push("Note: " + v.trim().slice(0, 200)); snd(m, "write"); k.log.reported = true; k.reports.push({ day: st.day, lines: a.lines }); if (k.reports.length > 30) k.reports.shift();
    var coins = 60 + a.good * 20; st.coins += coins; vo(st, m, a.good >= 4 ? "reportgood" : "reportok"); w(m, "You knew " + a.good + " of " + a.facts + " things about the day. You get " + coins + " coins. The report is in " + k.name + "'s baby book."); badge(st, m, "report"); did(st, m, "report", k); to(st, "reports");
  };
  if (!q) return { title: "The report: a note", text: "Write one thing you want to remember about today, or leave it empty.", input: ["Your note", finish], choices: [["Send the report without a note", function (m) { finish(m, ""); }]] };
  return { title: "Report about NAME, question " + (a.i + 1) + " of " + (a.qs.length + 1), text: q[0], choices: q[1].map(function (x, n) { return [upper(x), function (m) {
    snd(m, q[2] < 0 || n === q[2] ? "write" : "page"); if (q[2] >= 0) { a.facts++; if (n === q[2]) { a.good++; w(m, "Yes, that is right."); } else w(m, "Let me look in my notes. The right answer is: " + lower(q[1][q[2]]) + "."); }
    a.lines.push(q[3].replace("ANSWER", lower(q[1][q[2] < 0 ? n : q[2]]))); a.i++; }]; }), back: function () { to(st, "reports"); } };
};

// ---- The night, and a new day
PAGES.bedtime = function (st) {
  var todo = st.kids.filter(function (k) { return !k.log.reported; });
  return { title: "Bedtime", text: "It is " + timeText(st.min) + ". " + (todo.length ? "There is still a daily report to do for " + listing(todo.map(function (k) { return k.name; })) + "." : "All the reports are done.") + " Shall everybody go to sleep?", choices: [["Good night, everybody. Sleep until morning", function (m) { night(st, m); }]].concat(todo.length ? [["Do the daily report first", function () { to(st, "reports"); }]] : [], [["Read a bedtime story first", function () { to(st, "books"); }], ["Stay up a little longer", function (m) { home(st, m); }]]), back: function (m) { home(st, m); } };
};
function night(st, m) {
  var baby = st.kids.filter(function (k) { return stageNo(k) < 2; }), n;
  if (stageNo(cur(st)) >= 5) vo(st, m, "big_night", 0); pv(st, m, "night"); if (rnd(st) < 0.6) vo(st, m, "night"); snd(m, "crickets");
  if (st.opts.nights && baby.length && rnd(st) < 0.6) { baby = pick(st, baby); st.cur = st.kids.indexOf(baby); n = pick(st, ["food", "dry", "love"]); snd(m, kidSound(baby, "sad")); to(st, "wake", { n: n, c: Math.floor(rnd(st) * 3), ord: shuffle(st, ["food", "dry", "love"]) }); return; }
  morning(st, m, 0);
}
PAGES.wake = function (st, a) {
  var k = cur(st);
  return { title: "Ten past three at night", text: k.name + " is awake. In the glow of the night light you see that " + k.name + " " + CLUES[a.n][a.c] + ". What do you do?", choices: a.ord.map(function (n) { return [{ food: "Warm up a bottle", dry: "Change the diaper", love: "Hold " + him(k) + " and walk around the room" }[n], function (m) {
    if (n !== a.n) { snd(m, kidSound(k, "sad")); w(m, "That is not it. Look again."); return; }
    snd(m, { food: "swallow", dry: "velcro", love: "creak_l" }[n], "coo"); pv(st, m, "shh"); if (n === "food" && st.stock.milk) st.stock.milk--; if (n === "dry" && st.stock.diapers) st.stock.diapers--; did(st, m, "soothe", k); st.coins += 30; w(m, "Slowly, slowly, the eyes close. The house is quiet again. You get 30 coins."); morning(st, m, 1); }]; }) };
};
function morning(st, m, woke) {
  var party = null;
  st.day++; st.min = woke ? 450 : 420; st.weather = Math.floor(rnd(st) * WEATHER.length); snd(m, "morning"); vo(st, m, "morning"); w(m, "Day " + st.day + ". " + WEATHER[st.weather][1] + " outside.");
  st.kids.forEach(function (k, i) {
    var old = k.weeks, was = stageNo(k), b; k.weeks = Math.min(LAST_WEEK, k.weeks + st.opts.grow); k.log = newLog(); k.cried = -999;
    k.needs = { food: 38 + Math.floor(rnd(st) * 15), dry: 34 + Math.floor(rnd(st) * 20), rest: woke ? 80 : 95, fun: 65, clean: clamp(k.needs.clean - 10), love: clamp(Math.max(50, k.needs.love)) };
    if (stageNo(k) > was) { w(m, k.name + " is growing up, and is now a " + STAGES[stageNo(k)].name + ".") ; remember(st, k, "Now a " + STAGES[stageNo(k)].name + "."); }
    b = BIRTHDAYS.find(function (x) { return old < x && k.weeks >= x; }); if (b && !party) party = { k: i, y: b / 52 };
    if (k.sick) { if (rnd(st) < 0.3) { k.sick = null; w(m, k.name + " slept it off, and feels better."); } } else if (st.opts.sick && k.weeks > 5 && st.day > 5 && rnd(st) < 0.06) { k.sick = { i: Math.floor(rnd(st) * SICK.length), doses: 0, seen: false }; w(m, k.name + " has " + SICK[k.sick.i][1] + ". The doctor should have a look."); }
    if (nextCheck(k) && !party) w(m, "It is time for " + nextCheck(k)[1] + " for " + k.name + ".");
    milestones(st, m, k);
  });
  st.pets.forEach(function (p) { p.days++; p.food = Math.min(p.food, 45); p.fun = clamp(p.fun - 10); if (PETS[p.type].grows && p.days >= 40) { p.type = PETS[p.type].grows; w(m, "Look at " + p.name + "! All grown up, and now a " + PETS[p.type].name + "."); } });
  if (st.day >= 30) badge(st, m, "day30");
  if (newDay(st, m) && !party) { to(st, "home"); return; }
  if (party) { st.cur = party.k; vo(st, m, "birthday"); snd(m, "birthday"); to(st, "party", { y: party.y, gifts: shuffle(st, TOYS.filter(function (t) { return cur(st).toys.indexOf(t.id) < 0; }).map(function (t) { return t.id; })).slice(0, 4) }); return; }
  to(st, "home");
}
PAGES.party = function (st, a) {
  var k = cur(st);
  if (!a.cake) return { title: "NAME's birthday", text: k.name + " is " + plural(a.y, "year") + " old today! Which cake?", choices: ["Chocolate", "Strawberry", "Banana", "Carrot", "Vanilla with sprinkles"].map(function (c) { return [c, function (m) { a.cake = c; snd(m, "blow", "applause"); kidSays(st, m, k, "kid_wow", "big_again"); w(m, k.name + " blows out " + plural(a.y, "candle") + ", with a little help."); up(k, { food: 20, fun: 40, love: 20, clean: -10 }); }]; }) };
  return { title: "A birthday present", text: a.gifts.length ? "Which present will " + k.name + " unwrap?" : "The party is over, and everyone is happy.", choices: (a.gifts.length ? a.gifts : [""]).map(function (g) { var t = byId(TOYS, g); return [t ? t.name : "Clean up", function (m) { if (t) { k.toys.push(g); snd(m, "gift", t.sound); w(m, t.name + "! " + k.name + " loves it."); } remember(st, k, plural(a.y, "year") + " old! There was " + lower(a.cake) + " cake" + (t ? ", and a present: " + lower(t.name) : "") + "."); badge(st, m, "birthday"); to(st, "home"); }]; }) };
};

// ---- The baby book, for the tab
function journal(st) {
  var out = [st.name + ", a single " + (st.parent === "mom" ? "mom" : "dad") + ". Day " + st.day + ". " + st.coins + " coins. " + st.badges.length + " of " + Object.keys(BADGES).length + " badges. " + plural(st.streak || 0, "day") + " in a row."];
  st.kids.forEach(function (k) {
    out.push(k.name + "\n" + upper(ageText(k.weeks)) + ", " + k.sex + ", from the " + k.from + ". " + upper(traitText(k)) + ", with " + lookText(k) + ". " + pounds(k).toFixed(1) + " pounds, " + inches(k).toFixed(1) + " inches.\nMilestones: " + (k.miles.length ? k.miles.map(function (x) { return MILESTONES.find(function (q) { return q[0] === x; })[4]; }).join("; ") : "none yet") + ".\nFavorite foods: " + (k.fav.filter(function (f) { return k.tried[f]; }).map(function (f) { return byId(FOODS, f).name; }).join(" and ") || "not found yet") + ".\n" + plural(k.clothes.length, "piece") + " of clothing, " + plural(k.toys.length, "toy") + ", " + plural(k.reports.length, "daily report") + ".\nMemories:\n" + k.mem.map(function (x) { return "Day " + x[0] + ": " + x[1]; }).join("\n"));
  });
  if (st.pets.length) out.push("Pets\n" + st.pets.map(function (p) { return p.name + ", " + p.kind + ", a " + PETS[p.type].name + ". Tricks: " + (TRICKS.filter(function (t) { return p.tricks[t[0]] >= 3; }).map(function (t) { return lower(T(t[1], cur(st) || { name: "your child" })); }).join(", ") || "none yet") + "."; }).join("\n"));
  out.push("Badges\n" + (st.badges.map(function (b) { return BADGES[b][0] + ": " + BADGES[b][1] + "."; }).join("\n") || "None yet."));
  out.push("Still to get\n" + Object.keys(BADGES).filter(function (b) { return st.badges.indexOf(b) < 0; }).map(function (b) { return BADGES[b][0] + ": " + BADGES[b][1] + "."; }).join("\n"));
  var S = st.stats; out.push("Counted\n" + [["feed", "meals"], ["change", "diapers and bathroom visits"], ["bath", "baths"], ["nap", "naps"], ["cuddle", "cuddles"], ["book", "books"], ["song", "songs"], ["toy", "times with a toy"], ["games", "little games"], ["out", "trips"], ["pet", "things with pets"], ["quests", "quests"]].map(function (x) { return (S[x[0]] || 0) + " " + x[1]; }).join(", ") + ".");
  return out.join("\n\n");
}
function familyLine(st) { return st.name + ", a single " + (st.parent === "mom" ? "mom" : "dad") + (st.kids.length ? " with " + listing(st.kids.map(function (k) { return k.name; })) : "") + ". Day " + st.day + "."; }

// ---- The picture, for players who can see it: a list of simple shapes. [kind, color, numbers, text or outline, align]
function sceneOps(st, W, H) {
  var o = [], r = function (c, x, y, w2, h2) { o.push(["rect", c, [x, y, w2, h2]]); }, e = function (c, x, y, a, b) { var p = [], i; for (i = 0; i < 28; i++) p.push(x + a * Math.cos(i * Math.PI / 14), y + b * Math.sin(i * Math.PI / 14)); o.push(["poly", c, p]); }, poly = function (c, p) { o.push(["poly", c, p]); }, tx = function (c, x, y, s, t, al) { o.push(["text", c, [x, y, s], t, al || "center"]); };
  var k = cur(st), sc = screenPlace(st), v = st.live, u = H / 100, wx = WEATHER[st.weather][0], dark = st.min >= 1200 && st.kids.length > 0;
  if (sc === "out") { r(dark ? "#24305c" : wx === "sunny" || wx === "hot" ? "#8fd0f5" : "#b9c8d6", 0, 0, W, H * 0.62); r(wx === "snowy" ? "#f4f8fb" : st.arg.p === "beach" ? "#ecd9a0" : "#7cb860", 0, H * 0.62, W, H * 0.38); if (!dark && (wx === "sunny" || wx === "hot")) e("#ffd43b", W * 0.88, u * 16, u * 9, u * 9); [0.1, 0.24, 0.8].forEach(function (x) { if (st.arg.p !== "beach") { r("#7a5230", W * x - u * 1.5, u * 42, u * 3, u * 24); e("#4c8f3f", W * x, u * 34, u * 11, u * 14); } }); if (st.arg.p === "beach") r("#3d9fd1", 0, H * 0.5, W, H * 0.13); }
  else {
    r(sc === "mall" ? "#f3e3ee" : sc === "clinic" ? "#dff1f0" : sc === "home" && k ? THEMES[k.theme][1] : "#f2ead8", 0, 0, W, H * 0.68); r(sc === "clinic" ? "#b9d3d1" : "#c79a68", 0, H * 0.68, W, H * 0.32); r("#ffffff", 0, H * 0.665, W, u * 2);
    r("#ffffff", W * 0.06, u * 9, u * 36, u * 32); r(dark ? "#1c2750" : wx === "sunny" || wx === "hot" ? "#8fd0f5" : "#b9c8d6", W * 0.06 + u * 2, u * 11, u * 32, u * 28); if (dark) e("#fff6cf", W * 0.06 + u * 25, u * 19, u * 4, u * 4); r("#ffffff", W * 0.06 + u * 17, u * 11, u * 2, u * 28);
    if (sc === "home" && k) { r("#a9713f", W * 0.74, u * 40, W * 0.22, u * 3); r("#a9713f", W * 0.74, u * 68, W * 0.22, u * 4); for (var i = 0; i < 9; i++) r("#a9713f", W * 0.74 + i * W * 0.22 / 8.3, u * 40, u * 1.5, u * 42); r("#ffffff", W * 0.75, u * 62, W * 0.2, u * 6); }
    if (sc === "mall") [0.7, 0.8, 0.9].forEach(function (x, n) { poly(["#e2475f", "#3f69a8", "#f4c430"][n], [W * x - u * 7, u * 24, W * x + u * 7, u * 24, W * x + u * 10, u * 50, W * x - u * 10, u * 50]); });
    if (sc === "clinic") { r("#ffffff", W * 0.78, u * 14, u * 24, u * 24); r("#d6323f", W * 0.78 + u * 10, u * 18, u * 4, u * 16); r("#d6323f", W * 0.78 + u * 4, u * 24, u * 16, u * 4); }
  }
  if (wx === "rainy" && sc === "out") for (var j = 0; j < 40; j++) r("#5d86ad", (j * 97) % W, (j * 53) % (H * 0.9), 2, u * 5);
  if (wx === "snowy" && sc === "out") for (var j2 = 0; j2 < 45; j2++) e("#ffffff", (j2 * 97) % W, (j2 * 53) % (H * 0.95), u * 1.1, u * 1.1);
  var child = function (c, x, y, z, asleep) {   // z: the size of the head
    var s = stageNo(c), skin = SKIN[c.skin][1], hair = HAIR[c.hair][1], body = c.wear.body && byId(CLOTHES, c.wear.body), coat = c.wear.coat && byId(CLOTHES, c.wear.coat), hat = c.wear.head && byId(CLOTHES, c.wear.head), feet = c.wear.feet && byId(CLOTHES, c.wear.feet), col = coat ? coat.color : body ? body.color : "#ffffff", long = s >= 5 ? 1.75 : s >= 4 ? 1.35 : 1.05, md = mood(c);
    if (hair && c.sex === "girl" && s >= 4) e(hair, x, y + z * 0.35, z * 1.12, z * 1.15);
    e(skin, x - z * 0.95, y + z * 1.5, z * 0.24, z * 0.5); e(skin, x + z * 0.95, y + z * 1.5, z * 0.24, z * 0.5);
    e(feet ? feet.color : skin, x - z * 0.42, y + z * (1.05 + long * 1.12), z * 0.33, z * 0.26); e(feet ? feet.color : skin, x + z * 0.42, y + z * (1.05 + long * 1.12), z * 0.33, z * 0.26);
    if (body && body.kind === "dress") poly(col, [x - z * 0.5, y + z * 0.8, x + z * 0.5, y + z * 0.8, x + z * 1.05, y + z * (0.95 + long), x - z * 1.05, y + z * (0.95 + long)]); else e(col, x, y + z * (0.85 + long * 0.55), z * 0.8, z * long * 0.68);
    e(skin, x - z * 0.98, y + z * 0.08, z * 0.18, z * 0.24); e(skin, x + z * 0.98, y + z * 0.08, z * 0.18, z * 0.24); e(skin, x, y, z, z * 0.95);
    if (hair) { e(hair, x, y - z * 0.72, z * 0.72, z * 0.34); if (c.hk === 2) [-0.6, -0.25, 0.25, 0.6].forEach(function (d) { e(hair, x + z * d, y - z * 0.78, z * 0.24, z * 0.24); }); }
    if (asleep) { r("#3b2a20", x - z * 0.52, y + z * 0.05, z * 0.32, z * 0.06); r("#3b2a20", x + z * 0.2, y + z * 0.05, z * 0.32, z * 0.06); } else [-0.36, 0.36].forEach(function (d) { e("#ffffff", x + z * d, y + z * 0.05, z * 0.19, z * 0.21); e(EYES[c.eyes][1], x + z * d, y + z * 0.06, z * 0.13, z * 0.15); e("#ffffff", x + z * d + z * 0.05, y, z * 0.045, z * 0.05); });
    e("#f29a96", x - z * 0.62, y + z * 0.36, z * 0.16, z * 0.1); e("#f29a96", x + z * 0.62, y + z * 0.36, z * 0.16, z * 0.1);
    if (md > 55) { e("#a63a3f", x, y + z * 0.45, z * 0.28, z * 0.17); e(skin, x, y + z * 0.36, z * 0.3, z * 0.13); } else if (md > 38) r("#a63a3f", x - z * 0.18, y + z * 0.47, z * 0.36, z * 0.06); else { e("#a63a3f", x, y + z * 0.52, z * 0.24, z * 0.2); e("#7cc3f2", x - z * 0.4, y + z * 0.38, z * 0.07, z * 0.13); }
    if (hat) { if (/bow|headband|crown/i.test(hat.name)) { poly(hat.color, [x - z * 0.4, y - z * 1.15, x, y - z * 0.9, x - z * 0.4, y - z * 0.65]); poly(hat.color, [x + z * 0.4, y - z * 1.15, x, y - z * 0.9, x + z * 0.4, y - z * 0.65]); } else { e(hat.color, x, y - z * 0.68, z * 0.92, z * 0.5); e(hat.color, x, y - z * 1.15, z * 0.17, z * 0.17); } }
  };
  var animal = function (p, x, y, z) {
    var dog = PETS[p.type].dog, c = /black|tuxedo/i.test(p.kind) ? "#2a2a2e" : /white|Persian|poodle/i.test(p.kind) ? "#f3efe8" : /gray|husky/i.test(p.kind) ? "#8e939b" : /orange|calico|corgi|golden|Labrador/i.test(p.kind) ? "#dd9345" : "#8a5a34";
    e(c, x, y + z * 1.3, z * 1.25, z * 0.8); [-0.7, 0.7].forEach(function (d) { e(c, x + z * d, y + z * 2, z * 0.24, z * 0.4); }); poly(c, [x + z * 1, y + z * 1.2, x + z * 1.9, y + z * 0.2, x + z * 1.3, y + z * 1.5]);
    if (dog) { e("#4b3322", x - z * 0.85, y + z * 0.1, z * 0.26, z * 0.6); e("#4b3322", x + z * 0.85, y + z * 0.1, z * 0.26, z * 0.6); } else { poly(c, [x - z * 0.8, y - z * 0.3, x - z * 0.7, y - z * 1.2, x - z * 0.15, y - z * 0.7]); poly(c, [x + z * 0.8, y - z * 0.3, x + z * 0.7, y - z * 1.2, x + z * 0.15, y - z * 0.7]); }
    e(c, x, y, z * 0.85, z * 0.8); [-0.3, 0.3].forEach(function (d) { e("#ffffff", x + z * d, y - z * 0.08, z * 0.17, z * 0.18); e("#1d1714", x + z * d, y - z * 0.06, z * 0.1, z * 0.12); }); e("#f6e7d5", x, y + z * 0.36, z * 0.4, z * 0.28); e("#2b1a14", x, y + z * 0.24, z * 0.15, z * 0.1); if (p.wear) r("#d02f3c", x - z * 0.6, y + z * 0.7, z * 1.2, z * 0.18); };
  // The children you are meeting come first; at other times it is your own family.
  if (gameScene(st, W, H, { r: r, e: e, tx: tx, poly: poly, child: child })) return o;
  if (st.page === "meet" && st.birth && st.birth.kids) child(st.birth.kids[Math.min(st.arg.i || 0, st.birth.kids.length - 1)], W * 0.5, u * 30, u * 18, false);
  else if (st.orph && /orphan|papers/.test(st.page)) (st.arg.i !== undefined && st.orph.list[st.arg.i] ? st.orph.list[st.arg.i].kids : st.orph.list.map(function (q) { return q.kids[0]; })).forEach(function (c, i, all) { child(c, W * (i + 1) / (all.length + 1), u * 35, u * (all.length > 2 ? 9 : 16), false); });
  else if (k && sc !== "none") {
    st.kids.filter(function (c) { return c !== k; }).slice(0, 4).forEach(function (c, i) { child(c, W * (0.16 + i * 0.085), u * 62, u * 7, false); });
    child(k, W * 0.52, u * 30, u * 18, st.page === "lullaby" || st.page === "bedtime" || (v && v.kind === "rock")); st.pets.slice(0, 2).forEach(function (p, i) { animal(p, W * (0.72 + i * 0.16), u * 68, u * 9); });
  }
  else { tx("#7b3f63", W / 2, u * 60, u * 13, "Angel Love"); [["#e2475f", 0.36], ["#f28ba0", 0.64]].forEach(function (q) { var x = W * q[1], y = u * 80, z = u * 7; e(q[0], x - z * 0.5, y, z * 0.55, z * 0.52); e(q[0], x + z * 0.5, y, z * 0.55, z * 0.52); poly(q[0], [x - z * 1, y + z * 0.18, x + z * 1, y + z * 0.18, x, y + z * 1.25]); }); }
  if (v) {   // the little game: an arrow, the words, and how far you are
    r("#13233a", 0, H - u * 13, W, u * 13); tx("#ffffff", u * 4, H - u * 4, u * 7, (v.i + 1 > v.all ? v.all : v.i + 1) + " of " + v.all, "left");
    if (v.phase === "cue") { var cue = LIVES[v.kind].cues[v.steps[v.i]], ax = cue[0] === "left" ? W * 0.14 : cue[0] === "right" ? W * 0.86 : W * 0.5, ay = cue[0] === "up" ? u * 14 : cue[0] === "down" ? u * 76 : u * 45, z = u * 13; if (cue[0] === "left") poly("#ffe600", [ax - z, ay, ax + z * 0.7, ay - z, ax + z * 0.7, ay + z]); else if (cue[0] === "right") poly("#ffe600", [ax + z, ay, ax - z * 0.7, ay - z, ax - z * 0.7, ay + z]); else if (cue[0] === "up") poly("#ffe600", [ax, ay - z, ax - z, ay + z * 0.6, ax + z, ay + z * 0.6]); else if (cue[0] === "down") poly("#ffe600", [ax, ay + z * 0.8, ax - z, ay - z * 0.6, ax + z, ay - z * 0.6]); else if (cue[0]) e("#ffe600", W * 0.86, u * 45, z, z); tx("#ffffff", W - u * 4, H - u * 4, u * 7, liveText(st, cue[2]), "right"); }
  }
  return o;
}
function screenPlace(st) { var p = st.page; if (p === "place" || (p === "live" && st.live && st.live.a.p)) { var x = PLACES[p === "place" ? st.arg.p : st.live.a.p]; return x.outside ? "out" : "in"; } if (/^s(hop|clothes|rack|toys|stock|room|theme|gear|pet)$/.test(p)) return "mall"; if (/^(doctor|check|meet|vet)$/.test(p)) return "clinic"; if (/^orphans?$/.test(p)) return "out"; if (/^(papers|form|ask|notyet)$/.test(p)) return "in"; return "home"; }
