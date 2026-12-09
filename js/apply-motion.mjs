// Run once from the VolunTree root. Only an import in each public HTML head is added.
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const asset = path.join(root, "js", "voluntree-motion.js");
await readFile(asset);
const excluded = new Set(["node_modules", "vendor", "coverage", "__tests__", "fixtures", "playwright-report"]);
const testName = /(?:^|[._ -])(?:tests?|testing|specs?|e2e)(?:$|[._ -]|\d)|^(?:Test[A-Z]|test[A-Z])/;
const extra = new Set(process.argv.slice(2).map(name => path.resolve(root, name)));

async function apply(directory) {
    for (const item of await readdir(directory, { withFileTypes: true })) {
        const file = path.join(directory, item.name);
        if (extra.has(file) || item.name.startsWith(".") || excluded.has(item.name) || testName.test(item.name) || testName.test(item.name.toLowerCase())) continue;
        if (item.isDirectory()) { await apply(file); continue; }
        if (!item.isFile() || !/\.html?$/i.test(item.name)) continue;
        const html = await readFile(file, "utf8");
        if (/src=["'][^"']*voluntree-motion\.js["']/i.test(html)) continue;
        if (!/<\/head\s*>/i.test(html)) { console.warn("Skipped page without a head:", file); continue; }
        const src = path.relative(directory, asset).split(path.sep).join("/");
        const newline = html.includes("\r\n") ? "\r\n" : "\n";
        const tag = '    <script type="module" src="' + src + '"></script>';
        await writeFile(file, html.replace(/<\/head\s*>/i, end => tag + newline + end));
        console.log(path.relative(root, file));
    }
}
await apply(root);
