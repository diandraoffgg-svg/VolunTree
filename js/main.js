// Run the homepage loops near the viewport and suspend them in background tabs.
(() => {
    const hero = document.querySelector(".hero");
    const track = hero?.querySelector(".hero-track");
    const gallery = document.querySelector(".gallery-section");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const near = new Set();
    const loops = new Map();
    if (hero) loops.set(hero, hero.querySelectorAll(".hero-slide"));
    if (gallery) loops.set(gallery, gallery.querySelectorAll(".image-slider"));
    if (!loops.size) return;

    let height = hero?.offsetHeight || 0;
    let lastOffset = -1;
    let frame = 0;
    function position() {
        frame = 0;
        const offset = reduced.matches ? 0 : Math.min(Math.max(scrollY, 0), height);
        if (offset !== lastOffset && track) {
            track.style.setProperty("--hero-offset", offset + "px");
            lastOffset = offset;
        }
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(position);
    }
    function sync() {
        for (const [region, elements] of loops) {
            const play = near.has(region) && !document.hidden && !reduced.matches;
            for (const element of elements) {
                if (play) element.style.removeProperty("animation-play-state");
                else element.style.animationPlayState = "paused";
            }
        }
        window.removeEventListener("scroll", schedule);
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (track && near.has(hero) && !document.hidden && !reduced.matches) {
            window.addEventListener("scroll", schedule, { passive: true });
            schedule();
        } else if (reduced.matches) position();
    }

    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) near.add(entry.target);
            else near.delete(entry.target);
        }
        sync();
    }, { rootMargin: "100px" });
    for (const region of loops.keys()) observer.observe(region);
    if (hero) {
        const resize = new ResizeObserver(() => {
            height = hero.offsetHeight;
            if (near.has(hero) && !document.hidden) schedule();
        });
        resize.observe(hero);
    }
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
})();
