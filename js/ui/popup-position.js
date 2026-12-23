// Viewport-aware geometry; no dependency on simulation or monitoring state.
export function popupGeometry(rect,viewportWidth,viewportHeight,{margin=8,gap=4,width=220}={}){
 const w=Math.max(1,Math.min(width,viewportWidth-2*margin));
 const left=Math.max(margin,Math.min(rect.right-w,viewportWidth-w-margin));
 const top=Math.max(margin,Math.min(rect.bottom+gap,viewportHeight-margin-44));
 const maxHeight=Math.max(44,viewportHeight-top-margin);
 return {left,top,width:w,maxHeight};
}
export function positionPopup(menu,trigger,win=window){
 const vv=win.visualViewport;
 const width=vv?.width||win.innerWidth,height=vv?.height||win.innerHeight;
 const offsetLeft=vv?.offsetLeft||0,offsetTop=vv?.offsetTop||0;
 const rect=trigger.getBoundingClientRect();
 const g=popupGeometry({right:rect.right-offsetLeft,bottom:rect.bottom-offsetTop},width,height);
 Object.assign(menu.style,{position:'fixed',left:`${g.left+offsetLeft}px`,top:`${g.top+offsetTop}px`,width:`${g.width}px`,maxHeight:`${g.maxHeight}px`});
 return g;
}
