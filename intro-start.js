const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function startIntro() {
  if (reducedMotion.matches) return;
  try {
    if (sessionStorage.getItem("t2intro")) return;
  } catch {
    return;
  }

  const overlay = document.getElementById("t2i");
  const stage = overlay.querySelector(".t2intro-stage");
  const skip = overlay.querySelector("button");
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let timer;
  let cancelAnimation;
  let closed = false;

  function close() {
    if (closed) return;
    closed = true;
    const restoreFocus = document.activeElement === skip;
    clearTimeout(timer);
    listeners.abort();
    cancelAnimation?.();
    overlay.hidden = true;
    if (restoreFocus) document.getElementById("top").focus({ preventScroll: true });
  }

  skip.addEventListener("click", close, options);
  window.addEventListener("pointerdown", event => {
    if (!skip.contains(event.target)) close();
  }, { ...options, capture: true });
  window.addEventListener("scroll", close, { ...options, passive: true });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  }, options);
  document.addEventListener("focusin", event => {
    if (event.target !== skip) close();
  }, options);
  reducedMotion.addEventListener?.("change", close, options);

  try {
    timer = setTimeout(close, 3700);
    cancelAnimation = playIntro(stage, close);
    overlay.hidden = false;
    sessionStorage.setItem("t2intro", "1");
  } catch {
    close();
  }
}

startIntro();
