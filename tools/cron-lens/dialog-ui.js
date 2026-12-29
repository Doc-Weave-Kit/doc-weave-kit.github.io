/* Shared dialog shell: fixed page position, independently scrollable body. */
(function(root){"use strict";
const html=document.documentElement,activeDialogs=new Set(),lockClass="cl-dialog-scroll-lock";
let pagePosition=null,touch=null;
function localize(){
 const label=html.lang==="zh-CN"?"关闭":"Close";
 for(const button of document.querySelectorAll(".cl-dialog [data-dialog-close]")){button.title=label;button.setAttribute("aria-label",label);}
}
function lockPage(){
 if(pagePosition)return;
 const x=window.scrollX||0,y=window.scrollY||0,gutter=Math.max(0,window.innerWidth-html.clientWidth);
 pagePosition={x,y};
 html.style.setProperty("--cl-lock-top",-y+"px");
 html.style.setProperty("--cl-lock-left",-x+"px");
 html.style.setProperty("--cl-lock-gutter",gutter+"px");
 html.classList.add(lockClass);
}
function unlockPage(){
 if(!pagePosition)return;
 const {x,y}=pagePosition;pagePosition=null;touch=null;
 html.classList.add("cl-dialog-scroll-restoring");
 html.classList.remove(lockClass);
 for(const key of ["--cl-lock-top","--cl-lock-left","--cl-lock-gutter"])html.style.removeProperty(key);
 window.scrollTo({left:x,top:y,behavior:"instant"});
 html.classList.remove("cl-dialog-scroll-restoring");
}
function currentDialog(){
 return [...activeDialogs].reverse().find(dialog=>dialog.open)||null;
}
function finish(dialog){
 if(dialog.open)return;
 activeDialogs.delete(dialog);
 if(!activeDialogs.size)unlockPage();
}
function open(dialog){
 if(!dialog||dialog.open)return;
 const title=dialog.querySelector(".cl-dialog-header h2"),body=dialog.querySelector(".cl-dialog-body");
 if(!title||!body)throw Error("Dialog shell is missing.");
 lockPage();activeDialogs.add(dialog);
 try{
  body.scrollTop=0;dialog.showModal();
  if(document.activeElement!==title)title.focus({preventScroll:true});
  body.scrollTop=0;
 }catch(error){if(!dialog.open)finish(dialog);throw error;}
}
// Older iOS versions can chain touch scrolling out of an overflow container
// even with overscroll-behavior. Permit scrolling only within the dialog body.
function canScroll(target,dialog,dx,dy){
 const body=dialog.querySelector(".cl-dialog-body");
 let node=target?.nodeType===1?target:target?.parentElement;
 if(!body||!node||!body.contains(node))return false;
 const horizontal=Math.abs(dx)>Math.abs(dy),delta=horizontal?dx:dy;
 if(!delta)return true;
 while(node){
  const style=window.getComputedStyle(node),overflow=horizontal?style.overflowX:style.overflowY;
  if(/^(auto|scroll|overlay)$/.test(overflow)){
   const pos=horizontal?node.scrollLeft:node.scrollTop,max=horizontal?node.scrollWidth-node.clientWidth:node.scrollHeight-node.clientHeight;
   if(max>1&&(delta<0?pos>0.5:pos<max-0.5))return true;
  }
  if(node===body)break;node=node.parentElement;
 }
 return false;
}
function preventOutsideScroll(event,dx,dy){
 const dialog=currentDialog();if(!dialog||!event.cancelable)return;
 if(!canScroll(event.target,dialog,dx,dy))event.preventDefault();
}
document.addEventListener("touchstart",event=>{
 if(!currentDialog()||event.touches.length!==1){touch=null;return;}
 const p=event.touches[0];touch={id:p.identifier,x:p.clientX,y:p.clientY};
},{passive:true,capture:true});
document.addEventListener("touchmove",event=>{
 if(!currentDialog()||event.touches.length!==1||!touch)return;
 const p=event.touches[0];if(p.identifier!==touch.id)return;
 const dx=touch.x-p.clientX,dy=touch.y-p.clientY;
 touch.x=p.clientX;touch.y=p.clientY;
 preventOutsideScroll(event,dx,dy);
},{passive:false,capture:true});
for(const type of ["touchend","touchcancel"])document.addEventListener(type,()=>{touch=null;},{passive:true,capture:true});
document.addEventListener("wheel",event=>{if(!event.ctrlKey&&!event.metaKey)preventOutsideScroll(event,event.deltaX,event.deltaY);},{passive:false,capture:true});
for(const dialog of document.querySelectorAll(".cl-dialog"))dialog.addEventListener("close",()=>finish(dialog));
for(const button of document.querySelectorAll(".cl-dialog [data-dialog-close]"))button.addEventListener("click",()=>button.closest("dialog")?.close());
window.addEventListener("dwk-language",localize);
localize();
root.CronLensDialogs={open};
})(globalThis);
