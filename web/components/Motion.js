// Framer Motion's DOM entry binds directly to cards rendered by the existing
// Supabase lists. A second React root would compete with their pagination.
import {animate, hover, inView} from "framer-motion/dom";

const headings = "h1,h2,h3,h4,h5,h6";
const cards = ".vt-card,.op-card,.form-card,.feature-card,.story-row,.story-card,.experience-card,.dashboard-stat,.dashboard-panel,.collection-data-card,.vt-stat,.vt-safety-panel,.quiz-banner,.result-card,.interest-card,.volunteer-card,.card,.story,.profile-card,.vt-stamp,.community-card";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const base = new URL("./vendor/", import.meta.url);

async function library(name, file) {
    if(window[name]) return window[name];
    const script = document.createElement("script");
    script.src = new URL(file, base);
    await new Promise((resolve,reject) => {
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
    });
    return window[name];
}
// Drive Lenis only while a wheel gesture is being processed.
function wheelScrolling(Lenis) {
    const lenis = new Lenis({
        autoRaf: false,
        lerp: 0.13,
        syncTouch: false,
        prevent: node => node.matches?.(
            "textarea,select,dialog,[role=dialog],[data-lenis-prevent],.results,.experience-track,.nav-links"
        )
    });
    let frame = 0;
    function advance(time) {
        frame = 0;
        lenis.raf(time);
        if (lenis.isScrolling === "smooth") wake();
    }
    function wake() {
        if (!frame) frame = requestAnimationFrame(advance);
    }
    lenis.on("virtual-scroll", wake);
    return () => {
        cancelAnimationFrame(frame);
        lenis.destroy();
    };
}


// Preserve inline emphasis, links, line breaks and the accessible text.
// Only decorate visible words, never HTML supplied by a visitor.
function reveal(title, gsap) {
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while(walker.nextNode()) {
        const text = walker.currentNode;
        if(text.data.trim() && !text.parentElement.closest("svg,button,script,style,.vt-word,[hidden],.sr-only"))
            nodes.push(text);
    }
    const words = [];
    for(const text of nodes) {
        const fragment = document.createDocumentFragment();
        for(const token of text.data.split(/(\s+)/u)) {
            if(!token.trim()) { fragment.append(token); continue; }
            const word = document.createElement("span");
            word.className = "vt-word";
            word.textContent = token;
            fragment.append(word);
            words.push(word);
        }
        text.replaceWith(fragment);
    }
    if(words.length) gsap.from(words, {
        opacity:0, y:10, duration:.46, ease:"power2.out",
        stagger:Math.min(.065,.7/words.length), clearProps:"transform,opacity"
    });
}

function mount(gsap, triggers) {
    const cleanups = new Map();
    const add = node => {
        if(cleanups.has(node)) return;
        if(node.matches(headings)) {
            // Arm ScrollTrigger only near the viewport. Hidden dialogs and
            // collapsed content wait until they actually take up space.
            let trigger;
            const stop = inView(node, () => {
                trigger = triggers.create({
                    trigger:node, start:"top 96%", once:true,
                    onEnter:()=>reveal(node,gsap)
                });
            }, {margin:"0px 0px 120px 0px"});
            cleanups.set(node,()=>{stop();trigger?.kill()});
        } else {
            let entry, lift;
            const slide = node.matches(".volunteer-card,.experience-card");
            const stop = inView(node, () => {
                // Carousel positioning belongs to its own controller.
                entry = animate(node, slide ? {filter:["brightness(.87)","brightness(1)"]} :
                    {opacity:[.55,1], y:[16,0]}, {duration:.38,ease:"easeOut"});
                entry.then(()=>{ if(slide) node.style.removeProperty("filter"); });
            });
            const off = hover(node, () => {
                const move = active => {
                    lift?.stop();
                    lift = animate(node, slide ? {filter:active?"brightness(1.06)":"brightness(1)"} :
                        {y:active?-4:0}, {duration:.2,ease:"easeOut"});
                };
                move(true);
                return ()=>move(false);
            });
            cleanups.set(node,()=>{stop();off();entry?.stop();lift?.stop()});
        }
    };
    const selector = headings+","+cards;
    const scan = parent => {
        if(parent.matches?.(selector)) add(parent);
        parent.querySelectorAll?.(selector).forEach(add);
    };
    scan(document);
    let frame;
    const observer = new MutationObserver(records => {
        let changed = false;
        for(const record of records) {
            if(record.target.closest?.(headings)) continue;
            for(const node of record.addedNodes) if(node.nodeType===1) scan(node);
            changed = true;
        }
        if(!changed || frame) return;
        frame = requestAnimationFrame(()=>{
            frame = 0;
            for(const [node,stop] of cleanups) if(!node.isConnected) {
                stop(); cleanups.delete(node);
            }
        });
    });
    observer.observe(document.body,{childList:true,subtree:true});
    window.dispatchEvent(new CustomEvent("voluntree:scroll-driver",{detail:triggers}));
    const branch=document.querySelector(".hero-branch");
    const drift=branch && gsap.to(branch,{yPercent:-16,ease:"none",
        scrollTrigger:{trigger:".field-banner",start:"top top",end:"bottom top",scrub:true}});
    return ()=>{
        observer.disconnect();
        cancelAnimationFrame(frame);
        cleanups.forEach(stop=>stop());
        drift?.scrollTrigger?.kill();
        drift?.kill();
        window.dispatchEvent(new CustomEvent("voluntree:scroll-driver",{detail:null}));
        gsap.set(".vt-word",{clearProps:"all"});
    };
}
let dispose, revision=0;
async function start(){
    dispose?.();
    const version=++revision;
    if(reduced.matches) return;
    const gsap=await library("gsap","gsap@3.13.0/dist/gsap.min.js");
    const triggers=await library("ScrollTrigger","gsap@3.13.0/dist/ScrollTrigger.min.js");
    if(version!==revision) return;
    gsap.registerPlugin(triggers);
    const stop=mount(gsap,triggers);
    let wheel;
    dispose=()=>{stop();wheel?.()};
    if(matchMedia("(hover:hover) and (pointer:fine)").matches && !navigator.connection?.saveData && !location.pathname.includes("/habitat/")){
        const Lenis=await library("Lenis","lenis@1.3.30/dist/lenis.min.js");
        if(version===revision) wheel=wheelScrolling(Lenis);
    }
}
const init=()=>start().catch(error=>console.warn("Motion unavailable",error));
reduced.addEventListener("change",init);
init();

// Pointer and keyboard focus share a reversible bird timeline. Never delay navigation.
const quizLink = document.getElementById("start-quiz");
if (quizLink) {
    const attach = () => {
        const gsap = window.gsap;
        if (!gsap) return;
        const media = gsap.matchMedia();
        media.add("(prefers-reduced-motion: no-preference)", () => {
            const timeline = gsap.timeline({paused:true,defaults:{duration:.35,ease:"power2.out"}})
                .to(quizLink.querySelector(".quiz-bird"), {y:-2,scale:1.1},0)
                .set(quizLink.querySelector("[data-bird-rest]"), {opacity:0},0)
                .set(quizLink.querySelector("[data-bird-moving]"), {opacity:1},0)
                .to(quizLink.querySelector("[data-wing]"), {
                    rotation:14,svgOrigin:"150 253",duration:.18,yoyo:true,repeat:1
                },0)
                .set(quizLink.querySelector("[data-bird-moving]"), {opacity:0},.36)
                .set(quizLink.querySelector("[data-bird-rest]"), {opacity:1},.36);
            const play = () => timeline.play();
            const reset = () => timeline.reverse();
            const stopHover = hover(quizLink, () => {play();return reset;});
            const press = () => animate(quizLink,{scale:[.965,1]},{duration:.24});
            quizLink.addEventListener("focus",play);
            quizLink.addEventListener("blur",reset);
            quizLink.addEventListener("pointerdown",press);
            return () => {
                stopHover();
                quizLink.removeEventListener("focus",play);
                quizLink.removeEventListener("blur",reset);
                quizLink.removeEventListener("pointerdown",press);
            };
        });
    };
    if (window.gsap) attach();
    else window.addEventListener("load",attach,{once:true});
}
export { animate };
