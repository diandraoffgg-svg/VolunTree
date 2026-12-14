// Run from a VolunTree project containing the html, js and css directories.
import { promises as fs } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { photoOptimizer } from "./responsive-photos.mjs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const pages = ["index", "volunteers", "opportunity", "bookmarks", "community",
    "share-experience", "profile", "contact", "contribute", "quiz", "quiz"];
const runtime = /<script\b[^>]*\bsrc=["']https:\/\/cdn\.jsdelivr\.net\/npm\/@tailwindcss\/browser@4["'][^>]*>\s*<\/script>/i;
const link = '<link rel="stylesheet" href="../css/voluntree-utilities.css">';
const targets = [];
for (const name of pages) {
    const file = path.join(root, "html", name + ".html");
    let html;
    try { html = await fs.readFile(file, "utf8"); }
    catch (e) { if (e.code === "ENOENT") continue; throw e; }
    if (!runtime.test(html) && !html.includes(link)) continue;
    if (/type=["']text\/tailwindcss["']/i.test(html)) {
        console.warn("Custom inline Tailwind stylesheet: retaining existing setup in", name);
        continue;
    }
    targets.push({name, file, html});
}
if (!targets.length) {
    console.log("No matching public pages found. Place this script beside html/, css/ and js/.");
    process.exit(0);
}

// Build from the user's current markup and scripts, including dynamic card classes.
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "voluntree-css-"));
try {
    {
        await fs.writeFile(path.join(temp, "package.json"), '{"private":true}');
        const npm = process.platform === "win32" ? "npm.cmd" : "npm";
        const install = spawnSync(npm, ["install", "--no-audit", "--no-fund", "--no-save",
            "tailwindcss@4.1.13", "@tailwindcss/cli@4.1.13", "sharp@0.35.6"], {
            cwd: temp, shell: process.platform === "win32", stdio: "inherit"
        });
        if (install.status !== 0) throw Error("Tailwind build tools could not be installed. Check npm and network access.");
        await fs.mkdir(path.join(temp, "html"));
        for (const page of targets) await fs.writeFile(path.join(temp,"html",page.name+".html"),page.html);
        await fs.cp(path.join(root, "js"), path.join(temp, "js"), {recursive:true});
        await fs.writeFile(path.join(temp,"input.css"),
            '@import "tailwindcss" source(none);\n@source "./html";\n@source "./js";\n');
        const cfg = JSON.parse(await fs.readFile(path.join(temp,"node_modules/@tailwindcss/cli/package.json"),"utf8"));
        const cli = path.join(temp,"node_modules/@tailwindcss/cli",typeof cfg.bin==="string"?cfg.bin:cfg.bin.tailwindcss);
        const build = spawnSync(process.execPath,[cli,"-i","input.css","-o","output.css","--minify"],{cwd:temp,stdio:"inherit"});
        if (build.status !== 0) throw Error("Stylesheet compilation failed.");
    }
    const css = await fs.readFile(path.join(temp,"output.css"),"utf8");
    if (!css.includes("@layer") || css.length < 500) throw Error("Unexpected compiler output.");
    await fs.writeFile(path.join(root,"css/voluntree-utilities.css"),css);
    const optimizePhotos = photoOptimizer(root,createRequire(path.join(temp,"package.json"))("sharp"));
    for (const {file, html, name} of targets) {
        let next = html.replace(runtime,link);
        if (name === "index") {
            next = next.replace(/(<ul\b[^>]*class="hero-track"[^>]*>[\s\S]*?<\/ul>)/i, block =>
                block.replace(/<img\b(?![^>]*fetchpriority)/i,'<img fetchpriority="high"'));
            next = next.replace(/(<ul\b[^>]*class="image-slider"[^>]*>[\s\S]*?<\/ul>)/i, block =>
                block.replace(/<img\b[^>]*>/gi,tag => {
                    if (!/\bloading\s*=/i.test(tag)) tag=tag.replace("<img",'<img loading="lazy"');
                    if (!/\bdecoding\s*=/i.test(tag)) tag=tag.replace("<img",'<img decoding="async"');
                    return tag;
                }));
        }
        next = await optimizePhotos(next);
        if (html !== next) await fs.writeFile(file,next);
    }
    console.log("Built local CSS for", targets.length, "public pages.");
} finally {
    await fs.rm(temp, {recursive:true,force:true});
}
