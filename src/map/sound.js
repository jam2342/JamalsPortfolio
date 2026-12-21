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

export function createSound({ onLayout }) {
  const $ = (id) => document.getElementById(id);
  const app = $("app"), deck = $("deck"), toggle = $("sound"), pauseBtn = $("deck-pause");
  let on = false, playing = false, player = null, api = null;
  let zone = "home", color = "#e9edf3", current = null, fadeTimer = 0, token = 0;
  // YouTube drops volume changes made while a video is still loading, so a
  // fade-in waits for the PLAYING state instead of starting straight away.
  let fadeInOnPlay = false;
  const resumeAt = new Map();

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
    const key = songFor(zone), song = SONGS[key];
    app.style.setProperty("--zone", color);
    $("deck-zone").textContent = zone === "home" ? "overview" : zone;
    $("deck-title").textContent = song.title;
    $("deck-artist").textContent = song.artist;
    toggle.setAttribute("aria-pressed", String(on));
    toggle.title = on ? "Stop music" : "Play music";
    toggle.setAttribute("aria-label", toggle.title);
    pauseBtn.textContent = playing ? "Ⅱ" : "▶";
    pauseBtn.title = playing ? "Pause" : "Play";
    pauseBtn.setAttribute("aria-label", pauseBtn.title);
    app.classList.toggle("sound-on", on);
    app.classList.toggle("sound-playing", on && playing);
  }

  function fadeTo(target, done) {
    clearInterval(fadeTimer);
    if (!player || !player.getVolume) { done && done(); return; }
    const from = player.getVolume(), t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      player.setVolume(Math.round(from + (target - from) * k));
      if (k === 1) { clearInterval(fadeTimer); done && done(); }
    }, 40);
  }

  function remember() {
    if (player && current && player.getCurrentTime) resumeAt.set(current, player.getCurrentTime());
  }

  function play(key) {
    const song = SONGS[key], my = ++token;
    if (!player) return;
    if (key === current) { fadeInOnPlay = true; player.playVideo(); return; }
    const swap = () => {
      if (my !== token) return;
      remember();
      current = key;
      player.setVolume(0);
      fadeInOnPlay = true;
      player.loadVideoById({ videoId: song.id, startSeconds: resumeAt.get(key) || 0 });
    };
    if (playing) fadeTo(0, swap); else swap();
  }

  function onState(e) {
    const S = window.YT.PlayerState;
    if (e.data === S.ENDED) { resumeAt.delete(current); player.seekTo(0); player.playVideo(); return; }
    if (e.data === S.PLAYING) {
      playing = true;
      if (fadeInOnPlay) { fadeInOnPlay = false; player.setVolume(0); fadeTo(VOLUME); }
    }
    else if (e.data === S.PAUSED || e.data === S.CUED) playing = false;
    paint();
  }

  async function start() {
    on = true; paint();
    deck.hidden = false;
    onLayout();
    const key = songFor(zone);
    if (player) { play(key); return; }
    let YT;
    try { YT = await loadApi(); } catch (err) { $("deck-title").textContent = "Couldn't reach YouTube"; $("deck-artist").textContent = "Try again in a moment"; return; }
    if (!on) return;
    current = key;
    player = new YT.Player("deck-player", {
      host: "https://www.youtube-nocookie.com",
      width: 200, height: 200,
      videoId: SONGS[key].id,
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, controls: 1, fs: 0, iv_load_policy: 3 },
      events: {
        onReady: (e) => { if (!on) return; e.target.setVolume(0); fadeInOnPlay = true; e.target.playVideo(); },
        onStateChange: onState,
      },
    });
  }

  function stop() {
    on = false; token++;
    const finish = () => { if (player && player.pauseVideo) { remember(); player.pauseVideo(); } playing = false; paint(); };
    if (playing) fadeTo(0, finish); else finish();
    deck.hidden = true;
    paint();
    onLayout();
  }

  toggle.addEventListener("click", () => (on ? stop() : start()));
  // Warm the API on intent so the first click can start playback straight away.
  toggle.addEventListener("pointerenter", () => { loadApi().catch(() => {}); }, { once: true });
  $("deck-close").addEventListener("click", () => { stop(); toggle.focus({ preventScroll: true }); });
  pauseBtn.addEventListener("click", () => {
    if (!player) return;
    if (playing) fadeTo(0, () => player.pauseVideo());
    else { fadeInOnPlay = true; player.playVideo(); }
  });

  paint();
  return {
    /** Called by the map when a zone gains focus. null keeps whatever is playing. */
    setZone(name, zoneColor) {
      if (!name) return;
      zone = BY_ZONE[name] ? name : "home";
      color = zoneColor || color;
      paint();
      if (on && player) play(songFor(zone));
    },
    get visible() { return on; },
  };
}
