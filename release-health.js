"use strict";
const releaseTargets=Object.freeze([["NoteGhost","v1.0.0-rc.1"],["RelicGate","v0.3.0"],["sharelog-scrub","v0.3.1"],["ConfigTally","v0.3.0"],["ChronoTriage","v0.3.0"],["RunbookQuill","v0.3.0"],["WinEventLedger","v0.1.0"]].map(Object.freeze));
function releaseSummary(response,tag){
 if(!response||response.tag_name!==tag||response.draft!==false||typeof response.prerelease!=="boolean"||!Array.isArray(response.assets))return "Unexpected API response; check the release page.";
 return "Published on GitHub · "+(response.prerelease?"prerelease":"release")+" · "+response.assets.length+" listed asset(s)";
}
async function checkReleases(request){
 const results=[];
 for(const [repo,tag] of releaseTargets){
  const url="https://api.github.com/repos/harsh-h4x/"+repo+"/releases/tags/"+encodeURIComponent(tag);
  let message;
  try{
   const response=await request(url);
   if(response.ok)message=releaseSummary(await response.json(),tag);
   else if(response.status===404)message="Listed tag unavailable in API response.";
   else if(response.status===403||response.status===429){message="GitHub rate limit or access restriction; remaining checks skipped.";results.push({repo,tag,message});break;}
   else message="API unavailable (HTTP "+response.status+").";
  }catch{message="Network, timeout or response error; check the release page.";}
  results.push({repo,tag,message});
 }
 return results;
}
if(typeof document!=="undefined"){
 const button=document.getElementById("release-check"),list=document.getElementById("release-results"),notice=document.getElementById("release-notice");
 if(button&&list&&notice&&typeof fetch==="function"){
  button.hidden=false;
  button.addEventListener("click",async()=>{
   button.disabled=true;list.replaceChildren();notice.textContent="Checking listed release tags on GitHub…";
   try{
    const results=await checkReleases(async(url)=>{
     const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
     try{
      const response=await fetch(url,{method:"GET",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",headers:{Accept:"application/vnd.github+json"},signal:controller.signal});
      const body=response.ok?await response.json():null;return {ok:response.ok,status:response.status,json:()=>body};
     }finally{clearTimeout(timeout);}
    });
    for(const {repo,tag,message} of results){
     const entry=document.createElement("li"),link=document.createElement("a");
     link.href="https://github.com/harsh-h4x/"+repo+"/releases/tag/"+encodeURIComponent(tag);link.textContent=repo+" "+tag;
     entry.append(link,document.createTextNode(" — "+message));list.append(entry);
    }
    notice.textContent="Checked "+results.length+" of "+releaseTargets.length+" listed tags. Metadata only; not package, checksum, CI or security verification.";
   }catch{notice.textContent="Could not render the status. Use existing release links.";}
   finally{button.disabled=false;}
  });
 }
}
