document.querySelectorAll(".current-year").forEach((el)=>{el.textContent=new Date().getFullYear()});
const toggle=document.querySelector(".menu-toggle");
const links=document.querySelector(".nav-links");
if(toggle&&links){toggle.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")==="true";toggle.setAttribute("aria-expanded",String(!open));toggle.setAttribute("aria-label",open?"Ouvrir le menu":"Fermer le menu");links.classList.toggle("is-open",!open)});links.querySelectorAll("a").forEach((a)=>a.addEventListener("click",()=>{toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Ouvrir le menu");links.classList.remove("is-open")}));}
if (window.lucide) lucide.createIcons();
