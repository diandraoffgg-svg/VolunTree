import fs from "node:fs";
import { createHash } from "node:crypto";
import { build } from "esbuild";
// Deploy static markup without hydration. The Supabase modules own interactive
// lists, auth and dialogs, so no second renderer can overwrite a pending form.
for (const page of fs.readdirSync("templates").filter(n => n.endsWith(".html"))) {
    const src = fs.readFileSync("templates/" + page, "utf8");
    const rendered = fs.readFileSync(page === "index.html" ? "out/index/index.html" : "out/" + page, "utf8");
    const tree = rendered.split('<div id="vt-export">')[1]?.split('<span data-end="">')[0];
    if (!tree || !tree.includes("<!--end-fragment-->")) throw Error("Incomplete render " + page);
    let body = tree.replaceAll('<div data-fragment="">', '').replaceAll('<!--end-fragment--></div>', '');
    // Preserve local features even if the static renderer omits them.
    if (page === "index.html") {
        const onboarding = src.match(/<!-- VT_MASTER_E4_ONBOARDING_V1 -->\s*<section id="vt-onboarding"[\s\S]*?<\/section>/);
        if (!onboarding) throw Error("Missing onboarding source");
        if (!/\bid="vt-onboarding"/.test(body)) {
            const paths = /<nav\b[^>]*aria-label="Volunteer tools"[^>]*>[\s\S]*?<\/nav>/;
            if (!paths.test(body)) throw Error("Missing onboarding insertion anchor");
            body = body.replace(paths, m => m + "\n" + onboarding[0]);
        }
        if ((body.match(/\bid="vt-onboarding"/g) || []).length !== 1) throw Error("Duplicate onboarding");
    }
    if (page === "share-experience.html") {
        const legacy = /<form\b[^>]*\bid="story-form"[^>]*>/g;
        const forms = body.match(legacy) || [];
        if (forms.length !== 1) throw Error("Missing or duplicate legacy story form");
        body = body.replace(legacy, m => m.replace(/\s+(?:hidden|inert)(?=\s|>)/g, "").replace(/>$/, " hidden inert>"));
    }
    // VT_MASTER_C3_TEAM_EXPORT
    if (["teams.html", "passport.html", "mission-detail.html"].includes(page)) {
        const loader = "../js/components/team-activity-center.js";
        const style = "../css/team-activity-center.css";
        if (!src.includes(loader) || !src.includes(style)) {
            throw Error("Missing Team Activity integration: " + page);
        }
        body = body.replace(/<script\b[^>]*src=["\'][^"\']*team-activity-center\.js(?:\?[^"\']*)?["\'][^>]*>\s*<\/script>/gi, "");
    }
    const target = page.startsWith("habitat-") ? "../habitat/" + page.slice(8) : "../html/" + page;
    fs.writeFileSync(target, src.replace(/(<body[^>]*>)[\s\S]*?(<\/body>)/i, (_, start, end) => start + body + end));
}
await build({ entryPoints: ["components/Motion.js"], outfile: "../js/voluntree-motion.js", bundle: true, format: "esm", minify: true, target: "es2020" });
fs.copyFileSync("canopy.css", "../css/canopy.css");
fs.copyFileSync("admin.css", "../habitat/css/canopy.css");
const sheets = fs.readdirSync('out/_next/static/css').filter(n => n.endsWith(".css"));
if (!sheets.length) throw Error("Tailwind compilation failed");
fs.writeFileSync("../css/field.css", sheets.map(n => fs.readFileSync('out/_next/static/css/' + n, 'utf8')).join("\n") + "\n" + fs.readFileSync("design.css", "utf8") + "\n" + fs.readFileSync("landscape.css", "utf8"));
const manifest = "../habitat/js/services/connect-manifest.js";
const paths = JSON.parse(fs.readFileSync(manifest, "utf8").split(" = ")[1].trim().replace(/;$/, ""));
for (const name of ["css/canopy.css", "habitat/css/canopy.css"]) paths[name] = "";
paths["js/discussion.js"] = "";
paths["js/portraits.js"] = "";
for (const key of Object.keys(paths)) paths[key] = createHash("sha256").update(fs.readFileSync("../" + key, "utf8").replaceAll("\r\n", "\n")).digest("hex");
fs.writeFileSync(manifest, "export const files = " + JSON.stringify(paths, null, 2) + ";\n");
