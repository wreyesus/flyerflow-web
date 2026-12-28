(()=>{
"use strict";
const H=window.FlyerHistory,view={owner:null,epochs:0,groups:[],rows:[],filtered:[],comparisons:[],recordPage:1,comparisonPage:1,ready:false,period:null};
const size=80,ui=id=>document.getElementById(id);
const notify=(s,err=false)=>{setUI("histFeedback",s);ui("histFeedback").className=err?"message show error":"hint"};
function current(id,seq){return account?.id===id&&view.owner===id&&view.epochs===seq;}
function reset(){view.owner=null;view.epochs++;view.groups=[];view.rows=[];view.filtered=[];view.comparisons=[];view.period=null;view.ready=false;ui("historyList").replaceChildren();ui("histRows").replaceChildren();ui("histCompareRows").replaceChildren();setUI("histFeedback","");setUI("histStorage","");setUI("histStats","");setUI("histCompareStats","");ui("histExport").disabled=true;setUI("histPage","");setUI("comparePage","");for(const id of ["histFrom","histTo","histBase","histRecent"])ui(id).replaceChildren();}
window.addEventListener("flyerflow-logout",reset);
function opts(id,values,prefer){const s=ui(id);s.replaceChildren();for(const w of values){let o=make("option",w);o.value=w;s.append(o);}if(values.includes(prefer))s.value=prefer;else if(values.length)s.value=values[0];}
function setControls(){const weeks=view.groups.map(g=>g.week).sort();opts("histFrom",weeks,ui("histFrom").value||weeks[0]);opts("histTo",weeks,ui("histTo").value||weeks.at(-1));const range=weeks.filter(w=>w>=ui("histFrom").value&&w<=ui("histTo").value);opts("histBase",range,ui("histBase").value||range.at(-2)||range[0]);opts("histRecent",range,ui("histRecent").value||range.at(-1));for(const id of ["histFrom","histTo"])ui(id).disabled=!weeks.length;for(const id of ["histBase","histRecent","histCompare"])ui(id).disabled=range.length<2;}
function archive(){
 const area=ui("historyList");area.replaceChildren();FFI18N.prune();const today=H.dateNY(),total=view.groups.reduce((s,g)=>s+g.bytes,0);
 setUI("histStorage",(total/1e6).toFixed(1)+" MB de fotos de tu cuenta · límite preventivo 850 MB · "+view.groups.length+" semana(s). El límite gratuito de 1 GB se comparte en el proyecto.");
 const bar=ui("histStorageBar");bar.value=Math.min(850,total/1e6);FFI18N.attr(bar,"aria-label","Uso aproximado de almacenamiento de tu cuenta");
 if(!view.groups.length){empty(area,"Sin semanas archivadas","Carga las primeras páginas en Cargar flyer.");return;}
 for(const g of view.groups){const r=make("div",null,"history-row"),left=make("div"),title=make("strong",g.week+" al "+g.end),states=new Set(g.ends.map(end=>H.validity(g.week,end,today))),badge=makeUI("span",states.size>1?"Vigencia parcial":[...states][0],states.size===1&&states.has("Vigente")?"badge":"badge warn");left.append(title," ",badge,makeUI("div",g.pages+" página(s) · "+(g.bytes/1e6).toFixed(1)+" MB","hint"));const b=makeUI("button","Abrir semana");b.onclick=async()=>{if(!account||account.id!==view.owner)return;$("week").value=g.week;state.selected=null;setTab("uploads");await reload().catch(e=>msg(e.message,true));};r.append(left,b);area.append(r);}
}
function cell(row,txt){row.append(make("td",txt==null?"—":String(txt)));}
function cellUI(row,txt){row.append(makeUI("td",txt==null?"—":String(txt)));}
function rowtable(area,head,rows,fill,page,prefix){area.replaceChildren();FFI18N.prune();const n=rows.length;const pages=Math.max(1,Math.ceil(n/size));page=Math.min(page,pages);let start=(page-1)*size;
 setUI(prefix+"Page",n?("Mostrando "+(start+1)+"–"+Math.min(n,start+size)+" de "+n):"Sin filas");ui(prefix+"Prev").disabled=page<=1;ui(prefix+"Next").disabled=page>=pages;
 if(!n){empty(area,"No hay resultados","Ajusta el período o los filtros.");return;}
 const t=make("table"),thead=make("thead"),tr=make("tr");head.forEach(v=>tr.append(makeUI("th",v)));thead.append(tr);t.append(thead);const b=make("tbody");for(const r of rows.slice(start,start+size)){const tr=make("tr");fill(tr,r);b.append(tr);}t.append(b);area.append(t);
}
function formatDollar(n){return n==null?"—":"$"+n.toFixed(2);}
function displayRecords(){
 rowtable(ui("histRows"),["Semana","Vence","Estado","Departamento","Producto","Especial","Unidad / regla","Código POS","Página"],view.filtered,(tr,r)=>{cell(tr,r.week);cell(tr,r.end);cellUI(tr,H.validity(r.week,r.end,H.dateNY()));cellUI(tr,r.department);let c=make("td",null,"name");c.append(make("strong",r.name),make("div",r.variant||"","hint"));tr.append(c);r.printed?cell(tr,r.printed):cellUI(tr,H.displayedPrice(r));cellUI(tr,r.unit+" · "+r.kind);H.verifiedCode(r)?cell(tr,H.verifiedCode(r)):cellUI(tr,"Sin confirmar");cell(tr,r.page)},view.recordPage,"hist");
 setUI("histStats",view.filtered.length.toLocaleString()+" ofertas en "+view.period?.length+" semana(s) seleccionada(s).");
}
function compare(){
 const a=ui("histBase").value,b=ui("histRecent").value;if(!view.ready||!a||!b||a>=b){view.comparisons=[];setUI("histCompareStats",(view.period?.length||0)<2?"Se necesitan dos semanas distintas para comparar.":"Selecciona una semana anterior a la reciente.");displayComparisons();return;}
 const q=ui("histSearch").value,d=ui("histDept").value;
 view.comparisons=H.compareWeeks(view.rows.filter(r=>r.week===a),view.rows.filter(r=>r.week===b)).filter(r=>[r.a,r.b].some(x=>x&&H.matchesFilter(x,q,d)));
 const count=x=>view.comparisons.filter(r=>r.result===x).length;
 setUI("histCompareStats",count("Subió")+" subieron · "+count("Bajó")+" bajaron · "+count("Sin cambio")+" sin cambio · "+(view.comparisons.length-count("Subió")-count("Bajó")-count("Sin cambio"))+" no comparables o sin coincidencia exacta.");
 view.comparisonPage=1;displayComparisons();
}
function displayComparisons(){
 rowtable(ui("histCompareRows"),["Departamento","Producto / presentación","Especial anterior","Especial reciente","Variación USD","Variación %","Resultado / criterio"],view.comparisons,(tr,r)=>{cellUI(tr,r.department);let c=make("td",null,"name");c.append(make("strong",r.name),make("div",r.variant,"hint"),makeUI("div",r.unit,"hint"));tr.append(c);r.oldCount>1?cellUI(tr,"Varias ofertas"):r.a?.printed?cell(tr,r.a.printed):cellUI(tr,H.displayedPrice(r.a));r.newCount>1?cellUI(tr,"Varias ofertas"):r.b?.printed?cell(tr,r.b.printed):cellUI(tr,H.displayedPrice(r.b));cell(tr,r.delta==null?"—":(r.delta>=0?"+":"−")+formatDollar(Math.abs(r.delta)));cell(tr,r.pct==null?"—":(r.pct>0?"+":"")+r.pct.toFixed(2)+"%");const c2=make("td",null);c2.append(makeUI("span",r.result,r.delta==null?"badge warn":"badge"),makeUI("div",r.match+" · "+r.reason,"hint"));tr.append(c2)},view.comparisonPage,"compare");
}
function filter(){if(!view.ready)return;view.filtered=view.rows.filter(r=>H.matchesFilter(r,ui("histSearch").value,ui("histDept").value));view.recordPage=1;displayRecords();compare();ui("histExport").disabled=!view.filtered.length&&!view.comparisons.length;}
async function readPeriod(){const owner=view.owner,seq=++view.epochs;if(!owner||account?.id!==owner)return;view.ready=false;view.rows=[];view.filtered=[];view.comparisons=[];ui("histExport").disabled=true;ui("histRows").replaceChildren();ui("histCompareRows").replaceChildren();setUI("histStats","");setUI("histCompareStats","");
 const from=ui("histFrom").value,to=ui("histTo").value;if(!from||!to||from>to){notify("Selecciona un intervalo válido de semanas",true);return;}
 const weeks=view.groups.map(g=>g.week).filter(w=>w>=from&&w<=to).sort();if(weeks.length>52){notify("Selecciona como máximo 52 semanas por consulta.",true);return;}
 let pBase=ui("histBase").value,pRecent=ui("histRecent").value;opts("histBase",weeks,weeks.includes(pBase)?pBase:weeks.at(-2)||weeks[0]);opts("histRecent",weeks,weeks.includes(pRecent)?pRecent:weeks.at(-1));if(weeks.length>1&&ui("histBase").value>=ui("histRecent").value){ui("histBase").value=weeks.at(-2);ui("histRecent").value=weeks.at(-1)}for(const i of ["histBase","histRecent","histCompare"])ui(i).disabled=weeks.length<2;
 const rows=[];try{for(let k=0;k<weeks.length;k++){if(!current(owner,seq))return;notify("Consultando semana "+weeks[k]+" ("+(k+1)+"/"+weeks.length+")…");const result=await getOffers(weeks[k]);if(!current(owner,seq))return;rows.push(...result);}view.rows=rows.sort((a,b)=>b.week.localeCompare(a.week)||a.department.localeCompare(b.department)||a.name.localeCompare(b.name));view.period=weeks;view.ready=true;notify("Consulta actualizada. Las comparaciones por descripción son provisionales hasta confirmar el POS.");filter();}catch(e){if(current(owner,seq))notify("No se pudo cargar el histórico completo. No se exportaron datos parciales. "+e.message,true);}
}
async function refresh(){
 if(!account)return;const owner=account.id,seq=++view.epochs;if(view.owner!==owner){reset();view.owner=owner;}else view.owner=owner;
 const token=view.epochs;view.ready=false;ui("histExport").disabled=true;ui("histRows").replaceChildren();ui("histCompareRows").replaceChildren();setUI("histStats","");setUI("histCompareStats","");notify("Consultando historial privado…");
 try{let pages=[],offset=0;for(;;){const batch=check(await client.from("flyer_pages").select("week,valid_until,page,original_bytes,preview_bytes").eq("owner_id",owner).order("week",{ascending:false}).order("page").range(offset,offset+199));if(!current(owner,token))return;pages.push(...batch);if(batch.length<200)break;offset+=200;}
  const m=new Map;for(const p of pages){if(!m.has(p.week))m.set(p.week,{week:p.week,end:p.valid_until,ends:[],pages:0,bytes:0});const g=m.get(p.week);g.end=g.end>p.valid_until?g.end:p.valid_until;g.ends.push(p.valid_until);g.pages++;g.bytes+=Number(p.original_bytes)+Number(p.preview_bytes);}
  view.groups=[...m.values()].sort((a,b)=>b.week.localeCompare(a.week));archive();setControls();if(view.groups.length)await readPeriod();else notify("Todavía no hay flyers en tu cuenta.");
 }catch(e){if(current(owner,token))notify("No se pudo consultar el histórico. "+e.message,true);}
}
for(const id of ["histFrom","histTo"])ui(id).onchange=readPeriod;
for(const id of ["histSearch","histDept"])ui(id).oninput=filter;
for(const id of ["histBase","histRecent"])ui(id).onchange=compare;
ui("histCompare").onclick=compare;
ui("histPrev").onclick=()=>{view.recordPage=Math.max(1,view.recordPage-1);displayRecords()};
ui("histNext").onclick=()=>{view.recordPage++;displayRecords()};
ui("comparePrev").onclick=()=>{view.comparisonPage=Math.max(1,view.comparisonPage-1);displayComparisons()};
ui("compareNext").onclick=()=>{view.comparisonPage++;displayComparisons()};
ui("histExport").onclick=()=>{if(!view.ready||view.owner!==account?.id)return;const a=ui("histBase").value,b=ui("histRecent").value,sheets=[{name:FFI18N.t("Histórico"),data:H.recordsData(view.filtered,H.dateNY())}];if(a&&b&&a<b&&view.comparisons.length)sheets.push({name:FFI18N.t("Comparación"),data:H.comparisonData(view.comparisons,a,b)});const doc=buildHistoryXlsx(sheets),file=new Blob([doc],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),href=URL.createObjectURL(file),l=make("a");l.href=href;l.download=(FFI18N.language()==="en"?"KeyFood_History_":"KeyFood_Historico_")+ui("histFrom").value+(FFI18N.language()==="en"?"_to_":"_a_")+ui("histTo").value+".xlsx";document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(href),60000)};
window.FlyerHistoryUI={refresh};
})();
