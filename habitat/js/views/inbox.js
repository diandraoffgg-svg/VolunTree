import {supabase} from "../../../js/supabase.js";
import {createElement,createButton} from "../utils/dom.js";

export function inbox() {
    const section=createElement("section","vt-inbox");
    const toolbar=createElement("div","vt-inbox-tools");
    const select=document.createElement("select");
    select.setAttribute("aria-label","Review queue");
    for(const [key,label] of Object.entries({needs:"Community needs",feedback:"Private feedback",reports:"Team chat reports"}))
        select.add(new Option(label,key));
    const rows=createElement("div","vt-inbox-rows");
    const status=createElement("p");
    status.role="status";
    const refresh=createButton("Refresh"),next=createButton("Next"),previous=createButton("Previous");
    toolbar.append(select,refresh,previous,next);
    section.append(createElement("h2","","Community inbox"),toolbar,status,rows);
    let page=0,busy=false;
    async function load(decision="list",item_id=null){
        if(busy)return;
        busy=true;
        status.textContent="Checking inbox…";
        section.querySelectorAll("button,select").forEach(el=>el.disabled=true);
        const kind=select.value;
        try{
            const {data,error}=await supabase.rpc("vt_inbox",{kind,decision,item_id,skip_rows:page*20});
            if(error||!data)throw error;
            rows.replaceChildren();
            status.textContent=data.length?"Page "+(page+1):"No items on this page.";
            for(const item of data){
                const row=createElement("article");
                row.append(createElement("small","",new Date(item.created_at).toLocaleString()),
                    createElement("h3","",item.title),createElement("p","",item.details));
                const actions=kind==="needs"?{approved:"Publish",rejected:"Reject"}:
                    kind==="reports"?{hide:"Hide message",done:"Dismiss report"}:{done:"Mark handled"};
                for(const [action,label] of Object.entries(actions)){
                    const button=createButton(label);
                    button.onclick=()=>{if(confirm(label+"?")) load(action,item.id);};
                    row.append(button);
                }
                rows.append(row);
            }
            next.hidden=data.length<20;
        }catch{status.textContent="Inbox unavailable. Verify administrator access and the V2 migration.";}
        finally{
            section.querySelectorAll("button,select").forEach(el=>el.disabled=false);
            previous.disabled=page===0;
            busy=false;
        }
    }
    select.onchange=()=>{page=0;load();};
    refresh.onclick=()=>load();
    previous.onclick=()=>{page--;load();};
    next.onclick=()=>{page++;load();};
    load();
    return section;
}
