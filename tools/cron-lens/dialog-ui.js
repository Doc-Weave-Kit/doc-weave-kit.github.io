/* Shared dialog shell: focus the title, not an editable control. */
(function(root){"use strict";
function localize(){
 const label=document.documentElement.lang==="zh-CN"?"关闭":"Close";
 for(const button of document.querySelectorAll(".cl-dialog [data-dialog-close]")){button.title=label;button.setAttribute("aria-label",label);}
}
function open(dialog){
 if(!dialog||dialog.open)return;
 const title=dialog.querySelector(".cl-dialog-header h2"),body=dialog.querySelector(".cl-dialog-body");
 if(!title||!body)throw Error("Dialog shell is missing.");
 body.scrollTop=0;
 dialog.showModal();
 if(document.activeElement!==title)title.focus({preventScroll:true});
 body.scrollTop=0;
}
for(const button of document.querySelectorAll(".cl-dialog [data-dialog-close]"))button.addEventListener("click",()=>button.closest("dialog")?.close());
window.addEventListener("dwk-language",localize);
localize();
root.CronLensDialogs={open};
})(globalThis);
