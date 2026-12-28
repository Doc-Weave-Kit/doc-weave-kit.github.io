/* Decorative clock illustrations. Geometry is independent of the instant and DST.
 * The card supplies the palette, period and motion preferences via CSS. */
(function(root){
"use strict";

function render(clock,svg){
 const canvas=svg("svg",{class:"atlas-sky atlas-zone-sky",viewBox:"0 0 360 105",
  preserveAspectRatio:"xMidYMax meet","aria-hidden":"true",fill:"none",stroke:"currentColor",
  "stroke-width":1.55,"stroke-linecap":"round","stroke-linejoin":"round"});
 function add(parent,tag,attrs){
  const node=svg(tag,attrs);
  parent.append(node);
  return node;
 }
 const group=(parent,attrs)=>add(parent,"g",attrs);
 const path=(parent,d,attrs)=>add(parent,"path",{d,...attrs});
 const circle=(parent,cx,cy,r,attrs)=>add(parent,"circle",{cx,cy,r,...attrs});
 // Card-coloured silhouettes mask previous layers without per-instance fragment IDs.
 const paper={class:"atlas-zone-paper"};
 const ink={fill:"currentColor",stroke:"none"};
 const sky=group(canvas,{"stroke-width":1.1});
 const terrain=group(canvas,{"stroke-width":1.15,opacity:.58});
 const front=group(canvas);
 const ridge=d=>path(terrain,d,paper);
 const shape=d=>path(front,d,paper);
 const line=d=>path(front,d);
 const detail=d=>path(front,d,{"stroke-width":1,opacity:.87});
 const range=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");

 function atmosphere(x,y){
  // A faint graduated arc ties the different landscapes to the instrument.
  const band=group(sky,{opacity:.38});
  path(band,"M12 66Q180 -46 348 66");
  path(band,range(25,i=>{
   const t=i/24,h=i%3?2.5:5;
   return 'M'+(12+14*i)+' '+(66-224*t*(1-t)).toFixed(2)+'l'+((1-2*t)*h*.65).toFixed(2)+' '+h;
  }));
  path(sky,"M12 32q6-6 14-4q9-11 20-1q8-2 14 5M292 33q7-7 15-5q10-12 22-1q9-1 15 6",{class:"atlas-clouds"});
  const at="translate("+x+" "+y+")";
  const day=group(sky,{class:"atlas-day-art",transform:at});
  circle(day,0,0,6.5,paper);
  for(let i=0;i<8;i++)path(day,"M0 -10v-3",{transform:"rotate("+i*45+")"});
  const night=group(sky,{class:"atlas-night-art"});
  path(night,"M2 -9A9 9 0 1 0 9 4A8 8 0 0 1 2 -9Z",{transform:at,...paper});
  for(const [sx,sy] of [[24,12],[115,9],[242,10],[332,16],[282,41],[51,46]]){
   if(Math.hypot(sx-x,sy-y)>16)path(night,"M0 -2.5V2.5M-2.5 0H2.5",{class:"atlas-star",transform:"translate("+sx+" "+sy+")"});
  }
  for(const period of ["dawn","dusk"]){
   path(sky,"M-8 3a8 8 0 0 1 16 0M-12 3H12M-7 7H7"+(period==="dawn"?"M0 -9v-4M-10 -4l-3 -3M10 -4l3 -3":"M-3 11H3"),
    {class:"atlas-"+period+"-art",transform:at});
  }
 }
 function motif(x,y,scale,outline,inside){
  const transform="translate("+x+" "+y+") scale("+scale+")";
  path(front,outline,{...paper,transform,"vector-effect":"non-scaling-stroke"});
  if(inside)path(front,inside,{transform,"stroke-width":1,"vector-effect":"non-scaling-stroke"});
 }
 const pine=(x,y,s=1)=>motif(x,y,s,"M0 -36L-7 -22H-4L-10 -12H-6L-13 -3H13L6 -12H10L4 -22H7ZM0 -3V0","M0 -20V-3");
 const palm=(x,y,s=1)=>motif(x,y,s,"M-2 0Q3 -17 -4 -35Q8 -20 2 0ZM-4 -35Q-14 -36 -21 -28Q-17 -40 -4 -35Q-11 -45 -20 -42Q-10 -51 -4 -35Q-3 -52 9 -49Q0 -45 -4 -35Q11 -47 17 -35Q8 -39 -4 -35Q10 -35 9 -23Q4 -31 -4 -35Z");
 const house=(x,y,s=1)=>motif(x,y,s,"M-13 0V-15L0 -26L13 -15V0Z","M-13 -15H13M-8 -10h5v5h-5ZM3 0v-10h5V0");
 const sail=(x,y,s=1)=>motif(x,y,s,"M-14 -6H14L9 0H-9ZM-2 -10V-34L-12 -10ZM2 -10V-27Q11 -19 11 -10Z");
 function city(x,base,blocks){
  for(const [w,h,roof="flat"] of blocks){
   const top=base-h,mid=x+w/2;
   let crown="h"+w;
   if(roof==="slope")crown="l"+w+" -8";
   if(roof==="spire")crown="h3v-6H"+(mid-2)+"l2 -12 2 12H"+(x+w-3)+"v6h3";
   if(roof==="arc")crown="q"+w/2+" -13 "+w+" 0";
   shape("M"+x+" "+base+"V"+top+crown+"V"+base+"Z");
   const pane=roof==="slope"||w<13;
   detail(pane?range(Math.floor((w-1)/4),i=>"M"+(x+4+i*4)+" "+(top+4)+"V"+(base-3)):
    range(Math.floor((h-3)/5),i=>"M"+(x+3)+" "+(top+5+i*5)+"h"+(w-6)));
   x+=w;
  }
 }
 function water(y=81){
  line("M9 "+y+"H351");
  detail("M63 86h31m18 0h11m17 0h46m30 0h14m24 0h28M89 91h19m21 0h36m33 0h54M154 96h19m12 0h22");
 }
 function northAmerica(variant){
  switch(variant){
   case "pacific":
    atmosphere(115,41);
    ridge("M8 81V56Q44 39 77 65Q97 54 125 67Q154 36 198 48T266 53Q309 33 352 61V81");
    city(142,81,[[14,17],[17,31],[14,44,"spire"],[10,26],[21,50,"slope"],[16,35],[15,18],[12,25]]);
    shape("M8 54Q66 47 113 76L138 81H8M352 63Q321 58 274 81H352");
    pine(73,65,.78);pine(90,70,.54);sail(121,82,.5);water();break;
   case "rockies":
    atmosphere(258,32);
    ridge("M8 80L68 32L110 55L161 22L214 60L242 48L263 55L307 29L352 79");
    shape("M12 83L93 46L118 52L194 14L237 54L256 48L340 83Z");
    detail("M133 45L156 41L166 46L184 32L198 38L205 31L224 42M194 14L186 25L187 30M118 52L151 78M230 76L256 48");
    shape("M8 71Q77 60 171 86Q249 58 352 71V91H8");
    for(const [x,s] of [[85,.65],[108,1.25],[128,.8],[235,.72],[257,1.08],[277,.55]])pine(x,91,s);
    detail("M103 96H169M186 96H239");break;
   case "plains":
    atmosphere(108,36);
    ridge("M8 70Q66 59 125 69T249 68T352 70V80H8");
    city(190,74,[[14,10],[11,16],[16,25],[9,15],[12,21],[23,12]]);
    line("M8 74H352M94 99L167 74H180L252 99M172 77l-1 3m-1 5l-3 10");
    for(const [x,y,s] of [[118,74,1],[148,74,.62]]){
     motif(x,y,s,"M-2 0L0 -31L2 0ZM0 -31L-4 -51L1 -43ZM0 -31L18 -25L9 -25ZM0 -31L-14 -17L-10 -26Z");
    }
    detail("M14 81H127M232 80H345M64 89H103M254 89H299");break;
   case "eastern":
    atmosphere(88,33);
    ridge("M12 81V62H53V51H82V65H120V44H149V55H177V38H204V47H256V62H289V50H334V81");
    city(141,81,[[14,24],[15,45],[12,31],[19,51,"spire"],[15,38],[12,27],[16,41,"spire"],[19,34],[10,18],[16,30],[16,15]]);
    line("M26 69H186M26 73H186M28 68Q58 57 74 35Q108 81 142 35Q157 60 186 68");
    for(const x of [74,142])motif(x,81,1,"M-3 0V-50H3V0Z","M-3 -43H3");
    detail("M49 58V69M60 50V69M88 50V69M98 56V69M108 58V69M118 56V69M128 50V69M157 55V69");
    water();break;
   case "lighthouse":
    atmosphere(229,32);
    ridge("M8 74Q44 61 74 70T139 65V81H8M262 81Q300 60 352 72V81");
    shape("M16 81L68 73L82 66L112 67L132 57L162 62L186 81Z");
    motif(139,60,1,"M-11 0L-6 -30H6L11 0ZM-9 -30V-34H9V-30ZM-6 -34V-44L0 -50L6 -44V-34Z","M-6 -44H6M0 -50V-54M-8 -20H8M-9 -13H9M-2 0V-7H2V0");
    detail("M150 21L199 15M150 23L205 31M127 22L84 29M104 73L136 66L151 69");
    sail(239,81,.94);sail(271,81,.5);water();break;
   case "alaska":
    atmosphere(86,35);
    ridge("M8 81L51 45L96 70L128 29L150 47L204 22L241 44L277 20L352 81");
    shape("M28 81L106 57L128 59L183 8L211 37L225 33L274 68L295 62L334 81Z");
    detail("M139 49L167 33L166 42L181 31L194 43L192 30L211 37L221 48L227 44L243 55M183 8L178 19L181 24L165 54L145 71M185 43L203 68");
    shape("M8 69Q72 57 139 77T268 71L352 63V86H8");
    house(233,86,.58);house(213,86,.44);pine(256,86,.75);
    detail("M75 90H182M104 95H151M183 94H237");break;
   case "volcanic":
    atmosphere(138,34);
    ridge("M28 81Q116 73 155 51L194 35H213Q252 67 339 81");
    shape("M57 81Q133 78 188 47L208 32H229Q255 66 334 81Z");
    detail("M208 32L194 54L166 67M221 40L246 65M18 85q6 -5 12 0t12 0t12 0M278 85q6 -5 12 0t12 0t12 0");
    shape("M9 85Q101 58 150 85Z");
    palm(112,77,.78);palm(87,77,1.28);water();break;
   case "mesas":
    atmosphere(169,36);
    ridge("M8 71L60 54L65 44H105L115 62L159 74H223L246 54H315L325 65L352 72V82H8");
    shape("M8 82L87 68L112 56L119 31H145L151 62L187 77L209 59L216 42H232L238 18H250L254 42H263L272 62L352 82Z");
    detail("M118 37H146M126 43L121 58M216 49H265M229 53L226 61M242 24L241 36M251 55L255 67M112 89H224M171 95H262");
    for(const [x,s] of [[89,1.2],[190,.72],[293,.85]])motif(x,85,s,"M-3 0V-12Q-13 -12 -13 -20V-26Q-10 -30 -8 -26V-20Q-8 -17 -3 -17V-35Q0 -40 3 -35V-23Q9 -23 9 -27V-31Q12 -35 14 -31V-26Q14 -18 3 -18V0Z");break;
   case "fishing":
    atmosphere(214,33);
    ridge("M8 81L53 53L100 61L116 71L172 81M231 81L291 39L316 45L352 28V81");
    shape("M193 81L214 71L235 67L242 49L267 45L276 31L294 27L300 33L326 30L352 51V81Z");
    detail("M264 61L272 48L282 45L286 37M281 57L298 44L307 45M318 63L334 55");
    house(92,74,.8);house(117,74,1);house(143,74,.72);
    line("M48 74H174M78 74V81M104 74V81M134 74V81M160 74V81");
    motif(189,86,1,"M-20 -10H22L14 0H-12ZM-11 -10V-21H4V-10Z","M-14 -21H7M-6 -20V-11M13 -10V-41L-4 -28M13 -36L20 -20");
    line("M9 81H172M207 81H351");detail("M94 86H145M119 92H184M198 91H267M174 96H223");break;
   default:return false;
  }
 }

 const families=new Map([
  ["northAmerica",northAmerica]
 ]);
 const draw=families.get(clock.artFamily);
 if(!draw||draw(clock.artVariant)===false){
  atmosphere(180,36);
  ridge("M9 81Q105 28 192 64T351 62V81");
  water();
 }
 return canvas;
}
root.TimeAtlasZoneArt={render};
})(globalThis);
