// Wait for React to commit the next panel before moving keyboard focus.
export function focusGardenStep(resolveTarget) {
    window.requestAnimationFrame(() => {
        const target = resolveTarget();
        if (!target) return;

        const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start", behavior: reducedMotion ? "instant" : "smooth" });
    });
}
