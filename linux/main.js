// SPDX-License-Identifier: AGPL-3.0-or-later
// Angel Love for Linux: GTK 3, run with GJS.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game, voices and sounds are shared with the phone, Windows and web app (in ../www).
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
const { Gtk, Gdk, GLib, Gio, Atk } = imports.gi;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.AngelLove";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("ANGEL_LOVE_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const SILENT = !!GLib.getenv("ANGEL_LOVE_SILENT");   // tests: no speech, no sound
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const FILES = ["world.js", "gamedata.js", "lines.js", "family.js", "games.js", "cards.js", "saves.js"];
const NS = (0, eval)(FILES.map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ VERSION, APP_NAME, HELP_TEXT, LINES, STEPS, STAGES, makeRng, newState, fixState, view, enterGame, journal, familyLine, stageNo, liveTick, liveKey, gameKey, sceneOps, robotKey, robotChoice, sceneTap, ROOMGAMES, makeBackup, readBackup, gameLine, freeName, savedText, GUEST_NOTE })");
const NAME = NS.APP_NAME;

// ---- Settings and profiles ---------------------------------------------------------------
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), "angel-love"]);
const PROFILES = GLib.build_filenamev([CONFIG_DIR, "profiles.json"]);
const DEFAULTS = { speech: true, speakMenus: null, rate: 175, voices: true, sounds: true, effectsVolume: 80, crowdVolume: 40, large: false, contrast: false };
function loadStore() { try { const st = JSON.parse(readText(PROFILES)); st.users = st.users || {}; return st; } catch (e) { return { last: null, users: {} }; } }
function saveStore(st) { try { GLib.mkdir_with_parents(CONFIG_DIR, 0o700); GLib.file_set_contents(PROFILES, JSON.stringify(st, null, 1)); GLib.chmod(PROFILES, 0o600); return true; } catch (e) { return false; } }
function hashPin(pin, salt) { return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, salt + ":" + pin, -1); }
let readerCache = null;
function screenReaderRunning() {
  if (readerCache !== null) return readerCache;
  try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); readerCache = parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { readerCache = false; }
  return readerCache;
}
function fillSettings(s) {
  s = s || {};
  for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k];
  for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k];
  // With a screen reader, it reads the buttons itself; the host still reads every screen.
  if (s.speakMenus === null) s.speakMenus = !screenReaderRunning();
  return s;
}

// ---- Speech and sound ---------------------------------------------------------------------
class Speaker {
  constructor() { this.pipe = null; this.proc = null; if (SILENT) return; try { this.proc = Gio.Subprocess.new(["python3", GLib.build_filenamev([HERE, "speak_helper.py"])], Gio.SubprocessFlags.STDIN_PIPE); this.pipe = this.proc.get_stdin_pipe(); } catch (e) { this.proc = null; } }
  send(line) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(line + "\n"), null); } catch (e) { this.pipe = null; } }
  say(text, urgent, rate) { this.send("SAY " + Math.round(rate || 175) + " " + (urgent ? 1 : 0) + " 0 " + String(text).replace(/\s+/g, " ")); }
  stop() { this.send("STOP"); }
  close() { this.stop(); if (this.proc) this.proc.force_exit(); }
}
class Audio {
  constructor(settings) {
    this.settings = settings; this.playing = new Set(); this.talk = null; this.loop = null; this.busy = false;
    this.ok = Gst !== null && Gst.ElementFactory.find("playbin") !== null && !SILENT;
  }
  // The voices are uncompressed (.wav) when the app was installed on Linux; the packed .flac is the spare.
  file(id, folder) { const f = GLib.build_filenamev([WWW, folder || "sfx", id]); return folder === "voices" && GLib.file_test(f + ".wav", GLib.FileTest.EXISTS) ? f + ".wav" : f + ".flac"; }
  // Plays one file. done() runs when it is over. Returns a player, or null.
  start(file, volume, done) {
    if (!this.ok || !GLib.file_test(file, GLib.FileTest.EXISTS)) return null;
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return null;
    pb.set_property("uri", GLib.filename_to_uri(file, null)); pb.set_property("volume", Math.max(0, Math.min(1.5, volume)));
    const one = { pb: pb, bus: pb.get_bus(), over: false }; one.bus.add_signal_watch();
    one.bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { this.end(one); if (done) done(); } });
    this.playing.add(one); pb.set_state(Gst.State.PLAYING); return one;
  }
  end(one) { if (!one || one.over) return; one.over = true; one.pb.set_state(Gst.State.NULL); one.bus.remove_signal_watch(); this.playing.delete(one); }
  play(name, vol) { if (this.settings.sounds && this.playing.size < 20) return this.start(this.file(name), (vol === undefined ? 1 : vol) * this.settings.effectsVolume / 100); return null; }
  voice(id) { return this.start(this.file(id, "voices"), this.settings.effectsVolume / 80); }
  // Everything that is heard after a play, one after the other: recorded voices wait for each other, most sounds do not.
  say(talk, done) {
    this.hush();
    const run = this.talk = { list: talk.slice(), done: done, now: null }; this.duck(true);
    const step = () => {
      if (this.talk !== run) return;
      while (run.list.length) {
        const x = run.list.shift();
        if (x.v) { if (!this.settings.voices) continue; run.now = this.start(this.file(x.v, "voices"), this.settings.effectsVolume / 80, step); if (run.now) return; }
        else if (this.settings.sounds) { const f = this.start(this.file(x.s), this.settings.effectsVolume / 100 * 0.9, x.wait ? step : null); if (f && x.wait) { run.now = f; return; } }
      }
      this.talk = null; this.duck(false); if (run.done) run.done();
    };
    step();
  }
  hush() { const t = this.talk; this.talk = null; if (t) { this.end(t.now); this.duck(false); } return t; }
  // The sound of the place goes around and around, softer while somebody speaks.
  crowd(name) {
    if (!this.ok) return;
    if (!name || !this.settings.sounds || !this.settings.crowdVolume) name = "";
    if (this.loop && this.loop.name !== name) { this.loop.pb.set_state(Gst.State.NULL); this.loop.bus.remove_signal_watch(); this.loop = null; }
    if (!name) return;
    if (this.loop) { this.duck(!!this.talk); return; }
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return;
    pb.set_property("uri", GLib.filename_to_uri(this.file("amb_" + name), null));
    const loop = this.loop = { name: name, pb: pb, bus: pb.get_bus(), set: false }; loop.bus.add_signal_watch();
    const F = Gst.SeekFlags, again = flags => pb.seek(1, Gst.Format.TIME, flags | F.SEGMENT, Gst.SeekType.SET, 0, Gst.SeekType.NONE, -1);
    loop.bus.connect("message", (_b, msg) => {
      if (msg.type === Gst.MessageType.ASYNC_DONE && !loop.set) { loop.set = true; again(F.FLUSH); pb.set_state(Gst.State.PLAYING); }
      else if (msg.type === Gst.MessageType.SEGMENT_DONE) again(F.NONE); else if (msg.type === Gst.MessageType.EOS) again(F.FLUSH);
    });
    this.duck(!!this.talk); pb.set_state(Gst.State.PAUSED);
  }
  duck(low) { if (this.loop) this.loop.pb.set_property("volume", this.settings.crowdVolume / 50 * (low ? 0.45 : 1)); }
  stopAll() { this.hush(); this.crowd(""); for (const one of [...this.playing]) this.end(one); }
}

// ---- The window --------------------------------------------------------------------------------
const TABS = [["story", "_Play"], ["journal", "Baby _Book"], ["account", "Sign _In and Save"], ["settings", "Setti_ngs"], ["about", "_About"]];
class Win {
  constructor(app) {
    this.store = loadStore(); this.user = null; this.signedIn = false; this.timers = [];
    this.settings = fillSettings({}); this.guestGame = null;
    this.speaker = new Speaker(); this.audio = new Audio(this.settings);
    this.rng = NS.makeRng((Date.now() ^ 0x5eed) >>> 0);
    this.win = new Gtk.ApplicationWindow({ application: app, title: NAME, default_width: 960, default_height: 760 });
    this.css = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    this.stack = new Gtk.Stack({ vexpand: true });
    this.status = new Gtk.Label({ label: "", wrap: true, xalign: 0, margin: 8, selectable: true });
    this.status.get_style_context().add_class("status");
    outer.pack_start(this.stack, true, true, 0); outer.pack_start(this.status, false, false, 0);
    this.win.add(outer);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("set-focus", (_w, widget) => this.onFocus(widget));
    this.win.connect("delete-event", () => { this.quit(); return false; });
    this.applyStyle();
    // The game also saves every 30 seconds, in the middle of a play too.
    this.saveTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 30, () => { if (this.user && this.pageId === "game" && this.st) this.setStory(this.st); return GLib.SOURCE_CONTINUE; });
    if (this.store.stay && this.store.users[this.store.last]) this.useProfile(this.store.last); else this.signInPage(true);
    this.win.show_all();
  }
  // ---- helpers
  // spoken: what the host says, when it differs from what is shown (the Spelling Bee word). It is spoken even if the voice is off.
  say(text, urgent, spoken) { if (!text) return; this.lastText = spoken || text; this.status.set_text(text); if (spoken) this.speaker.say(spoken, urgent, this.settings.rate); else if (this.settings.speech) this.speaker.say(text, urgent, this.settings.rate); }
  name(widget, name, desc) {
    const acc = widget.get_accessible();
    if (acc) { if (name) Atk.Object.prototype.set_name.call(acc, name); if (desc) Atk.Object.prototype.set_description.call(acc, desc); }
    if (desc) widget.set_tooltip_text(desc);
    return widget;
  }
  button(label, fn, desc, spoken) {
    const b = Gtk.Button.new_with_mnemonic(label);
    b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); });
    this.name(b, spoken || label.replace(/_/g, ""), desc);
    const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); }
    return b;
  }
  // A plain button whose label has no mnemonic (for text that may hold underscores).
  plain(label, fn, desc) { const b = new Gtk.Button({ label: label }); b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); }); this.name(b, label, desc); const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); } return b; }
  label(text, cls) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: false }); if (cls) l.get_style_context().add_class(cls); return l; }
  reading(text, name) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: true, can_focus: true }); l.get_style_context().add_class("reading"); if (name) this.name(l, name); return l; }
  entry(labelText, secret) {
    const box = new Gtk.Box({ spacing: 8 }), e = new Gtk.Entry({ visibility: !secret }), l = Gtk.Label.new_with_mnemonic(labelText);
    l.set_mnemonic_widget(e); this.name(e, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(e, true, true, 0); return [box, e];
  }
  navBar(current) {
    const bar = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 6, min_children_per_line: 2 });
    TABS.forEach(([id, label], i) => {
      const b = this.button(label + (id === current ? " (open)" : ""), () => this.openTab(id), "Control+" + (i + 1), label.replace(/_/g, "") + " tab" + (id === current ? ", open" : ""));
      if (id === current) b.get_style_context().add_class("current");
      bar.add(b);
    });
    return bar;
  }
  clearTimers() { for (const t of this.timers) GLib.source_remove(t); this.timers = []; }
  later(ms, fn) { const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { this.timers = this.timers.filter(t => t !== id); fn(); return false; }); this.timers.push(id); }
  page(id, title, widgets, focus, back, tab) {
    this.clearTimers(); this.stopLive(); this.audio.hush(); this.keyFn = null; if (id !== "game") this.audio.crowd("");
    const old = this.stack.get_child_by_name(id); if (old) this.stack.remove(old);
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin: 18 });
    if (tab !== null && this.signedIn) box.pack_start(this.navBar(tab || ""), false, false, 0);
    const h = this.label(title, "title"); box.pack_start(h, false, false, 0);
    for (const w of widgets) if (w) box.pack_start(w, false, false, 0);
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER }); scroll.add(box);
    this.stack.add_named(scroll, id); scroll.show_all(); this.stack.set_visible_child_name(id);
    this.pageId = id; this.backFn = back || null; this.win.set_title(title + " - " + NAME);
    if (focus) { this.quiet = true; focus.grab_focus(); this.quiet = false; }
  }
  onFocus(widget) {
    if (!widget || this.quiet || !this.settings.speech || !this.settings.speakMenus) return;
    const acc = widget.get_accessible(); let text = acc ? Atk.Object.prototype.get_name.call(acc) || "" : "";
    if (widget instanceof Gtk.CheckButton) text += widget.get_active() ? ", on" : ", off";
    if (widget instanceof Gtk.Scale) text += ", " + Math.round(widget.get_value());
    if (widget instanceof Gtk.Label && widget.get_selectable()) text = widget.get_text().slice(0, 300);
    const desc = acc ? Atk.Object.prototype.get_description.call(acc) : ""; if (desc && !(widget instanceof Gtk.Label)) text += ". " + desc;
    if (text) { this.audio.play("click", 0.3); this.speaker.say(text, true, this.settings.rate); }
  }
  applyStyle() {
    const size = this.settings.large ? 24 : 17;
    const colors = this.settings.contrast
      ? "window, scrolledwindow, viewport, box, label, flowbox, flowboxchild { background: #000; color: #fff; } button { background: #000; color: #ff0; border: 3px solid #ff0; } button:focus { background: #ff0; color: #000; } button label { background: transparent; color: inherit; } .current { border-width: 6px; }"
      : "window, viewport { background: #fdf3f6; color: #13233a; } button { background: #ffffff; color: #13233a; border: 2px solid #7b3f63; border-radius: 12px; } button:focus { background: #f9dce7; outline: 4px solid #1c71d8; } .current { background: #f2c14e; font-weight: bold; } .status { background: #f7e3ea; } .reading { background: #ffffff; padding: 12px; } .title { color: #7b3f63; }";
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } .big { font-size: ${size + 4}px; font-weight: bold; } .pad { font-size: ${size + 6}px; font-weight: bold; min-height: 76px; } button { padding: 8px; } ${colors}`);
  }
  persist() { return saveStore(this.store); }
  storyOf() { const u = this.user ? this.store.users[this.user] : null; if (!u) return this.guestGame; u.game = NS.fixState(u.game); return u.game; }
  setStory(s) { const u = this.user ? this.store.users[this.user] : null; if (!u) { this.guestGame = s; return; } const was = u.savedAt; u.game = s; u.savedAt = Date.now(); if (this.persist()) { this.saveBroke = false; return; } u.savedAt = was; if (!this.saveBroke) { this.saveBroke = true; this.say("Your game could not be saved. Is the disk full?", false); } }
  openTab(id) {
    if (!this.signedIn) return;
    ({ story: () => this.storyPage(), journal: () => this.journalPage(), account: () => this.accountPage(), settings: () => this.settingsPage(), about: () => this.helpPage(() => this.storyPage()) })[id]();
  }
  // ---- sign in
  signInPage(first) {
    this.signedIn = false; this.user = null; if (!first && this.store.stay) { this.store.stay = false; this.persist(); }
    const names = Object.keys(this.store.users).sort((a, b) => (b === this.store.last) - (a === this.store.last) || a.localeCompare(b));
    const people = names.map(n => this.plain(n, () => this.signIn(n), (this.store.users[n].salt ? "Has a password. " : "") + (this.store.users[n].game && this.store.users[n].game.name ? NS.familyLine(this.store.users[n].game) : "No family yet")));
    const fresh = this.button("_New profile", () => this.newProfilePage(), "Make a profile so your game is saved");
    this.page("signin", "Welcome to " + NAME, [this.label(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
      ...people, fresh, this.button("_Bring back a saved game", () => this.bringBackPage(), "With a backup from this or another device"), this.button("Play as a _guest", () => this.useProfile(null), "Nothing is saved"), this.button("_Help", () => this.helpPage(() => this.signInPage())), this.button("_Quit", () => this.quit())], people[0] || fresh, null, null);
    this.audio.play("hello");
    this.say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, bring back a saved game, or play as a guest. Press F1 for help.", false);
  }
  signIn(name) {
    const u = this.store.users[name]; if (!u.salt) { this.useProfile(name); return; }
    const [box, e] = this.entry("_Password:", true);
    const ok = this.button("_Sign in", () => { if (hashPin(e.get_text(), u.salt) === u.hash) this.useProfile(name); else { this.audio.play("wrong"); this.say("That password is not right. Try again.", true); e.set_text(""); e.grab_focus(); } });
    e.connect("activate", () => ok.clicked());
    this.page("password", "Password for " + name, [box, ok, this.button("_Back", () => this.signInPage())], e, () => this.signInPage(), null);
    this.say("Type the password for " + name + ", then press Enter.", true);
  }
  newProfilePage(keepGuest, made) {
    const [nb, name] = this.entry("_Name:", false), [pb, pin] = this.entry("_Password (you can leave it empty):", true), [pb2, pin2] = this.entry("_Type the password again:", true);
    const back = () => (made ? this.storyPage() : this.signedIn ? this.accountPage() : this.signInPage());
    const make = this.button("_Make my profile", () => {
      const n = name.get_text().trim(); let err = "";
      if (!n) err = "Type your name first."; else if (n.length > 30) err = "Use a shorter name, 30 letters or fewer.";
      else if (Object.keys(this.store.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + ".";
      else if (pin.get_text() !== pin2.get_text()) err = "The two passwords are not the same.";
      if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const salt = pin.get_text() ? GLib.uuid_string_random() : "";
      this.store.users[n] = { salt: salt, hash: salt ? hashPin(pin.get_text(), salt) : "", settings: fillSettings({}), game: keepGuest && !this.user ? this.guestGame : null };
      if (!saveStore(this.store)) this.say("Your profile could not be saved to disk.", true);
      if (made) { this.audio.play("hello"); made(n); return; }
      this.useProfile(n, true);
    });
    name.connect("activate", () => pin.grab_focus());
    this.page("newprofile", "New profile", [nb, pb, pb2, make, this.button("_Back", back)], name, back, null);
    this.say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
  }
  useProfile(name, fresh) {
    this.user = name; this.signedIn = true;
    if (name) { const u = this.store.users[name]; u.settings = fillSettings(u.settings); u.game = NS.fixState(u.game); this.settings = u.settings; if (!u.game && this.guestGame && this.guestGame.name) { u.game = this.guestGame; u.savedAt = Date.now(); } this.guestGame = null; this.store.last = name; saveStore(this.store); }
    else { this.settings = fillSettings({}); this.guestGame = null; }
    this.audio.settings = this.settings; this.applyStyle();
    this.storyPage(name ? (fresh ? "Welcome, " + name + "!" : "Welcome back, " + name + "!") : "Hi, guest! Your game will not be saved. Choose Sign In and Save to make a profile.");
  }
  // ---- the game
  storyPage(greet) {
    const g = this.storyOf();
    if (!g || !g.name) { this.beginNew(greet); return; }
    const info = NS.familyLine(g), cont = this.plain("1. Go on with your family", () => this.play(g)), fresh = this.plain("2. Start over with a new family", () => this.confirmNew());
    this.page("story", NAME, [this.label(info), cont, fresh, this.button("_Open the baby book", () => this.journalPage())], cont, null, "story");
    this.keyFn = k => { if (k === "1") { cont.clicked(); return true; } if (k === "2") { fresh.clicked(); return true; } return false; };
    this.say((greet ? greet + " " : "") + info + " Press 1 to go on, or 2 to start over.", true);
  }
  beginNew(greet) { const g = NS.newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0); this.setStory(g); this.play(g, greet); }
  confirmNew() {
    const g = this.storyOf(), no = this.button("_No, keep " + g.name, () => this.storyPage());
    this.page("new", "Start over?", [this.label("This replaces " + g.name + "'s family, with the children, the pets, the baby book and the badges. It cannot be undone."), no, this.button("_Yes, start over", () => this.beginNew())], no, () => this.storyPage(), "story");
    this.say("Start over? This replaces " + g.name + "'s family. Choose No or Yes.", true);
  }
  play(g, greet) { this.st = g; const scr = NS.enterGame(g); this.setStory(g); this.showScreen(scr, greet); }
  // Every choice changes the game, and the game is saved right away.
  act(fn) {
    let next;
    try { next = fn(); } catch (e) { logError(e); this.say("Something went wrong: " + e.message, true); return; }
    this.setStory(this.st); this.showScreen(next);
  }
  // The voices speak first. Then the focus moves and the screen is read, so nobody talks over anybody.
  // A number key or a button goes on at once; Enter or Space skips the voices.
  showScreen(scr, greet) {
    if (!greet && !this.user && this.st.page === "bedtime") greet = NS.GUEST_NOTE;
    this.shown = scr;
    const kids = []; let focus = null, bs = [];
    if (scr.picture) kids.push(this.fieldPicture());
    if (scr.live) { kids.push(this.pad(scr)); }
    kids.push(this.reading(scr.text, "Text"));
    if (scr.input) {
      const [box, e] = this.entry(scr.input.label + ":", false);
      e.set_max_length(24);
      const send = () => { if (!e.get_text().trim()) { this.audio.play("wrong"); this.say("Type something first.", true); e.grab_focus(); return; } const v = e.get_text(); this.act(() => scr.input.go(v)); };
      e.connect("activate", send);
      kids.push(box, this.button("_Enter", send));
      focus = e;
    }
    if (scr.choices.length) {
      bs = scr.choices.map((c, i) => this.plain((c.key ? "" : i < 9 ? (i + 1) + ". " : "0. ") + c.label, () => this.act(() => c.go())));
      kids.push(...bs, this.button("_Hear it again", () => this.repeat(), "Key R"));
      if (scr.info) kids.push(this.button("How is _everybody?", () => this.ask("b"), "Key B"), this.button("_Goals and quest", () => this.ask("g"), "Key G"), this.button("_Money and supplies", () => this.ask("m"), "Key M"), this.button("_Time and weather", () => this.ask("t"), "Key T"));
    }
    if (scr.back) kids.push(this.button(scr.live ? "_Stop this game" : "Bac_k", () => this.act(scr.back), "Escape"));
    this.page("game", scr.title, kids, null, scr.back ? () => this.act(scr.back) : () => this.storyPage(), scr.live ? null : "story");
    this.audio.crowd(scr.amb);
    const MAP = { Left: "left", Right: "right", Up: "up", Down: "down", a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down", space: "kick", Return: "kick" };
    this.keyFn = k => {
      const low = k.toLowerCase();
      if (this.audio.talk && this.resting && (k === "Return" || k === "KP_Enter" || k === "space")) { this.skip(); return true; }
      if (scr.live) { if (low === "r") { this.repeat(); return true; } if (MAP[k]) { this.liveDo(MAP[k]); return true; } return false; }
      const n = k === "0" ? 10 : parseInt(k, 10);
      const c = n >= 1 && n <= 10 ? scr.choices.filter(x => !x.key)[n - 1] : scr.choices.find(x => x.key === low);
      if (c) { this.audio.play("click", 0.5); this.act(() => c.go()); return true; }
      if (low === "r") { this.repeat(); return true; }
      if (/^[bgmt]$/.test(low)) return this.ask(low);
      return false;
    };
    const first = this.firstOne = focus || (scr.live ? this.padFirst : bs[scr.focus] || bs[0]);
    const voiced = scr.talk.some(x => x.v) && this.settings.voices && this.audio.ok, words = ((voiced || scr.live ? scr.prompt : scr.text) + (scr.tail ? " " + scr.tail : "")).trim();
    this.speaker.stop(); this.status.set_text(voiced ? "" : words);
    const began = Date.now();
    const rest = () => {
      this.resting = null;
      // Listening to the tutorial: the next step comes by itself, but not when the voices could not be played.
      if (scr.auto && voiced && Date.now() - began > 2500) { this.act(scr.auto); return; }
      if (first) { this.quiet = true; first.grab_focus(); this.quiet = false; }
      if (scr.badge) this.audio.play("badge");
      this.say((greet ? greet + " " : "") + words, true); this.lastText = scr.text; if (scr.tutor && scr.text.length > 120) this.status.set_text("");   // the words are on the page already
      if (scr.live) this.startLive(this.settings.speech && words ? Math.min(12, words.length / 14) : 0);
    };
    if (scr.live && !this.settings.speech) this.status.set_text(scr.prompt || scr.text);
    this.resting = rest; this.audio.say(scr.talk, rest);
  }
  skip() { const t = this.audio.hush(); if (t && t.done) t.done(); }
  repeat() { const scr = this.shown, rest = this.resting; if (scr.talk.some(x => x.v) && this.settings.voices && this.audio.ok) { this.speaker.stop(); this.audio.say(scr.talk.filter(x => x.v), rest || (() => this.say((scr.prompt + " " + scr.tail).trim(), true))); } else this.say((scr.text + " " + scr.tail).trim(), true); }
  // B, G, M and T: how is everybody, goals, money and time.
  ask(k) {
    const r = NS.gameKey(this.st, k); if (!r) return false;
    this.speaker.stop(); this.status.set_text(r.text); this.lastText = r.text;
    this.audio.hush(); if (this.resting) { this.resting = null; if (this.firstOne) { this.quiet = true; this.firstOne.grab_focus(); this.quiet = false; } } this.say(r.text, true);
    return true;
  }
  // ---- the picture, for players who can see it. In a little game you can swipe on it, or click it.
  fieldPicture() {
    const a = new Gtk.DrawingArea({ height_request: 250 }); this.canvas = a; this.name(a, "Picture of your family");
    a.connect("draw", (_w, cr) => {
      for (const [kind, c, n, x, al] of NS.sceneOps(this.st, a.get_allocated_width(), a.get_allocated_height())) {
        const v = i => parseInt(c.slice(i, i + 2), 16) / 255; cr.setSourceRGB(v(1), v(3), v(5));
        if (kind === "rect") { cr.rectangle(n[0], n[1], n[2], n[3]); cr.fill(); }
        else if (kind === "circle") { cr.arc(n[0], n[1], n[2], 0, 2 * Math.PI); cr.fillPreserve(); const e = i => parseInt(x.slice(i, i + 2), 16) / 255; cr.setSourceRGB(e(1), e(3), e(5)); cr.setLineWidth(2); cr.stroke(); }
        else if (kind === "poly") { for (let i = 0; i < n.length; i += 2) if (i) cr.lineTo(n[i], n[i + 1]); else cr.moveTo(n[i], n[i + 1]); cr.closePath(); cr.fill(); }
        else { cr.selectFontFace("Sans", 0, 1); cr.setFontSize(n[2]); const w = cr.textExtents(x).width; cr.moveTo(al === "left" ? n[0] : al === "right" ? n[0] - w : n[0] - w / 2, n[1]); cr.showText(x); }
      }
      cr.$dispose(); return false;
    });
    a.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.BUTTON_RELEASE_MASK);
    let x0 = 0, y0 = 0;
    a.connect("button-press-event", (_w, ev) => { [, x0, y0] = ev.get_coords(); return true; });
    a.connect("button-release-event", (_w, ev) => { const [, x, y] = ev.get_coords(), dx = x - x0, dy = y - y0, c = Math.abs(dx) < 25 && Math.abs(dy) < 25 && !this.shown.live ? this.shown.choices[NS.sceneTap(this.st, x / a.get_allocated_width(), y / a.get_allocated_height())] : null; if (c) this.act(() => c.go()); else if (this.audio.talk && this.resting) this.skip(); else if (this.shown.live) this.liveDo(Math.abs(dx) < 25 && Math.abs(dy) < 25 ? "kick" : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down"); return true; });
    return a;
  }
  pad(scr) {
    const big = (label, k, name) => { const b = new Gtk.Button({ label: label }); b.connect("clicked", () => this.liveDo(k)); this.name(b, name); b.get_style_context().add_class("pad"); b.set_hexpand(true); return b; };
    const grid = new Gtk.Grid({ column_spacing: 8, row_spacing: 8, column_homogeneous: true });
    const at = { up: [1, 0], left: [0, 1], right: [2, 1], down: [1, 1] }; this.padFirst = null;
    for (const [k, label] of scr.pad) { const b = big(label, k, label.replace(":", ",")); if (scr.pad.length === 1) grid.attach(b, 0, 0, 1, 1); else grid.attach(b, at[k][0], at[k][1], 1, 1); if (!this.padFirst) this.padFirst = b; }
    return grid;
  }
  // ---- a little game in real time. liveTick runs twenty times a second, but only when nobody is talking.
  stopLive() { if (this.liveTimer) { GLib.source_remove(this.liveTimer); this.liveTimer = 0; } }
  startLive(wait) {
    if (this.liveTimer || this.noLiveTimer) return;
    let last = GLib.get_monotonic_time(), hold = wait || 0;
    this.liveTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 50, () => {
      const now = GLib.get_monotonic_time(), dt = Math.min(0.2, (now - last) / 1e6); last = now;
      if (hold > 0) { hold -= dt; return GLib.SOURCE_CONTINUE; }
      try { this.liveOut(NS.liveTick(this.st, dt)); } catch (e) { logError(e); }
      return this.liveTimer ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
    });
  }
  liveDo(k) { if (this.shown.live && !(this.audio.talk && this.resting)) this.liveOut(NS.liveKey(this.st, k)); }
  liveOut(out) {
    for (const m of out.msgs) {
      if (m.sound) this.audio.play(m.sound, m.vol);
      if (m.text && (!m.shown || !this.settings.sounds) && this.settings.speech) this.speaker.say(m.text, true, Math.max(230, this.settings.rate));
    }
    if (this.canvas && !out.finished) this.canvas.queue_draw();
    if (out.finished) { this.stopLive(); this.setStory(this.st); this.showScreen(out.screen); }
  }
  journalPage() {
    const g = this.storyOf(), text = g && g.name ? NS.journal(g) : "No family yet. Start the game first.";
    const body = this.reading(text, "Baby Book");
    this.page("journal", "Baby Book", [body, this.button("_Back to the game", () => this.storyPage())], body, () => this.storyPage(), "journal");
    this.say("Baby Book. " + (g && g.name ? NS.familyLine(g) + " " : "") + "The book has focus.", true);
  }
  // ---- account, settings, help
  accountPage(at) {
    const items = [];
    let text;
    if (this.user) {
      const g = this.storyOf();
      text = "You are signed in as " + this.user + ". Your game saves by itself after every choice." + NS.savedText(this.store.users[this.user].savedAt) + (g && g.name ? " " + NS.familyLine(g) : "");
      items.push(this.label(text), this.button("_Save my game now", () => { const u = this.store.users[this.user], was = u.savedAt; u.savedAt = Date.now(); const okSaved = saveStore(this.store); if (!okSaved) u.savedAt = was; this.audio.play(okSaved ? "badge" : "wrong"); if (okSaved) this.accountPage(1); this.say(okSaved ? "Saved! Your game is safe." : "Could not save. Is the disk full?", true); }),
        this.button("S_tay signed in: " + (this.store.stay ? "Yes" : "No"), () => { this.store.stay = !this.store.stay; this.persist(); this.accountPage(2); this.say(this.store.stay ? "Yes. The game opens with " + this.user + " signed in. Anyone who uses this computer can play your game." : "No. The game asks who is playing when it opens.", true); }),
        this.button("Make a _backup of my game", () => this.backupPage()), this.button("Bring back a saved _game", () => this.bringBackPage()),
        this.button("_Change my password", () => this.passwordPage()), this.button("S_witch profile", () => this.signInPage()), this.button("Make a _new profile", () => this.newProfilePage()));
    } else {
      text = "You are a guest, so your game is not saved yet. Make a profile to keep it.";
      items.push(this.label(text), this.button("_Make a profile and keep my game", () => this.newProfilePage(true)), this.button("Bring back a saved _game", () => this.bringBackPage()), this.button("Sign _in as someone else", () => this.signInPage()));
    }
    items.push(this.label("Your game is kept on this computer, in your own folder: " + PROFILES + ". Nothing is sent anywhere. To play on another device, make a backup."));
    this.page("account", "Sign In and Save", items, items[at || 1], () => this.storyPage(), "account");
    if (!at) this.say("Sign In and Save. " + text, true);
  }
  // A backup code holds the whole game. Copy it, or save it as a file.
  clipboard() { return Gtk.Clipboard.get_default(Gdk.Display.get_default()); }
  backupPage() {
    const g = this.storyOf(); if (!g || !g.name) { this.audio.play("wrong"); this.say("There is no game to back up yet. Play first.", true); return; }
    const code = NS.makeBackup(this.user, g), copy = this.button("_Copy the code", () => { const c = this.clipboard(); c.set_text(code, -1); c.store(); this.audio.play("badge"); this.say("Copied! Now paste it into a note, or an e-mail to yourself.", true); });
    const file = this.button("Save it as a _file", () => {
      const dir = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOCUMENTS) || GLib.get_home_dir(), base = "Angel Love backup " + this.user.replace(/[^\p{L}\p{N} _-]/gu, "") + " " + GLib.DateTime.new_now_local().format("%Y-%m-%d"); let path, n = 1;
      do { path = GLib.build_filenamev([dir, base + (n > 1 ? " " + n : "") + ".txt"]); n++; } while (GLib.file_test(path, GLib.FileTest.EXISTS));   // never over an older backup
      let good = false; try { GLib.mkdir_with_parents(dir, 0o755); good = GLib.file_set_contents(path, code + "\n"); } catch (e) { logError(e); }
      this.audio.play(good ? "badge" : "wrong"); this.say(good ? "Saved! The file is in the folder " + GLib.path_get_basename(dir) + ". Its name is " + GLib.path_get_basename(path).replace(/\.txt$/, "") + "." : "The file could not be saved.", true);
    });
    this.page("backup", "Backup", [this.label("This backup is for " + NS.gameLine(g) + " It has your whole game in it, but not your password. Keep it somewhere safe. If you play more, make a new backup."), copy, file, this.button("_Back", () => this.accountPage())], copy, () => this.accountPage(), "account");
    this.say("Backup of " + NS.gameLine(g) + " Copy the code, or save it as a file.", true);
  }
  bringBackPage() {
    const back = () => (this.signedIn ? this.accountPage() : this.signInPage()), [box, e] = this.entry("Backup _code:", false);
    const use = text => { const b = NS.readBackup(text); if (b.error) { this.audio.play("wrong"); this.say(b.error, true); return; } this.restore(b); };
    const paste = this.button("_Paste the code I copied", () => this.clipboard().request_text((_c, text) => { if (this.pageId === "bringback") use(text || ""); }));
    const file = this.button("Choose a backup _file", () => {
      const d = new Gtk.FileChooserDialog({ title: "Choose your backup file", action: Gtk.FileChooserAction.OPEN, transient_for: this.win, modal: true }); d.add_button("Cancel", Gtk.ResponseType.CANCEL); d.add_button("Open", Gtk.ResponseType.OK); d.set_default_response(Gtk.ResponseType.OK);
      const f = new Gtk.FileFilter(); f.set_name("Backup files"); f.add_pattern("*.txt"); d.add_filter(f); const docs = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOCUMENTS); if (docs) d.set_current_folder(docs);
      const path = d.run() === Gtk.ResponseType.OK ? d.get_filename() : null; d.destroy(); if (path) this.useFile(path, use);
    });
    e.connect("activate", () => use(e.get_text()));
    this.page("bringback", "Bring back a saved game", [this.label("Copy your backup code first, and then press the first button. Or choose the backup file. You can also type or paste the code in the box, and press Enter."), paste, file, box, this.button("_Back", back)], paste, back, this.signedIn ? "account" : null);
    this.say("Bring back a saved game. Copy your backup code first, and then press Paste the code I copied. Or choose a backup file.", true);
  }
  useFile(path, use) { let text = ""; try { if (Gio.File.new_for_path(path).query_info("standard::size", 0, null).get_size() < 500000) text = readText(path); } catch (e) { logError(e); } use(text || "empty"); }
  restore(b) {
    const old = this.signedIn ? this.storyOf() : null, put = () => {
      if (!this.signedIn) { const n = NS.freeName(b.name, this.store.users); this.store.users[n] = { salt: "", hash: "", settings: fillSettings({}), game: b.game, savedAt: Date.now() }; this.useProfile(n, true); this.say("Your game is back! " + NS.gameLine(b.game) + " Your profile here is " + n + ". It has no password yet. Press 1 to play.", true); return; }
      this.setStory(b.game); this.audio.play("badge"); this.storyPage("Your game is back!");
    };
    if (!old || !old.name) { put(); return; }
    const no = this.button("_No, keep the game I have now", () => this.accountPage());
    this.page("replace", "Replace your game?", [this.label("The game you have now: " + NS.gameLine(old)), this.label("The game in the backup: " + NS.gameLine(b.game)), this.label("The backup takes the place of the game you have now. It cannot be undone."), no, this.button("_Yes, use the backup", put)], no, () => this.accountPage(), "account");
    this.say("Replace your game? Now you have " + NS.gameLine(old) + " The backup has " + NS.gameLine(b.game) + " Choose No or Yes.", true);
  }
  passwordPage() {
    const u = this.store.users[this.user];
    const [ob, old] = this.entry("_Old password:", true), [pb, pin] = this.entry("_New password (empty for none):", true), [pb2, pin2] = this.entry("_Type the new password again:", true);
    const ok = this.button("_Change password", () => {
      if (u.salt && hashPin(old.get_text(), u.salt) !== u.hash) { this.audio.play("wrong"); this.say("The old password is not right.", true); return; }
      if (pin.get_text() !== pin2.get_text()) { this.audio.play("wrong"); this.say("The two new passwords are not the same.", true); return; }
      u.salt = pin.get_text() ? GLib.uuid_string_random() : ""; u.hash = u.salt ? hashPin(pin.get_text(), u.salt) : "";
      saveStore(this.store); this.accountPage(); this.say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
    });
    this.page("password2", "Change my password", (u.salt ? [ob] : []).concat([pb, pb2, ok, this.button("_Back", () => this.accountPage())]), u.salt ? old : pin, () => this.accountPage(), "account");
    this.say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
  }
  settingsPage() {
    const st = this.settings;
    const check = (label, key, after) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!st[key]); this.name(c, label.replace(/_/g, "")); c.connect("toggled", () => { st[key] = c.get_active(); this.persist(); if (after) after(); this.audio.play("click"); }); return c; };
    const scale = (label, key, lo, hi, step) => { const box = new Gtk.Box({ spacing: 8 }), sc = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, lo, hi, step); sc.set_value(st[key]); sc.set_hexpand(true);
      const l = Gtk.Label.new_with_mnemonic(label); l.set_mnemonic_widget(sc); this.name(sc, label.replace(/_/g, "").replace(/:$/, ""));
      sc.connect("value-changed", () => { st[key] = Math.round(sc.get_value()); this.persist(); }); box.pack_start(l, false, false, 0); box.pack_start(sc, true, true, 0); return box; };
    const first = check("_Reading voice (reads the menus and screens)", "speech");
    this.page("settings", "Settings", [first, check("Read _buttons aloud as I move", "speakMenus"), scale("Voice _speed:", "rate", 90, 320, 5),
      check("_Recorded voices (you, your child, Grandma and everybody else)", "voices"), check("Sound e_ffects", "sounds"), scale("Volume of voices and sounds:", "effectsVolume", 0, 100, 5), scale("Volume of the background (home, park, shops):", "crowdVolume", 0, 100, 5),
      check("_Large text", "large", () => this.applyStyle()), check("High c_ontrast", "contrast", () => this.applyStyle()),
      this.label(this.user ? "Settings are saved for " + this.user + "." : "You are a guest: settings are not saved."), this.button("He_lp", () => this.helpPage(() => this.settingsPage()))], first, () => this.storyPage(), "settings");
    this.say("Settings. Voices, sounds and looks.", true);
  }
  helpPage(back) {
    const text = NS.HELP_TEXT;
    const l = this.reading(text, "Help"), b = this.button("_Back", back);
    this.page("help", "About and Help", [l, b], l, back, this.signedIn ? "about" : null);
    this.say("About and Help. The help text has focus. Press Escape to go back.", true);
  }
  onKeyName(name) { if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; } return this.keyFn ? this.keyFn(name) : false; }
  onKey(ev) {
    const name = Gdk.keyval_name(ev.get_keyval()[1]) || "", st = this.settings, mods = ev.get_state()[1], ctrl = mods & Gdk.ModifierType.CONTROL_MASK;
    if (name === "F1") { if (this.pageId !== "help") this.helpPage(this.signedIn ? () => this.storyPage() : () => this.signInPage()); return true; }
    if (name === "F2") { st.speech = !st.speech; this.persist(); if (!st.speech) this.speaker.stop(); this.speaker.say(st.speech ? "Voice on." : "Voice off.", true, st.rate); return true; }
    if (name === "F3") { st.sounds = !st.sounds; this.persist(); this.audio.crowd(st.sounds && this.pageId === "game" && this.shown ? this.shown.amb : ""); this.say(st.sounds ? "Sound effects on." : "Sound effects off.", true); return true; }
    if (name === "F4") { st.voices = !st.voices; this.persist(); if (!st.voices) this.audio.hush(); this.say(st.voices ? "Recorded voices on." : "Recorded voices off.", true); return true; }
    if (name === "F5") { if (this.lastText) this.say(this.lastText, true); return true; }
    if (ctrl && /^[1-5]$/.test(name) && this.signedIn) { this.openTab(TABS[parseInt(name, 10) - 1][0]); return true; }
    if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; }
    const focus = this.win.get_focus(), typing = focus instanceof Gtk.Entry || focus instanceof Gtk.TextView;
    if (this.keyFn && !typing && !(mods & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK))) {
      if (this.keyFn(name.replace(/^KP_/, ""))) return true;
    }
    return false;
  }
  quit() { if (this.saveTimer) { GLib.source_remove(this.saveTimer); this.saveTimer = 0; } this.clearTimers(); this.stopLive(); this.audio.stopAll(); this.speaker.close(); this.persist(); this.win.destroy(); }
}
function logError(e) { try { printerr("Angel Love: " + e.message + "\n" + e.stack); } catch (x) { /* nothing */ } }
// A check for tests: play the game with the keys on a hidden screen, then quit.
function selfTest(w) {
  const check = (c, m) => { if (!c) throw new Error("self test: " + m + " (page " + (w.st && w.st.page) + ")"); };
  w.store.users.Sam = { salt: "s1", hash: hashPin("pw", "s1"), settings: fillSettings({}), game: null }; w.noLiveTimer = true; w.useProfile("Sam");
  for (const t of TABS) w.openTab(t[0]);
  w.openTab("story"); check(w.pageId === "game" && w.shown.input, "a new game starts with the name box");
  const type = t => { const e = w.win.get_focus(); check(e instanceof Gtk.Entry, "the box has focus"); e.set_text(t); e.activate(); }, choose = t => { const c = w.shown.choices.filter(x => !x.key), i = c.findIndex(x => x.label.startsWith(t)); check(i >= 0, "no choice " + t + " in " + c.map(x => x.label).join(" | ")); check(w.keyFn(String((i + 1) % 10)), "number key for " + t); };
  const PAD = { left: "Left", right: "Right", up: "Up", down: "Down", kick: "space" };
  const live = () => { let q = 0; check(w.canvas && w.padFirst, "picture and pad"); while (w.st.live && q++ < 3000) { const k = NS.robotKey(w.st); if (k) w.keyFn(PAD[k]); else w.liveOut(NS.liveTick(w.st, 0.1)); } check(!w.st.live, "the little game ended"); };
  const steps = () => { let q = 0; while (w.st.page === "steps" && q++ < 40) w.keyFn(String(w.st.arg.ord.findIndex(o => o[0] === "r") + 1)); };
  const home = () => { let q = 0; while (w.st.page !== "home" && q++ < 40) { if (w.st.live) live(); else if (w.st.page === "cry") w.keyFn(String(w.st.arg.ord.indexOf(w.st.arg.n) + 1)); else w.onKeyName("Escape"); } check(w.st.page === "home", "home again"); };
  // A single mom goes to the hospital and brings home twins.
  type("Casey"); choose("A single mom"); choose("A newborn"); choose("Twins"); w.keyFn("1"); choose("I want to choose"); w.keyFn("2"); w.keyFn("1"); w.keyFn("1"); w.keyFn("2"); w.keyFn("1"); choose("Drive"); check(w.st.page === "meet", "the hospital"); type("Rose"); w.keyFn("1"); check(w.st.kids.length === 2 && w.st.kids[0].name === "Rose", "two babies with names"); steps(); check(w.st.page === "petask", "home, and a pet"); choose("Yes, a kitten"); w.keyFn("1"); type("Mochi"); check(w.st.pets.length === 1 && w.st.page === "home", "a kitten named Mochi");
  check(w.win.get_focus() instanceof Gtk.Button || w.audio.talk, "a button has focus"); for (const k of ["b", "g", "m", "t"]) check(w.keyFn(k), "key " + k); const c0 = w.st.cur; check(w.keyFn("n") && w.st.cur !== c0, "N is the next child");
  // Milk, a diaper, a bath, clothes, a nap, a toy, a book, a cuddle, a trip, a shop, the doctor and the pet.
  choose("Feed"); choose("2 or 3"); let q = 0; while (w.st.page === "feed" && q++ < 6) w.keyFn(w.st.arg.t === 1 ? "1" : w.st.arg.t === 0 ? "2" : "3"); live(); home(); choose("Change"); steps(); home(); choose("Bath"); steps(); home(); choose("Get dressed"); choose("Open the closet"); w.keyFn("1"); w.keyFn("1"); home(); choose("Take a nap"); steps(); check(w.st.page === "lullaby", "a lullaby"); w.keyFn("2"); live(); home();
  choose("Play"); choose("Open the toy box"); w.keyFn("2"); w.onKeyName("Escape"); choose("Read a book"); w.keyFn("1"); q = 0; while (w.st.page === "book" && q++ < 9) w.keyFn("1"); home(); choose("Cuddle"); w.keyFn("1"); home(); choose("Go out"); choose("The park"); if (w.st.page === "warm") w.keyFn("1"); check(w.st.page === "place", "the park"); choose("Feed the ducks"); live(); home(); choose("Go out"); choose("The shopping"); choose("Toys"); const buys = w.st.stats.buy || 0; w.keyFn("1"); check(w.st.stats.buy === buys + 1, "bought a toy"); home(); choose("Go out"); choose("The doctor"); w.keyFn("1"); q = 0; while (w.st.page === "check" && q++ < 6) w.keyFn("1"); check(w.st.stats.checkup === 1, "a checkup"); home();
  choose("Pets"); w.keyFn("1"); choose("Fill the food bowl"); choose("Chase the string"); live(); choose("Teach a trick"); w.keyFn("1"); home();
  // The Game Room: all ten games, by number keys. The focus stays on the card you opened.
  choose("Play"); choose("The Game Room");
  NS.ROOMGAMES.forEach((g, n) => { const bots = n > 9; if (n === 1 || bots) choose("Card games"); choose(g[1]); if (bots) check(w.keyFn("1"), "one bot"); if (w.st.page === "glevel" && !bots) w.keyFn("3"); if (bots) check(w.keyFn("b") && /Grandma Rose has/.test(w.lastText), "B tells the table"); if (n === 1) { w.keyFn("4"); if (!w.audio.talk) { const l = w.win.get_focus().get_label().replace(/_/g, ""); check(l.startsWith("4. Card 4, ") && !/closed/.test(l), "the focus stays on the card: " + l); } } let u = 0; while (w.st.page !== "gover" && u++ < 2000) w.keyFn(String((NS.robotChoice(w.st) + 1) % 10)); check(w.st.page === "gover" && (bots || w.st.arg.stars === 3), "three stars in " + g[1]); choose("Another game"); });
  home(); choose("More"); choose("My best"); check(w.st.badges.includes("allgames"), "the badge for all games"); home();
  // The daily report and the night.
  choose("More"); choose("Do the daily report"); w.keyFn("1"); q = 0; while (w.st.page === "report" && !w.shown.input && q++ < 12) w.keyFn("1"); type("We laughed."); check(w.st.kids[0].reports.length === 1 && w.st.kids[0].reports[0].lines.some(l => l === "Note: We laughed."), "the report is saved"); home(); w.st.page = "bedtime"; w.play(w.st); w.keyFn("1"); if (w.st.page === "wake") w.keyFn(String(w.st.arg.ord.indexOf(w.st.arg.n) + 1)); check(w.st.day === 2, "a new day"); home();
  // The orphanage: the form, the questions, a wrong try, and a child.
  choose("Go out"); while (!w.shown.choices.some(x => x.label.startsWith("Adopt"))) choose("More ("); choose("Adopt"); choose("A child from the orphanage"); q = 0; while (w.st.page === "form" && !w.shown.input && q++ < 9) w.keyFn("1"); type("Welcome home."); q = 0; while (w.st.page === "ask" && q++ < 9) w.keyFn(String(w.st.arg.ord.findIndex(n => n !== 1) + 1)); check(w.st.page === "notyet", "wrong answers are not enough"); w.keyFn("1"); q = 0; while (w.st.page === "ask" && q++ < 9) w.keyFn(String(w.st.arg.ord.indexOf(1) + 1)); check(w.st.approved && w.st.page === "orphans", "approved"); w.keyFn("6"); w.keyFn("1"); choose("Adopt"); w.keyFn("1"); steps(); check(w.st.kids.length === 3, "three children"); home();
  const disk = JSON.parse(readText(PROFILES)).users.Sam.game; check(disk.kids.length === 3 && disk.kids[0].name === "Rose", "saved to disk");
  // Saving: a backup, a changed game, bringing it back, a new profile from a backup, a guest who signs in, and staying signed in.
  const press = t => { const find = c => { if (c instanceof Gtk.Button && c.get_label() && c.get_label().replace(/_/g, "").startsWith(t)) return c; if (c instanceof Gtk.Container) for (const k of c.get_children()) { const r = find(k); if (r) return r; } return null; }; const b = find(w.win); check(b, "no button " + t); b.clicked(); };
  w.accountPage(); press("Save my game now"); check(/Last saved: today/.test(NS.savedText(w.store.users.Sam.savedAt)), "last saved"); press("Make a backup"); check(w.pageId === "backup", "backup page"); press("Copy the code"); const code = w.clipboard().wait_for_text(); check(NS.readBackup(code).name === "Sam", "the code is on the clipboard"); press("Save it as a file");
  w.storyOf().coins = 7; w.bringBackPage(); w.restore(NS.readBackup(code)); check(w.pageId === "replace", "it asks before it replaces a game"); press("No, keep"); check(w.storyOf().coins === 7, "no keeps the game"); w.restore(NS.readBackup(code)); press("Yes, use"); check(w.storyOf().coins > 7 && w.pageId === "story", "the backup is back");
  w.signInPage(); w.bringBackPage(); w.restore(NS.readBackup(code)); check(w.user === "Sam 2" && w.storyOf().kids.length === 3, "a backup makes a new profile"); w.accountPage(); press("Stay signed in: No"); check(JSON.parse(readText(PROFILES)).stay === true, "stay signed in"); w.signInPage(); check(!JSON.parse(readText(PROFILES)).stay, "switching signs out");
  w.useProfile("Sam"); w.journalPage(); w.accountPage(); w.settingsPage(); w.helpPage(() => {}); w.signInPage(); w.newProfilePage();
  print("SELFTEST OK by keyboard: the thirteen games of the Game Room, twins from the hospital, a kitten, care, park, shop, doctor, report, a night, the orphanage form, a third child, saving, backups and sign in"); w.quit();
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main) { main.win.present(); return; }
  main = new Win(app);
  if (GLib.getenv("ANGEL_LOVE_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { try { selfTest(main); } catch (e) { print("SELFTEST FAILED " + e.message + "\n" + e.stack); main.quit(); } return false; });
});
app.run([System.programInvocationName].concat(ARGV));
