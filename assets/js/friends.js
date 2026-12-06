// Add people by appending an entry to this list.
const friends = [
  { name: "emir", note: "homie for life", color: "#ffd93d", image: "assets/img/emir.png" },
  { name: "eddie", note: "gym grinder", color: "#9623dd", image: "assets/img/eddie.png" },
  { name: "dani", note: "tech geek", color: "#2166ba", image: "assets/img/black.png" },
];

function friendCard(friend, decorative = false) {
  const card = friend.url ? document.createElement("a") : document.createElement("article");
  card.className = "friend-card";
  if (friend.url) {
    card.href = friend.url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.setAttribute("aria-label", `${friend.name} — ${friend.note}`);
  }
  if (decorative) {
    card.setAttribute("aria-hidden", "true");
    if (friend.url) card.tabIndex = -1;
  }

  const image = document.createElement("img");
  image.src = friend.image;
  image.alt = decorative ? "" : `${friend.name}`;
  image.loading = "lazy";
  const copy = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = friend.name;
  name.style.color = friend.color || "var(--red-bright)";
  const note = document.createElement("span");
  note.textContent = friend.note || "in my circle";
  copy.append(name, note);
  card.append(image, copy);

  const applyFriendColor = () => {
    // The per-person color in the data is the source of truth for the name and card accents.
    const color = friend.color || "#e8e8e8";
    card.style.setProperty("--friend-color", color);
    card.style.setProperty("--friend-wash", `color-mix(in srgb, ${color} 12%, transparent)`);
    card.style.setProperty("--friend-shadow", `color-mix(in srgb, ${color} 20%, transparent)`);
    name.style.color = color;
  };
  image.addEventListener("load", applyFriendColor, { once: true });
  if (image.complete) applyFriendColor();
  return card;
}

document.addEventListener("DOMContentLoaded", () => {
  const track = document.getElementById("friends-track");
  const panel = document.querySelector(".circle-panel");
  const count = document.getElementById("circle-count");
  if (!track || !panel) return;
  if (count) count.textContent = `${String(friends.length).padStart(2, "0")} ${friends.length === 1 ? "PERSON" : "PEOPLE"}`;

  function buildGroup(ariaHidden = false) {
    const group = document.createElement("div");
    group.className = "friends-track-group";
    if (ariaHidden) group.setAttribute("aria-hidden", "true");
    friends.forEach((friend) => group.append(friendCard(friend, ariaHidden)));
    return group;
  }

  function render() {
    track.replaceChildren();
    if (!friends.length) {
      track.innerHTML = '<p class="circle-empty">Add people to the <code>friends</code> list in <code>assets/js/friends.js</code>.</p>';
      track.style.animation = "none";
      return;
    }

    track.style.animation = "none";
    const primaryGroup = document.createElement("div");
    primaryGroup.className = "friends-track-group";
    const baseGroup = buildGroup();
    primaryGroup.append(baseGroup);
    track.append(primaryGroup);

    const baseWidth = Math.max(1, baseGroup.getBoundingClientRect().width);
    const repetitions = Math.max(1, Math.ceil(window.innerWidth / baseWidth) + 1);
    for (let i = 1; i < repetitions; i++) primaryGroup.append(buildGroup(true));

    const duplicateGroup = primaryGroup.cloneNode(true);
    duplicateGroup.setAttribute("aria-hidden", "true");
    duplicateGroup.querySelectorAll("a").forEach((link) => { link.tabIndex = -1; });
    track.append(duplicateGroup);

    const distance = primaryGroup.getBoundingClientRect().width;
    track.style.setProperty("--circle-distance", `-${distance}px`);
    track.style.setProperty("--circle-duration", `${Math.max(18, distance / 24)}s`);
    // Restart at the beginning only when the card set or viewport changes.
    void track.offsetWidth;
    track.style.animation = "";
  }

  function setSlow(isSlow) {
    track.getAnimations().forEach((animation) => {
      if (typeof animation.updatePlaybackRate === "function") animation.updatePlaybackRate(isSlow ? 0.24 : 1);
      else animation.playbackRate = isSlow ? 0.24 : 1;
    });
  }

  panel.addEventListener("pointerenter", () => setSlow(true));
  panel.addEventListener("pointerleave", () => setSlow(false));
  panel.addEventListener("focusin", () => setSlow(true));
  panel.addEventListener("focusout", (event) => {
    if (!panel.contains(event.relatedTarget)) setSlow(false);
  });

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 180);
  });
  render();
});
