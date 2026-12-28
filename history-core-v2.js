/* FlyerFlow historical price comparison: conservative, read-only matching. */
(function(root){
"use strict";
const norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
const qnorm=v=>norm(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function verifiedCode(r){return r?.verified===true&&String(r.posCode||"").trim()?String(r.posCode).trim():null;}
function descriptor(r){return [norm(r.department),norm(r.name),norm(r.variant),norm(r.unit)].join("\u001f");}
function matchesFilter(r,query,dept){return (!dept||r.department===dept)&&(!query||qnorm([r.name,r.variant,r.posCode,r.candidate,r.printed].join(" ")).includes(qnorm(query)))}
function dateNY(now=new Date()){const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now),p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function validity(week,end,today){return today<week?"Programado":today>end?"Vencido":"Vigente";}
function price(r){if(!r)return null;if(r.kind==="Multi-buy")return r.total==null?null:Number(r.total);return r.price==null?null:Number(r.price);}
function displayedPrice(r){if(!r)return "—";if(r.printed)return r.printed;const p=price(r);return p===null?"Sin precio":r.kind==="Multi-buy"?r.quantity+"/$"+p.toFixed(2):"$"+p.toFixed(2)+(r.unit==="lb"?"/lb":"");}
function comparison(a,b,match){
 const base=price(a),next=price(b),out={basePrice:base,newPrice:next,delta:null,pct:null,result:"No comparable",reason:"",metric:""};
 if(!a||!b){out.result=a?"Solo anterior":"Solo reciente";out.reason="Sin coincidencia exacta en la otra semana";return out}
 if(match==="Código distinto"){out.reason="Los códigos POS verificados no coinciden";return out}
 if(norm(a.unit)!==norm(b.unit)||!a.unit||a.unit==="Sin determinar"){out.reason="Unidad de venta distinta o no determinada";return out}
 if(match==="Código POS"&&norm(a.variant)!==norm(b.variant)){out.reason="La presentación registrada cambió";return out}
 if(a.kind!==b.kind||norm(a.conditions)!==norm(b.conditions)){out.reason="La regla o condiciones de promoción cambiaron";return out}
 if(!["Precio directo","Con tarjeta","Multi-buy"].includes(a.kind)){out.reason="Cupón, BOGO u otra regla: revisión manual";return out}
 if(a.kind==="Multi-buy"&&(!a.quantity||a.quantity!==b.quantity)){out.reason="Distinta cantidad promocional";return out}
 if(base==null||next==null||!Number.isFinite(base)||!Number.isFinite(next)||base<0||next<0){out.reason="Falta precio numérico confirmado en el registro";return out}
 const delta=Math.round((next-base)*100)/100;out.delta=delta;out.pct=base>0?Math.round(delta/base*10000)/100:null;out.result=delta>0?"Subió":delta<0?"Bajó":"Sin cambio";out.metric=a.kind==="Multi-buy"?"Total por "+a.quantity+" unidades":"Precio por "+a.unit;out.reason=match==="Código POS"?"Identidad por código POS verificado":"Coincidencia descriptiva; confirmar identidad";return out;
}
function group(rows,key){const m=new Map();for(const r of rows){const k=key(r);if(k===null)continue;if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m;}
function compareWeeks(oldRows,newRows){
 const usedA=new Set(),usedB=new Set(),out=[];
 function add(as,bs,match){as.forEach(r=>usedA.add(r));bs.forEach(r=>usedB.add(r));const a=as[0]||null,b=bs[0]||null,subject=b||a;
  const base={name:subject.name,variant:subject.variant||"",department:subject.department,unit:subject.unit,code:verifiedCode(a)||verifiedCode(b)||"",match,a,b,oldCount:as.length,newCount:bs.length};
  if(as.length>1||bs.length>1){out.push({...base,basePrice:null,newPrice:null,delta:null,pct:null,result:"Múltiples ofertas",reason:"Más de una fila coincide; revisa páginas, variedades y reglas",metric:""});return}
  out.push({...base,...comparison(a,b,match)});
 }
 const byA=group(oldRows,verifiedCode),byB=group(newRows,verifiedCode);
 for(const [k,as] of byA){if(byB.has(k))add(as,byB.get(k),"Código POS")}
 const da=group(oldRows.filter(r=>!usedA.has(r)),descriptor),db=group(newRows.filter(r=>!usedB.has(r)),descriptor);
 for(const [k,as] of da){const bs=db.get(k);if(!bs)continue;const aa=verifiedCode(as[0]),bb=verifiedCode(bs[0]);add(as,bs,aa&&bb&&aa!==bb?"Código distinto":"Descripción exacta");}
 for(const [k,as] of da){if(!usedA.has(as[0]))add(as,[],"Sin coincidencia")}
 for(const [k,bs] of db){if(!usedB.has(bs[0]))add([],bs,"Sin coincidencia")}
 return out.sort((a,b)=>a.department.localeCompare(b.department)||a.name.localeCompare(b.name)||a.variant.localeCompare(b.variant));
}
const L=v=>root.FFI18N?root.FFI18N.t(v):v;
const recordsHeader=["Semana inicio","Vencimiento","Estado vigencia","Departamento","Código POS confirmado","Producto","Variante / presentación","Unidad","Tipo de oferta","Precio USD","Cantidad promo","Total promo USD","Texto del flyer","Condiciones","Página","Estado revisión","UPC/PLU candidato","Fuente candidato","Revisor"];
function recordsData(rows,today){return [recordsHeader.map(L),...rows.map(r=>[r.week,r.end,L(validity(r.week,r.end,today)),L(r.department),verifiedCode(r)||"",r.name,r.variant,L(r.unit),L(r.kind),r.price,r.quantity,r.total,r.printed,r.conditions,r.page,L(r.status||"PENDIENTE CÓDIGO POS"),r.candidate,r.candidateSource,r.reviewer])];}
const comparisonHeader=["Semana anterior","Semana reciente","Departamento","Código POS confirmado","Producto","Variante","Unidad","Coincidencia","Especial anterior","Especial reciente","Monto anterior USD","Monto reciente USD","Diferencia USD","Variación %","Resultado","Base de comparación","Observación","Filas anteriores","Filas recientes"];
function comparisonData(rows,oldWeek,newWeek){return [comparisonHeader.map(L),...rows.map(r=>[oldWeek,newWeek,L(r.department),r.code,r.name,r.variant,L(r.unit),L(r.match),r.oldCount>1?L("Varias ofertas"):r.a?.printed||L(displayedPrice(r.a)),r.newCount>1?L("Varias ofertas"):r.b?.printed||L(displayedPrice(r.b)),r.basePrice,r.newPrice,r.delta,r.pct,L(r.result),L(r.metric),L(r.reason),r.oldCount,r.newCount])];}
const API={norm,matchesFilter,dateNY,validity,verifiedCode,displayedPrice,compareWeeks,recordsData,comparisonData};if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.FlyerHistory=API;
})(typeof window!=="undefined"?window:globalThis);
