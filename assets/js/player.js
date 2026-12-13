const audio = document.getElementById("audio");
const playButton = document.getElementById("play-pause");
const seekBar = document.getElementById("seek-bar");
const volumeSlider = document.getElementById("volume-slider");
const titleEl = document.getElementById("track-title");
const artistEl = document.getElementById("track-artist");
const timeEl = document.getElementById("track-time");
const recordArt = document.getElementById("record-art");
const artEl = document.getElementById("record-art-current");
const nextArtEl = document.getElementById("record-art-next");
const miniProgress = document.querySelector(".mini-progress span");
const fallbackArt = "assets/img/black.png";

const trackNames = [
  ["Yeat", "Cali", "Cali"], ["Yeat", "TURNMEUP", "TURNMEUP"], ["Ati242", "TAMPONTAMPONA", "TAMPONTAMPONA"],
  ["PIXY", "LEGACY", "LEGACY"], ["PIXY", "SHINIGAMI", "SHINIGAMI"], ["famekmink", "Look At Me", "LookAtMe"],
  ["Timar", "ADDICT", "ADDICT"], ["Anuel AA", "Little Demon", "LittleDemon"], ["Baby Gang", "Mentalité", "Mentalité"],
  ["Dopebwoy", "Hans Kazan", "HansKazan"], ["King Von", "3 A.M.", "3AM"], ["Nipsey Hussle", "Racks In The Middle", "RacksInTheMiddle"],
  ["Lennsko", "panzerknacker.wav", "panzerknacker"],
].map(([artist, title, file]) => ({ artist, title, path: `assets/music/${file}.mp3` }));

function shuffleTracks(tracks) {
  const shuffled = [...tracks];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

const mixQueue = shuffleTracks(trackNames);
let current = 0;
let playing = false;
let transitionStarted = false;
let crossfade = null;
let targetVolume = Number(volumeSlider.value);
let muted = false;
let nextAudio = new Audio();
nextAudio.preload = "auto";
let activeAudio = audio;
let standbyAudio = nextAudio;
let artworkRequest = 0;
const ignoredPauseEvents = new WeakSet();

const CROSSFADE_SECONDS = 8;

const reactivePortrait = document.getElementById("dc-pfp");
const reactivePortraitFrame = reactivePortrait?.closest(".portrait-frame");
let musicAnalysisContext = null;
let musicAnalysisUnavailable = false;
let musicVisualFrame = 0;
let musicVisualLastTime = 0;
let smoothedBass = 0;
const audioAnalysisNodes = new Map();
function ensureMusicReactivity() {
  if (!reactivePortraitFrame || musicAnalysisUnavailable) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!musicAnalysisContext) musicAnalysisContext = new AudioContextClass();
    for (const deck of [audio, nextAudio]) {
      if (audioAnalysisNodes.has(deck)) continue;
      const source = musicAnalysisContext.createMediaElementSource(deck);
      const analyser = musicAnalysisContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      analyser.connect(musicAnalysisContext.destination);
      audioAnalysisNodes.set(deck, { analyser, data: new Uint8Array(analyser.frequencyBinCount) });
    }
    const startVisualLoop = () => {
      if (!musicVisualFrame && !document.hidden) musicVisualFrame = requestAnimationFrame(animateMusicReactivity);
    };
    if (musicAnalysisContext.state === "suspended") musicAnalysisContext.resume().then(startVisualLoop).catch(() => {});
    else startVisualLoop();
  } catch (error) {
    musicAnalysisUnavailable = true;
    console.warn("Bass-reactive portrait is unavailable in this browser.", error);
  }
}
function readBassLevel() {
  if (!musicAnalysisContext || musicAnalysisContext.state !== "running") return 0;
  let weightedEnergy = 0;
  let volumeTotal = 0;
  for (const deck of [audio, nextAudio]) {
    const node = audioAnalysisNodes.get(deck);
    if (!node || deck.paused || deck.muted || deck.volume <= 0) continue;
    node.analyser.getByteFrequencyData(node.data);
    const firstBassBin = 2;
    const lastBassBin = Math.min(10, node.data.length);
    let squaredEnergy = 0;
    for (let bin = firstBassBin; bin < lastBassBin; bin += 1) squaredEnergy += node.data[bin] ** 2;
    const rms = Math.sqrt(squaredEnergy / Math.max(1, lastBassBin - firstBassBin));
    weightedEnergy += rms * deck.volume;
    volumeTotal += deck.volume;
  }
  if (!volumeTotal) return 0;
  const normalizedBass = weightedEnergy / Math.max(targetVolume, 0.12);
  return Math.max(0, Math.min(1, (normalizedBass - 34) / 140));
}
function animateMusicReactivity(now) {
  musicVisualFrame = 0;
  const elapsed = musicVisualLastTime ? Math.min(0.1, (now - musicVisualLastTime) / 1000) : 1 / 60;
  musicVisualLastTime = now;
  const target = document.hidden ? 0 : readBassLevel();
  const timeConstant = target > smoothedBass ? 0.105 : 0.29;
  const blend = 1 - Math.exp(-elapsed / timeConstant);
  smoothedBass += (target - smoothedBass) * blend;

  reactivePortrait.style.setProperty("--music-image-scale", (1 + smoothedBass * 0.055).toFixed(4));
  reactivePortrait.style.setProperty("--music-brightness", (1 + smoothedBass * 0.12).toFixed(3));
  reactivePortraitFrame.style.setProperty("--music-orbit-duration", `${(18 - smoothedBass * 7).toFixed(2)}s`);
  reactivePortraitFrame.style.setProperty("--music-orbit-opacity", (0.62 + smoothedBass * 0.34).toFixed(3));
  reactivePortraitFrame.style.setProperty("--music-orbit-glow", `${(smoothedBass * 16).toFixed(1)}px`);

  const anyDeckPlaying = !audio.paused || !nextAudio.paused;
  if (anyDeckPlaying || smoothedBass > 0.004) {
    musicVisualFrame = requestAnimationFrame(animateMusicReactivity);
  } else {
    musicVisualLastTime = 0;
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && musicVisualFrame) {
    cancelAnimationFrame(musicVisualFrame);
    musicVisualFrame = 0;
  } else if (!document.hidden && musicAnalysisContext && !musicVisualFrame) {
    const restartVisualLoop = () => {
      if (!document.hidden && !musicVisualFrame) musicVisualFrame = requestAnimationFrame(animateMusicReactivity);
    };
    if (musicAnalysisContext.state === "suspended") musicAnalysisContext.resume().then(restartVisualLoop).catch(() => {});
    else restartVisualLoop();
  }
});

function formatTime(seconds) {
  return Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00";
}

function renderTrack() {
  const track = mixQueue[current];
  titleEl.textContent = track.title;
  artistEl.textContent = track.artist;
  recordArt.classList.remove("is-crossfading");
  miniProgress.style.width = "0%";
  if (!activeAudio.src || !activeAudio.src.endsWith(track.path)) activeAudio.src = track.path;
  document.getElementById("track-count").textContent = `${mixQueue.length} tracks`;
  loadArtwork(track, artEl);
}

async function loadArtwork(track, imageElement) {
  const requestId = ++artworkRequest;
  imageElement.dataset.artworkRequest = String(requestId);
  const cacheKey = `${track.artist}:${track.title}`;
  if (loadArtwork.cache.has(cacheKey)) {
    imageElement.src = loadArtwork.cache.get(cacheKey);
    imageElement.classList.remove("is-loading");
    return;
  }
  imageElement.classList.add("is-loading");
  try {
    const providers = [fetchTheAudioDBArtwork, fetchAppleArtwork];
    for (const provider of providers) {
      try {
        const sources = await provider(track);
        for (const source of (Array.isArray(sources) ? sources : [sources]).filter(Boolean)) {
          if (!(await imageCanLoad(source))) continue;
          loadArtwork.cache.set(cacheKey, source);
          if (imageElement.dataset.artworkRequest === String(requestId)) imageElement.src = source;
          return;
        }
      } catch (error) {
        console.info("Artwork provider failed; trying the next source.", error);
      }
    }
    loadArtwork.cache.set(cacheKey, fallbackArt);
    if (imageElement.dataset.artworkRequest === String(requestId)) imageElement.src = fallbackArt;
  } finally {
    if (imageElement.dataset.artworkRequest === String(requestId)) imageElement.classList.remove("is-loading");
  }
}
loadArtwork.cache = new Map();

const ARTWORK_API = "https://www.theaudiodb.com/api/v1/json/123";

async function fetchArtworkJson(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Artwork service returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function fetchITunesJsonp(track) {
  return new Promise((resolve, reject) => {
    const callbackName = `__coverSearch_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const params = new URLSearchParams({ term: `${track.artist} ${track.title}`, entity: "song", limit: "25", callback: callbackName });
    let settled = false;
    const timer = setTimeout(() => finish(new Error("Artwork search timed out")), 7000);
    const finish = (error, payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete window[callbackName];
      script.remove();
      if (error) reject(error);
      else resolve(payload);
    };
    window[callbackName] = (payload) => finish(null, payload);
    script.onerror = () => finish(new Error("Artwork search could not load"));
    script.src = `https://itunes.apple.com/search?${params}`;
    document.head.append(script);
  });
}

function normalizeSearchValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenOverlap(actual, expected) {
  const wanted = new Set(normalizeSearchValue(expected).split(" ").filter((word) => word.length > 1));
  if (!wanted.size) return 0;
  const found = new Set(normalizeSearchValue(actual).split(" "));
  return [...wanted].filter((word) => found.has(word)).length / wanted.size;
}

function artworkMatchScore(candidate, artist, title) {
  const actualArtist = normalizeSearchValue(candidate.artistName || candidate.strArtist);
  const actualTitle = normalizeSearchValue(candidate.trackName || candidate.strTrack);
  const expectedArtist = normalizeSearchValue(artist);
  const expectedTitle = normalizeSearchValue(title);
  if (!actualArtist || !actualTitle || !expectedArtist || !expectedTitle) return 0;
  const artistScore = actualArtist === expectedArtist ? 5 :
    actualArtist.includes(expectedArtist) || expectedArtist.includes(actualArtist) ? 3.8 :
    tokenOverlap(actualArtist, expectedArtist) >= 0.75 ? 3 : 0;
  const cleanTitle = (value) => value.replace(/\s+(feat|ft|featuring)\s+.*$/, "").trim();
  const actualClean = cleanTitle(actualTitle);
  const expectedClean = cleanTitle(expectedTitle);
  const titleScore = actualClean === expectedClean ? 5 :
    actualClean.startsWith(`${expectedClean} `) || expectedClean.startsWith(`${actualClean} `) ? 3.7 :
    tokenOverlap(actualClean, expectedClean) >= 0.67 ? 2.8 : 0;
  return artistScore + titleScore;
}

async function fetchTheAudioDBArtwork(track) {
  const params = new URLSearchParams({ s: track.artist, t: track.title });
  const payload = await fetchArtworkJson(`${ARTWORK_API}/searchtrack.php?${params}`);
  const candidates = Array.isArray(payload.track) ? payload.track : [];
  const best = candidates
    .map((candidate) => ({ candidate, score: artworkMatchScore(candidate, track.artist, track.title) }))
    .sort((a, b) => b.score - a.score)[0];
  if (!best || best.score < 6.5) return null;

  const candidate = best.candidate;
  const sources = [];
  let albumArt = candidate.strAlbumThumb || "";
  if (!albumArt && candidate.idAlbum) {
    try {
      const albumPayload = await fetchArtworkJson(`${ARTWORK_API}/album.php?m=${encodeURIComponent(candidate.idAlbum)}`);
      albumArt = albumPayload.album?.[0]?.strAlbumThumb || "";
    } catch (error) {
      console.info("Album cover lookup was unavailable; trying recording artwork.", error);
    }
  }
  if (albumArt) sources.push(albumArt);

  const albumMbid = candidate.strMusicBrainzAlbumID;
  if (/^[0-9a-f-]{36}$/i.test(albumMbid || "")) {
    sources.push(`https://coverartarchive.org/release-group/${albumMbid}/front-500`);
  }
  if (candidate.strTrackThumb) sources.push(candidate.strTrackThumb);
  return [...new Set(sources)];
}

async function fetchAppleArtwork(track) {
  const payload = await fetchITunesJsonp(track);
  const candidates = Array.isArray(payload.results) ? payload.results : [];
  const best = candidates
    .map((candidate) => ({ candidate, score: artworkMatchScore(candidate, track.artist, track.title) }))
    .sort((a, b) => b.score - a.score)[0];
  if (!best || best.score < 6.5) return null;
  return best.candidate.artworkUrl100?.replace(/\d+x\d+bb\./, "600x600bb.") || null;
}

function imageCanLoad(source) {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = (loaded) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(loaded);
    };
    const timer = setTimeout(() => finish(false), 7000);
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = source;
  });
}

function setPlaying(value) {
  playing = value;
  playButton.innerHTML = `<i class="fa-solid fa-${value ? "pause" : "play"}"></i>`;
  playButton.setAttribute("aria-label", value ? "Pause mix" : "Play mix");
  document.getElementById("record-art").classList.toggle("is-playing", value);
}

function preloadNext() {
  const nextTrack = mixQueue[(current + 1) % mixQueue.length];
  standbyAudio.src = nextTrack.path;
  standbyAudio.load();
}

function getCrossfadeProgress() {
  if (!crossfade || crossfade.startTime === null) return 0;
  const elapsed = activeAudio.currentTime - crossfade.startTime;
  return Math.min(1, Math.max(0, elapsed / crossfade.duration));
}

function updateCrossfadeVolume(progress) {
  if (!crossfade) return;
  const angle = progress * Math.PI / 2;
  activeAudio.volume = targetVolume * Math.cos(angle);
  standbyAudio.volume = targetVolume * Math.sin(angle);
}

function animateCrossfade(transition) {
  if (crossfade !== transition) return;
  const progress = getCrossfadeProgress();
  updateCrossfadeVolume(progress);
  if (progress >= 1) finishCrossfade(transition);
  else transition.frame = requestAnimationFrame(() => animateCrossfade(transition));
}

function resumeCrossfade(transition) {
  if (crossfade !== transition || transition.startTime === null) return;
  standbyAudio.play().then(() => {
    if (crossfade !== transition) return;
    transition.frame = requestAnimationFrame(() => animateCrossfade(transition));
  }).catch((error) => {
    if (crossfade !== transition) return;
    console.warn(`Unable to resume the next track (${mixQueue[transition.nextIndex].title}); continuing current track.`, error);
    cancelCrossfade();
  });
}

function finishCrossfade(transition) {
  if (crossfade !== transition) return;
  const outgoingAudio = activeAudio;
  const incomingAudio = standbyAudio;
  incomingAudio.volume = targetVolume;
  outgoingAudio.volume = 0;
  incomingAudio.muted = muted;
  activeAudio = incomingAudio;
  standbyAudio = outgoingAudio;
  current = transition.nextIndex;
  crossfade = null;
  transitionStarted = false;
  outgoingAudio.pause();
  seekBar.classList.remove("is-crossfading");
  recordArt.classList.remove("is-crossfading");
  setPlaying(!activeAudio.paused);
  artEl.src = nextArtEl.src || fallbackArt;
  renderTrack();
  preloadNext();
}

function cancelCrossfade() {
  if (crossfade) {
    if (crossfade.frame !== null) cancelAnimationFrame(crossfade.frame);
    standbyAudio.removeEventListener("canplay", crossfade.onReady);
    standbyAudio.removeEventListener("error", crossfade.onError);
    standbyAudio.pause();
    standbyAudio.volume = 0;
  }
  crossfade = null;
  transitionStarted = false;
  activeAudio.volume = targetVolume;
  seekBar.classList.remove("is-crossfading");
  recordArt.classList.remove("is-crossfading");
}

function pauseForTrackSwitch(deck) {
  if (deck.paused) return;
  ignoredPauseEvents.add(deck);
  deck.pause();
}

function beginCrossfade(transition) {
  if (crossfade !== transition || !playing || activeAudio.paused) return;
  if (transition.incomingStarting) return;
  if (standbyAudio.error) {
    cancelCrossfade();
    return;
  }
  if (standbyAudio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return;

  standbyAudio.removeEventListener("canplay", transition.onReady);
  standbyAudio.volume = 0;
  standbyAudio.muted = muted;
  standbyAudio.currentTime = 0;
  const incomingAudio = standbyAudio;
  transition.incomingStarting = true;
  incomingAudio.play().then(() => {
    if (crossfade !== transition) {
      if (incomingAudio !== activeAudio) incomingAudio.pause();
      return;
    }
    transition.incomingStarting = false;
    const remaining = Math.max(0, activeAudio.duration - activeAudio.currentTime);
    transition.duration = Math.max(0.1, Math.min(transition.duration, remaining));
    transition.startTime = activeAudio.currentTime;
    if (!playing || activeAudio.paused || standbyAudio.paused) {
      return;
    }
    transition.frame = requestAnimationFrame(() => animateCrossfade(transition));
  }).catch((error) => {
    if (crossfade !== transition) return;
    transition.incomingStarting = false;
    console.warn(`Unable to start the next track (${mixQueue[transition.nextIndex].title}); continuing current track.`, error);
    cancelCrossfade();
  });
}

function startCrossfade() {
  if (transitionStarted || !playing || activeAudio.paused || !Number.isFinite(activeAudio.duration)) return;
  const remaining = activeAudio.duration - activeAudio.currentTime;
  if (remaining > CROSSFADE_SECONDS) return;

  transitionStarted = true;
  seekBar.classList.add("is-crossfading");
  const nextIndex = (current + 1) % mixQueue.length;
  const nextTrack = mixQueue[nextIndex];
  crossfade = {
    nextIndex,
    duration: Math.max(0.1, remaining),
    startTime: null,
    frame: null,
    incomingStarting: false,
    onReady: null,
    onError: null
  };
  const transition = crossfade;
  recordArt.classList.add("is-crossfading");
  loadArtwork(nextTrack, nextArtEl);
  transition.onReady = () => beginCrossfade(transition);
  transition.onError = () => {
    if (crossfade === transition) cancelCrossfade();
  };
  standbyAudio.addEventListener("canplay", transition.onReady);
  standbyAudio.addEventListener("error", transition.onError);
  beginCrossfade(transition);
}

function skipTo(index) {
  const resumePlayback = playing;
  cancelCrossfade();
  current = (index + mixQueue.length) % mixQueue.length;
  pauseForTrackSwitch(activeAudio);
  standbyAudio.pause();
  activeAudio.src = mixQueue[current].path;
  activeAudio.load();
  renderTrack();
  preloadNext();
  if (resumePlayback) {
    activeAudio.play().then(() => setPlaying(true)).catch((error) => {
      setPlaying(false);
      console.error(`Unable to play ${mixQueue[current].path}.`, error);
    });
  } else {
    setPlaying(false);
  }
}

playButton.addEventListener("click", () => {
  if (activeAudio.paused) {
    ensureMusicReactivity();
    activeAudio.play().then(() => {
      setPlaying(true);
      if (!crossfade) return;
      if (crossfade.startTime === null) beginCrossfade(crossfade);
      else resumeCrossfade(crossfade);
    }).catch((error) => {
      setPlaying(false);
      console.error(`Unable to play ${mixQueue[current].path}.`, error);
    });
  } else {
    if (crossfade && crossfade.startTime !== null) {
      if (crossfade.frame !== null) cancelAnimationFrame(crossfade.frame);
      crossfade.frame = null;
    }
    activeAudio.pause();
    standbyAudio.pause();
    setPlaying(false);
  }
});
document.getElementById("next").addEventListener("click", () => skipTo(current + 1));
document.getElementById("prev").addEventListener("click", () => skipTo(current - 1));
document.getElementById("volume-button").addEventListener("click", () => {
  muted = !muted;
  activeAudio.muted = muted;
  standbyAudio.muted = muted;
  document.getElementById("volume-button").innerHTML = `<i class="fa-solid fa-volume-${muted ? "xmark" : "high"}"></i>`;
  document.getElementById("volume-button").setAttribute("aria-label", muted ? "Unmute" : "Mute");
});
volumeSlider.addEventListener("input", () => {
  targetVolume = Number(volumeSlider.value);
  muted = false;
  activeAudio.muted = false;
  standbyAudio.muted = false;
  if (crossfade && crossfade.startTime !== null) updateCrossfadeVolume(getCrossfadeProgress());
  else {
    activeAudio.volume = targetVolume;
    standbyAudio.volume = 0;
  }
  document.getElementById("volume-button").innerHTML = '<i class="fa-solid fa-volume-high"></i>';
  document.getElementById("volume-button").setAttribute("aria-label", "Mute");
  volumeSlider.style.setProperty("--volume-progress", `${targetVolume * 100}`);
});
seekBar.addEventListener("input", () => {
  if (crossfade) cancelCrossfade();
  seekBar.style.setProperty("--range-progress", seekBar.value);
  miniProgress.style.width = `${seekBar.value}%`;
  if (activeAudio.duration) activeAudio.currentTime = Number(seekBar.value) / 100 * activeAudio.duration;
});
function handleTimeUpdate(event) {
  if (event.currentTarget !== activeAudio) return;
  if (activeAudio.duration) {
    seekBar.value = activeAudio.currentTime / activeAudio.duration * 100;
    seekBar.style.setProperty("--range-progress", seekBar.value);
    miniProgress.style.width = `${seekBar.value}%`;
  }
  timeEl.textContent = `${formatTime(activeAudio.currentTime)} / ${formatTime(activeAudio.duration)}`;
  const timeRemaining = activeAudio.duration - activeAudio.currentTime;
  if (timeRemaining <= CROSSFADE_SECONDS) startCrossfade();
}
audio.addEventListener("timeupdate", handleTimeUpdate);
standbyAudio.addEventListener("timeupdate", handleTimeUpdate);
function handleEnded(event) {
  if (event.currentTarget !== activeAudio) return;
  if (crossfade && crossfade.startTime !== null && !standbyAudio.paused) finishCrossfade(crossfade);
  else skipTo(current + 1);
}
audio.addEventListener("ended", handleEnded);
standbyAudio.addEventListener("ended", handleEnded);
function handlePlay(event) {
  if (event.currentTarget === activeAudio) setPlaying(true);
}
function handlePause(event) {
  if (ignoredPauseEvents.delete(event.currentTarget)) return;
  if (event.currentTarget !== activeAudio) return;
  if (event.currentTarget.ended) return;
  if (crossfade) standbyAudio.pause();
  if (!transitionStarted) setPlaying(false);
}
audio.addEventListener("play", handlePlay);
standbyAudio.addEventListener("play", handlePlay);
audio.addEventListener("pause", handlePause);
standbyAudio.addEventListener("pause", handlePause);
function handleError(event) {
  if (event.currentTarget !== activeAudio) {
    if (event.currentTarget === standbyAudio && crossfade) {
      console.warn(`Unable to load the next track (${mixQueue[crossfade.nextIndex].title}); continuing current track.`);
      cancelCrossfade();
    }
    return;
  }
  const mediaError = activeAudio.error;
  if (mediaError) {
    artistEl.textContent = "Audio could not be loaded";
    setPlaying(false);
    console.error(`Unable to play ${mixQueue[current].path}: media error ${mediaError.code}`);
  }
}
audio.addEventListener("error", handleError);
standbyAudio.addEventListener("error", handleError);

activeAudio.volume = targetVolume;
standbyAudio.volume = 0;
volumeSlider.style.setProperty("--volume-progress", `${targetVolume * 100}`);
renderTrack();
activeAudio.load();
preloadNext();

const floatingPlayer = document.getElementById("floating-player");
const playerExpandToggle = document.getElementById("player-expand-toggle");
const mobilePlayerLayout = window.matchMedia("(max-width: 700px)");
function setPlayerExpanded(expanded) {
  floatingPlayer.classList.toggle("is-expanded", expanded);
  floatingPlayer.classList.toggle("is-collapsed", !expanded);
  playerExpandToggle.setAttribute("aria-expanded", String(expanded));
  playerExpandToggle.setAttribute("aria-label", expanded ? "Hide player controls" : "Show player controls");
}
if (mobilePlayerLayout.matches) setPlayerExpanded(false);
mobilePlayerLayout.addEventListener("change", (event) => {
  if (event.matches) setPlayerExpanded(false);
  else floatingPlayer.classList.remove("is-collapsed");
});
playerExpandToggle.addEventListener("click", () => {
  setPlayerExpanded(!floatingPlayer.classList.contains("is-expanded"));
});
floatingPlayer.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setPlayerExpanded(false);
    playerExpandToggle.focus();
  }
});
document.addEventListener("pointerdown", (event) => {
  if (window.matchMedia("(max-width: 700px)").matches && !floatingPlayer.contains(event.target)) setPlayerExpanded(false);
});
