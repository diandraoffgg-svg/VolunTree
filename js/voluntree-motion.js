// Load after first paint. All content already works with ordinary browser scrolling.
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let libraries;
let generation = 0;
let stop = () => {};

function loadScript(url, globalName) {
    if (window[globalName]) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.onload = () => window[globalName] ? resolve() : reject(new Error(globalName));
        script.onerror = () => reject(new Error(globalName));
        document.head.append(script);
    });
}

async function loadLibraries() {
    const gsapBase = "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/";
    await Promise.all([
        loadScript(gsapBase + "gsap.min.js", "gsap")
            .then(() => loadScript(gsapBase + "ScrollTrigger.min.js", "ScrollTrigger")),
        loadScript("https://cdn.jsdelivr.net/npm/lenis@1.3.30/dist/lenis.min.js", "Lenis")
    ]);
}

function start(main) {
    const { gsap, ScrollTrigger, Lenis } = window;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
        autoRaf: false,
        lerp: 0.14,
        syncTouch: false,
        allowNestedScroll: true,
        anchors: false
    });
    const tick = seconds => lenis.raf(seconds * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);

    // Animate only static text or story/card headings. Existing carousel and
    // parallax transforms keep control of their own elements.
    const selector = "h1, .section-title, .story-row h2, .op-card h2, .info-body h2";
    const pending = new Map();
    const active = new Set();
    const seen = new WeakSet();
    let frame = 0;

    function register(node) {
        if (seen.has(node) || !node.getClientRects().length) return;
        seen.add(node);
        if (node.getBoundingClientRect().top < innerHeight) return;
        const trigger = ScrollTrigger.create({
            trigger: node,
            start: "top 98%",
            once: true,
            onEnter() {
                pending.delete(node);
                const animation = gsap.from(node, {
                    y: 10, opacity: 0.82, duration: 0.38, ease: "power2.out",
                    immediateRender: false,
                    onComplete() { animation.revert(); active.delete(animation); }
                });
                active.add(animation);
            }
        });
        pending.set(node, trigger);
    }
    function scan() {
        frame = 0;
        for (const [node, trigger] of pending) {
            if (!node.isConnected || !node.getClientRects().length) {
                trigger.kill();
                pending.delete(node);
                seen.delete(node);
            }
        }
        main.querySelectorAll(selector).forEach(register);
        ScrollTrigger.refresh();
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(scan);
    }
    scan();
    const changes = new MutationObserver(schedule);
    changes.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
    const resize = new ResizeObserver(schedule);
    resize.observe(main);
    return () => {
        changes.disconnect();
        resize.disconnect();
        cancelAnimationFrame(frame);
        pending.forEach(trigger => trigger.kill());
        active.forEach(animation => animation.revert());
        gsap.ticker.remove(tick);
        lenis.destroy();
    };
}

async function update() {
    const version = ++generation;
    stop();
    stop = () => {};
    const main = document.querySelector("main") || document.body;
    if (preference.matches) return;
    try {
        libraries ??= loadLibraries();
        await libraries;
        if (version === generation && !preference.matches) stop = start(main);
    } catch {
        libraries = null;
    }
}

const css = document.createElement("style");
css.textContent = `
    html.lenis, html.lenis body { height: auto; }
    html.lenis.lenis-smooth { scroll-behavior: auto !important; }
    @media (prefers-reduced-motion: reduce) {
        html { scroll-behavior: auto !important; }
    }
`;
document.head.append(css);
preference.addEventListener("change", update);
requestAnimationFrame(update);
