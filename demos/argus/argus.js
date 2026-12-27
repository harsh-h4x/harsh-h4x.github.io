"use strict";
const $=id=>document.getElementById(id);
const types=new Set(["suspicious-message-reported","policy-review-required","confirmed-training-exercise","account-review-required","defensive-control-observation","report-correction"]);
const grades=new Set(["verified","corroborated","unverified"]);
const severities=new Set(["info","low","medium","high"]);
const rows=new Map();
const fixture={schema:"argus-observations/1",campaign_id:"TRAINING-01",report_id:"REPORT-01",source_label:"Fictional security awareness summary",source_grade:"corroborated",observations:[{observed_at:"2026-12-20T10:00:00Z",expires_at:"2027-01-20T10:00:00Z",event_type:"suspicious-message-reported",severity:"low",confidence:70,note:"A training user reported a simulated unexpected message."},{observed_at:"2026-12-20T11:00:00Z",expires_at:"2027-01-20T11:00:00Z",event_type:"confirmed-training-exercise",severity:"info",confidence:95,note:"The exercise coordinator confirmed its fictional origin."}]};
function safeText(v,limit){if(typeof v!=="string"||!v.trim()||v.trim().length>limit)throw Error("Invalid text field.");return v.trim();}
function id(v){if(typeof v!=="string"||!/^[A-Z][A-Z0-9_-]{0,63}$/.test(v))throw Error("Invalid opaque ID.");return v;}
function time(v){if(typeof v!=="string"||!/(Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error("Invalid timestamp.");return new Date(v).toISOString();}
function shape(x,keys){if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).sort().join("|")!==keys.slice().sort().join("|"))throw Error("Unexpected report fields.");}
async function hash(s){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("");}
function sorted(o){return Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]]));}
async function ingest(raw){
 if(new TextEncoder().encode(raw).length>1024*1024)throw Error("Report exceeds 1 MiB.");
 const x=JSON.parse(raw);shape(x,["schema","campaign_id","report_id","source_label","source_grade","observations"]);
 if(x.schema!=="argus-observations/1"||!grades.has(x.source_grade)||!Array.isArray(x.observations)||!x.observations.length||x.observations.length>500)throw Error("Invalid schema, grade, or observation count.");
 const campaign=id(x.campaign_id),report=id(x.report_id),source=safeText(x.source_label,160),blob=await hash(raw),valid=[];
 for(const o of x.observations){
 shape(o,["observed_at","expires_at","event_type","severity","confidence","note"]);
 const observed_at=time(o.observed_at),expires_at=time(o.expires_at);
 if(expires_at<=observed_at||!types.has(o.event_type)||!severities.has(o.severity)||!Number.isInteger(o.confidence)||o.confidence<0||o.confidence>100)throw Error("Invalid observation.");
 const payload=sorted({campaign_id:campaign,report_id:report,source_label:source,source_grade:x.source_grade,observed_at,expires_at,event_type:o.event_type,severity:o.severity,confidence:o.confidence,note:safeText(o.note,800)});
 const digest=await hash(JSON.stringify(payload));valid.push([digest,payload]);
 }
 let added=0;
 if(rows.size+valid.filter(([k])=>!rows.has(k)).length>2000)throw Error("Session record cap exceeded.");
 for(const [k,v] of valid){if(!rows.has(k)){rows.set(k,{...v,id:k,source_blobs:[],reviews:[]});added++}let r=rows.get(k);if(!r.source_blobs.includes(blob))r.source_blobs.push(blob);}
 refreshCampaign(campaign);$("status").textContent=added+" imported · "+(valid.length-added)+" duplicates · "+rows.size+" total";render();
}
function refreshCampaign(c){const select=$("campaign");select.replaceChildren();for(const name of [...new Set([...rows.values()].map(x=>x.campaign_id))].sort()){let o=document.createElement("option");o.value=name;o.textContent=name;select.append(o)}select.value=c;}
function cutoff(){const v=$("asof").value;if(!v)throw Error("Select a review cutoff.");return new Date(v+"Z").toISOString();}
function visible(){const asof=cutoff();return [...rows.values()].filter(r=>r.campaign_id===$("campaign").value&&r.observed_at<=asof).sort((a,b)=>a.observed_at.localeCompare(b.observed_at)||a.id.localeCompare(b.id)).map(r=>({...r,review:r.reviews.filter(v=>v.at<=asof).sort((a,b)=>b.at.localeCompare(a.at))[0]||null,expired:r.expires_at<=asof}));}
function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function accepted(){return visible().filter(r=>r.review?.status==="accepted"&&!r.expired);}
function render(){let v;try{v=visible()}catch(e){$("status").textContent=e.message;return}
 $("metrics").replaceChildren();for(const [label,n] of [["Observations",v.length],["Accepted",accepted().length],["Pending",v.filter(r=>!r.review||r.review.status==="pending").length],["Expired",v.filter(r=>r.expired).length]]){let d=node("div",undefined,"metric");d.append(node("b",n),node("span",label));$("metrics").append(d);}
 $("timeline").replaceChildren();if(!v.length)$("timeline").append(node("p","No observations for this time."));
 for(const r of v){const card=node("article",undefined,"card");card.append(node("h3",r.event_type.replaceAll("-"," ")),node("p",r.observed_at+" · "+r.severity+" · "+r.source_grade+" · confidence "+r.confidence+"/100","meta"),node("p",r.note),node("p","Source: "+r.source_label+" · "+(r.review?.status||"pending")+(r.expired?" · expired":"")));
 const detail=node("details");detail.append(node("summary","Provenance & review history"),node("p","Evidence ID: "+r.id),node("p","Source digests: "+r.source_blobs.join(", ")));for(const review of r.reviews)detail.append(node("p",review.at+" · "+review.status+" · "+review.reviewer+" · "+review.rationale));card.append(detail);
 const rr=node("div",undefined,"review-row"),l=node("label","Reviewer"),name=node("input"),l2=node("label","Rationale"),why=node("input"),l3=node("label","Decision"),select=node("select");name.maxLength=100;why.maxLength=500;for(const s of ["accepted","pending","rejected"]){let o=node("option",s);o.value=s;select.append(o)} l.append(name);l2.append(why);l3.append(select);const b=node("button","Record review");b.addEventListener("click",()=>{try{const at=cutoff();if(at<r.observed_at)throw Error("Review precedes observation.");const item=rows.get(r.id);if(item.reviews.some(v=>v.at===at))throw Error("A review already exists for this cutoff; choose another UTC time.");item.reviews.push({at,status:select.value,reviewer:safeText(name.value,100),rationale:safeText(why.value,500)});$("status").textContent="Review saved in this browser session.";render()}catch(e){$("status").textContent=e.message}});rr.append(l,l2,l3,b);card.append(rr);$("timeline").append(card);}
}
function save(name,data,mime){let url=URL.createObjectURL(new Blob([data],{type:mime}));let a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function events(){return accepted().map(r=>({schema_version:"1",source:"argus-intelligence",event_id:"argus-"+r.id,observed_at:r.observed_at,event_type:r.event_type,severity:r.severity,summary:"Reviewed defensive observation: "+r.event_type.replaceAll("-"," "),evidence_refs:["argus-evidence-"+r.id]}));}
function brief(){return ["ARGUS — reviewed intelligence brief","Campaign: "+$("campaign").value,"As of "+cutoff(),...accepted().map(r=>r.observed_at+" | "+r.event_type+" | "+r.note+" | reviewed: "+r.review.rationale+" | "+r.id),"Analyst-supplied records; no independent attribution."].join("\n");}
$("fixture").onclick=()=>{$("report").value=JSON.stringify(fixture,null,2);ingest($("report").value).catch(e=>$("status").textContent=e.message)};
$("ingest").onclick=()=>ingest($("report").value).catch(e=>$("status").textContent=e.message);
$("file").onchange=async()=>{try{let f=$("file").files[0];if(!f)return;if(f.size>1024*1024)throw Error("Report exceeds 1 MiB.");$("report").value=await f.text();await ingest($("report").value)}catch(e){$("status").textContent=e.message}};
for(const el of ["campaign","asof"])$(el).onchange=render;
$("events").onclick=()=>save("argus-events.json",JSON.stringify(events(),null,2),"application/json");
$("brief").onclick=()=>save("argus-brief.txt",brief(),"text/plain");
$("register").onclick=()=>save("argus-register.json",JSON.stringify(visible(),null,2),"application/json");
render();

async function catalogStatus(fetcher=fetch){
 const r=await fetcher("https://api.github.com/repos/cisagov/kev-data",{method:"GET",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("Metadata request failed.");
 const m=await r.json();
 if(m.full_name?.toLowerCase()!=="cisagov/kev-data"||typeof m.pushed_at!=="string"||!Number.isFinite(Date.parse(m.pushed_at)))throw Error("Unexpected metadata.");
 return {mirror_pushed_at:new Date(m.pushed_at).toISOString(),checked_at:new Date().toISOString()};
}
$("catalog").onclick=async()=>{const b=$("catalog");b.disabled=true;$("catalog-status").textContent="Checking official mirror metadata…";try{const result=await catalogStatus();$("catalog-status").textContent="Mirror repository last push: "+result.mirror_pushed_at+" | Checked: "+result.checked_at+". Repository freshness only; not catalog publication time."}catch(e){$("catalog-status").textContent="Unable to retrieve metadata now. No live status available."}finally{b.disabled=false}};
