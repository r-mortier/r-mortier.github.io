(() => {
  // Public client-side key placeholder. Replace before deployment.
  const API_KEY = "pub_02be74faace646e99c5f48b488ae2353";
  const API_URL = "https://newsdata.io/api/1/latest";
  const track = document.getElementById("ticker-track");
  if (!track) return;

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const DAY_TRADING_TERMS = /\b(crypto|cryptocurrency|bitcoin|btc|ethereum|eth|altcoin|blockchain|stock|stocks|equity|equities|share|shares|nasdaq|nyse|s&p|dow|market|trading|trader|forex|fx|currency|currencies|commodit(y|ies)|gold|silver|oil|crude|natural gas|bond|bonds|treasury|yield|futures|options|etf|ipo|earnings|inflation|fed|federal reserve|interest rate|ticker|bull|bear|rally|selloff|sell-off|wall street|investor|investing|portfolio)\b/i;
  const dayTradeScore = (item) => {
    const text = `${item.title || ""} ${item.description || ""} ${(item.keywords || []).join(" ")}`;
    const hits = text.match(new RegExp(DAY_TRADING_TERMS.source, "gi")) || [];
    return hits.length;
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
    // API relevance narrows the feed; local scoring pushes actual market stories
    // ahead of general business/technology headlines, with recency as a tiebreaker.
    const stories = items
      .filter((item) => item.title && dayTradeScore(item) > 0)
      .sort((a, b) => dayTradeScore(b) - dayTradeScore(a) || new Date(b.pubDate || 0) - new Date(a.pubDate || 0))
      .slice(0, 20);
    if (!stories.length) throw new Error("No day-trading headlines returned.");
    lastStories = stories;
    const budget = titleBudget();
    const markup = stories.map((item) => {
      const fullTitle = String(item.title);
      const title = escapeHtml(shortenTitle(fullTitle, budget));
      const href = /^https:\/\//i.test(item.link || "") ? item.link : "#";
      const source = escapeHtml(item.source_id || "NEWS");
      return `<span class="ticker-item"><span class="ticker-source">${source}</span><a href="${escapeHtml(href)}" title="${escapeHtml(fullTitle)}" target="_blank" rel="noopener noreferrer">${title}</a></span>`;
    }).join("");
    // Duplicate the sequence for a seamless CSS loop.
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
