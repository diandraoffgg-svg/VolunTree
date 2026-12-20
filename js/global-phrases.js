/* ==========================================
   GLOBAL PHRASES
   VOLUNTREE LANGUAGE LEARNING
   ========================================== */

const app =
    document.getElementById("phrases-app");

const languageSelect =
    document.getElementById("language-select");

let language =

    localStorage.getItem(
        "vt-mission-language"
    ) === "id"

        ? "id"

        : "en";


/* ==========================================
   PHRASE CATEGORIES
   ========================================== */

const categories = {

    greetings: {

        en: "Greetings",

        id: "Perkenalan",

        icon: "👋"

    },

    teamwork: {

        en: "Teamwork",

        id: "Kerja Sama",

        icon: "🤝"

    },

    leadership: {

        en: "Leadership",

        id: "Kepemimpinan",

        icon: "🌱"

    },

    volunteering: {

        en: "Volunteering",

        id: "Kerelawanan",

        icon: "💚"

    },

    culture: {

        en: "Cultural Exchange",

        id: "Pertukaran Budaya",

        icon: "🌏"

    }

};


/* ==========================================
   PHRASE COLLECTION
   ========================================== */

const phrases = [

    {
        id: 1,

        category: "greetings",

        en: "Nice to meet you!",

        idn: "Senang bertemu denganmu!"
    },

    {
        id: 2,

        category: "greetings",

        en: "Where are you from?",

        idn: "Kamu berasal dari mana?"
    },

    {
        id: 3,

        category: "greetings",

        en: "I'm excited to meet everyone.",

        idn: "Saya senang bisa bertemu dengan kalian semua."
    },

    {
        id: 4,

        category: "greetings",

        en: "Could you introduce yourself?",

        idn: "Bisakah kamu memperkenalkan diri?"
    },

    {
        id: 5,

        category: "teamwork",

        en: "Let's work together.",

        idn: "Mari kita bekerja sama."
    },

    {
        id: 6,

        category: "teamwork",

        en: "How can I contribute to the team?",

        idn: "Bagaimana saya bisa berkontribusi untuk tim?"
    },

    {
        id: 7,

        category: "teamwork",

        en: "What do you think about this idea?",

        idn: "Bagaimana pendapatmu tentang ide ini?"
    },

    {
        id: 8,

        category: "teamwork",

        en: "We can solve this together.",

        idn: "Kita bisa menyelesaikan ini bersama."
    },

    {
        id: 9,

        category: "leadership",

        en: "Everyone's opinion matters.",

        idn: "Pendapat setiap orang itu penting."
    },

    {
        id: 10,

        category: "leadership",

        en: "Let's set a clear goal.",

        idn: "Mari kita menetapkan tujuan yang jelas."
    },

    {
        id: 11,

        category: "leadership",

        en: "I'll take responsibility for this task.",

        idn: "Saya akan bertanggung jawab atas tugas ini."
    },

    {
        id: 12,

        category: "leadership",

        en: "Thank you for your contribution.",

        idn: "Terima kasih atas kontribusimu."
    },

    {
        id: 13,

        category: "volunteering",

        en: "How can I help?",

        idn: "Apa yang bisa saya bantu?"
    },

    {
        id: 14,

        category: "volunteering",

        en: "I'd like to become a volunteer.",

        idn: "Saya ingin menjadi seorang relawan."
    },

    {
        id: 15,

        category: "volunteering",

        en: "What does the community need?",

        idn: "Apa yang dibutuhkan oleh masyarakat?"
    },

    {
        id: 16,

        category: "volunteering",

        en: "Let's make a positive impact.",

        idn: "Mari kita menciptakan dampak positif."
    },

    {
        id: 17,

        category: "culture",

        en: "I'd love to learn about your culture.",

        idn: "Saya ingin mempelajari budayamu."
    },

    {
        id: 18,

        category: "culture",

        en: "Could you explain that more slowly?",

        idn: "Bisakah kamu menjelaskannya dengan lebih pelan?"
    },

    {
        id: 19,

        category: "culture",

        en: "We may have different traditions.",

        idn: "Kita mungkin memiliki tradisi yang berbeda."
    },

    {
        id: 20,

        category: "culture",

        en: "Let's respect each other's differences.",

        idn: "Mari kita saling menghargai perbedaan."

    }

];


/* ==========================================
   UTILITIES
   ========================================== */

function t(en, id) {

    return language === "id" ? id : en;

}

function escapeHTML(value) {

    return String(value ?? "")

        .replaceAll("&", "&amp;")

        .replaceAll("<", "&lt;")

        .replaceAll(">", "&gt;")

        .replaceAll('"', "&quot;")

        .replaceAll("'", "&#39;");

}

function categoryName(slug) {

    return categories[slug]?.[language]

        ?? slug;

}

function mainPhrase(phrase) {

    return language === "id"

        ? phrase.idn

        : phrase.en;

}

function translation(phrase) {

    return language === "id"

        ? phrase.en

        : phrase.idn;

}


/* ==========================================
   PHRASE OF THE DAY
   ========================================== */

function getDailyPhrase() {

    const date = new Date();

    const day = Math.floor(

        Date.UTC(

            date.getFullYear(),

            date.getMonth(),

            date.getDate()

        ) / 86400000

    );

    return phrases[day % phrases.length];

}


/* ==========================================
   LANGUAGE SETTINGS
   ========================================== */

function setupLanguage() {

    document.documentElement.lang = language;

    languageSelect.value = language;

    document.querySelectorAll(

        "[data-en][data-id]"

    ).forEach(element => {

        element.textContent =

            element.dataset[language];

    });

}

languageSelect.addEventListener(

    "change",

    () => {

        language = languageSelect.value;

        localStorage.setItem(

            "vt-mission-language",

            language

        );

        renderPage();

    }

);


/* ==========================================
   DAILY PHRASE
   ========================================== */

function renderDailyPhrase() {

    const phrase = getDailyPhrase();

    return `

        <section class="vt-card"

                 style="margin-bottom:30px"

                 id="daily-phrase">

            <div class="vt-tags">

                <span class="vt-tag language">

                    ${t(
                        "Phrase of the day",
                        "Ungkapan hari ini"
                    )}

                </span>

                <span class="vt-tag">

                    ${escapeHTML(
                        categoryName(phrase.category)
                    )}

                </span>

            </div>


            <div class="vt-icon">

                ${categories[phrase.category].icon}

            </div>


            <h2 lang="${
                language === "id" ? "id" : "en"
            }">

                ${escapeHTML(mainPhrase(phrase))}

            </h2>


            <p class="vt-muted"

               lang="${
                   language === "id" ? "en" : "id"
               }">

                ${escapeHTML(translation(phrase))}

            </p>

        </section>

    `;

}


/* ==========================================
   PHRASE CARD
   ========================================== */

function renderPhraseCard(phrase) {

    return `

        <article class="vt-card phrase-card"

                 data-phrase-id="${phrase.id}">


            <div class="vt-icon">

                ${categories[phrase.category].icon}

            </div>


            <div class="vt-tags">

                <span class="vt-tag language">

                    ${escapeHTML(
                        categoryName(phrase.category)
                    )}

                </span>

            </div>


            <h3 lang="${
                language === "id" ? "id" : "en"
            }">

                ${escapeHTML(mainPhrase(phrase))}

            </h3>


            <details class="vt-notice">

                <summary style="cursor:pointer">

                    ${t(
                        "Reveal translation",
                        "Tampilkan terjemahan"
                    )}

                </summary>

                <p style="margin:12px 0 0"

                   lang="${
                       language === "id" ? "en" : "id"
                   }">

                    ${escapeHTML(
                        translation(phrase)
                    )}

                </p>

            </details>

        </article>

    `;

}


/* ==========================================
   PAGE RENDERING
   ========================================== */

function renderPage() {

    setupLanguage();

    document.title =

        t(
            "Global Phrases",
            "Ungkapan Global"
        )

        + " | VolunTree";


    app.innerHTML = `

        <section class="vt-hero">

            <h1>

                ${t(
                    "Different languages. One shared purpose.",
                    "Berbeda bahasa. Satu tujuan bersama."
                )}

            </h1>

            <p>

                ${t(
                    "Build your confidence in communicating with volunteers and changemakers around the world.",
                    "Bangun kepercayaan dirimu dalam berkomunikasi dengan relawan dan penggerak perubahan dari seluruh dunia."
                )}

            </p>

        </section>


        ${renderDailyPhrase()}


        <section>

            <h2>

                ${t(
                    "Explore useful phrases",
                    "Jelajahi ungkapan bermanfaat"
                )}

            </h2>


            <div class="vt-toolbar"

                 style="grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">


                <input type="search"

                       id="phrase-search"

                       aria-label="${t(
                           "Search phrases",
                           "Cari ungkapan"
                       )}"

                       placeholder="${t(
                           "Search phrases...",
                           "Cari ungkapan..."
                       )}">


                <select id="phrase-category"

                        aria-label="${t(
                            "Phrase category",
                            "Kategori ungkapan"
                        )}">


                    <option value="">

                        ${t(
                            "All categories",
                            "Semua kategori"
                        )}

                    </option>


                    ${Object.keys(categories).map(

                        slug => `

                            <option value="${slug}">

                                ${categoryName(slug)}

                            </option>

                        `

                    ).join("")}

                </select>


                <button id="reveal-all"

                        class="vt-button secondary">

                    ${t(
                        "Reveal all translations",
                        "Tampilkan semua terjemahan"
                    )}

                </button>

            </div>


            <p id="phrase-count"

               class="vt-muted"

               aria-live="polite">

            </p>


            <section id="phrase-grid"

                     class="vt-grid">

            </section>

        </section>


        <section class="vt-hero vt-section">

            <h2>

                ${t(
                    "Put your language skills into action.",
                    "Terapkan kemampuan bahasamu."
                )}

            </h2>

            <p>

                ${t(
                    "Practice intercultural communication through VolunTree's Language missions.",
                    "Praktikkan komunikasi lintas budaya melalui misi Bahasa VolunTree."
                )}

            </p>


            <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">

                <a href="./mission-detail.html?slug=global-introduction"

                   class="vt-button">

                    Global Introduction

                </a>


                <a href="./mission-detail.html?slug=cultural-bridge"

                   class="vt-button secondary">

                    Cultural Bridge

                </a>

            </div>

        </section>

    `;


    bindFilters();

}


/* ==========================================
   SEARCH AND FILTER
   ========================================== */

function bindFilters() {

    const search =
        document.getElementById("phrase-search");

    const category =
        document.getElementById("phrase-category");

    const grid =
        document.getElementById("phrase-grid");

    const count =
        document.getElementById("phrase-count");

    const revealButton =
        document.getElementById("reveal-all");


    function updateRevealButton() {

        const cards = [

            ...grid.querySelectorAll("details")

        ];

        const allOpen =

            cards.length > 0 &&

            cards.every(card => card.open);

        revealButton.disabled = cards.length === 0;

        revealButton.textContent = allOpen

            ? t(

                "Hide all translations",

                "Sembunyikan semua terjemahan"

            )

            : t(

                "Reveal all translations",

                "Tampilkan semua terjemahan"

            );

    }


    function updateCards() {

        const query =

            search.value.trim().toLowerCase();


        const filtered = phrases.filter(phrase => {

            const text = [

                phrase.en,

                phrase.idn,

                categories[phrase.category].en,

                categories[phrase.category].id

            ].join(" ").toLowerCase();


            return (

                text.includes(query)

                &&

                (

                    !category.value

                    ||

                    phrase.category === category.value

                )

            );

        });


        count.textContent =

            `${filtered.length} ` +

            t("phrases", "ungkapan");


        grid.innerHTML = filtered.length

            ? filtered.map(renderPhraseCard).join("")

            : `

                <div class="vt-empty">

                    ${t(
                        "No matching phrases.",
                        "Tidak ada ungkapan yang cocok."
                    )}

                </div>

            `;


        grid.querySelectorAll("details")
            .forEach(card => {

                card.addEventListener(

                    "toggle",

                    updateRevealButton

                );

            });

        updateRevealButton();

    }


    search.addEventListener(

        "input",

        updateCards

    );


    category.addEventListener(

        "change",

        updateCards

    );


    revealButton.addEventListener(

        "click",

        () => {

            const cards = [

                ...grid.querySelectorAll("details")

            ];

            const allOpen =

                cards.length > 0 &&

                cards.every(card => card.open);


            cards.forEach(card => {

                card.open = !allOpen;

            });


            updateRevealButton();

        }

    );


    updateCards();

}


/* ==========================================
   INITIALIZATION
   ========================================== */

renderPage();