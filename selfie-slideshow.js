(() => {
  "use strict";
  const frame = document.getElementById("p-john-selfie-frame");
  const previous = document.getElementById("selfie-tour-previous");
  const next = document.getElementById("selfie-tour-next");
  const toggle = document.getElementById("selfie-tour-toggle");
  const count = document.getElementById("selfie-tour-count");
  if (!frame || !previous || !next || !toggle || !count) return;

  const FRAME_COUNT = 40;
  const INTERVAL_MS = 5000;
  const sprite = "assets/p-john-glasgow-selfie-sprite.webp";
  const image = new Image();
  let current = 0;
  let playing = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = null;

  function render() {
    frame.style.backgroundPosition = (current / (FRAME_COUNT - 1) * 100) + "% 0";
    frame.setAttribute("aria-label",
      "P. John Pigeon in Glasgow, selfie frame " + (current + 1) + " of " + FRAME_COUNT);
    count.textContent = String(current + 1).padStart(2, "0") + " / " + FRAME_COUNT;
    toggle.textContent = playing ? "Pause slideshow" : "Play slideshow";
    toggle.setAttribute("aria-pressed", String(playing));
  }
  function stopTimer() {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
  }
  function startTimer() {
    stopTimer();
    if (playing && image.complete && image.naturalWidth > 0 && !document.hidden) {
      timer = window.setInterval(() => {
        current = (current + 1) % FRAME_COUNT;
        render();
      }, INTERVAL_MS);
    }
  }
  function move(delta) {
    current = (current + delta + FRAME_COUNT) % FRAME_COUNT;
    render();
    startTimer();
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  toggle.addEventListener("click", () => {
    playing = !playing;
    render();
    startTimer();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTimer();
    else startTimer();
  });

  frame.textContent = "Loading P. John’s Glasgow photos…";
  image.onload = () => {
    frame.textContent = "";
    frame.style.backgroundImage = 'url("' + sprite + '")';
    render();
    startTimer();
  };
  image.onerror = () => {
    frame.textContent = "The selfie collection could not be loaded.";
    frame.setAttribute("role", "status");
    playing = false;
    stopTimer();
    render();
  };
  image.src = sprite;
  render();
})();