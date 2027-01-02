const navButtons = [...document.querySelectorAll("[data-view]")];
const pages = [...document.querySelectorAll("[data-page]")];
const runButton = document.querySelector("#run-agent-cycle");
const runtimeStatus = document.querySelector("[data-runtime-status]");
const runtimeDetail = document.querySelector("[data-runtime-detail]");
const cycleResult = document.querySelector("#runtime-cycle-result");
const revenueResults = document.querySelector("#revenue-results");
const goalResults = document.querySelector("#agent-goals");
const recentWorkResults = document.querySelector("#agent-recent-work");
const recentSources = document.querySelector("#agent-recent-sources");
const readingQueue = document.querySelector("#agent-reading-queue");
const providerUsage = document.querySelector("#agent-usage");
const liveStatus = document.querySelector(".agent-status strong");
const liveDetail = document.querySelector(".agent-status small");
const autonomyButton = document.querySelector("#autonomy-toggle");
const lifeSummary = document.querySelector("#life-summary");
const lifeNeeds = document.querySelector("#life-needs");
let runtimeRefreshBusy = false;

function showView(name) {
  const target = pages.find(page => page.dataset.page === name);
  if (!target) return;
  pages.forEach(page => {
    const active = page === target;
    page.hidden = !active;
    page.classList.toggle("is-visible", active);
  });
  navButtons.forEach(button => {
    const active = button.dataset.view === name;
    button.classList.toggle("is-active", active && button.classList.contains("nav-link"));
    if (button.classList.contains("nav-link")) {
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  });
  if (location.protocol === "file:") location.hash = name;
  else history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function addTextElement(parent, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

// City Desk: answers are source-led and remain explicit when live feeds are not configured.
const cityDeskForm = document.querySelector("#city-desk-form");
const cityDeskQuestion = document.querySelector("#city-desk-question");
const cityDeskResult = document.querySelector("#city-desk-result");

function renderCityDeskAnswer(payload) {
  cityDeskResult.replaceChildren();
  const summary = document.createElement("p");
  summary.textContent = payload.summary || "P. John could not produce an answer.";
  cityDeskResult.append(summary);

  const status = document.createElement("small");
  status.textContent = payload.status === "live"
    ? `Source checked · ${payload.updated_at || "update time not supplied"}`
    : "Official links · live data connection not yet configured";
  cityDeskResult.append(status);

  const sources = Array.isArray(payload.sources) ? payload.sources : [];
  if (sources.length) {
    const list = document.createElement("ul");
    for (const source of sources.slice(0, 8)) {
      let url;
      try { url = new URL(source.url); } catch { continue; }
      if (url.protocol !== "https:" || url.username || url.password) continue;
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = source.title || url.hostname;
      item.append(link);
      list.append(item);
    }
    if (list.childElementCount) cityDeskResult.append(list);
  }
}

async function askCityDesk(question) {
  if (!cityDeskResult) return;
  cityDeskResult.textContent = "P. John is checking the city desk…";
  const submit = cityDeskForm?.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    const response = await fetch("/api/city/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ question })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "The city desk is not available.");
    renderCityDeskAnswer(payload);
  } catch (error) {
    cityDeskResult.replaceChildren();
    addTextElement(cityDeskResult, "p", "", "The City Desk service is not connected on this website host yet. You can still use the official traffic, transport and newsroom links below.");
    addTextElement(cityDeskResult, "small", "", error.message || "No response from the private P. John runtime.");
  } finally {
    if (submit) submit.disabled = false;
  }
}

cityDeskForm?.addEventListener("submit", event => {
  event.preventDefault();
  const question = cityDeskQuestion?.value.trim();
  if (question) askCityDesk(question.slice(0, 500));
});

document.querySelectorAll("[data-city-question]").forEach(button => {
  button.addEventListener("click", () => {
    if (!cityDeskQuestion || !cityDeskForm) return;
    cityDeskQuestion.value = button.dataset.cityQuestion || "";
    cityDeskForm.requestSubmit();
  });
});
