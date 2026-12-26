import fs from "node:fs";

const links=[
 ["volunteers","Search","Cari"],["community","Community","Komunitas"],["missions","Missions","Misi"],
 ["teams","Teams","Tim"],["leaderboard","Leaderboard","Peringkat"],["global-phrases","Global Phrases","Ungkapan Global"],
 ["passport","Passport","Paspor"],["bookmarks","Bookmarks","Tersimpan"],["quiz","Quiz","Kuis"],
 ["contribute","Contribute","Kontribusi"],["share-experience","Share a story","Bagikan cerita"],
 ["index#about","About","Tentang"],["index#resources","Resources","Sumber daya"],["contact","Contact","Kontak"]
];
function NavLink({item:[page,en,id]}) {
 const [route,anchor]=page.split("#");
 return <a href={"./"+route+".html"+(anchor?"#"+anchor:"")} data-en={en} data-id={id}>{en}</a>;
}
function Navigation(){
 return <nav className="navbar vt-nav" aria-label="Main navigation">
  <a href="./index.html#home" className="brand"><svg width="34" height="38" viewBox="0 0 36 40" aria-hidden="true">
   <path fill="#a9c854" d="M18 1 29 17H7Z"/><path fill="#709638" d="M18 8 33 28H3Z"/>
   <path fill="currentColor" d="M18 17 35 35H20v4h-4v-4H1Z"/>
  </svg><span>VolunTree</span></a>
  <div className="vt-primary">{links.slice(0,3).map(item=><NavLink key={item[0]} item={item}/>)}</div>
  <ul className="nav-actions">
   <li><button type="button" data-language-button="" aria-label="Switch language">ID</button></li>
   <li><button type="button" data-theme-button="" aria-label="Dark mode"><span aria-hidden="true"/></button></li>
   <li data-account="" hidden><a href="./passport.html" className="account-avatar" aria-label="Open my profile">P</a></li>
   <li><button type="button" className="btn btn-primary" data-auth="">Sign in</button></li>
   <li><button type="button" data-menu="" aria-expanded="false" aria-controls="nav-list" aria-label="Open menu"><span aria-hidden="true"/></button></li>
  </ul>
  <ul className="nav-links" id="nav-list" data-lenis-prevent="">{links.map(item=><li key={item[0]}><NavLink item={item}/></li>)}</ul>
 </nav>;
}
function Banner({slides}){
 return <header className="hero field-banner">
  <section className="hero-slideshow" aria-label="Volunteering photographs" dangerouslySetInnerHTML={{__html:slides}}/>
  <div className="field-copy relative z-10">
   <h1><span data-en="Grow kindness." data-id="Tumbuhkan kebaikan.">Grow kindness.</span><br/>
   <span data-en="Make a " data-id="Ciptakan ">Make a </span><em data-en="difference." data-id="perubahan.">difference.</em></h1>
   <p className="field-sub" data-en="Your volunteering journey starts here." data-id="Perjalanan relawanmu dimulai di sini.">Your volunteering journey starts here.</p>
   <div className="field-actions flex flex-wrap items-center gap-4 md:gap-7">
    <a className="field-find inline-flex items-center gap-3" href="./volunteers.html"><span data-en="Find opportunities" data-id="Cari kegiatan">Find opportunities</span></a>
    <a href="./contribute.html" id="contribute-button" className="field-leaf"><span data-en="Contribute now" data-id="Berkontribusi">Contribute now</span></a>
   </div>
  </div>
  <svg className="field-wave" aria-hidden="true" viewBox="0 0 1440 90" preserveAspectRatio="none">
   <path fill="currentColor" d="M0 38 C280 -58 504 128 824 55 S1270 -8 1440 45V90H0Z"/>
  </svg>
 </header>;
}
function Needs(){
 return <section id="community-needs" aria-labelledby="needs-heading" className="my-6 grid gap-4">
  <h2 id="needs-heading" data-en="Community needs" data-id="Kebutuhan komunitas">Community needs</h2>
  <details>
   <summary data-en="Post a need" data-id="Kirim permintaan">Post a need</summary>
   <form className="grid gap-4 mt-4">
    <label><span data-en="What do you need?" data-id="Apa yang kamu butuhkan?">What do you need?</span><input name="heading" minLength={3} maxLength={120} required/></label>
    <label><span data-en="Describe the help needed. Leave out addresses and private contact details." data-id="Jelaskan bantuan yang diperlukan. Jangan sertakan alamat atau kontak pribadi.">Describe the help needed. Leave out addresses and private contact details.</span><textarea name="description" minLength={10} maxLength={1500} rows={4} required/></label>
    <button className="ink-button justify-self-start" type="submit" data-en="Submit for review" data-id="Kirim untuk ditinjau">Submit for review</button>
    <p role="status" tabIndex={-1}/>
   </form>
  </details>
  <ul className="grid gap-3"/><small/><button type="button" className="ink-button" data-more="" hidden data-en="More requests" data-id="Permintaan lain">More requests</button>
 </section>;
}
export function getStaticPaths(){
 const paths=fs.readdirSync("../html").filter(n=>n.endsWith(".html")&&!n.includes("test")&&n!=="profile.html")
  .map(n=>({params:{slug:n.slice(0,-5)}}));
 return {paths,fallback:false};
}
export function getStaticProps({params:{slug}}){
 // Only trusted project templates enter this renderer. All user data loads after export.
 const source=fs.readFileSync("../html/"+slug+".html","utf8");
 const body=source.split(/<body[^>]*>/)[1].split("</body>")[0];
 const parts=body.split(/<!--(NAV|BANNER|NEEDS)-->[\s\S]*?<!--END\1-->/g);
 const slides=slug==="index"?fs.readFileSync("slides.html","utf8").replace('<ul class="hero-track">','<ul class="hero-track"><li class="hero-slide"><img fetchpriority="high" srcset="../assets/images/hero/plant-960.webp 960w, ../assets/images/hero/plant-1984.webp 1984w" sizes="100vw" src="../assets/images/hero/plant-1984.webp" alt=""></li>'):"";
 return {props:{parts,slides}};
}
export default function Page({parts,slides}){
 return <div id="vt-export">{parts.map((part,i)=>i%2===0?
   <div key={i} data-template="" dangerouslySetInnerHTML={{__html:part}}/>:
   <div key={i} data-slot={part}>{part==="NAV"?<Navigation/>:part==="BANNER"?<Banner slides={slides}/>:<Needs/>}</div>)}</div>;
}
