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

function renderExperiments(experiments) {
  revenueResults.replaceChildren();
  if (!experiments.length) {
    addTextElement(revenueResults, "p", "runtime-empty", "No revenue experiments have been saved yet.");
    return;
  }
  for (const experiment of experiments) {
    const card = document.createElement("article");
    card.className = "runtime-record";
    addTextElement(card, "strong", "", experiment.offer || experiment.hypothesis || "Untitled experiment");
    addTextElement(card, "span", "", `Status: ${experiment.state} · Audience: ${experiment.audience || "not specified"}`);
    addTextElement(card, "small", "", experiment.validation_plan || experiment.risk_note || "Proposal only; outcome not recorded.");
    if (experiment.outcome_json) addTextElement(card, "small", "", `Recorded outcome: ${experiment.outcome_json}`);
    revenueResults.append(card);
  }
}

function renderGoals(goals) {
  goalResults.replaceChildren();
  if (!goals.length) {
    addTextElement(goalResults, "p", "runtime-empty", "No active goals. A future cycle can create a next goal.");
    return;
  }
  for (const goal of goals) {
    const card = document.createElement("article");
    card.className = "runtime-record";
    addTextElement(card, "strong", "", goal.title || "Untitled goal");
    addTextElement(card, "span", "", `${goal.status || "open"} · ${goal.category || "research"} · priority ${goal.priority ?? "—"}`);
    addTextElement(card, "small", "", goal.rationale || "No rationale recorded.");
    goalResults.append(card);
  }
}

function renderRecentWork(cycles) {
  recentWorkResults.replaceChildren();
  if (!cycles.length) {
    addTextElement(recentWorkResults, "p", "runtime-empty", "No local cycle has been recorded.");
    return;
  }
  for (const cycle of cycles) {
    const card = document.createElement("article");
    card.className = "runtime-record";
    addTextElement(card, "span", "", `${cycle.status || "complete"} · ${cycle.created_at || "time not recorded"}`);
    addTextElement(card, "small", "", cycle.reflection || "No work note recorded.");
    if (cycle.speech) addTextElement(card, "small", "", `P. John says: ${cycle.speech}`);
    const worldAction = (cycle.world_action || "idle").replaceAll("_", " ");
    addTextElement(card, "small", "", `World choice: ${worldAction}${cycle.world_target ? ` · ${cycle.world_target.replaceAll("_", " ")}` : ""}`);
    recentWorkResults.append(card);
  }
}

function renderSources(sources) {
  recentSources.replaceChildren();
  if (!sources.length) {
    addTextElement(recentSources, "p", "runtime-empty", "Citations will appear here when returned by grounded research.");
    return;
  }
  for (const source of sources) {
    let url;
    try { url = new URL(source.url); } catch { continue; }
    if (!new Set(["http:", "https:"]).has(url.protocol)) continue;
    const row = document.createElement("article");
    row.className = "runtime-record";
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = source.title || url.hostname;
    row.append(link);
    addTextElement(row, "small", "", source.created_at || "Date not recorded");
    recentSources.append(row);
  }
  if (!recentSources.childElementCount) addTextElement(recentSources, "p", "runtime-empty", "No valid web citations are available.");
}

function renderProviderUsage(usage) {
  if (!usage || !usage.calls) {
    providerUsage.textContent = "No provider usage has been recorded. Currency cost depends on the selected model and account.";
    return;
  }
  const input = usage.input_tokens == null ? "unknown" : Number(usage.input_tokens).toLocaleString();
  const output = usage.output_tokens == null ? "unknown" : Number(usage.output_tokens).toLocaleString();
  providerUsage.textContent = `${usage.calls} model calls · ${input} input tokens · ${output} output tokens. Currency cost depends on the selected model and account and is not estimated here.`;
}

function renderReadingQueue(items = []) {
  if (!readingQueue) return;
  readingQueue.replaceChildren();
  if (!items.length) {
    addTextElement(readingQueue, "p", "runtime-empty", "No queued article links.");
    return;
  }
  for (const item of items.slice(0, 8)) {
    let url;
    try { url = new URL(item.url); } catch { continue; }
    if (!['http:', 'https:'].includes(url.protocol)) continue;
    const row = document.createElement("div");
    row.className = "runtime-record";
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.title || item.publisher || url.hostname;
    row.append(link);
    addTextElement(row, "small", "", `${item.publisher || url.hostname} · link only`);
    readingQueue.append(row);
  }
}

function renderLifeState(life = {}) {
  const needs = life.needs || {};
  const mood = Number(life.mood ?? 0).toFixed(2);
  const energy = Math.round(Number(life.energy ?? 0) * 100);
  const needLabels = Object.entries(needs)
    .map(([name, value]) => `${name} ${Math.round(Number(value) * 100)}%`)
    .join(" · ");
  lifeSummary.textContent = `${life.asleep ? "Asleep" : "Awake"} · mood ${mood} · energy ${energy}%`;
  lifeNeeds.textContent = needLabels || "Needs will appear when the local runtime connects.";
}

async function refreshRuntime() {
  if (runtimeRefreshBusy) return;
  runtimeRefreshBusy = true;
  if (location.protocol === "file:") {
    runtimeDetail.textContent = "Open the local runtime server to connect this page to its database. This static view makes no network requests.";
    runtimeRefreshBusy = false;
    return;
  }
  try {
    const response = await fetch("/api/snapshot", { cache: "no-store" });
    const snapshot = await response.json();
    if (!response.ok) throw new Error(snapshot.error || "Local runtime unavailable.");
    runtimeStatus.textContent = "Local runtime connected";
    runtimeDetail.textContent = `${snapshot.counts.cycles} completed cycles · ${snapshot.counts.drafts} private drafts · ${snapshot.counts.memories} memories. No action runs automatically.`;
    liveStatus.textContent = "Local runtime ready";
    liveDetail.textContent = "Model cycles run only after you request one; provider configuration is checked at run time.";
    runButton.disabled = false;
    autonomyButton.disabled = false;
    const autonomy = snapshot.autonomy || {};
    autonomyButton.textContent = autonomy.enabled ? "Pause autonomous mode" : "Start autonomous mode";
    const attempts = Number(autonomy.attempts_today || 0);
    const interval = Number(autonomy.interval_minutes || 60);
    const cadence = interval === 60 ? "hourly" : `every ${interval} minutes`;
    const autoText = autonomy.enabled
      ? `Autonomous mode is on · ${cadence} · ${attempts}/${autonomy.daily_limit || 12} automatic attempts today${autonomy.next_cycle_at ? ` · next check ${new Date(autonomy.next_cycle_at).toLocaleTimeString()}` : ""}.`
      : "Autonomous mode is off. Manual cycles still work when requested.";
    liveStatus.textContent = autonomy.enabled ? "Autonomous life running" : "Local runtime ready";
    liveDetail.textContent = `${autoText} The local server must remain running.`;
    if (autonomy.last_error) liveDetail.textContent += ` Latest autonomous error: ${autonomy.last_error}`;
    document.querySelector(".status-pill").textContent = autonomy.enabled ? "AUTONOMOUS" : "ON DEMAND";
    renderLifeState(snapshot.life_state || {});
    renderExperiments(snapshot.revenue_experiments || []);
    renderGoals(snapshot.open_goals || []);
    renderRecentWork(snapshot.recent_cycles || []);
    renderSources(snapshot.recent_sources || []);
    renderReadingQueue(snapshot.reading_queue || []);
    renderProviderUsage(snapshot.provider_usage || {});
  } catch (error) {
    runtimeStatus.textContent = "Runtime not ready";
    runtimeDetail.textContent = error.message || "Start the server and initialize the local database.";
    liveStatus.textContent = "Runtime unavailable";
    liveDetail.textContent = "The local database is not connected; no model call has been made.";
    runButton.disabled = true;
    autonomyButton.disabled = true;
  }
  runtimeRefreshBusy = false;
}

navButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
const initial = location.hash.slice(1);
if (pages.some(page => page.dataset.page === initial)) showView(initial);

runButton?.addEventListener("click", async () => {
  runButton.disabled = true;
  cycleResult.textContent = "Running one private cycle. This may take a little while and may use billable provider capacity.";
  try {
    const response = await fetch("/api/cycle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "The cycle stopped without saving a result.");
    const cycle = payload.result || {};
    const reflection = cycle.result?.reflection || "Cycle finished; no reflection was returned.";
    const speech = cycle.result?.speech || "";
    const action = cycle.result?.avatar_action || "idle";
    const sourceCount = (cycle.citations || []).length;
    const worldAction = cycle.result?.world_action || "idle";
    const target = cycle.result?.world_target;
    const worldSummary = target ? ` · World: ${worldAction.replaceAll("_", " ")} to ${target}` : ` · World: ${worldAction.replaceAll("_", " ")}`;
    cycleResult.textContent = `${speech ? `“${speech}” · ` : ""}${reflection} · Avatar action: ${action.replaceAll("_", " ")}${worldSummary}${sourceCount ? ` · ${sourceCount} cited sources stored` : " · no web citations returned"}`;
  } catch (error) {
    cycleResult.textContent = error.message || "The cycle failed safely.";
  } finally {
    await refreshRuntime();
  }
});

autonomyButton?.addEventListener("click", async () => {
  const enabling = autonomyButton.textContent.includes("Start");
  autonomyButton.disabled = true;
  autonomyButton.textContent = enabling ? "Starting…" : "Pausing…";
  try {
    const response = await fetch("/api/autonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: enabling }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Could not update autonomous mode.");
    cycleResult.textContent = enabling
      ? "P. John’s autonomous life is starting. His first decision may use Gemini capacity."
      : "Autonomous mode paused. An in-progress Gemini request may finish before stopping.";
  } catch (error) {
    cycleResult.textContent = error.message || "Could not update autonomous mode.";
  }
  autonomyButton.disabled = false;
  await refreshRuntime();
});

refreshRuntime();
setInterval(refreshRuntime, 5000);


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
