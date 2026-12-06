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
  ["Playboi Carti", "24 Songs", "24Songs"], ["Yeat", "Cali", "Cali"], ["PIXY", "LEGACY", "LEGACY"],
  ["mikeeysmind", "Ethereal", "Ethereal"], ["fakemink", "Look At Me", "LookAtMe"], ["LONOWN", "addiction", "addiction"],
  ["ADTurnUp", "majestic", "majestic"], ["LONOWN", "worry", "worry"], ["LONOWN", "starly", "starly"],
  ["SUNSHXNE", "I Lose It", "ILoseIt"], ["Yeat", "TURNMEUP", "TURNMEUP"], ["JBEE & Sillage", "90mph", "90mph"],
  ["PIXY", "SHINIGAMI", "SHINIGAMI"], ["blaze", "rock u", "rocku"], ["lucidbeatz", "Let U Go", "LetUGo"],
  ["BenzMuzik", "Can I Be", "CanIBe"], ["The Kid LAROI", "NIGHTS LIKE THIS", "NightLikeThis"], ["NXY0TAR0", "Porsche", "Porsche_slowed"],
  ["hakeemos", "poison x mylancore", "poisonxmylancore"], ["NXYOツ", "KINDER", "KINDER"]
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
    const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(`${track.artist} ${track.title}`)}&entity=song&limit=10`);
    if (!response.ok) throw new Error(`Artwork request failed: ${response.status}`);
    const data = await response.json();
    const result = data.results?.find((candidate) =>
      matchesArtworkTrack(candidate, track.artist, track.title)
    );
    const artwork = result?.artworkUrl100?.replace("100x100", "600x600");
    if (!artwork || imageElement.dataset.artworkRequest !== String(requestId)) throw new Error("Artwork not found");
    await setImageSource(imageElement, artwork);
    loadArtwork.cache.set(cacheKey, artwork);
  } catch (error) {
    if (imageElement.dataset.artworkRequest === String(requestId)) imageElement.src = fallbackArt;
  } finally {
    imageElement.classList.remove("is-loading");
  }
}
loadArtwork.cache = new Map();

function normalizeSearchValue(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function matchesArtworkTrack(candidate, artist, title) {
  const expectedArtist = normalizeSearchValue(artist);
  const expectedTitle = normalizeSearchValue(title);
  const actualArtist = normalizeSearchValue(candidate.artistName);
  const actualTitle = normalizeSearchValue(candidate.trackName);
  if (!actualArtist || !actualTitle) return false;
  const artistMatches = actualArtist === expectedArtist ||
    actualArtist.includes(expectedArtist) ||
    expectedArtist.includes(actualArtist);
  const titleMatches = actualTitle === expectedTitle ||
    actualTitle.replace(/\s+(feat|ft)\s+.*$/, "") === expectedTitle;
  return artistMatches && titleMatches;
}

function setImageSource(imageElement, source) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => { imageElement.src = source; resolve(); };
    image.onerror = () => { imageElement.src = fallbackArt; resolve(); };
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
