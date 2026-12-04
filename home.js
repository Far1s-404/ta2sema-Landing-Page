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

  timer = setTimeout(close, 750);
  import("./intro.js").then(({ playIntro }) => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(close, 3700);
    cancelAnimation = playIntro(stage, close);
    overlay.hidden = false;
    try {
      sessionStorage.setItem("t2intro", "1");
    } catch {
      // The watchdog still dismisses the intro if storage becomes unavailable.
    }
  }).catch(close);
}

function setUpReveals() {
  if (reducedMotion.matches || typeof IntersectionObserver !== "function") return;
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!reducedMotion.matches) target.classList.add("has-revealed");
    }
  }, { threshold: 0.12 });
  document.querySelectorAll("[data-home-reveal]").forEach(element => observer.observe(element));
}

function setUpDepth() {
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const scene = document.querySelector(".phones");
  const surfaces = [scene, ...document.querySelectorAll(".depth-card")];

  for (const surface of surfaces) {
    let frame = null;
    let pointer;

    function reset() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      surface.style.removeProperty("--depth-x");
      surface.style.removeProperty("--depth-y");
    }

    surface.addEventListener("pointermove", event => {
      if (!finePointer.matches || reducedMotion.matches || event.pointerType === "touch") return;
      pointer = event;
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const bounds = surface.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, 2 * (pointer.clientX - bounds.left) / bounds.width - 1));
        const y = Math.max(-1, Math.min(1, 2 * (pointer.clientY - bounds.top) / bounds.height - 1));
        surface.style.setProperty("--depth-x", x.toFixed(3));
        surface.style.setProperty("--depth-y", y.toFixed(3));
      });
    });
    surface.addEventListener("pointerleave", reset);
    surface.addEventListener("pointercancel", reset);
    reducedMotion.addEventListener?.("change", reset);
    finePointer.addEventListener?.("change", reset);
  }
}

// Desktop pointer movement and a working observer are optional enhancements.
startIntro();
setUpDepth();
setUpReveals();
