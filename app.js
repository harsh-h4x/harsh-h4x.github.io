"use strict";
const filters=document.querySelector("#filters");
const cards=[...document.querySelectorAll(".project[data-category]")];
const status=document.querySelector("#filter-status");
if(filters&&cards.length&&status){
 filters.hidden=false;
 filters.addEventListener("click",(event)=>{
  const button=event.target.closest("button[data-filter]");
  if(!button)return;
  const filter=button.dataset.filter;
  let visible=0;
  for(const card of cards){
   card.hidden=filter!=="all"&&card.dataset.category!==filter;
   if(!card.hidden)visible++;
  }
  for(const item of filters.querySelectorAll("button"))item.setAttribute("aria-pressed",String(item===button));
  status.textContent=visible+" project"+(visible===1?"":"s")+" shown.";
 });
}
