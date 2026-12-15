import { t } from "./i18n.js";
import { causes, scoreAnswers } from "./quiz-model.js";
import { rank } from "./matches.js";

const form = document.getElementById("match-controls");
const age = form.elements.namedItem("years");
const output = document.getElementById("matches");
const names = { scope: t("Scope"), funding: t("Funding"), participation: t("Event type") };
let current;
let version = 0;

export function setupMatches(answers) {
    version++;
    current = answers;
    form.reset();
    form.querySelector("button").disabled = false;
    output.replaceChildren();
    age.min = answers.age === "adult" ? 18 : answers.age === "teen" ? 13 : 1;
    age.max = answers.age === "teen" ? 17 : 120;
    for (const box of form.querySelectorAll("input[type=checkbox]")) {
        box.disabled = !answers[box.value];
        box.closest("label").hidden = box.disabled;
    }
    form.querySelector("fieldset").hidden = !form.querySelector("input[type=checkbox]:enabled");
}

function addGroup(label, items) {
    if (!items.length) return;
    const title = document.createElement("h4");
    title.textContent = label;
    const list = document.createElement("ol");
    for (const { row, slug, aligned } of items.slice(0, 3)) {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = "./opportunity.html?" + new URLSearchParams({ id: row.id });
        link.textContent = row.title;
        const reason = document.createElement("small");
        reason.textContent = [causes.find(c => c.slug === slug).name, ...aligned.map(key => names[key])].join(" · ");
        li.append(link, reason);
        list.append(li);
    }
    output.append(title, list);
}

form.addEventListener("input", () => {
    version++;
    output.replaceChildren();
    form.querySelector("button").disabled = false;
});

// Fetch only when requested. Age stays in memory and is never added to URLs or saved.
form.addEventListener("submit", async event => {
    event.preventDefault();
    const token = ++version;
    const button = form.querySelector("button");
    button.disabled = true;
    output.textContent = t("Loading opportunities…");
    try {
        const { readCategories, readOpportunities, client } = await import("./data.js");
        if (!client) throw new Error("No connection");
        const [rows, categories] = await Promise.all([readOpportunities(), readCategories()]);
        if (token !== version) return;
        const required = new FormData(form).getAll("required");
        const map = new Map(categories.map(c => [c.id, c]));
        const groups = rank(rows, map, scoreAnswers(current), current, required, age.value ? age.valueAsNumber : null);
        output.replaceChildren();
        if (!groups.match.length) output.textContent = t("No confirmed matches. You can review your preferences or browse the directory.");
        addGroup(t("Open opportunities matching your age"), groups.match);
        addGroup(t("Check age or deadline with the organizer"), groups.check);
    } catch {
        if (token === version) output.textContent = t("Matches could not be loaded. Try again.");
    } finally {
        if (token === version) button.disabled = false;
    }
});
