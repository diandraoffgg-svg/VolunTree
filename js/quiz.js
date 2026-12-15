import { t, isIndonesian } from "./i18n.js";
import { setupMatches } from "./quiz-results.js";
import { causes, questions, scoreAnswers, validAnswers, volunteerLink } from "./quiz-model.js";

const byId = id => document.getElementById(id);
const storageKey = "voluntree-interest-quiz-v1";
const form = byId("interest-form");
const resultPanel = byId("quiz-result");
let answers = { category: [] };
let step = 0;
let complete = false;
let savedFor = [];
let attemptedFor = [];
let saving = false;
let revision = 0;
let account = null;
let authService;
let quizService;
let serviceState = "loading";

function remember() {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify({ answers, step, complete, savedFor, attemptedFor }));
    } catch { /* The quiz also works when browser storage is unavailable. */ }
}

try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey));
    if (stored && validAnswers(stored.answers)) {
        answers = stored.answers;
        complete = stored.complete === true;
        step = Number.isInteger(stored.step) ? Math.max(0, Math.min(4, stored.step)) : 0;
        savedFor = Array.isArray(stored.savedFor) ? stored.savedFor.filter(id => typeof id === "string") : [];
        attemptedFor = Array.isArray(stored.attemptedFor) ? stored.attemptedFor.filter(id => typeof id === "string") : [];
    }
} catch { /* Start fresh if the previous result cannot be read. */ }

function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
}

function enter(element) {
    element.classList.remove("quiz-enter");
    requestAnimationFrame(() => element.classList.add("quiz-enter"));
}

function updateRanks() {
    for (const input of byId("quiz-options").querySelectorAll("input")) {
        const position = answers.category.indexOf(input.value);
        input.checked = position >= 0;
        input.closest("label").querySelector(".option-rank").textContent = position >= 0 ? `${t("Choice")} ${position + 1}` : "";
    }
}

function renderQuestion(focus = false) {
    const question = questions[step];
    byId("step-label").textContent = isIndonesian ? `Pertanyaan ${step + 1} dari 5` : `Question ${step + 1} of 5`;
    byId("quiz-progress").value = step + 1;
    byId("question-title").textContent = question.title;
    byId("question-hint").textContent = question.hint;
    byId("answer-status").textContent = "";
    byId("previous-question").disabled = step === 0;
    byId("next-question").textContent = step === 4 ? t("See my match") : t("Continue");
    const options = question.options.map(([value, title, description], index) => {
        const item = node("li");
        const label = node("label", undefined, "quiz-option");
        const input = document.createElement("input");
        input.type = step === 0 ? "checkbox" : "radio";
        input.name = question.key;
        input.value = value;
        input.id = `answer-${step}-${index}`;
        input.checked = step === 0 ? answers.category.includes(value) : answers[question.key] === value;
        const copy = node("span");
        copy.append(node("strong", title), node("small", description));
        label.append(input, copy);
        if (step === 0) label.append(node("span", "", "option-rank"));
        input.addEventListener("change", () => {
            byId("answer-status").textContent = "";
            if (step === 0) {
                if (input.checked && answers.category.length === 3) {
                    input.checked = false;
                    byId("answer-status").textContent = t("Choose up to three causes. Remove a choice to try another.");
                    return;
                }
                answers.category = input.checked ? [...answers.category, value] : answers.category.filter(slug => slug !== value);
                updateRanks();
            } else {
                answers[question.key] = value;
            }
            remember();
        });
        item.append(label);
        return item;
    });
    byId("quiz-options").replaceChildren(...options);
    if (step === 0) updateRanks();
    enter(byId("question-fields"));
    if (focus) byId("question-title").focus({ preventScroll: true });
}

function renderResult(focus = true) {
    const scores = scoreAnswers(answers);
    const winner = causes.find(cause => cause.slug === answers.category[0]);
    form.hidden = true;
    resultPanel.hidden = false;
    byId("result-title").textContent = winner.name;
    byId("result-description").textContent = winner.description;
    let start = 0;
    const segments = causes.map(cause => {
        const end = start + scores[cause.slug];
        const segment = `${cause.color} ${start}% ${end}%`;
        start = end;
        return segment;
    });
    byId("interest-pie").style.background = `conic-gradient(${segments.join(",")})`;
    byId("interest-pie").setAttribute("aria-label", causes.map(cause => `${cause.name}: ${scores[cause.slug]}%`).join(". "));
    byId("chart-legend").replaceChildren(...causes.map(cause => {
        const item = node("li");
        const swatch = node("span", "", "chart-swatch");
        swatch.style.backgroundColor = cause.color;
        swatch.setAttribute("aria-hidden", "true");
        item.append(swatch, node("span", cause.name), node("strong", `${scores[cause.slug]}%`));
        return item;
    }));
    const labels = { scope: t("Scope"), age: t("Age eligibility"), funding: t("Funding"), participation: t("Event type") };
    const summary = { local: t("Local"), global: "Global", teen: t("Teenager friendly"), adult: t("Adult only"), free: t("Free"), fully_funded: t("Fully funded"), partially_funded: t("Partially funded"), offline: t("In person"), online: t("Online"), hybrid: t("Hybrid") };
    const terms = [node("dt", t("Top volunteer category")), node("dd", winner.name)];
    for (const question of questions.slice(1)) {
        terms.push(node("dt", labels[question.key]), node("dd", summary[answers[question.key]] || t("Open to all")));
    }
    byId("quiz-preferences").replaceChildren(...terms);
    byId("quiz-opportunities").href = volunteerLink(answers);
    setupMatches(answers);
    enter(resultPanel);
    if (focus) {
        byId("result-title").focus({ preventScroll: true });
        resultPanel.scrollIntoView({ block: "start", behavior: "instant" });
    }
}

function saveMessage(message) {
    byId("quiz-save-status").textContent = message;
}

async function saveResult(consent = false) {
    if (!complete || saving) return;
    if (serviceState !== "ready") {
        saveMessage(serviceState === "loading" ? t("Your result is ready. Connecting to your account…") : t("Your recommendations work here. Account saving is temporarily unavailable."));
        return;
    }
    const saveButton = byId("save-quiz");
    saveButton.hidden = true;
    if (!account) {
        saveMessage(t("Your result is ready. Sign in to save it to your account. Return to this quiz after signing in to keep this result."));
        saveButton.textContent = t("Sign in to save my result");
        saveButton.hidden = false;
        return;
    }
    if (savedFor.includes(account.id)) {
        saveMessage(t("Your category result is saved to your account. Your other preferences are included in the search link above."));
        return;
    }
    if (attemptedFor.includes(account.id)) {
        saveMessage(t("We could not confirm the previous save. Your result and search link are still available."));
        return;
    }
    // Loading a result or reconnecting a session never authorizes a write.
    if (consent !== true) {
        saveMessage(t("Your result is ready. Saving it to your account is optional."));
        saveButton.textContent = t("Save my result");
        saveButton.hidden = false;
        return;
    }
    const version = revision;
    const userId = account.id;
    const scores = scoreAnswers(answers);
    saving = true;
    byId("retake-quiz").disabled = true;
    attemptedFor.push(userId);
    remember();
    saveMessage(t("Saving your category result…"));
    try {
        const result = await quizService.saveQuizResult(quizService.calculateQuizResult(scores));
        if (result.user_id === userId) {
            savedFor.push(userId);
            remember();
        }
        if (version === revision && account?.id === userId) {
            saveMessage(result.user_id === userId ? t("Your category result is saved to your account. Your other preferences are included in the search link above.") : t("Your account changed. Reopen the quiz to check your saved result."));
        }
    } catch {
        if (version === revision) saveMessage(t("We could not confirm that your result was saved. Your recommendations are ready to explore."));
    } finally {
        saving = false;
        byId("retake-quiz").disabled = false;
    }
}

form.addEventListener("submit", event => {
    event.preventDefault();
    const answered = step === 0 ? answers.category.length > 0 : Object.hasOwn(answers, questions[step].key);
    if (!answered) {
        byId("answer-status").textContent = t("Choose an answer that feels right for you before continuing.");
        byId("quiz-options").querySelector("input").focus();
        return;
    }
    if (step < 4) {
        step += 1;
        renderQuestion(true);
    } else {
        complete = true;
        renderResult();
        saveMessage(t("Your result is ready. Checking whether it can be saved to your account…"));
        saveResult();
    }
    remember();
});

byId("previous-question").addEventListener("click", () => {
    if (step === 0) return;
    step -= 1;
    renderQuestion(true);
    remember();
});

byId("retake-quiz").addEventListener("click", () => {
    if (saving) return;
    revision += 1;
    answers = { category: [] };
    step = 0;
    complete = false;
    savedFor = [];
    attemptedFor = [];
    byId("match-controls").reset();
    byId("matches").replaceChildren();
    resultPanel.hidden = true;
    form.hidden = false;
    renderQuestion(true);
    remember();
});

byId("save-quiz").addEventListener("click", async () => {
    if (!authService) return;
    const button = byId("save-quiz");
    button.disabled = true;
    remember();
    try {
        if (!account) await authService.signInWithGoogle();
        else await saveResult(true);
    } catch {
        saveMessage(t("Sign-in could not be started. Please try again."));
    } finally {
        button.disabled = false;
    }
});

if (complete) renderResult(false);
else renderQuestion();

// Recommendations render locally, while account services initialize independently.
Promise.all([
    import("./services/quiz.service.js"),
    import("./services/auth.service.js"),
    import("./data.js")
]).then(async ([quiz, auth, navigation]) => {
    quizService = quiz;
    authService = auth;
    serviceState = "ready";
    navigation.connectNavigation(message => { byId("quiz-account-status").textContent = message; });
    let authRevision = 0;
    auth.subscribeToSession(({ user }) => {
        authRevision += 1;
        account = user;
        setTimeout(saveResult, 0);
    });
    const version = authRevision;
    const user = await auth.getCurrentUser();
    if (version === authRevision) account = user;
    await saveResult();
}).catch(() => {
    serviceState = "unavailable";
    saveMessage(t("Your recommendations work here. Account saving is temporarily unavailable."));
});
