const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(hover: hover) and (pointer: fine)");
const scripts = new Map();
const lightDevice = () => !desktop.matches || navigator.connection?.saveData ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2);
const release = "../js/vendor/";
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
        lerp: 0.13,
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

// A card (or a form) enters as one surface. Its children inherit the entrance.
const cards = ".volunteer-card,.op-card,.saved-card";
const groups = [cards, ".vt-card", ".vt-hero", ".podium-team", ".quiz-options", ".story-row", ".experience-card", ".feature-card",
    ".write-invite",
    ".identity", "form", ".footer-links",
    ".footer-brand", ".footer-bottom"].join(",");
const targets = [groups, "h1", "h2", "h3", "p", "figure", "fieldset",
    ".directory-toolbar", ".featured-footer", ".community-invitation > a"].join(",");
const excluded = ".site-header,.hero-track,.gallery-section,template,dialog,.quiz-background,.experience-background,[role=status],[aria-live]";

function entrances(root) {
    const played = new WeakSet();
    const observed = new Set();
    const running = new Map();
    const nextStart = new WeakMap();

    function release(node) {
        observer.unobserve(node);
        observed.delete(node);
    }
    function reveal(node, delay) {
        played.add(node);
        release(node);
        if (window.gsap && !node.matches(".volunteer-card")) {
            const done = () => running.delete(node);
            const tween = window.gsap.from(node, {y:14, opacity:.72, duration:.42, delay:delay/1000,
                ease:"power2.out", clearProps:"opacity,transform", onComplete:done, onInterrupt:done});
            running.set(node, {cancel:()=>tween.revert(), finish:()=>tween.progress(1)});
            return;
        }
        const carousel = node.matches(".volunteer-card");
        const card = node.matches(cards);
        // Individual translate keeps carousel transforms and hover scaling intact.
        // The carousel owns the opacity of its previous/current/next cards.
        const heading = node.matches("h1,h2,h3");
        const photo = node.matches("figure");
        const duration = card ? 760 : heading ? 700 : 600;
        const travel = card ? 52 : heading ? 40 : photo ? 32 : 24;
        const distance = lightDevice() ? Math.round(travel * 0.72) : travel;
        const from = { translate: `0 ${distance}px`, offset: 0, easing: "cubic-bezier(.22,.61,.28,1)" };
        const end = { translate: "0 0", offset: 1 };
        const frames = [from];
        if (!carousel) {
            from.opacity = 0.65;
            // A property-specific keyframe finishes the fade early while
            // translation continues uninterrupted to the final keyframe.
            frames.push({ opacity: 1, offset: 140 / duration });
            end.opacity = 1;
        }
        frames.push(end);
        const animation = node.animate(frames, { duration, delay, fill: "backwards" });
        running.set(node, animation);
        animation.onfinish = animation.oncancel = () => running.delete(node);
    }
    function intersect(entries) {
        const batches = new Map();
        for (const entry of entries) {
            const node = entry.target;
            if (!entry.isIntersecting || !node.isConnected || played.has(node) ||
                node.matches(".card-hidden") || !observed.has(node)) continue;
            if (!node.matches(cards)) {
                // Give the headline a short lead over its supporting copy.
                const intro = node.closest("hgroup,.about-content,.quiz-content,.featured-heading,.experience-heading");
                const delay = intro && node.matches("p:not(.eyebrow)") ? 75 :
                    intro && node.matches("h1,h2") ? 20 : 0;
                reveal(node, delay);
                continue;
            }
            const list = node.closest("ul,ol") || node.parentElement;
            if (!batches.has(list)) batches.set(list, []);
            batches.get(list).push(entry);
        }
        for (const [list, batch] of batches) {
            // Use observer geometry, which already reflects the two-row directory.
            batch.sort((a,b) => Math.round(a.boundingClientRect.top - b.boundingClientRect.top)
                || a.boundingClientRect.left - b.boundingClientRect.left);
            const now = performance.now();
            const start = Math.max(0, Math.min(75, (nextStart.get(list) || 0) - now));
            const step = Math.min(75, 300 / Math.max(1, batch.length - 1));
            batch.forEach((entry,i) => reveal(entry.target, start + step * i));
            nextStart.set(list, now + start + step * batch.length);
        }
    }
    const observer = new IntersectionObserver(intersect, { rootMargin: "0px 0px -2% 0px" });

    function watch(node) {
        if (played.has(node) || observed.has(node) || node.matches(".card-hidden") ||
            node.closest(excluded) || node.parentElement?.closest(groups)) return;
        observed.add(node);
        observer.observe(node);
    }
    function finishFocused(event) {
        // An element reached by keyboard should be fully visible immediately.
        for (let node = event.target; node && node !== root; node = node.parentElement) {
            const animation = running.get(node);
            if (animation) animation.finish();
        }
    }
    root.addEventListener("focusin", finishFocused);
    function visit(branch, action) {
        if (branch.nodeType !== 1) return;
        if (branch.matches(targets)) {
            action(branch);
            if (branch.matches(groups)) return;
        }
        branch.querySelectorAll(targets).forEach(action);
    }
    // Include semantic content, but exclude the repeating gallery and hero images.
    root.querySelectorAll(targets).forEach(watch);
    const changes = new MutationObserver(records => {
        for (const record of records) {
            if (record.type === "attributes") {
                const card = record.target;
                if (!card.matches(".volunteer-card")) continue;
                if (card.matches(".card-hidden")) release(card);
                else watch(card);
                continue;
            }
            for (const branch of record.removedNodes) visit(branch, node => {
                release(node);
                running.get(node)?.cancel();
            });
            for (const branch of record.addedNodes) visit(branch, watch);
        }
    });
    const feeds = ".vt-container,#interest-form,#quiz-result,#stories,#results,#saved,#reader,#opportunity,#experience-track,#volunteer-card-track";
    root.querySelectorAll(feeds).forEach(feed => {
        const options = { childList: true, subtree: true };
        if (feed.id === "volunteer-card-track") options.attributeFilter = ["class"];
        changes.observe(feed, options);
    });

    return { claim(node) {
        if (!observed.has(node) || played.has(node)) return false;
        release(node);
        played.add(node);
        return true;
    }, stop() {
        observer.disconnect();
        changes.disconnect();
        root.removeEventListener("focusin", finishFocused);
        running.forEach(animation => animation.cancel());
        running.clear();
        observed.clear();
    } };
}

async function update() {
    const version = ++revision;
    dispose();
    const cleanup = [];
    dispose = () => cleanup.splice(0).forEach(run => run());
    if (reduced.matches) return;
    // Start native entrances immediately, including before CDN scripts arrive.
    const native = entrances(document.body);
    cleanup.push(native.stop);
    if (lightDevice()) return;
    async function animate() {
        // Only below-fold standalone section titles need the scroll plugin.
        const titles = [...document.querySelectorAll(".section-title")].filter(title =>
            !title.parentElement?.closest(groups) && title.getBoundingClientRect().top > innerHeight);
        const hasBanner = Boolean(document.querySelector(".hero-track"));
        if (!titles.length && !hasBanner) return;
        const engine = await library("gsap", "gsap@3.13.0/dist/gsap.min.js");
        const trigger = await library("ScrollTrigger", "gsap@3.13.0/dist/ScrollTrigger.min.js");
        if (version !== revision) return;
        engine.registerPlugin(trigger);

        // Share the existing ScrollTrigger instance with the homepage slideshow.
        if (hasBanner) {
            const setDriver = detail => window.dispatchEvent(
                new CustomEvent("voluntree:scroll-driver", { detail })
            );
            setDriver(trigger);
            cleanup.push(() => setDriver(null));
        }
        const context = engine.context(() => {
            for (const title of titles) {
                if (!native.claim(title)) continue;
                const entrance = engine.timeline({
                    scrollTrigger: { trigger: title, start: "top 97%", once: true }
                });
                entrance.from(title, { y: 40, duration: 0.7, ease: "power2.out",
                    immediateRender: false, clearProps: "transform" }, 0);
                entrance.from(title, { opacity: 0.65, duration: 0.14, ease: "power1.out",
                    immediateRender: false, clearProps: "opacity" }, 0);
            }
        });
        cleanup.push(() => context.revert());
    }
    async function scroll() {
        if (!desktop.matches) return;
        const Lenis = await library("Lenis", "lenis@1.3.30/dist/lenis.min.js");
        if (version === revision) cleanup.push(wheelScrolling(Lenis));
    }
    const enhance = async () => {
        if (version !== revision) return;
        const results = await Promise.allSettled([animate(), scroll()]);
        for (const result of results) {
            if (result.status === "rejected") console.warn("[VolunTree motion]", result.reason);
        }
    };
    if ("requestIdleCallback" in window) {
        const idle = window.requestIdleCallback(enhance, { timeout: 1600 });
        cleanup.push(() => window.cancelIdleCallback(idle));
    } else {
        const timer = setTimeout(enhance, 400);
        cleanup.push(() => clearTimeout(timer));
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
