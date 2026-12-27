import fs from "node:fs";
import {createHash} from "node:crypto";
import {build} from "esbuild";
// Deploy static markup without hydration. The Supabase modules own interactive
// lists, auth and dialogs, so no second renderer can overwrite a pending form.
for(const page of fs.readdirSync("templates").filter(n=>n.endsWith(".html"))){
 const src=fs.readFileSync("templates/"+page,"utf8");
 const rendered=fs.readFileSync(page==="index.html"?"out/index/index.html":"out/"+page,"utf8");
 const tree=rendered.split('<div id="vt-export">')[1]?.split('<span data-end="">')[0];
 if(!tree || !tree.includes("<!--end-fragment-->")) throw Error("Incomplete render "+page);
 const body=tree.replaceAll('<div data-fragment="">','').replaceAll('<!--end-fragment--></div>','');
 const target=page.startsWith("habitat-")?"../habitat/"+page.slice(8):"../html/"+page;
 fs.writeFileSync(target,src.replace(/(<body[^>]*>)[\s\S]*?(<\/body>)/i,(_,start,end)=>start+body+end));
}
await build({entryPoints:["components/Motion.js"],outfile:"../js/voluntree-motion.js",bundle:true,format:"esm",minify:true,target:"es2020"});
fs.copyFileSync("canopy.css","../css/canopy.css");
fs.copyFileSync("admin.css","../habitat/css/canopy.css");
const sheets=fs.readdirSync('out/_next/static/css').filter(n=>n.endsWith(".css"));
if(!sheets.length)throw Error("Tailwind compilation failed");
fs.writeFileSync("../css/field.css",sheets.map(n=>fs.readFileSync('out/_next/static/css/'+n,'utf8')).join("\n")+"\n"+fs.readFileSync("design.css","utf8")+"\n"+fs.readFileSync("landscape.css","utf8"));
const manifest="../habitat/js/services/connect-manifest.js";
const paths=JSON.parse(fs.readFileSync(manifest,"utf8").split(" = ")[1].trim().replace(/;$/,""));
for(const name of ["css/canopy.css","habitat/css/canopy.css"])paths[name]="";
paths["js/discussion.js"]="";
paths["js/portraits.js"]="";
for(const key of Object.keys(paths))paths[key]=createHash("sha256").update(fs.readFileSync("../"+key,"utf8").replaceAll("\r\n","\n")).digest("hex");
fs.writeFileSync(manifest,"export const files = "+JSON.stringify(paths,null,2)+";\n");
