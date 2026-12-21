/**
 * Opt-in music: one song per map zone, played through YouTube's embedded
 * player. Nothing loads from YouTube until the visitor presses the sound
 * button, and nothing ever autoplays.
 *
 * The songs are commercial releases, so they are streamed from the artists'
 * own uploads rather than hosted here. YouTube's player rules require the
 * player to stay visible (at least 200x200) while it plays, which is why the
 * deck shows the video instead of hiding it.
 */

const SONGS = {
  boat: { id: "j706aSetFbI", title: "The Boat I Row", artist: "Tame Impala" },
  spin: { id: "smFp0sksH84", title: "SPIN", artist: "Kroi" },
  memes: { id: "CAMWdvo71ls", title: "Tous les mêmes", artist: "Stromae" },
  mercury: { id: "EQMhdH39u2I", title: "Mercury", artist: "Steve Lacy" },
  narc: { id: "UxRCuKcWoJI", title: "Narcissistic", artist: "The Vanished People" },
};
// Zone names match the cluster keys under the map.
const BY_ZONE = {
  home: "boat",       // the overview, before any zone is chosen
  robotics: "spin",   // a race for a competition zone
  teaching: "memes",
  apps: "mercury",
  crypto: "narc",     // the two security zones share one song,
  security: "narc",   // so moving between them doesn't cut the music
  math: "boat",
};
const VOLUME = 40;
const FADE_MS = 700;

/*
 * One YouTube player per song, made the first time its zone plays. Switching
 * zones pauses one player and resumes another instead of loading a new video
 * into the same player: every fresh load can carry a pre-roll ad, so this way
 * each song shows at most one per visit, and a zone you return to picks up
 * exactly where it stopped.
 */
export function createSound({ onLayout }) {
  const $ = (id) => document.getElementById(id);
  const app = $("app"), deck = $("deck"), toggle = $("sound"), pauseBtn = $("deck-pause"), screen = deck.querySelector(".deck-screen");
  const players = new Map();   // song key -> { player, el, ready, wantFade }
  let on = false, playing = false, inAd = false, api = null;
  let zone = "home", color = "#e9edf3", active = null, adTimer = 0;

  function loadApi() {
    if (api) return api;
    api = new Promise((resolve, reject) => {
      if (window.YT && window.YT.Player) return resolve(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); resolve(window.YT); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { api = null; reject(new Error("YouTube player failed to load")); };
      document.head.appendChild(s);
    });
    return api;
  }

  const songFor = (z) => BY_ZONE[z] || BY_ZONE.home;

  function paint() {
    const song = SONGS[active || songFor(zone)];
    app.style.setProperty("--zone", color);
    $("deck-zone").textContent = inAd ? "ad · song next" : zone === "home" ? "overview" : zone;
    $("deck-title").textContent = song.title;
    $("deck-artist").textContent = inAd ? "plays after the ad" : song.artist;
    toggle.setAttribute("aria-pressed", String(on));
    toggle.title = on ? "Stop music" : "Play music";
    toggle.setAttribute("aria-label", toggle.title);
    pauseBtn.textContent = playing ? "Ⅱ" : "▶";
    pauseBtn.title = playing ? "Pause" : "Play";
    pauseBtn.setAttribute("aria-label", pauseBtn.title);
    app.classList.toggle("sound-on", on);
    app.classList.toggle("sound-playing", on && playing);
  }

  // Each player keeps its own fade, so one song can fade out while the next fades in.
  function fade(p, target, done) {
    if (!p || !p.getVolume) { done && done(); return; }
    clearInterval(p.fadeTimer);
    const from = p.getVolume(), t0 = performance.now();
    p.fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      p.setVolume(Math.round(from + (target - from) * k));
      if (k === 1) { clearInterval(p.fadeTimer); done && done(); }
    }, 40);
  }

  // The IFrame API has no ad events. An ad shows up as the clock running while
  // the video itself still reports "unstarted" or "buffering".
  function watchForAd(key) {
    clearInterval(adTimer);
    const rec = players.get(key);
    let last = null;
    adTimer = setInterval(() => {
      const p = rec.player;
      if (!on || active !== key || !p.getPlayerState) { clearInterval(adTimer); return; }
      const state = p.getPlayerState(), time = p.getCurrentTime();
      if (state === 1) { clearInterval(adTimer); if (inAd) { inAd = false; paint(); } return; }
      if (last !== null && time > last && (state === -1 || state === 3)) {
        if (!inAd) { inAd = true; p.setVolume(VOLUME); paint(); }
      }
      last = time;
    }, 500);
  }

  function onState(key, e) {
    if (key !== active) return;
    const S = window.YT.PlayerState, rec = players.get(key);
    if (e.data === S.ENDED) { e.target.seekTo(0); e.target.playVideo(); return; }
    if (e.data === S.PLAYING) {
      playing = true;
      if (inAd) inAd = false;
      if (rec.wantFade) { rec.wantFade = false; fade(e.target, VOLUME); }
    } else if (e.data === S.PAUSED || e.data === S.CUED) playing = false;
    paint();
  }

  function show(key) {
    players.forEach((rec, k) => (rec.el.hidden = k !== key));
  }

  async function activate(key) {
    const prev = active !== key ? players.get(active) : null;
    active = key; inAd = false; paint();
    if (prev && prev.player.pauseVideo) {
      const old = prev.player;
      fade(old, 0, () => old.pauseVideo());
    }
    let rec = players.get(key);
    if (rec) {
      show(key);
      // YouTube ignores volume changes until playback starts, so fade in on PLAYING.
      rec.wantFade = true;
      if (rec.player.setVolume) { clearInterval(rec.player.fadeTimer); rec.player.setVolume(0); rec.player.playVideo(); }
      watchForAd(key);
      return;
    }
    let YT;
    try { YT = await loadApi(); } catch (err) {
      $("deck-title").textContent = "Couldn't reach YouTube"; $("deck-artist").textContent = "Try again in a moment"; return;
    }
    if (!on || active !== key) return;
    const el = document.createElement("div");
    el.id = "deck-player-" + key;
    screen.appendChild(el);
    rec = { el, wantFade: true, player: null };
    players.set(key, rec);
    show(key);
    rec.player = new YT.Player(el.id, {
      host: "https://www.youtube-nocookie.com",
      width: 200, height: 200,
      videoId: SONGS[key].id,
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, controls: 1, fs: 0, iv_load_policy: 3 },
      events: {
        onReady: (e) => {
          rec.el = e.target.getIframe();
          show(active);
          if (!on || active !== key) return;
          e.target.setVolume(0); e.target.playVideo(); watchForAd(key);
        },
        onStateChange: (e) => onState(key, e),
      },
    });
  }

  function start() {
    on = true;
    deck.hidden = false;
    onLayout();
    activate(songFor(zone));
  }

  function stop() {
    on = false; inAd = false; clearInterval(adTimer);
    const rec = players.get(active);
    if (rec && rec.player.pauseVideo) { const p = rec.player; if (playing) fade(p, 0, () => p.pauseVideo()); else p.pauseVideo(); }
    playing = false;
    deck.hidden = true;
    paint();
    onLayout();
  }

  toggle.addEventListener("click", () => (on ? stop() : start()));
  // Warm the API on intent so the first click can start playback straight away.
  toggle.addEventListener("pointerenter", () => { loadApi().catch(() => {}); }, { once: true });
  $("deck-close").addEventListener("click", () => { stop(); toggle.focus({ preventScroll: true }); });
  pauseBtn.addEventListener("click", () => {
    const rec = players.get(active);
    if (!rec || !rec.player.pauseVideo) return;
    if (playing) fade(rec.player, 0, () => rec.player.pauseVideo());
    else { rec.wantFade = true; rec.player.playVideo(); }
  });

  paint();
  return {
    /** Called by the map when a zone gains focus. null keeps whatever is playing. */
    setZone(name, zoneColor) {
      if (!name) return;
      zone = BY_ZONE[name] ? name : "home";
      color = zoneColor || color;
      if (on && songFor(zone) !== active) activate(songFor(zone));
      else paint();
    },
    get visible() { return on; },
  };
}
