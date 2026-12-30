// Optional enhancements. No user data is stored.
(() => {
    const root = document.documentElement;
    const entry = document.currentScript;
    const motion = new URL(entry.dataset.motion, entry.src);
    const net = navigator.connection;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let timer, pending, motionStarted = false, observed = 0;
    const label = document.createElement('div');
    label.setAttribute('role', 'status');
    label.style.cssText = 'position:fixed;bottom:12px;left:12px;z-index:9999;max-width:85vw;background:#173f32;color:white;padding:10px 16px;border-radius:12px;pointer-events:none';
    function choose() {
        if (!navigator.onLine) return 'offline';
        if (net?.saveData || /^(slow-2g|2g|3g)$/.test(net?.effectiveType) || observed > 1800 || net?.rtt > 550) return 'lite';
        if (reduced.matches || observed > 900 || net?.rtt > 250 || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2) return 'balanced';
        return 'normal';
    }
    function apply() {
        const mode = choose();
        root.dataset.vtMode = mode;
        const offline = mode === 'offline';
        if (offline) {
            label.textContent = root.lang.startsWith('id') ? 'Offline. Perubahan belum dapat dikirim.' : 'Offline. Changes cannot be sent.';
            document.body.append(label);
        } else label.remove();
        document.dispatchEvent(new Event('vt-mode'));
        clearTimeout(pending);
        if (!motionStarted && !reduced.matches && (mode === 'normal' || mode === 'balanced')) {
            pending = setTimeout(() => {
                if (document.hidden || choose() !== mode) return;
                motionStarted = true;
                import(motion.href).catch(() => { motionStarted = false });
            }, mode === 'balanced' ? 2200 : 150);
        }
    }
    function update() {
        clearTimeout(timer);
        timer = setTimeout(apply, 1200);
    }
    net?.addEventListener?.('change', update);
    reduced.addEventListener?.('change', update);
    window.addEventListener('offline', apply);
    window.addEventListener('online', () => { observed = 0; apply() });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) apply() });
    const hero = document.querySelector('.hero-track img');
    function measure() {
        const t = performance.getEntriesByName?.(hero.currentSrc)?.[0];
        observed = t?.duration ?? performance.now();
        apply();
    }
    if (hero && !hero.complete) hero.addEventListener('load', measure, { once: true });
    else if (hero) measure();
    if (!root.dataset.vtMode) {
        if (hero) root.dataset.vtMode = choose();
        else apply();
    }
    if (!navigator.onLine) apply();
    if (entry.hasAttribute('data-public-cache') && window.isSecureContext && 'serviceWorker' in navigator) {
        window.addEventListener('load', async () => {
            try {
                const worker = new URL('../html/vt-static.js', entry.src);
                const prior = await navigator.serviceWorker.getRegistration(location.href);
                if (prior && ![prior.active, prior.waiting, prior.installing].some(w => w?.scriptURL === worker.href)) return;
                await navigator.serviceWorker.register(worker, { scope: new URL('./', worker).href, updateViaCache: 'none' });
            } catch {/* Native HTTP cache remains available. */ }
        }, { once: true });
    }
})();
