import { Branch } from "./Branch";
// These links preserve the existing .html routes and the sign-in return URLs.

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
export function Navigation(){
 return <nav className="navbar vt-nav" aria-label="Main navigation">
  <a href="./index.html#home" className="brand"><img src="../assets/logos/bird.webp" width="400" height="243" alt="VolunTree"/></a>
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
export function Banner(){
 return <header className="hero field-banner">
  <section className="hero-slideshow" aria-label="Volunteering photographs" >
    <ul className="hero-track">
      {["forest","plant","valley"].map((scene,i)=>
        <li className="hero-slide" key={scene}>
          <img src={`../assets/images/hero/${scene}-${i===1?1984:1920}.webp`}
            srcSet={`../assets/images/hero/${scene}-${i===1?960:900}.webp 900w, ../assets/images/hero/${scene}-${i===1?1984:1920}.webp 1920w`}
            sizes="100vw" fetchPriority={i?"low":"high"} alt=""/>
        </li>)}
    </ul>
  </section>
  <div className="field-copy relative z-10">
   <h1><span data-en="Grow kindness." data-id="Tumbuhkan kebaikan.">Grow kindness.</span><br/>
   <span data-en="Make a " data-id="Ciptakan ">Make a </span><em data-en="difference." data-id="perubahan.">difference.</em></h1>
   <p className="field-sub" data-en="Find a local project, join a team, or share a cause that needs a hand." data-id="Temukan kegiatan lokal, bergabung dengan tim, atau bagikan kegiatan yang butuh bantuan.">Find a local project, join a team, or share a cause that needs a hand.</p>
   <div className="field-actions flex flex-wrap items-center gap-4 md:gap-7">
    <a className="field-find inline-flex items-center gap-3" href="./volunteers.html"><span data-en="Find opportunities" data-id="Cari kegiatan">Find opportunities</span></a>
    <a href="./contribute.html" id="contribute-button" className="field-leaf">{/* A single translated text node follows the leaf's central vein. */}
      <svg viewBox="0 0 150 70" width="150" height="70" focusable="false">
        <defs><path id="leaf-label" d="M9 57 Q73 30 141 23"/></defs>
        <text fill="currentColor" textAnchor="middle">
          <textPath href="#leaf-label" startOffset="50%" data-en="Contribute now" data-id="Berkontribusi">Contribute now</textPath>
        </text>
      </svg></a>
   </div>
  </div>
  {/* Keep the foreground separate from the slower moving tree canopy. */}
  <Branch side="hero"/>
 </header>;
}
export function Needs(){
 return <section hidden id="community-needs" aria-labelledby="needs-heading" className="my-6 grid gap-4">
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

// A short, keyboard-accessible route to the most used tools.
export function Pathways(){
 return <nav className="pathways grid grid-cols-2 md:grid-cols-4" aria-label="Volunteer tools">
  {[[2,"M3 12h18M12 3v18M4 4l16 16M4 20 20 4"],[3,"M2 21v-2a6 6 0 0 1 12 0v2M20 21v-2a6 6 0 0 0-4-6M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3a4 4 0 0 1 0 8"],[5,"M3 4h18v13H9l-6 4ZM7 9h10M7 13h6"],[6,"M5 2h14v20H5zM8 17h8M16 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0"]].map(([i,path])=>
   <div key={i} className="flex items-center justify-center gap-3">
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>
    <NavLink item={links[i]}/>
   </div>)}
 </nav>;
}
