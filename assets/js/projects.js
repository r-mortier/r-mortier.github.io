(() => {
  const USERNAME = "r-mortier";
  const API_URL = `https://api.github.com/users/${USERNAME}/repos?type=owner&sort=updated&per_page=100`;
  const grid = document.getElementById("projects-grid");
  const count = document.getElementById("projects-count");
  const syncStatus = document.getElementById("projects-sync-status");
  if (!grid || !count) return;

  const formatCount = (value) => new Intl.NumberFormat("en", { notation: value >= 1000 ? "compact" : "standard" }).format(value || 0);

  function createProjectCard(repo) {
    const card = document.createElement("a");
    card.className = "project-card";
    card.href = repo.html_url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.setAttribute("aria-label", `Open ${repo.full_name} on GitHub`);

    const heading = document.createElement("div");
    heading.className = "project-card-head";
    const name = document.createElement("strong");
    name.className = "project-card-title";
    name.textContent = repo.name;
    const linkIcon = document.createElement("i");
    linkIcon.className = "fa-solid fa-arrow-up-right-from-square project-card-link";
    linkIcon.setAttribute("aria-hidden", "true");
    heading.append(name, linkIcon);

    const description = document.createElement("span");
    description.className = "project-card-description";
    description.textContent = repo.description || "Public repository — open it on GitHub to explore the source.";

    const metadata = document.createElement("div");
    metadata.className = "project-card-meta";
    const language = document.createElement("span");
    language.className = "project-language";
    const languageDot = document.createElement("i");
    languageDot.setAttribute("aria-hidden", "true");
    const languageName = document.createElement("span");
    languageName.textContent = repo.language || "Repository";
    language.append(languageDot, languageName);

    const stars = document.createElement("span");
    stars.className = "project-stat";
    stars.innerHTML = '<i class="fa-regular fa-star" aria-hidden="true"></i>';
    stars.append(document.createTextNode(formatCount(repo.stargazers_count)));
    const forks = document.createElement("span");
    forks.className = "project-stat";
    forks.innerHTML = '<i class="fa-solid fa-code-fork" aria-hidden="true"></i>';
    forks.append(document.createTextNode(formatCount(repo.forks_count)));
    metadata.append(language, stars, forks);
    card.append(heading, description, metadata);
    return card;
  }

  function showState(message, isError = false) {
    grid.replaceChildren();
    grid.classList.remove("has-single-project");
    const state = document.createElement("p");
    state.className = `projects-state${isError ? " is-error" : ""}`;
    state.textContent = message;
    grid.append(state);
    grid.setAttribute("aria-busy", "false");
  }

  async function syncProjects() {
    try {
      if (syncStatus) syncStatus.textContent = "SYNCING";
      grid.setAttribute("aria-busy", "true");
      const repos = [];
      for (let page = 1; page <= 10; page++) {
        const response = await fetch(`${API_URL}&page=${page}`, {
          headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          cache: "no-cache",
        });
        if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
        const payload = await response.json();
        if (!Array.isArray(payload)) throw new Error("Unexpected GitHub response");
        repos.push(...payload);
        if (payload.length < 100) break;
      }

      const publicRepos = repos
        .filter((repo) => repo.html_url?.startsWith("https://github.com/"))
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
      grid.replaceChildren();
      grid.classList.toggle("has-single-project", publicRepos.length === 1);
      if (!publicRepos.length) {
        count.textContent = "No public repositories yet · live sync enabled";
        showState("New public repositories will appear here automatically.");
      } else {
        publicRepos.forEach((repo) => grid.append(createProjectCard(repo)));
        count.textContent = `${publicRepos.length} public ${publicRepos.length === 1 ? "repository" : "repositories"} · synced from GitHub`;
        grid.setAttribute("aria-busy", "false");
      }
      if (syncStatus) syncStatus.textContent = "LIVE";
    } catch (error) {
      console.warn("Could not sync GitHub repositories:", error);
      count.textContent = "GitHub sync unavailable";
      if (syncStatus) syncStatus.textContent = "OFFLINE";
      showState("Could not load repositories right now. Visit the GitHub profile link above to browse them.", true);
    }
  }

  syncProjects();
  // Refresh periodically while the page is open; no token or backend is needed.
  window.setInterval(syncProjects, 15 * 60 * 1000);
})();
