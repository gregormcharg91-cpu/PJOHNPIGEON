// Shared API origin for the dashboard and 3D world.
// Leave blank for same-origin hosting. For a phone-hosted brain, set this to
// the HTTPS address of an authenticated relay that forwards to the Honor device.
// Never put API keys, passwords, or private tokens in this public file.
(() => {
  const raw = String(window.P_JOHN_API_BASE || "").trim().replace(/\/+$/, "");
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
