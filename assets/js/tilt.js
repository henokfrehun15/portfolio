/* ==========================================================================
   SIGNAL / STRUCTURE — project card tilt
   Small physical response to the pointer (max 4deg). Disabled for touch
   devices and for visitors who prefer reduced motion.
   ========================================================================== */

const MAX_TILT = 4;

export function initTilt() {
  const cards = Array.from(document.querySelectorAll("[data-tilt]"));
  if (!cards.length) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  if (reduceMotion.matches || !finePointer.matches) return;

  cards.forEach((card) => {
    const frame = card.querySelector(".project-frame");
    if (!frame) return;

    let frameId = 0;

    function reset() {
      cancelAnimationFrame(frameId);
      frame.style.setProperty("--tilt-x", "0deg");
      frame.style.setProperty("--tilt-y", "0deg");
    }

    card.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse") return;
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;

        cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(() => {
          frame.style.setProperty("--tilt-y", `${(x * MAX_TILT * 2).toFixed(2)}deg`);
          frame.style.setProperty("--tilt-x", `${(-y * MAX_TILT * 2).toFixed(2)}deg`);
        });
      },
      { passive: true }
    );

    card.addEventListener("pointerleave", reset);
    card.addEventListener("blur", reset, true);
  });
}
