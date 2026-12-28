/* Free on-device OCR; user confirms proposed rows. No API credentials, external upload, or POS update. */
(()=>{
"use strict";
const dlg=$("ocrDialog"), job={running:false,saving:false,cancel:false,worker:null,owner:null,week:null,pages:[],rows:[],images:new Map(),errors:[]};
const el=(t,s,c)=>make(t,s,c);
const say=(s,err=false)=>{$("ocrProgress").textContent=s;$("ocrProgress").className=err?"hint error":"hint"};
const alive=()=>account?.id===job.owner&&$("week").value===job.week&&!job.cancel;
const input=(type,value,aria)=>{let e=el("input");e.type=type;e.value=value??"";e.setAttribute("aria-label",aria);return e};
function choice(values,current,aria){const s=el("select");s.setAttribute("aria-label",aria);for(const v of values){let o=el("option",v);o.value=v;s.append(o)}s.value=current;return s}
function clear(){job.cancel=true;const w=job.worker;job.worker=null;if(w)w.terminate().catch(()=>{});job.images.clear();job.rows=[];job.pages=[];job.errors=[];$("ocrCandidates").replaceChildren();$("ocrRaw").replaceChildren();$("ocrCrop").hidden=true;$("ocrSave").disabled=true;}
function close(){if(job.saving)return;if(job.running){job.cancel=true;if(job.worker)job.worker.terminate().catch(()=>{});say("Cancelando…");return;}clear();dlg.close();}
$("ocrClose").onclick=close;dlg.addEventListener("cancel",e=>{e.preventDefault();close()});
const srcAbs=name=>new URL(name,location.href).href;
async function worker(){
 if(!window.Tesseract||!window.FlyerOCR)throw Error("No se pudo cargar el motor OCR local. Recarga la app.");
 const w=await Tesseract.createWorker("eng",1,{workerPath:srcAbs("ocr-worker-v1.min.js"),corePath:srcAbs("tesseract-core-lstm.wasm.js"),langPath:srcAbs("./"),workerBlobURL:false,gzip:true,cacheMethod:"write",logger:m=>{if(job.running&&m.status&&m.progress!==undefined)$("ocrEngine").textContent=m.status==="recognizing text"?"Leyendo texto: "+Math.round(m.progress*100)+"%":"Preparando motor OCR… "+Math.round(m.progress*100)+"%"}});
 await w.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});
 return w;
}
async function pic(p){const path=/(image\/jpe?g|image\/png|image\/webp)/i.test(p.original_type||"")?p.original_path:p.preview_path;
 const b=check(await client.storage.from(bucket).download(path));if(b.size>10*1024*1024)throw Error("Archivo demasiado grande");const url=URL.createObjectURL(b);try{const img=await loadPhoto(url);const c=document.createElement("canvas"),ratio=Math.min(1,3600/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.round(img.naturalWidth*ratio);c.height=Math.round(img.naturalHeight*ratio);const ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return {canvas:c,blob:b}}finally{URL.revokeObjectURL(url)}}
function tile(src,i,j){const x=Math.max(0,Math.round(i*src.width/2-src.width*.05)),y=Math.max(0,Math.round(j*src.height/3-src.height*.05)),r=Math.min(src.width,Math.round((i+1)*src.width/2+src.width*.05)),b=Math.min(src.height,Math.round((j+1)*src.height/3+src.height*.05)),w=r-x,h=b-y,scale=Math.min(1.5,1850/Math.max(w,h));const c=document.createElement("canvas");c.width=Math.round(w*scale);c.height=Math.round(h*scale);const ctx=c.getContext("2d",{willReadFrequently:true});ctx.filter="grayscale(100%) contrast(125%)";ctx.drawImage(src,x,y,w,h,0,0,c.width,c.height);return {c,x,y,scale};}
function moveTSV(tsv,t,n){return String(tsv||"").split(/\r?\n/).slice(1).map(l=>{const c=l.split("\t");if(c.length<12||+c[0]!==5)return "";c[1]=n;c[6]=Math.round(+c[6]/t.scale+t.x);c[7]=Math.round(+c[7]/t.scale+t.y);c[8]=Math.round(+c[8]/t.scale);c[9]=Math.round(+c[9]/t.scale);return c.join("\t")}).filter(Boolean).join("\n")}
function overlaps(a,b){const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),r=Math.min(a.x+a.w,b.x+b.w),z=Math.min(a.y+a.h,b.y+b.h);return Math.max(0,r-x)*Math.max(0,z-y)/Math.min(a.w*a.h,b.w*b.h)>.65}
async function recognize(p,i,n){const {canvas:src,blob}=await pic(p);if(!alive())throw Error("Proceso cancelado o sesión modificada");job.images.set(p.page,{blob,width:src.width,height:src.height});let combined="level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext",raw=[];
 for(let j=0;j<3;j++)for(let k=0;k<2;k++){if(!alive())throw Error("Proceso cancelado");say("Página "+p.page+" ("+(i+1)+"/"+n+") · región "+(j*2+k+1)+"/6");const t=tile(src,k,j);const out=await job.worker.recognize(t.c,{}, {text:true,tsv:true});if(out.data.tsv)combined+="\n"+moveTSV(out.data.tsv,t,j*2+k+1);raw.push(out.data.text||"");t.c.width=t.c.height=1;}
 if(!alive())throw Error("Proceso cancelado");let candidates=FlyerOCR.parseTSV(combined,src.width,src.height).sort((a,b)=>b.confidence-a.confidence),unique=[];for(const r of candidates){if(!unique.some(x=>x.printed===r.printed&&overlaps(x.rect,r.rect)))unique.push(r);}
 job.rows.push(...unique.sort((a,b)=>a.rect.y-b.rect.y||a.rect.x-b.rect.x).map(r=>({...r,page:p.page,end:p.valid_until,selected:false})));
 const detail=el("details"),summary=el("summary","Página "+p.page+" · "+unique.length+" propuestas / texto OCR"),pre=el("pre",raw.join("\n\n"));pre.className="ocr-rawtext";detail.append(summary,pre);$("ocrRaw").append(detail);src.width=src.height=1;
}
async function crop(r){const src=job.images.get(r.page);if(!src)return;const u=URL.createObjectURL(src.blob);try{const img=await loadPhoto(u);if(!alive())return;const c=$("ocrCanvas"),b=r.rect,sx=img.naturalWidth/src.width,sy=img.naturalHeight/src.height;c.width=Math.max(1,Math.ceil(b.w*sx));c.height=Math.max(1,Math.ceil(b.h*sy));c.getContext("2d").drawImage(img,b.x*sx,b.y*sy,b.w*sx,b.h*sy,0,0,c.width,c.height);$("ocrCropTitle").textContent="Fuente · Página "+r.page;$("ocrCrop").hidden=false;$("ocrCrop").scrollIntoView({block:"nearest"});}catch(e){say("No se pudo mostrar el recorte. Abre la página original.",true)}finally{URL.revokeObjectURL(u)}}
function updateCount(){const valid=job.rows.filter(r=>r.selected).length;$("ocrSelected").textContent=valid+" seleccionadas para guardar";$("ocrSave").disabled=job.running||job.saving||valid===0;}
function render(){const area=$("ocrCandidates");area.replaceChildren();if(!job.rows.length){area.append(el("p","No se reconocieron precios suficientemente claros. Consulta el texto leído y registra manualmente las ofertas, o carga una foto más nítida.","hint"));updateCount();return;}
 for(const r of job.rows){const div=el("article",null,"ocr-proposal"),head=el("div",null,"ocr-proposal-head"),sel=input("checkbox",null,"Seleccionar propuesta de página "+r.page);sel.checked=!!r.selected;sel.onchange=()=>{r.selected=sel.checked;updateCount()};const lbl=el("label"," Revisada · guardar");lbl.prepend(sel);let source=el("button","Ver recorte");source.type="button";source.onclick=()=>crop(r);head.append(lbl,el("span","Pág. "+r.page+" · lectura "+r.confidence+"%","hint"),source);
  const grid=el("div",null,"ocr-fields");function field(label,e,change){let labelEl=el("label",label);labelEl.append(e);e.oninput=()=>{change(e.value);if(r.selected){r.selected=false;sel.checked=false;updateCount()}};grid.append(labelEl)}
  field("Producto",input("text",r.name,"Producto"),v=>r.name=v);field("Departamento",choice(DEPTS,r.department,"Departamento"),v=>r.department=v);
  field("Texto del precio",input("text",r.printed,"Texto impreso"),v=>r.printed=v);field("USD",Object.assign(input("number",r.price,"Precio USD"),{step:"0.01",min:"0"}),v=>r.price=v===""?null:Number(v));field("Promoción",choice(KINDS,r.kind,"Promoción"),v=>r.kind=v);field("Unidad",choice(["ea","lb","kg","pack","Sin determinar"],r.unit,"Unidad"),v=>r.unit=v);field("Cantidad promo",input("number",r.quantity,"Cantidad"),v=>r.quantity=v===""?null:Number(v));field("Total promo",Object.assign(input("number",r.total,"Total"),{step:"0.01",min:"0"}),v=>r.total=v===""?null:Number(v));field("Condiciones",input("text",r.conditions,"Condiciones"),v=>r.conditions=v);
  div.append(head,grid);area.append(div)
 }
 updateCount();
}
$("ocrSave").onclick=async()=>{if(job.running||job.saving||!alive())return say("La sesión o semana cambió. Vuelve a procesar.",true);let rows=job.rows.filter(r=>r.selected);if(!rows.length)return;
 const groups=new Map();for(const r of rows){try{const item={...r,name:r.name.trim(),printed:r.printed.trim(),variant:r.variant||"",id:crypto.randomUUID(),candidate:"",candidateSource:"",posCode:"",verified:false,reviewer:""};if(!item.name||!item.printed)throw Error("El producto y el texto impreso son obligatorios.");if(item.kind==="Multi-buy"&&(!item.quantity||item.total==null))throw Error("Completa cantidad y total de la promoción.");if(item.kind==="Precio directo"&&item.price==null)throw Error("Completa el precio directo o cambia el tipo de promoción.");const normalized=validateRow(item,job.week,r.page,r.end,false);if(!groups.has(r.page))groups.set(r.page,[]);groups.get(r.page).push(normalized)}catch(e){return say("Página "+r.page+": "+e.message,true)}}
 if(!confirm("¿Guardar "+rows.length+" propuestas revisadas como borradores? Los códigos POS quedan pendientes."))return;
 job.saving=true;state.busy=true;$("ocrSave").disabled=true;$("ocrClose").disabled=true;let saved=0;
 try{for(const [n,items] of groups){if(!alive())throw Error("La sesión cambió.");const p=await getPage(job.week,n);if(!p||p.offers.length)throw Error("La página "+n+" cambió o ya tiene productos. No se sobrescribió.");await saveOffers(job.week,n,{items,expected:"[]"});saved+=items.length;job.rows=job.rows.filter(r=>r.page!==n);job.images.delete(n);}await reload();setTab("review");clear();dlg.close();msg(saved+" productos guardados como borradores. Confirma datos y códigos POS.")}
 catch(e){await reload().catch(()=>{});render();say(saved+" productos guardados. "+e.message,true)}
 finally{job.saving=false;state.busy=false;$("ocrClose").disabled=false;updateCount()}
};
async function start(){
 if(state.busy||job.running||!account)return;
 const week=$("week").value,owner=account.id;const choices=state.pages.filter(p=>!state.rows.some(r=>r.page===p.page));if(!choices.length)return msg(state.pages.length?"Todas las páginas de esta semana ya tienen productos. No se sobrescribirán.":"Carga primero tus fotos del flyer.",true);
 clear();job.cancel=false;job.owner=owner;job.week=week;job.running=true;state.busy=true;$("ocrClose").textContent="Cancelar";$("ocrEngine").textContent="";$("ocrProgress").textContent="Preparando lectura local…";$("ocrCandidates").textContent="Procesando imágenes. No cierres esta pantalla.";dlg.showModal();
 try{job.worker=await worker();for(let i=0;i<choices.length;i++){if(!alive())break;const p=await getPage(week,choices[i].page);if(!p||p.offers.length)continue;try{await recognize(p,i,choices.length)}catch(e){if(!alive())break;job.errors.push("Página "+choices[i].page+": "+e.message);}}
  if(job.cancel){clear();dlg.close();return}render();say(job.rows.length+" propuestas detectadas. Revisa cada recorte, corrige los datos y selecciona solo las correctas."+(job.errors.length?" "+job.errors.join(" · "):""),job.errors.length>0);
 }catch(e){say("No se pudo completar el OCR: "+e.message,true);render()}
 finally{job.running=false;state.busy=false;const w=job.worker;job.worker=null;if(w)await w.terminate().catch(()=>{});$("ocrClose").textContent="Cerrar";$("ocrEngine").textContent="";updateCount()}
}
$("processFlyer").onclick=start;$("processReview").onclick=start;window.addEventListener("pagehide",()=>{job.cancel=true;if(job.worker)job.worker.terminate().catch(()=>{})});
window.addEventListener("flyerflow-logout",()=>{clear();if(dlg.open)dlg.close()});
})();
