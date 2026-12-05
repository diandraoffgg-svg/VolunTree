// Hero parallax
(() => {
    const hero = document.querySelector('.hero');
    const track = document.querySelector('.hero-track');
    if (!hero || !track) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    function update() {
        frame = 0;
        const offset = Math.min(Math.max(window.scrollY, 0), hero.offsetHeight);
        track.style.setProperty('--hero-offset', `${motion.matches ? 0 : offset}px`);
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    update();
})();
