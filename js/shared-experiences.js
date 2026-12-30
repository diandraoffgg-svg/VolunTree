import { t } from "./i18n.js";
// Shared experiences carousel
(() => {
    const track = document.getElementById('experience-track');
    const prev = document.getElementById('experience-prev');
    const next = document.getElementById('experience-next');
    const controls = document.querySelector('.story-controls');
    if (!track || !prev || !next || !controls) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let data = [];
    let cards = [],
        index = 0,
        target = null,
        dragging = false,
        startX = 0,
        startScroll = 0,
        timer;
    let offsets = null;
    let scrollFrame = 0;
    function position(i) {
        if (!offsets) {
            const first = cards[0]?.offsetLeft || 0;
            offsets = cards.map(card => card.offsetLeft - first);
        }
        return offsets[i] ?? 0;
    }
    function syncControls() {
        controls.hidden = cards.length < 2 || track.scrollWidth <= track.clientWidth + 1;
    }
    function nearest() {
        const left = track.scrollLeft;
        let low = 0, high = cards.length - 1;
        while (low < high) {
            const mid = Math.floor((low + high) / 2);
            if (position(mid) < left) low = mid + 1;
            else high = mid;
        }
        return low && left - position(low - 1) <= position(low) - left ? low - 1 : low;
    }
    function go(i) {
        if (!cards.length) return;
        index = (i + cards.length) % cards.length;
        target = index;
        track.scrollTo({
            left: position(index),
            behavior: motion.matches ? 'instant' : 'smooth'
        });
        syncControls();
        clearTimeout(timer);
        timer = setTimeout(() => {
            target = null;
            index = nearest();
            syncControls();
        }, 800);
    }
    function createCard(item) {
        const card = document.createElement('li');
        card.className = 'experience-card';
        card.innerHTML = '<header class="experience-profile"><figure class="experience-avatar"></figure><section class="experience-profile-info"><h3 class="experience-name"></h3><p class="experience-role"></p></section></header><span class="experience-quote" aria-hidden="true">“</span><blockquote class="experience-text"></blockquote>';
        const name = String(item.author_name || t('Volunteer'));
        const avatar = card.querySelector('.experience-avatar');
        avatar.textContent = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('') || 'V';
        const heading = card.querySelector('.experience-name');
        if (item.id && item.title) {
            const link = document.createElement('a');
            link.href = './community.html?' + new URLSearchParams({ id: item.id });
            link.textContent = item.title;
            heading.append(link);
        } else {
            heading.textContent = name;
        }
        card.querySelector('.experience-role').textContent = [name, item.role].filter(Boolean).join(' · ');
        card.querySelector('.experience-text').textContent = item.content || '';
        if (item.avatar_url) {
            try {
                const url = new URL(item.avatar_url, document.baseURI);
                if (['http:', 'https:'].includes(url.protocol) || url.href.startsWith('data:image/jpeg;base64,')) {
                    const img = document.createElement('img');
                    img.referrerPolicy = 'no-referrer';
                    img.src = url.href;
                    img.alt = '';
                    img.draggable = false;
                    img.addEventListener('error', () => img.remove(), {
                        once: true
                    });
                    avatar.append(img);
                }
            } catch { }
        }
        return card;
    }
    function render() {
        clearTimeout(timer);
        target = null;
        index = 0;
        dragging = false;
        track.classList.remove('is-dragging');
        offsets = null;
        cards = data.map(createCard);
        track.replaceChildren(...cards);
        track.classList.toggle('is-empty', !cards.length);
        if (!cards.length) {
            const empty = document.createElement('li');
            empty.className = 'experience-empty';
            empty.textContent = t('No shared experiences yet. Share your story!');
            track.append(empty);
        }
        prev.disabled = next.disabled = cards.length <= 1;
        track.scrollTo({
            left: 0,
            behavior: 'instant'
        });
        syncControls();
    }
    prev.onclick = () => go(index - 1);
    next.onclick = () => go(index + 1);
    track.addEventListener('scroll', () => {
        if (target !== null || scrollFrame) return;
        scrollFrame = requestAnimationFrame(() => {
            scrollFrame = 0;
            if (target !== null) return;
            index = nearest();
            syncControls();
        });
    }, {
        passive: true
    });
    function manual() {
        clearTimeout(timer);
        target = null;
    }
    track.addEventListener('wheel', manual, {
        passive: true
    });
    track.addEventListener('touchstart', manual, {
        passive: true
    });
    track.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || cards.length <= 1) return;
        manual();
        dragging = true;
        startX = e.clientX;
        startScroll = track.scrollLeft;
        track.classList.add('is-dragging');
        track.setPointerCapture(e.pointerId);
    });
    track.addEventListener('pointermove', e => {
        if (dragging) track.scrollLeft = startScroll + startX - e.clientX;
    });
    function stop() {
        if (!dragging) return;
        dragging = false;
        const i = nearest();
        track.classList.remove('is-dragging');
        go(i);
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(event => track.addEventListener(event, stop));
    track.addEventListener('keydown', e => {
        if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            go(index + (e.key === 'ArrowRight' ? 1 : -1));
        }
    });
    function resizeTrack() {
        syncControls();
        offsets = null;
        track.scrollTo({ left: position(index), behavior: 'instant' });
    }
    window.addEventListener('resize', resizeTrack);
    if (typeof ResizeObserver === 'function') new ResizeObserver(resizeTrack).observe(track);
    window.setSharedExperiences = items => {
        data = Array.isArray(items) ? items.filter(item => item && String(item.status).trim().toLowerCase() === 'approved') : [];
        render();
    };
    window.appendSharedExperiences = items => {
        const approved = items.filter(item => item.status === 'approved');
        const added = approved.map(createCard);
        data.push(...approved);
        cards.push(...added);
        offsets = null;
        track.append(...added);
        prev.disabled = next.disabled = cards.length <= 1;
        syncControls();
    };
    prev.disabled = next.disabled = true;
})();
