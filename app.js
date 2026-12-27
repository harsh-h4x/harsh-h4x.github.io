"use strict";
const controls=document.querySelector("#project-controls");
const filters=document.querySelector("#filters");
const cards=[...document.querySelectorAll(".project[data-category]")];
const archive=[...document.querySelectorAll(".archive-item[data-category]")];
const search=document.querySelector("#project-search");
const sort=document.querySelector("#project-sort");
const reset=document.querySelector("#project-reset");
const status=document.querySelector("#filter-status");
const empty=document.querySelector("#empty-results");
const grid=document.querySelector("#selected-projects");
const archiveSection=document.querySelector("#project-archive");
if(controls&&filters&&cards.length&&search&&sort&&reset&&status&&empty&&grid&&archiveSection){
 const buttons=[...filters.querySelectorAll("button[data-filter]")];
 const all=buttons.find(button=>button.dataset.filter==="all");
 let active="all";
 const indexed=[...cards,...archive].map(item=>({item,text:item.textContent.toLocaleLowerCase()}));
 function refresh(){
  const terms=search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  for(const {item,text} of indexed){
   item.hidden=(active!=="all"&&item.dataset.category!==active)||!terms.every(term=>text.includes(term));
  }
  const selected=cards.filter(card=>!card.hidden).length;
  const more=archive.filter(item=>!item.hidden).length;
  archiveSection.hidden=!more;
  empty.hidden=selected+more!==0;
  for(const button of buttons)button.setAttribute("aria-pressed",String(button.dataset.filter===active));
  status.textContent=selected+" selected project"+(selected===1?"":"s")+" and "+more+" additional utilit"+(more===1?"y":"ies")+" shown.";
 }
 filters.addEventListener("click",event=>{
  const button=event.target.closest("button[data-filter]");
  if(!button||!buttons.includes(button))return;
  active=button.dataset.filter;
  refresh();
 });
 search.addEventListener("input",refresh);
 search.addEventListener("keydown",event=>{
  if(event.key==="Escape"){search.value="";refresh();}
 });
 function reorder(){
  const ordered=[...cards];
  if(sort.value==="name"){
   ordered.sort((a,b)=>a.querySelector("h3").textContent.localeCompare(b.querySelector("h3").textContent));
  }
  ordered.forEach(card=>grid.append(card));
 }
 sort.addEventListener("change",()=>{reorder();refresh();});
 reset.addEventListener("click",()=>{
  search.value="";active="all";sort.value="featured";reorder();refresh();search.focus();
 });
 controls.hidden=false;
 refresh();
}
