// Two paragraphs keep the benefit and a concrete starting point easy to scan.
// Keep this copy as text so the bilingual preference module can swap it in place.
export function WhyVolunteer() {
  return (
    <section id="why-volunteer" className="why-section grid items-center gap-8 md:grid-cols-2" aria-labelledby="why-title">
      <article className="why-copy grid gap-5">
        <h2 id="why-title" data-en="Why volunteer?" data-id="Mengapa jadi relawan?">Why volunteer?</h2>
        <p data-id="Waktu yang kamu luangkan bisa membantu tetangga mendapatkan bahan makanan atau menemani anak belajar membaca. Mulailah dengan satu kegiatan yang sesuai dengan jadwalmu."
           data-en="An hour of your time can help a neighbor bring home groceries or give a child someone to read with. Start with one activity that fits your schedule.">An hour of your time can help a neighbor bring home groceries or give a child someone to read with. Start with one activity that fits your schedule.</p>
        <p data-id="Saat bekerja bersama, kamu bisa mengenal orang baru, mendengar pengalaman mereka, dan menemukan keterampilan yang ingin kamu bagikan lagi."
           data-en="Working alongside other volunteers gives you a chance to meet people, hear their stories, and discover which skills you want to share again.">Working alongside other volunteers gives you a chance to meet people, hear their stories, and discover which skills you want to share again.</p>
      </article>
      <figure className="why-photo">
        <img src="../assets/images/stories/pantry.webp" alt="Volunteers packing fresh groceries for a neighbor" loading="lazy" decoding="async"/>
      </figure>
    </section>
  );
}

// A native link stays usable with keyboard, reduced motion, or no JavaScript.
export function InterestQuiz(){
  return (
    <section id="resources" className="quiz-section page-container" aria-labelledby="quiz-invite">
      <article className="quiz-banner">
        <figure className="quiz-background">
          <img src="../assets/images/stories/pond.webp" alt="" loading="lazy"/>
        </figure>
        <header className="quiz-content">
          <h2 id="quiz-invite" data-en="Where could you make a difference?" data-id="Di mana kamu bisa berkontribusi?">Where could you make a difference?</h2>
          <p data-en="Answer five questions to find a cause that fits your interests." data-id="Jawab lima pertanyaan untuk menemukan bidang yang cocok dengan minatmu.">Answer five questions to find a cause that fits your interests.</p>
        </header>
        <footer className="quiz-actions">
          <a href="./quiz.html" className="quiz-start-button inline-flex items-center gap-4 rounded-full" id="start-quiz">
            {/* At rest display the exact original mark. During the flap, use its original pixels in two clipped layers. */}
            <svg className="quiz-bird block shrink-0" aria-hidden="true" width="36" height="36" viewBox="-30 -10 380 370" overflow="visible">
              <defs>
                <clipPath id="quiz-original-wing" clipPathUnits="userSpaceOnUse">
                  <path d="M-20-20H8L117 123Q157 178 165 252Q145 276 120 277Q82 273 54 242H-20Z"/>
                </clipPath>
                <clipPath id="quiz-original-body" clipPathUnits="userSpaceOnUse">
                  <path clipRule="evenodd" d="M-30-30H350V390H-30Z M-20-20H8L117 123Q157 178 165 252Q145 276 120 277Q82 273 54 242H-20Z"/>
                </clipPath>
              </defs>
              <image data-bird-rest="" href="../assets/icons/quiz-logo-bird.png" width="320" height="350"/>
              <g data-bird-moving="" opacity="0">
                <image href="../assets/icons/quiz-logo-bird.png" width="320" height="350" clipPath="url(#quiz-original-body)"/>
                <g data-wing=""><image href="../assets/icons/quiz-logo-bird.png" width="320" height="350" clipPath="url(#quiz-original-wing)"/></g>
              </g>
            </svg>
            <span data-en="Take the interest quiz" data-id="Ikuti kuis minat">Take the interest quiz</span>
          </a>
        </footer>
      </article>
    </section>
  );
}
