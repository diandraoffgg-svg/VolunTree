// Extract the Next.js server-rendered components. The existing ES modules own the
// interactive DOM, so the deployed HTML needs neither hydration nor a Node server.
import fs from "node:fs";
import {createHash} from "node:crypto";
for(const page of fs.readdirSync("../html").filter(n=>n.endsWith(".html")&&!n.includes("test")&&n!=="profile.html")){
 const path="../html/"+page;
 const rendered=fs.readFileSync(page==="index.html"?"out/index/index.html":"out/"+page,"utf8");
 const result=fs.readFileSync(path,"utf8").replace(/<!--(NAV|BANNER|NEEDS)-->[\s\S]*?<!--END\1-->/g,(_,name)=>{
   const start=rendered.split('<div data-slot="'+name+'">')[1];
   if(!start) throw Error("Missing "+name+" in "+page);
   const end=start.indexOf('</div><div data-template=');
   if(end<0) throw Error("Malformed component");
   return '<!--'+name+'-->'+start.slice(0,end)+'<!--END'+name+'-->';
 });
 fs.writeFileSync(path,result);
}
const sheets=fs.readdirSync('out/_next/static/css').filter(n=>n.endsWith(".css"));
if(!sheets.length)throw Error("Tailwind compilation failed");
fs.writeFileSync("../css/field.css",sheets.map(n=>fs.readFileSync('out/_next/static/css/'+n,'utf8')).join("\n")+"\n"+fs.readFileSync("design.css","utf8")+"\n"+fs.readFileSync("landscape.css","utf8"));
const manifest="../habitat/js/services/connect-manifest.js";
const paths=JSON.parse(fs.readFileSync(manifest,"utf8").split(" = ")[1].trim().replace(/;$/,""));
for(const key of Object.keys(paths))paths[key]=createHash("sha256").update(fs.readFileSync("../"+key,"utf8").replaceAll("\r\n","\n")).digest("hex");
fs.writeFileSync(manifest,"export const files = "+JSON.stringify(paths,null,2)+";\n");
