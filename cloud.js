// Cloudflare/Sites-independent client backed by Supabase. Security enforced by Postgres and Storage RLS.
let client=null, account=null;
const bucket='flyerflow', MAX_BYTES=850*1000*1000;
const check=(r)=>{if(r.error)throw Error(r.error.message||'Error de conexión con Supabase.');return r.data};
let cloudCache=new Map();
function clearCloud(){cloudCache.clear();account=null}
async function setupCloud(){
 const c=window.FLYERFLOW_CONFIG;
 if(!c||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(c.url)||!c.publishableKey||(!c.publishableKey.startsWith('sb_publishable_')&&!c.publishableKey.startsWith('eyJ'))||c.publishableKey.startsWith('sb_secret_'))throw Error('Backend pendiente de configuración. El proyecto aún no admite iniciar sesión.');
 if(c.publishableKey.startsWith('eyJ')){try{const p=JSON.parse(atob(c.publishableKey.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(p.role!=='anon')throw Error()}catch{throw Error('La clave debe ser la clave pública anon, nunca service_role.')}}
 if(!window.supabase)throw Error('No se pudo cargar el cliente de autenticación. Revisa tu conexión.');
 client=window.supabase.createClient(c.url,c.publishableKey,{auth:{persistSession:true,storage:window.sessionStorage,autoRefreshToken:true,detectSessionInUrl:false}});
 const {data}=await client.auth.getSession();
 if(data.session){let r=await client.auth.getUser();if(!r.error)account=r.data.user;}
 return account;
}
async function loginCloud(email,password){const r=await client.auth.signInWithPassword({email,password});if(r.error)throw Error('No se pudo iniciar sesión. Verifica tus credenciales o que el proyecto esté activo.');account=check(await client.auth.getUser()).user;return account;}
async function logoutCloud(){try{await client.auth.signOut()}finally{clearCloud()}}
function assertAccount(){if(!account||!client)throw Error('Inicia sesión para acceder a los datos.')}
function rowMeta(r){return {id:r.id,week:r.week,end:r.valid_until,page:r.page,name:r.filename,bytes:r.original_bytes,previewBytes:r.preview_bytes,originalType:r.original_type,previewType:r.preview_type,created:r.created_at,preview_path:r.preview_path,original_path:r.original_path,revision:r.revision}}
function orderedRows(pages){const all=pages.flatMap(p=>(p.offers||[]).map(r=>({...r,week:p.week,page:p.page})));return all.map(r=>({...r,status:status(r,all)})).sort((a,b)=>a.page-b.page||a.name.localeCompare(b.name));}
async function getPages(w=null,withImages=false){assertAccount();const q=client.from('flyer_pages').select('id,week,valid_until,page,filename,original_path,preview_path,original_type,preview_type,original_bytes,preview_bytes,revision,created_at').eq('owner_id',account.id).order('week',{ascending:false}).order('page');if(w)q.eq('week',w);const rs=check(await q);return rs.map(rowMeta)}
async function getOffers(w){assertAccount();const pages=check(await client.from('flyer_pages').select('week,page,offers').eq('owner_id',account.id).eq('week',w));return orderedRows(pages)}
async function getPage(w,n){assertAccount();return check(await client.from('flyer_pages').select('*').eq('owner_id',account.id).eq('week',w).eq('page',n).maybeSingle())}
async function usage(){let all=0,offset=0;while(true){const rows=check(await client.from('flyer_pages').select('original_bytes,preview_bytes').eq('owner_id',account.id).range(offset,offset+499));all+=rows.reduce((s,r)=>s+r.original_bytes+r.preview_bytes,0);if(rows.length<500)return all;offset+=500}}
async function uploadPage(fd){assertAccount();const w=date(fd.get('week')),end=date(fd.get('end')),page=Number(pageNo(fd.get('page')));if(end<w)throw Error('Revisa las fechas.');let old=await getPage(w,page);if(old)throw Error('Ya hay una imagen para esta página.');const f=fd.get('original'),v=fd.get('preview');if(!f||!v||!TYPES[f.type]||!VIEW_TYPES.has(v.type)||f.size<1||f.size>MAX||v.size<1||v.size>PREVIEW)throw Error('Formato o tamaño de imagen inválido.');if(!validImage(await f.arrayBuffer(),f.type)||!validImage(await v.arrayBuffer(),v.type))throw Error('Formato real de la imagen no válido.');
 const used=await usage();if(used+f.size+v.size>MAX_BYTES)throw Error('Límite preventivo de almacenamiento (850 MB). Descarga respaldos antes de continuar.');
 const prefix=account.id+'/'+w+'/'+page+'/'+crypto.randomUUID(),op=prefix+'/original.'+TYPES[f.type],vp=prefix+'/preview.'+TYPES[v.type];const b=client.storage.from(bucket);
 let uploaded=[];
 try{check(await b.upload(op,f,{contentType:f.type,upsert:false}));uploaded.push(op);check(await b.upload(vp,v,{contentType:v.type,upsert:false}));uploaded.push(vp);const r=check(await client.from('flyer_pages').insert({owner_id:account.id,week:w,valid_until:end,page,filename:text(f.name,180),original_path:op,preview_path:vp,original_type:f.type,preview_type:v.type,original_bytes:f.size,preview_bytes:v.size}).select().single());return rowMeta(r)}
 catch(e){if(uploaded.length){ // Don't delete a successfully registered page after a lost response.
   const saved=await getPage(w,page).catch(()=>undefined);if(saved===null||(saved&&saved.original_path!==op))await b.remove(uploaded).catch(()=>{});
 }throw e;}
}
async function saveOffers(w,n,body){const p=await getPage(w,n);if(!p)throw Error('La página no existe.');if(!Array.isArray(body.items)||body.items.length>300)throw Error('Máximo 300 filas por página.');const old=p.offers||[];if(JSON.stringify(old.map(x=>[x.id,x.updated]).sort())!==body.expected)throw Error('La página cambió; actualiza antes de guardar.');const fresh=body.items.map(r=>validateRow(r,w,n,p.valid_until,false));if(new Set(fresh.map(r=>r.id)).size!==fresh.length)throw Error('ID duplicado.');const updated=check(await client.from('flyer_pages').update({offers:fresh,revision:p.revision+1}).eq('owner_id',account.id).eq('id',p.id).eq('revision',p.revision).select('id'));if(!updated.length)throw Error('La página cambió; actualiza antes de guardar.');return fresh}
async function removePage(w,n){const p=await getPage(w,n);if(!p)throw Error('No existe la página.');if(p.offers.length)throw Error('Primero elimina las ofertas asociadas.');const gone=check(await client.from('flyer_pages').delete().eq('owner_id',account.id).eq('id',p.id).eq('revision',p.revision).select('id'));if(!gone.length)throw Error('La página cambió; actualiza antes de eliminar.');const r=await client.storage.from(bucket).remove([p.original_path,p.preview_path]);if(r.error)throw Error('La página fue eliminada; no se confirmó la limpieza de sus archivos. Contacta al administrador.');return {deleted:true}}
async function signPhoto(path,download=false){assertAccount();if(!path||!path.startsWith(account.id+'/'))throw Error('Archivo no autorizado.');return check(await client.storage.from(bucket).createSignedUrl(path,600,download?{download:true}:{})).signedUrl}
async function api(path,opt={}){assertAccount();const u=new URL(path,'https://internal.invalid'),w=u.searchParams.get('week'),n=Number(u.searchParams.get('page'));const method=opt.method||'GET';if(u.pathname==='/api/pages'&&method==='GET')return getPages(w);if(u.pathname==='/api/offers'&&method==='GET')return getOffers(w);if(u.pathname==='/api/upload'&&method==='POST')return uploadPage(opt.body);if(u.pathname==='/api/offers'&&method==='PUT')return saveOffers(w,n,JSON.parse(opt.body));if(u.pathname==='/api/pages'&&method==='DELETE')return removePage(w,n);throw Error('Operación no disponible.')}
