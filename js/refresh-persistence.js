(() => {
    "use strict";

    if (window.__vtRefreshPersistence) return;
    window.__vtRefreshPersistence = true;

    const PREFIX = "vt.refresh.position.v1:";
    const MAX_AGE = 30 * 60 * 1000;

    const navigation =
        performance.getEntriesByType("navigation")[0];

    const isReload = navigation
        ? navigation.type === "reload"
        : performance.navigation?.type === 1;

    const routeKey = () =>
        PREFIX + location.pathname +
        location.search + location.hash;

    const initialKey = routeKey();

    let restoring = false;
    let cancelled = false;
    let saved = null;
    let observer = null;
    let resizeObserver = null;
    let retryTimer = null;
    let deadlineTimer = null;
    let pendingFrame = null;

    function read(key) {
        try {
            const data = JSON.parse(
                sessionStorage.getItem(key)
            );

            if (!data ||
                !Number.isFinite(data.y) ||
                data.y < 0 ||
                Date.now() - data.time > MAX_AGE) {
                return null;
            }

            return data;
        } catch {
            return null;
        }
    }

    function save() {
        if (restoring) return;

        try {
            sessionStorage.setItem(
                routeKey(),
                JSON.stringify({
                    x: window.scrollX,
                    y: window.scrollY,
                    time: Date.now()
                })
            );
        } catch {
            // Storage restrictions must not break navigation.
        }
    }

    function finish() {
        restoring = false;

        observer?.disconnect();
        resizeObserver?.disconnect();

        clearInterval(retryTimer);
        clearTimeout(deadlineTimer);

        if (pendingFrame !== null) {
            cancelAnimationFrame(pendingFrame);
            pendingFrame = null;
        }

        save();
    }

    function cancel() {
        if (!restoring) return;

        cancelled = true;
        finish();
    }

    function restore() {
        if (!restoring || cancelled || !saved) return;

        if (routeKey() !== initialKey) {
            cancel();
            return;
        }

        const root = document.scrollingElement;

        if (!root) return;

        const maxY = Math.max(
            0,
            root.scrollHeight - window.innerHeight
        );

        const targetY = Math.min(saved.y, maxY);

        window.scrollTo({
            top: targetY,
            left: saved.x || 0,
            behavior: "instant"
        });
    }

    function scheduleRestore() {
        if (!restoring || pendingFrame !== null) return;

        pendingFrame = requestAnimationFrame(() => {
            pendingFrame = null;
            restore();
        });
    }

    function startRestore() {
        if (!restoring || cancelled) return;

        restore();

        observer = new MutationObserver(scheduleRestore);

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        if ("ResizeObserver" in window) {
            resizeObserver = new ResizeObserver(
                scheduleRestore
            );

            resizeObserver.observe(document.body);
        }

        retryTimer = setInterval(restore, 250);

        deadlineTimer = setTimeout(() => {
            restore();
            finish();
        }, 8000);
    }

    // Only restore after a real browser reload.
    // Normal navigation and browser Back remain native.

    if (isReload) {
        saved = read(initialKey);

        if (saved && saved.y > 0) {
            restoring = true;

            if (document.readyState === "loading") {
                document.addEventListener(
                    "DOMContentLoaded",
                    startRestore,
                    { once: true }
                );
            } else {
                startRestore();
            }
        }
    }

    // Stop restoration as soon as the user interacts.

    for (const event of [
        "wheel",
        "touchstart",
        "pointerdown",
        "keydown"
    ]) {
        window.addEventListener(event, cancel, {
            passive: true
        });
    }

    window.addEventListener("scroll", save, {
        passive: true
    });

    window.addEventListener("pagehide", save);

    window.addEventListener("hashchange", () => {
        cancel();
        save();
    });

    document.addEventListener(
        "visibilitychange",
        () => {
            if (document.visibilityState === "hidden") {
                save();
            }
        }
    );

    window.addEventListener("load", scheduleRestore);

    console.info("[VolunTree] Refresh persistence active.");
})();