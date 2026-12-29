import { showCover } from "./services/opportunity-cover.js";
import { t, locale } from "./i18n.js";
// Featured opportunities
(() => {
  const track = document.getElementById('volunteer-card-track');
  const filters = [...document.querySelectorAll('.volunteer-switch .scope-button')];
  if (!track || !filters.length) return;
  const fallback = '../assets/images/stories/classroom.webp';
  let data = [], demo = true, scope = 'local';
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
    card.className = 'volunteer-card';
    card.innerHTML = `
        <article class="volunteer-card-inner">
          <figure class="volunteer-card-image">
            <img loading="lazy" decoding="async" alt="">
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
                ${t("Learn more")}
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
  function render() {
    const cards = data.filter(item => normalize(item.scope) === scope).map(createCard);
    if (!cards.length) {
      const empty = document.createElement('li');
      empty.className = 'volunteer-empty-state';
      empty.textContent = t('No featured opportunities available yet.');
      cards.push(empty);
    }
    track.replaceChildren(...cards);
    track.scrollLeft = 0;
  }
  filters.forEach(button => button.onclick = () => {
    if (scope === button.dataset.scope) return;
    scope = button.dataset.scope;
    filters.forEach(b => {
      b.classList.toggle('scope-active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
    render();
  });
  window.setFeaturedOpportunities = (items, preview = false) => {
    demo = preview;
    data = Array.isArray(items) ? items.filter(item => item && normalize(item.status) === 'approved') : [];
    render();
  };
  render();
})();
