(() => {
  "use strict";
  const API = "https://glasgowtheatre.com/api/v1/shows.json";
  const grid = document.getElementById("event-grid");
  const status = document.getElementById("feed-status");
  const count = document.getElementById("event-count");
  const empty = document.getElementById("event-empty");
  const search = document.getElementById("event-search");
  const category = document.getElementById("event-category");
  const windowSelect = document.getElementById("event-window");
  const refresh = document.getElementById("refresh-events");
  let shows = [];
  let sourceUpdated = null;
  let partnerRegistry = [];

  const londonToday = () => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  }

  
  async function loadPartnerRegistry() {
    try {
      const response = await fetch("affiliate-partners.json", {cache: "no-store"});
      if (!response.ok) throw new Error("Partner registry unavailable");
      const entries = await response.json();
      partnerRegistry = Array.isArray(entries) ? entries : [];
    } catch (error) {
      partnerRegistry = [];
      console.warn("P. John affiliate routing remains disabled:", error);
    }
  }

  function approvedShowTrackingUrl(destination) {
    const original = safeUrl(destination);
    if (!original) return null;
    const partner = partnerRegistry.find(item =>
      item && item.id === "atg-tickets-uk" &&
      item.status === "active" && item.approved === true
    );
    if (!partner || !Array.isArray(partner.showLinks)) return null;
    const mapping = partner.showLinks.find(item =>
      item && safeUrl(item.destination) === original
    );
    return mapping ? safeUrl(mapping.trackingUrl) : null;
  }

  function displayDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return "";
    const date = new Date(iso + "T12:00:00");
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London"
    }).format(date);
  }

  function nextPerformance(show) {
    const today = londonToday();
    const performances = Array.isArray(show.performances) ? show.performances : [];
    return performances
      .filter(item => item && item.date >= today && !item.cancelled)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time || "").localeCompare(String(b.time || "")))[0] || null;
  }

  function dateLine(show) {
    const next = nextPerformance(show);
    if (next) return "Next: " + displayDate(next.date) + (next.time ? " · " + next.time : "");
    const opens = show.run?.opens;
    const closes = show.run?.closes;
    if (opens && closes) return displayDate(opens) + " – " + displayDate(closes);
    if (opens) return "From " + displayDate(opens);
    return "Upcoming listing";
  }

  function priceLine(show) {
    const price = show.pricing?.from;
    if (show.pricing?.free) return "Free entry";
    if (show.pricing?.payWhatYouLike) return price == null ? "Pay what you like" : "Pay what you like · from £" + Number(price).toFixed(2);
    if (price != null && Number.isFinite(Number(price))) return "From £" + Number(price).toFixed(2);
    return "Check ticket price";
  }

  function setStatus(message, isError = false) {
    status.replaceChildren();
    const dot = document.createElement("span");
    dot.className = "pulse" + (isError ? " error" : "");
    status.append(dot, document.createTextNode(message));
  }

  function addText(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function visibleShows() {
    const today = londonToday();
    const days = windowSelect.value === "all" ? Infinity : Number(windowSelect.value);
    const limit = new Date(today + "T12:00:00");
    if (Number.isFinite(days)) limit.setDate(limit.getDate() + days);
    const upper = Number.isFinite(days) ? limit.toLocaleDateString("en-CA", {timeZone:"Europe/London"}) : "9999-12-31";
    const q = search.value.trim().toLowerCase();
    return shows.filter(show => {
      const closes = show.run?.closes || show.run?.opens || "9999-12-31";
      if (closes < today || (show.run?.opens && show.run.opens > upper)) return false;
      const art = String(show.artForm || "other").toLowerCase();
      if (category.value !== "all" && art !== category.value) return false;
      const haystack = [show.title, show.description, show.venue?.name, show.venue?.area, ...(show.tags || [])].join(" ").toLowerCase();
      return !q || haystack.includes(q);
    }).sort((a,b) => String(a.run?.opens || "").localeCompare(String(b.run?.opens || "")));
  }

  function render() {
    const items = visibleShows();
    grid.replaceChildren();
    count.textContent = items.length + " listing" + (items.length === 1 ? "" : "s") + " shown";
    empty.hidden = items.length > 0;
    for (const show of items.slice(0, 30)) {
      const card = document.createElement("article");
      card.className = "event-card";
      const top = document.createElement("div");
      top.className = "event-top";
      addText(top, "span", "event-category", String(show.artForm || "What's on").replaceAll("-", " "));
      addText(top, "span", "event-date", dateLine(show));
      card.append(top);
      addText(card, "h3", "", show.title || "Untitled event");
      const venue = [show.venue?.name, show.venue?.area].filter(Boolean).join(" · ");
      if (venue) addText(card, "div", "event-venue", venue);
      const description = String(show.description || "Check the organiser’s page for details.");
      addText(card, "p", "event-desc", description);
      const bottom = document.createElement("div");
      bottom.className = "event-bottom";
      addText(bottom, "span", "event-price", priceLine(show));
      const destination = safeUrl(show.bookingUrl) || safeUrl(show.url);
      const tracked = destination ? approvedShowTrackingUrl(destination) : null;
      const booking = tracked || destination;
      if (booking) {
        const link = document.createElement("a");
        link.className = "event-link";
        link.href = booking;
        link.target = "_blank";
        link.rel = tracked ? "sponsored noopener noreferrer" : "noopener noreferrer";
        link.textContent = tracked ? "Book tickets · affiliate ↗" : "Tickets / details ↗";
        bottom.append(link);
        if (tracked) {
          addText(bottom, "small", "affiliate-disclosure",
            "Affiliate link · The Daily Coo may earn a commission at no extra cost to you.");
        }
      }
      card.append(bottom);
      grid.append(card);
    }
    if (items.length > 30) {
      addText(grid, "p", "event-venue", "Showing the first 30 matches. Narrow the search to find more.");
    }
  }

  function populateCategories() {
    const types = [...new Set(shows.map(show => String(show.artForm || "other").toLowerCase()))].sort();
    category.replaceChildren();
    const all = document.createElement("option");
    all.value = "all"; all.textContent = "All types"; category.append(all);
    for (const type of types) {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = type.replaceAll("-", " ").replace(/\b\w/g, letter => letter.toUpperCase());
      category.append(option);
    }
  }

  async function load() {
    refresh.disabled = true;
    setStatus("Refreshing live listings…");
    try {
      await loadPartnerRegistry();
      const response = await fetch(API, {cache: "no-store", headers: {Accept: "application/json"}});
      if (!response.ok) throw new Error("Listings source returned HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.shows)) throw new Error("The listings feed format was not recognised.");
      shows = data.shows;
      sourceUpdated = data.refreshedAt || data.generatedAt || null;
      populateCategories();
      render();
      setStatus("Live feed connected · updated " + (sourceUpdated ? new Date(sourceUpdated).toLocaleString("en-GB", {timeZone:"Europe/London"}) : "recently"));
    } catch (error) {
      console.error("Glasgow listings feed:", error);
      setStatus("Could not reach the listings feed. Try again shortly.", true);
      grid.replaceChildren();
      count.textContent = "Listings unavailable";
      empty.hidden = false;
      empty.querySelector("strong").textContent = "The live listings feed is temporarily unavailable.";
      empty.querySelector("p").textContent = "You can still check the source calendar directly at Glasgow Theatre.";
    } finally {
      refresh.disabled = false;
    }
  }

  search.addEventListener("input", render);
  category.addEventListener("change", render);
  windowSelect.addEventListener("change", render);
  refresh.addEventListener("click", load);
  load();
})();