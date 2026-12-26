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

    // Pause both photo loops without disabling manual scrolling.
    const control = document.querySelector("#pause-photos");
    let paused = false;
    control?.addEventListener("click", () => {
        paused = !paused;
        sync();
    });

    let height = hero?.offsetHeight || 0;
    let mobile = hero?.clientWidth < 680;
    let lastOffset = -1;
    let frame = 0;
    // Both drivers use the same distance so loading ScrollTrigger does not shift the photo.
    let trigger = null;
    function paint(progress) {
        const offset = reduced.matches ? 0 : progress * height * (mobile ? 0.24 : 0.34);
        if (offset !== lastOffset && track) {
            track.style.setProperty("--hero-offset", offset + "px");
            hero.style.setProperty("--wave-lift", (-offset * 0.16) + "px");
            lastOffset = offset;
        }
    }

    // The native path is also used while the optional desktop libraries load.
    function position() {
        frame = 0;
        if (!trigger) paint(Math.min(1, Math.max(0, scrollY / (height || 1))));
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(position);
    }
    function sync() {
        if (control) {
            control.hidden = reduced.matches;
            control.setAttribute("aria-pressed", String(paused));
            const id = document.documentElement.lang === "id";
            control.textContent = paused ? (id ? "Lanjutkan foto" : "Resume photos")
                : (id ? "Jeda foto" : "Pause photos");
        }
        for (const [region, elements] of loops) {
            const play = !paused && near.has(region) && !document.hidden && !reduced.matches;
            for (const element of elements) {
                if (play) element.style.removeProperty("animation-play-state");
                else element.style.animationPlayState = "paused";
            }
        }
        window.removeEventListener("scroll", schedule);
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (track && !trigger && near.has(hero) && !document.hidden && !reduced.matches) {
            window.addEventListener("scroll", schedule, { passive: true });
            schedule();
        } else if (reduced.matches) position();
    }

    // Take over scrolling only while the shared motion module is active.
    if (hero && track) {
        window.addEventListener("voluntree:scroll-driver", ({ detail: driver }) => {
            trigger?.kill();
            trigger = null;
            if (driver && !reduced.matches) {
                trigger = driver.create({
                    id: "voluntree-hero",
                    trigger: hero,
                    start: 0,
                    end: () => Math.max(1, height),
                    onUpdate: self => paint(self.progress),
                    onRefresh: self => paint(self.progress)
                });
                paint(trigger.progress);
            }
            sync();
        });
    }

    // Pause repeating animations once they leave the viewport.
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
            mobile = hero.clientWidth < 680;
            if (trigger) trigger.refresh();
            else if (near.has(hero) && !document.hidden) schedule();
        });
        resize.observe(hero);
    }
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
})();
