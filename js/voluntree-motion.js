const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(hover: hover) and (pointer: fine)");
const scripts = new Map();
const release = "https://cdn.jsdelivr.net/npm/";
let revision = 0;
let dispose = () => {};

function library(name, path) {
    if (window[name]) return Promise.resolve(window[name]);
    if (scripts.has(name)) return scripts.get(name);
    const script = document.createElement("script");
    const result = new Promise((resolve, reject) => {
        script.onload = () => window[name] ? resolve(window[name]) : failed();
        script.onerror = failed;
        function failed() {
            scripts.delete(name);
            script.remove();
            reject(new Error(name + " could not load."));
        }
        script.src = release + path;
        document.head.append(script);
    });
    scripts.set(name, result);
    return result;
}

// Drive Lenis only while a wheel gesture is being processed.
function wheelScrolling(Lenis) {
    const lenis = new Lenis({
        autoRaf: false,
        lerp: 0.17,
        syncTouch: false,
        prevent: node => node.matches?.(
            "textarea,select,dialog,[role=dialog],[data-lenis-prevent],.results,.experience-track,.nav-links"
        )
    });
    let frame = 0;
    function advance(time) {
        frame = 0;
        lenis.raf(time);
        if (lenis.isScrolling === "smooth") wake();
    }
    function wake() {
        if (!frame) frame = requestAnimationFrame(advance);
    }
    lenis.on("virtual-scroll", wake);
    return () => {
        cancelAnimationFrame(frame);
        lenis.destroy();
    };
}

function entrances(main, gsap, ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const seen = new WeakSet();
    const active = new Set();
    const triggers = [];
    const selector = "h1,.feature-card h2,.story-row header,.op-card h2,#saved h2,.volunteer-card-title,.experience-profile,.info-body h2,.identity h2,.write-invite h2,#reader > p";

    function show(node, delay = 0) {
        if (seen.has(node)) return;
        seen.add(node);
        const title = node.matches("h1");
        const animation = gsap.from(node, {
            y: title ? 32 : 22,
            opacity: title ? 0.22 : 0.38,
            duration: title ? 0.68 : 0.48,
            delay,
            ease: "power3.out",
            onComplete() {
                animation.revert();
                active.delete(animation);
            }
        });
        active.add(animation);
    }

    // Only the fixed section headings need ScrollTrigger positions.
    for (const heading of main.querySelectorAll(".section-title")) {
        triggers.push(ScrollTrigger.create({
            trigger: heading, start: "top 95%", once: true,
            onEnter: () => show(heading)
        }));
    }

    const observer = new IntersectionObserver(entries => {
        let stagger = 0;
        for (const entry of entries) {
            if (!entry.isIntersecting || !entry.target.textContent.trim()) continue;
            observer.unobserve(entry.target);
            show(entry.target, Math.min(0.09, stagger++ * 0.03));
        }
    });
    function visit(branch, register) {
        if (branch.nodeType !== 1) return;
        if (branch.matches(selector)) register(branch);
        branch.querySelectorAll(selector).forEach(register);
    }
    const observe = node => { if (!seen.has(node)) observer.observe(node); };
    main.querySelectorAll(selector).forEach(observe);

    // Watch only containers populated by the site's data scripts. Each update
    // visits the affected branches, never all the headings on the page.
    const changes = new MutationObserver(records => {
        for (const record of records) {
            record.removedNodes.forEach(node => visit(node, child => observer.unobserve(child)));
            record.addedNodes.forEach(node => visit(node, observe));
            if (record.target.matches?.(selector)) observe(record.target);
        }
    });
    const feeds = "#stories,#results,#saved,#reader,#opportunity,#experience-track,#volunteer-card-track";
    main.querySelectorAll(feeds).forEach(feed =>
        changes.observe(feed, { childList: true, subtree: true })
    );

    return () => {
        changes.disconnect();
        observer.disconnect();
        triggers.forEach(trigger => trigger.kill());
        active.forEach(animation => animation.revert());
    };
}

async function update() {
    const version = ++revision;
    dispose();
    const cleanup = [];
    dispose = () => cleanup.splice(0).forEach(run => run());
    if (reduced.matches) return;

    const main = document.querySelector("main") || document.body;
    const animate = async () => {
        const gsap = await library("gsap", "gsap@3.13.0/dist/gsap.min.js");
        const trigger = await library("ScrollTrigger", "gsap@3.13.0/dist/ScrollTrigger.min.js");
        if (version === revision) cleanup.push(entrances(main, gsap, trigger));
    };
    const scroll = async () => {
        if (!desktop.matches) return;
        const Lenis = await library("Lenis", "lenis@1.3.30/dist/lenis.min.js");
        if (version === revision) cleanup.push(wheelScrolling(Lenis));
    };
    const results = await Promise.allSettled([animate(), scroll()]);
    for (const result of results) {
        if (result.status === "rejected") console.warn("[VolunTree motion]", result.reason);
    }
}

const style = document.createElement("style");
style.textContent = `
    html.lenis.lenis-smooth { scroll-behavior: auto !important; }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto !important; } }
`;
document.head.append(style);
reduced.addEventListener("change", update);
desktop.addEventListener("change", update);
update();
