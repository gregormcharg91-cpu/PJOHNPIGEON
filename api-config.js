// Shared API origin for the dashboard and 3D world.
// Configure P_JOHN_API_BASE at deployment time with the HTTPS origin of the
// authenticated relay that forwards to the Honor phone. Never store secrets here.
(() => {
  let raw = String(window.P_JOHN_API_BASE || "").trim();
  while (raw.endsWith("/")) raw = raw.slice(0, -1);
  if (!raw) {
    window.P_JOHN_API_BASE = "";
    return;
  }
  try {
    const url = new URL(raw);
    const localHttp = url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash ||
        (url.protocol !== "https:" && !localHttp)) {
      console.error("P John API base rejected: use HTTPS without credentials, query, or fragment.");
      window.P_JOHN_API_BASE = "";
      return;
    }
    window.P_JOHN_API_BASE = url.origin;
  } catch {
    console.error("P John API base rejected: it is not a valid absolute URL.");
    window.P_JOHN_API_BASE = "";
  }
})();
