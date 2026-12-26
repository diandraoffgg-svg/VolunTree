const root = document.documentElement;
const center = document.getElementById("vt-permanent-safety-center");
function translate() {
    const lang = root.lang === "id" ? "id" : "en";
    for (const node of center.querySelectorAll("[data-en][data-id]")) {
        node.textContent = node.dataset[lang];
    }
}
translate();
new MutationObserver(translate).observe(root, {attributeFilter:["lang"]});
