(() => {
  // Public client-side key placeholder. Replace before deployment.
  const API_KEY = "pub_02be74faace646e99c5f48b488ae2353";
  const API_URL = "https://newsdata.io/api/1/latest";
  const track = document.getElementById("ticker-track");
  if (!track) return;

  const preview = document.createElement("aside");
  preview.id = "ticker-preview";
  preview.className = "ticker-preview";
  preview.setAttribute("role", "region");
  preview.setAttribute("aria-label", "Market story brief");
  preview.setAttribute("aria-hidden", "true");
  const previewMeta = document.createElement("div");
  previewMeta.className = "ticker-preview-meta";
  const previewTitle = document.createElement("strong");
  previewTitle.className = "ticker-preview-title";
  const previewSummary = document.createElement("p");
  previewSummary.className = "ticker-preview-summary";
  const previewLink = document.createElement("a");
  previewLink.className = "ticker-preview-link";
  previewLink.target = "_blank";
  previewLink.rel = "noopener noreferrer";
  previewLink.textContent = "Read the original story ↗";
  preview.append(previewMeta, previewTitle, previewSummary, previewLink);
  document.body.append(preview);

  let activeStoryLink = null;
  let previewHideTimer = 0;
  const cancelPreviewHide = () => window.clearTimeout(previewHideTimer);
  function hidePreview() {
    cancelPreviewHide();
    if (activeStoryLink) activeStoryLink.removeAttribute("aria-describedby");
    activeStoryLink = null;
    preview.classList.remove("is-visible");
    preview.setAttribute("aria-hidden", "true");
  }
  function schedulePreviewHide() {
    cancelPreviewHide();
    previewHideTimer = window.setTimeout(hidePreview, 300);
  }
  function showPreview(link) {
    const story = lastStories[Number(link.dataset.storyIndex)];
    if (!story) return;
    cancelPreviewHide();
    if (activeStoryLink && activeStoryLink !== link) activeStoryLink.removeAttribute("aria-describedby");
    activeStoryLink = link;
    link.setAttribute("aria-describedby", preview.id);
    previewMeta.textContent = `${story.source_id || "Market news"}${story.pubDate ? ` · ${story.pubDate}` : ""}`;
    previewTitle.textContent = story.title || "Market update";
    previewSummary.textContent = story.description || story.content || "The publisher did not provide a summary for this story.";
    const href = /^https:\/\//i.test(story.link || "") ? story.link : "";
    previewLink.href = href || "#";
    previewLink.hidden = !href;
    preview.classList.add("is-visible");
    preview.setAttribute("aria-hidden", "false");

    const anchorRect = link.getBoundingClientRect();
    const width = Math.min(390, window.innerWidth - 24);
    const left = Math.max(12, Math.min(anchorRect.left + anchorRect.width / 2 - width / 2, window.innerWidth - width - 12));
    preview.style.left = `${left}px`;
    preview.style.top = `${Math.max(8, anchorRect.bottom + 10)}px`;
    const previewRect = preview.getBoundingClientRect();
    if (previewRect.bottom > window.innerHeight - 8) {
      preview.style.top = `${Math.max(8, anchorRect.top - previewRect.height - 10)}px`;
    }
  }
  const storyLinkFrom = (target) => target instanceof Element ? target.closest(".ticker-story-link") : null;
  track.addEventListener("pointerover", (event) => {
    const link = storyLinkFrom(event.target);
    if (link && track.contains(link)) showPreview(link);
  });
  track.addEventListener("pointerout", (event) => {
    const link = storyLinkFrom(event.target);
    if (link && !link.contains(event.relatedTarget)) schedulePreviewHide();
  });
  track.addEventListener("focusin", (event) => {
    const link = storyLinkFrom(event.target);
    if (link) showPreview(link);
  });
  track.addEventListener("focusout", (event) => {
    if (storyLinkFrom(event.target)) schedulePreviewHide();
  });
  preview.addEventListener("pointerenter", cancelPreviewHide);
  preview.addEventListener("pointerleave", schedulePreviewHide);
  preview.addEventListener("focusin", cancelPreviewHide);
  preview.addEventListener("focusout", schedulePreviewHide);

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const DAY_TRADING_TERMS = /\b(crypto|cryptocurrency|bitcoin|btc|ethereum|eth|altcoin|blockchain|stock|stocks|equity|equities|share|shares|nasdaq|nyse|s&p|dow|market|trading|trader|forex|fx|currency|currencies|commodit(y|ies)|gold|silver|oil|crude|natural gas|bond|bonds|treasury|yield|futures|options|etf|ipo|earnings|inflation|fed|federal reserve|interest rate|ticker|bull|bear|rally|selloff|sell-off|wall street|investor|investing|portfolio)\b/i;
  const asSearchText = (value) => Array.isArray(value) ? value.join(" ") : String(value || "");
  const dayTradeScore = (item) => {
    const text = `${item.title || ""} ${item.description || ""} ${asSearchText(item.keywords)}`;
    const hits = text.match(new RegExp(DAY_TRADING_TERMS.source, "gi")) || [];
    return hits.length;
  };

  // NewsData.io does not expose per-article views or social engagement in its
  // v1 response. Rank by market impact/relevance, source priority and freshness;
  // add a small per-story tie-breaker so equally ranked stories rotate naturally.
  const IMPACT_SIGNALS = [
    [/\b(federal reserve|fomc|interest rates?|rate cut|rate hike|inflation|cpi|ppi|jobs report|nonfarm payrolls?|gdp|recession|treasury yields?)\b/i, 3.5],
    [/\b(earnings|guidance|revenue|profit warning|ipo|merger|acquisition|bankruptcy|default|sec|etf approval|regulation)\b/i, 2.4],
    [/\b(crash|plunge|selloff|sell-off|surge|soar|rally|record high|record low|all-time high|all-time low|liquidation)\b/i, 2.1],
    [/\b(bitcoin|btc|ethereum|eth|gold|crude oil|wti|brent|natural gas|s&p 500|nasdaq|dow jones)\b/i, 1.2]
  ];
  const shuffleTies = new WeakMap();
  const storyScore = (item) => {
    const body = `${item.title || ""} ${item.description || ""} ${asSearchText(item.keywords)} ${asSearchText(item.ai_tag)}`;
    const impact = IMPACT_SIGNALS.reduce((score, [pattern, weight]) => score + (pattern.test(body) ? weight : 0), 0);
    const sourceRank = item.source_priority === null || item.source_priority === undefined || String(item.source_priority).trim() === "" ? NaN : Number(item.source_priority);
    const sourceSignal = Number.isFinite(sourceRank) && sourceRank >= 0 ? Math.max(0, 4.5 - Math.log2(sourceRank + 1)) : 0;
    const hasEntity = Boolean(asSearchText(item.symbol) || asSearchText(item.coin));
    const published = Date.parse(item.pubDate || "");
    const ageHours = Number.isFinite(published) ? Math.max(0, (Date.now() - published) / 3600000) : 96;
    const freshness = Math.max(0, 3.5 * (1 - ageHours / 72));
    const duplicatePenalty = item.duplicate ? 2 : 0;
    if (!shuffleTies.has(item)) shuffleTies.set(item, Math.random() * 0.7);
    return Math.min(dayTradeScore(item), 10) * 1.35 + impact + sourceSignal + (hasEntity ? 1.5 : 0) + freshness - duplicatePenalty + shuffleTies.get(item);
  };

  let lastStories = [];
  const titleBudget = () => Math.max(100, Math.min(390, window.innerWidth * 0.43) - 125);
  function shortenTitle(text, budget) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context.font = "10px 'Courier New', monospace";
    if (context.measureText(text).width <= budget) return text;
    const suffix = "…";
    const words = text.trim().split(/\s+/);
    let result = "";
    for (const word of words) {
      const candidate = result ? `${result} ${word}` : word;
      if (context.measureText(candidate + suffix).width > budget) break;
      result = candidate;
    }
    return result ? `${result}${suffix}` : `${Array.from(text).slice(0, Math.max(1, Math.floor(budget / 6))).join("").trimEnd()}…`;
  }

  function render(items) {
    // A weighted rank boosts major market-moving stories, trusted/high-traffic
    // sources and fresh coverage; comparable scores get a small random tie-break.
    const stories = items
      .filter((item) => item.title && dayTradeScore(item) > 0)
      .map((item) => ({ item, score: storyScore(item) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map(({ item }) => item);
    if (!stories.length) throw new Error("No day-trading headlines returned.");
    lastStories = stories;
    const budget = titleBudget();
    const markup = stories.map((item, index) => {
      const fullTitle = String(item.title);
      const title = escapeHtml(shortenTitle(fullTitle, budget));
      const href = /^https:\/\//i.test(item.link || "") ? item.link : "#";
      const source = escapeHtml(item.source_id || "NEWS");
      return `<span class="ticker-item"><span class="ticker-source">${source}</span><a class="ticker-story-link" data-story-index="${index}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${title}</a></span>`;
    }).join("");
    // Duplicate the sequence for a seamless CSS loop.
    hidePreview();
    track.innerHTML = markup + markup;
    track.setAttribute("aria-live", "off");
  }

  async function load() {
    if (API_KEY === "YOUR_NEWSDATA_IO_API_KEY") {
      track.innerHTML = '<span class="ticker-error">Add your NewsData.io API key in assets/js/marketTicker.js to enable live headlines.</span>';
      return;
    }
    const params = new URLSearchParams({ apikey: API_KEY, language: "en", category: "business,technology", q: "crypto OR bitcoin OR stocks OR shares OR commodities OR forex OR trading", sort: "relevancy" });
    try {
      const response = await fetch(`${API_URL}?${params}`);
      if (!response.ok) throw new Error(`NewsData.io returned ${response.status}`);
      const payload = await response.json();
      if (payload.status !== "success" || !Array.isArray(payload.results)) throw new Error(payload.message || "Unexpected API response");
      render(payload.results);
    } catch (error) {
      console.warn("Market ticker could not load headlines:", error);
      track.innerHTML = '<span class="ticker-error">Market headlines unavailable · check API key / connection</span>';
    }
  }
  window.addEventListener("resize", () => {
    if (!lastStories.length) return;
    clearTimeout(window.marketTickerResizeTimer);
    window.marketTickerResizeTimer = setTimeout(() => render(lastStories), 120);
  });
  load();
})();
