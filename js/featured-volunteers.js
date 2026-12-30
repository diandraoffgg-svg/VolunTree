import { showCover } from "./services/opportunity-cover.js";
import { t, locale } from "./i18n.js";
// Featured opportunities
(() => {
    const track = document.getElementById('volunteer-card-track');
    const filters = [...document.querySelectorAll('.volunteer-switch .scope-button')];
    if (!track || !filters.length) return;
    const fallback = '../assets/images/stories/classroom.webp';
    let labels = new Map();
    let data = [], demo = true, scope = 'local';
    const normalize = value => String(value || '').trim().toLowerCase().replace(/^lokal$/, 'local');
    const pin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
    const calendar = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>';
    function imageURL(value) {
        try {
            const url = new URL(value || fallback, document.baseURI);
            if (['http:', 'https:'].includes(url.protocol)) return url.href;
        } catch { }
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
        <article class="adventure-inner">
          <figure class="adventure-image">
            <img loading="lazy" decoding="async" alt="">

          </figure>
          <div class="adventure-content">
            <span class="adventure-label"></span>
            <h3 class="adventure-title">
            </h3>
            <p class="adventure-description">
            </p>
            <footer class="adventure-footer">
              <ul class="adventure-details">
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
              <a class="adventure-more">
                ${t("Learn more")}
              </a>
            </footer>
          </div>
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
        set('.adventure-title', item.title || t('Volunteer opportunity'));
        set('.adventure-description', item.description || t('More information coming soon.'));
        set('.adventure-label', (labels.get(item.category_id) || (scope === 'local' ? t('Local') : 'Global')) + (demo ? t(' · Sample') : ''));
        set('.volunteer-location', item.location || t('Location to be announced'));
        set('.volunteer-date', dateLabel(item.start_date));
        card.querySelector('.adventure-more').href = './opportunity.html?' + new URLSearchParams({ id: item.id });
        // Keep the real detail link usable by keyboard and touch.
        const activate = () => {
            if (card.classList.contains('is-featured')) return;
            track.querySelector('.is-featured')?.classList.remove('is-featured');
            card.classList.add('is-featured');
        };
        card.addEventListener('pointerenter', activate);
        card.addEventListener('focusin', activate);
        return card;
    }
    function render() {
        const cards = data.filter(item => normalize(item.scope) === scope).map(createCard);
        cards[Math.floor(cards.length / 2)]?.classList.add('is-featured');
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
    window.setFeaturedOpportunities = (items, preview = false, categories = new Map()) => {
        labels = categories;
        demo = preview;
        data = Array.isArray(items) ? items.filter(item => item && normalize(item.status) === 'approved') : [];
        render();
    };
    render();
})();
