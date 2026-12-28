/* Local OCR → proposed offers. No external services; never marks a POS code verified. */
(function(root){
"use strict";
const clean=s=>String(s||"").replace(/\s+/g," ").trim();
const norm=s=>clean(s).toLowerCase().replace(/[^a-z0-9]+/g," ");
function parsePrice(raw){
 const s=clean(raw).replace(/\s*\/\s*/g,"/").replace(/\$\s+/g,"$").replace(/\s*\.\s*/g,".");
 let m=s.match(/^([1-9]\d?)\/\$([1-9]\d?(?:\.\d{2})?)$/);
 if(m)return {kind:"Multi-buy",price:null,quantity:Number(m[1]),total:Number(m[2]),printed:s};
 m=s.match(/^\$(\d{1,3}\.\d{2})$/);if(m)return {kind:"Precio directo",price:Number(m[1]),quantity:null,total:null,printed:s};
 m=s.match(/^(\d{1,2})¢$/);if(m)return {kind:"Precio directo",price:Number(m[1])/100,quantity:null,total:null,printed:s};
 m=s.match(/^\$(\d{1,2})$/);if(m)return {kind:"Precio directo",price:Number(m[1]),quantity:null,total:null,printed:s};
 if(/^\$\d{3,5}$/.test(s))return {kind:"Otra regla",price:null,quantity:null,total:null,printed:s+" (decimal ambiguo; comprobar)"};
 m=s.match(/^([1-9]\d?)%\s*OFF$/i);if(m)return {kind:"Otra regla",price:null,quantity:null,total:null,printed:s};
 return null;
}
function department(s){s=norm(s);
 if(/\b(deli|sliced to order|ham|salami|turkey breast|prosciutto|bologna|mortadella|pastrami|roast beef|jarlsberg|swiss cheese)\b/.test(s))return "Deli";
 if(/\b(milk|yogurt|yoghurt|cream cheese|sour cream|butter|cottage cheese|ricotta|mozzarella|eggs|kefir|half and half|cheese)\b/.test(s))return "Dairy";
 if(/\b(apple|apples|orange|oranges|grapes|strawberries|berries|blueberries|raspberries|cantaloupes?|mangos?|avocados?|onions?|lettuce|spinach|tomatoes?|potatoes?|bananas?|cucumbers?|peppers?|broccoli|carrots?|celery|salad blends?|pineapple|asparagus|produce)\b/.test(s)&&! /\b(juice|sauce|canned|frozen|jam|preserves|cereal|snack|drink)\b/.test(s))return "Produce";
 if(/\b(salmon|shrimp|chicken|pork|beef|steak|fish|tilapia|cod fillet|lobster|bakery|frozen|ice cream|detergent|shampoo|deodorant)\b/.test(s))return "Otro / revisar";
 if(/\b(pasta|rice|beans|juice|oil|flour|sugar|coffee|tea|cereal|soup|sauce|tuna|soda|water|crackers?|cookies?|chips|bread|canned|condiments?|ketchup|mayonnaise|mustard|salt|pepper|oats|cereal|nuts|snacks?|tissue|paper towels|aluminum foil)\b/.test(s))return "Grocery";
 return "Otro / revisar";
}
function fromTSV(tsv){const words=[];for(const row of String(tsv||"").split(/\r?\n/).slice(1)){const c=row.split("\t");if(c.length<12||Number(c[0])!==5)continue;const x=+c[6],y=+c[7],w=+c[8],h=+c[9],conf=+c[10],t=clean(c.slice(11).join(" "));if(t&&w>0&&h>0&&conf>=18)words.push({text:t,x,y,w,h,conf,line:c.slice(1,5).join(".")});}return words;}
function box(ws){const x=Math.min(...ws.map(a=>a.x)),y=Math.min(...ws.map(a=>a.y)),r=Math.max(...ws.map(a=>a.x+a.w)),b=Math.max(...ws.map(a=>a.y+a.h));return{x,y,w:r-x,h:b-y};}
function parseTSV(tsv,width,height){
 const words=fromTSV(tsv),lineMap=new Map;
 for(const w of words){if(!lineMap.has(w.line))lineMap.set(w.line,[]);lineMap.get(w.line).push(w)}
 const lines=[...lineMap.values()].map(ws=>{ws.sort((a,b)=>a.x-b.x);return {...box(ws),text:clean(ws.map(w=>w.text).join(" ")),words:ws,conf:Math.round(ws.reduce((s,v)=>s+v.conf,0)/ws.length)}});
 const priceHits=[],used=new Set;const center=a=>a.x+a.w/2;
 // Prefer compound promotional prices and explicit decimals over individual number tokens.
 for(const line of lines){const ws=line.words;
  for(let i=0;i<ws.length;i++){if(used.has(ws[i]))continue;let best=null;
   for(let k=Math.min(4,ws.length-i);k>=1;k--){const sub=ws.slice(i,i+k);if(sub.some(x=>used.has(x)))continue;if(sub.some((x,j)=>j&&x.x-(sub[j-1].x+sub[j-1].w)>Math.max(14,sub[j-1].h*.7)))continue;
    const str=sub.map(x=>x.text).join("");const p=parsePrice(str);if(p){best={p,sub};break;}}
   if(!best)continue;
   let {p,sub}=best;
   // A superscript near dollar digits might be cents. Never assume its value without clear geometry.
   if(sub.length===1&&/^\$\d{1,2}$/.test(sub[0].text)){const a=sub[0];const cents=words.filter(b=>b!==a&&!used.has(b)&&/^\d{2}$/.test(b.text)&&b.h<a.h*.85&&b.h>a.h*.22&&b.x>=a.x+a.w-4&&b.x<a.x+a.w+a.h*.65&&Math.abs(b.y-a.y)<a.h*.45).sort((b,c)=>b.x-c.x)[0];
     if(cents){p=parsePrice(a.text+"."+cents.text);sub=[a,cents];}
   }
   for(const x of sub)used.add(x);priceHits.push({...box(sub),...p,confidence:Math.round(sub.reduce((s,x)=>s+x.conf,0)/sub.length),line});
  }
 }
 // Label candidates: words above / next to the printed price, not footer or headings.
 const bad=/^(?:\W|\d)*(?:with club card|limit \d|must buy|digital coupon|sale price|final cost|store hours|key food|your choice|mix or match|lb\.?|ea\.?|oz\.?|save|coupon|price|fresh cut|produce|grocery|deli|meat|seafood|dairy|we reserve|scan to save)/i;
 const titleLines=lines.map(l=>({...l,text:clean(l.words.filter(w=>!used.has(w)).map(w=>w.text).join(" "))})).filter(l=>l.text.length>=3&&/[a-z]{2}/i.test(l.text)&&!bad.test(l.text)&&!/^\W*\d/.test(l.text)&&l.y>height*.035&&l.y<height*.98);
 const proposals=[];
 for(const a of priceHits){if(a.y<height*.035||a.y>height*.98)continue;const maxDy=Math.max(60,Math.min(height*.105,a.h*6.8)),maxDx=Math.max(width*.048,a.w*1.4);
  const options=titleLines.filter(l=>l.y+l.h<=a.y+a.h*.65&&a.y-(l.y+l.h)<maxDy&&Math.abs(center(l)-center(a))<maxDx+Math.min(l.w,a.w)*.4)
   .map(l=>({...l,score:Math.abs(center(l)-center(a))*1.2+Math.max(0,a.y-(l.y+l.h))*.75-(l.conf/100)*10})).sort((x,y)=>x.score-y.score);
  const l=options[0];let name=l?.text||"";
  if(l){const upper=titleLines.filter(q=>q!==l&&q.y+q.h<=l.y+4&&l.y-(q.y+q.h)<Math.max(30,l.h*1.25)&&Math.abs(center(q)-center(l))<Math.max(l.w*.4,20)&&q.text.length<90).sort((x,y)=>y.y-x.y)[0];if(upper)name=clean(upper.text+" "+name);}
  if(!name||name.length>200)name="";
  const related=lines.filter(q=>Math.abs(center(q)-center(a))<Math.max(maxDx*.8,40)&&q.y>=a.y-a.h*1.7&&q.y<a.y+a.h*3.2).map(q=>q.text).join(" ");
  const promo=/\b(coupon|digital|final cost)\b/i.test(related),card=/\b(club card|with card)\b/i.test(related),unit=/\blb\.?\b|\/lb/i.test(related)?"lb":"Sin determinar";
  let kind=a.kind;if(promo)kind="Cupón";else if(card&&kind==="Precio directo")kind="Con tarjeta";
  const conditions=clean("OCR sin verificar. "+(promo?"Posible cupón. ":"")+(card?"Posible tarjeta. ":"")+(related.match(/(?:limit\w*\s*\d+|must buy\s*\d+)/ig)||[]).join("; ")).slice(0,500);
  const rb=box(l?[a,l]:[a]);proposals.push({name,variant:"",department:department(name),unit,kind,price:a.price,quantity:a.quantity,total:a.total,printed:a.printed,conditions,confidence:Math.min(a.confidence,l?.conf||0),rect:{x:Math.max(0,rb.x-width*.012),y:Math.max(0,rb.y-height*.018),w:Math.min(width-rb.x+width*.012,rb.w+width*.024),h:Math.min(height-rb.y+height*.018,rb.h+height*.033)},accepted:false});
 }
 const seen=new Set;return proposals.filter(p=>{const key=[norm(p.name),p.printed,Math.round(p.rect.x/25),Math.round(p.rect.y/25)].join("|");if(seen.has(key))return false;seen.add(key);return true}).slice(0,300);
}
const API={parsePrice,parseTSV,department};if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.FlyerOCR=API;
})(typeof window!=="undefined"?window:globalThis);
