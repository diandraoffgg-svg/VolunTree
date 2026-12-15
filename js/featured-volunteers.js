import { showCover } from "./services/opportunity-cover.js";
import { t, locale } from "./i18n.js";
// Featured volunteer carousel
(() => {
  const track = document.getElementById('volunteer-card-track');
  const dots = document.getElementById('volunteer-pagination');
  const prev = document.getElementById('volunteer-prev');
  const next = document.getElementById('volunteer-next');
  const filters = [...document.querySelectorAll('.volunteer-switch .scope-button')];
  if (!track || !dots || !prev || !next || !filters.length) return;
  const fallback = '../assets/images/voluntree-responsive/7806137c87502f048a2e-960.webp';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let data = [],
    demo = true,
    scope = 'local',
    cards = [],
    index = 0,
    timer = 0,
    busy = false;
  const normalize = value => String(value || '').trim().toLowerCase().replace(/^lokal$/, 'local');
  const pin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  const calendar = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>';
  function imageURL(value) {
    try {
      const url = new URL(value || fallback, document.baseURI);
      if (['http:', 'https:'].includes(url.protocol)) return url.href;
    } catch {}
    return fallback;
  }
  function dateLabel(value) {
    const date = new Date(value || 'invalid');
    return Number.isNaN(date.getTime()) ? t('Date to be announced') : date.toLocaleDateString(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }
  function createCard(item) {
    const card = document.createElement('li');
    card.className = 'volunteer-card card-hidden';
    card.innerHTML = `
        <article class="volunteer-card-inner">
          <figure class="volunteer-card-image">
            <img alt="">
            <span class="volunteer-scope-label">
            </span>
          </figure>
          <section class="volunteer-card-content">
            <h3 class="volunteer-card-title">
            </h3>
            <p class="volunteer-card-description">
            </p>
            <footer class="volunteer-card-footer">
              <ul class="volunteer-card-details">
                <li>
                  ${pin}
                  <span class="volunteer-location">
                  </span>
                </li>
                <li>
                  ${calendar}
                  <span class="volunteer-date">
                  </span>
                </li>
              </ul>
              <a class="volunteer-learn-more">
                ${t("Learn more ↗")}
              </a>
            </footer>
          </section>
        </article>
    `;
    const img = card.querySelector('img');
    img.src = imageURL(item.image_url);
    showCover(img, item);
    img.alt = item.title || t('Volunteer opportunity');
    img.addEventListener('error', () => {
      img.src = fallback;
    }, {
      once: true
    });
    const set = (selector, value) => card.querySelector(selector).textContent = value;
    set('.volunteer-card-title', item.title || t('Volunteer opportunity'));
    set('.volunteer-card-description', item.description || t('More information coming soon.'));
    set('.volunteer-scope-label', (scope === 'local' ? t('Local') : 'Global') + (demo ? t(' · Sample') : ''));
    set('.volunteer-location', item.location || t('Location to be announced'));
    set('.volunteer-date', dateLabel(item.start_date));
    card.querySelector('.volunteer-learn-more').href = './opportunity.html?' + new URLSearchParams({ id: item.id });
    return card;
  }
  function positions() {
    const n = cards.length;
    cards.forEach((card, i) => {
      const distance = (i - index + n) % n;
      const pos = distance === 0 ? 'current' : distance === 1 ? 'next' : distance === n - 1 ? 'previous' : 'hidden';
      card.className = `volunteer-card card-${pos}`;
      card.inert = pos !== 'current';
      card.setAttribute('aria-hidden', String(pos !== 'current'));
    });
    [...dots.children].forEach((dot, i) => {
      dot.classList.toggle('pagination-active', i === index);
      if (i === index) dot.setAttribute('aria-current', 'true');else dot.removeAttribute('aria-current');
    });
  }
  function select(i) {
    if (cards.length <= 1 || busy) return;
    const n = cards.length,
      target = (i + n) % n;
    if (target === index) return;
    const focusInside = track.contains(document.activeElement);
    busy = true;
    index = target;
    positions();
    if (focusInside) cards[index].querySelector('.volunteer-learn-more').focus({
      preventScroll: true
    });
    timer = setTimeout(() => busy = false, motion.matches ? 0 : 650);
  }
  function render() {
    clearTimeout(timer);
    busy = false;
    index = 0;
    track.classList.add('is-initializing');
    track.replaceChildren();
    dots.replaceChildren();
    cards = data.filter(item => normalize(item.scope) === scope).map(createCard);
    prev.disabled = next.disabled = cards.length <= 1;
    if (!cards.length) {
      const empty = document.createElement('li');
      empty.className = 'volunteer-empty-state';
      empty.textContent = t('No featured opportunities available yet.');
      track.append(empty);
    } else {
      track.append(...cards);
      if (cards.length > 1) cards.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'pagination-button';
        dot.setAttribute('aria-label', `${t("Show opportunity")} ${i + 1}`);
        dot.onclick = () => select(i);
        dots.append(dot);
      });
      positions();
    }
    void track.offsetWidth;
    track.classList.remove('is-initializing');
  }
  prev.onclick = () => select(index - 1);
  next.onclick = () => select(index + 1);
  filters.forEach(button => button.onclick = () => {
    if (scope === button.dataset.scope) return;
    scope = button.dataset.scope;
    filters.forEach(b => {
      b.classList.toggle('scope-active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
    render();
  });
  track.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      select(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let x = 0,
    y = 0;
  track.addEventListener('touchstart', e => {
    x = e.changedTouches[0].clientX;
    y = e.changedTouches[0].clientY;
  }, {
    passive: true
  });
  track.addEventListener('touchend', e => {
    const dx = x - e.changedTouches[0].clientX,
      dy = y - e.changedTouches[0].clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) select(index + (dx > 0 ? 1 : -1));
  }, {
    passive: true
  });
  window.setFeaturedOpportunities = (items, preview = false) => {
    demo = preview;
    data = Array.isArray(items) ? items.filter(item => item && normalize(item.status) === 'approved') : [];
    render();
  };
  render();
})();
