(() => {
  "use strict";

  const FRAME_COUNT = 40;
  const INTERVAL_MS = 5000;
  const sprite = "assets/p-john-glasgow-selfie-sprite.webp";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const panels = Array.from(document.querySelectorAll(".selfie-tour-panel"));
  if (!panels.length) return;

  // Load the shared sprite once; each page panel keeps its own position and controls.
  const image = new Image();
  let imageReady = false;
  let imageFailed = false;

  function createSlideshow(panel) {
    const frame = panel.querySelector('[data-selfie-role="frame"]');
    const previous = panel.querySelector('[data-selfie-role="previous"]');
    const next = panel.querySelector('[data-selfie-role="next"]');
    const toggle = panel.querySelector('[data-selfie-role="toggle"]');
    const count = panel.querySelector('[data-selfie-role="count"]');
    if (!frame || !previous || !next || !toggle || !count) return null;

    let current = 0;
    let playing = !reducedMotion;
    let timer = null;

    function render() {
      frame.style.backgroundPosition = (current / (FRAME_COUNT - 1) * 100) + "% 0";
      frame.setAttribute("aria-label", "P. John Pigeon in Glasgow, selfie frame " + (current + 1) + " of " + FRAME_COUNT);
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
      if (playing && imageReady && !document.hidden) {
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

    frame.textContent = "Loading P. John’s Glasgow photos…";
    render();
    return {
      ready() {
        frame.textContent = "";
        frame.style.backgroundImage = 'url("' + sprite + '")';
        render();
        startTimer();
      },
      failed() {
        frame.textContent = "The selfie collection could not be loaded.";
        frame.setAttribute("role", "status");
        playing = false;
        stopTimer();
        render();
      },
      visibilityChanged() {
        if (document.hidden) stopTimer();
        else startTimer();
      }
    };
  }

  const slideshows = panels.map(createSlideshow).filter(Boolean);
  document.addEventListener("visibilitychange", () => slideshows.forEach(item => item.visibilityChanged()));

  image.onload = () => {
    imageReady = image.naturalWidth > 0;
    slideshows.forEach(item => item.ready());
  };
  image.onerror = () => {
    imageFailed = true;
    slideshows.forEach(item => item.failed());
  };
  image.src = sprite;
})();
