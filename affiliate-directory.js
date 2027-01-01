(() => {
  "use strict";
  const grid = document.getElementById("partner-grid");
  if (!grid) return;

  function validTrackingUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
    } catch {
      return null;
    }
  }

  function text(parent, tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value;
    parent.append(node);
    return node;
  }

  async function loadPartners() {
    try {
      const response = await fetch("affiliate-partners.json", {
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error("Partner directory unavailable");
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error("Partner directory format not recognised");
      const active = entries.filter(item =>
        item && item.status === "active" && item.approved === true &&
        validTrackingUrl(item.trackingUrl)
      );

      grid.replaceChildren();
      if (!active.length) {
        text(grid, "p", "partner-empty",
          "No affiliate partners are active yet. The guide’s ordinary links remain free to use; approved commission links will appear here only after the real tracking links are supplied.");
        return;
      }

      for (const item of active) {
        const card = document.createElement("article");
        card.className = "feature-card";
        text(card, "span", "mini-label", "PARTNER OFFER");
        text(card, "h3", "", String(item.name || "Partner offer"));
        text(card, "p", "", String(item.description || "Explore this partner offer."));
        const link = document.createElement("a");
        link.className = "card-link";
        link.href = validTrackingUrl(item.trackingUrl);
        link.target = "_blank";
        link.rel = "sponsored noopener noreferrer";
        link.textContent = String(item.linkLabel || "View partner offer") + " ↗";
        card.append(link);
        text(card, "small", "partner-disclosure", "Affiliate link · The Daily Coo may earn a commission at no extra cost to you.");
        grid.append(card);
      }
    } catch (error) {
      console.warn("P. John partner directory:", error);
      grid.replaceChildren();
      text(grid, "p", "partner-empty", "Partner offers are temporarily unavailable. Use the independent city links above.");
    }
  }

  loadPartners();
})();
