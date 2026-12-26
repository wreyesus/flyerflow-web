"use strict";
const byId=id=>document.getElementById(id);
const requestForm=byId("requestForm"),resetForm=byId("resetForm"),feedback=byId("feedback");
const say=(message,error=false)=>{feedback.textContent=message;feedback.className=error?"err":""};
const redirect="https://wreyesus.github.io/flyerflow-web/recover.html";
const params=new URLSearchParams(location.hash.slice(1));
const recoverLink=params.get("type")==="recovery"&&params.has("access_token")&&params.has("refresh_token");
const errorLink=params.has("error")||params.has("error_code")||params.has("error_description");
const cfg=window.FLYERFLOW_CONFIG;
let recoveryClient=null,recoveryVerified=false;
const marker="ff-recovery-verified-at", cooldown="ff-recovery-request-at";
function storedTime(key){try{return Number(sessionStorage.getItem(key)||0)}catch{return 0}}
function setTime(key){try{sessionStorage.setItem(key,String(Date.now()))}catch{}}
function clearTime(key){try{sessionStorage.removeItem(key)}catch{}}
function showReset(){recoveryVerified=true;if(recoverLink||!storedTime(marker))setTime(marker);history.replaceState(null,"",location.pathname);byId("title").textContent="Nueva contraseña";byId("intro").textContent="Establece tu contraseña nueva para FlyerFlow. No cierres esta pestaña hasta guardarla.";requestForm.hidden=true;resetForm.hidden=false;say("")}

async function init(){
 if(!cfg||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(cfg.url)||!cfg.publishableKey?.startsWith("sb_publishable_")||!window.supabase){say("No se pudo conectar. Vuelve a intentarlo.",true);return}
 recoveryClient=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{flowType:"implicit",detectSessionInUrl:recoverLink,persistSession:true,storage:window.sessionStorage,autoRefreshToken:false,storageKey:"flyerflow-recovery-only"}});
 if(recoverLink||(storedTime(marker)>0&&Date.now()-storedTime(marker)<20*60*1000)){
  const {data,error}=await recoveryClient.auth.getSession();
  const verified=data?.session&&!error?await recoveryClient.auth.getUser():null;
  if(verified?.data?.user&&!verified.error){
   showReset();return;
  }
  clearTime(marker);history.replaceState(null,"",location.pathname);
  say("El enlace ya fue usado o venció. Espera si alcanzaste el límite de correos.",true);
 }else if(errorLink){history.replaceState(null,"",location.pathname);say("El enlace no es válido o ha vencido. Solicita otro.",true)}else say("");
 requestForm.hidden=false;
}
requestForm.onsubmit=async e=>{e.preventDefault();if(!recoveryClient)return;if(Date.now()-storedTime(cooldown)<60000){say("Ya solicitaste un correo hace menos de un minuto. Usa el último recibido.",true);return}byId("requestBtn").disabled=true;say("Solicitando enlace…");try{const r=await recoveryClient.auth.resetPasswordForEmail(byId("email").value.trim(),{redirectTo:redirect});if(r.error){if(r.error.status===429||r.error.code==="over_email_send_rate_limit"){say("Límite de correos de Supabase. No solicites otro ahora: espera hasta una hora. Si ya te llegó un correo, usa únicamente el más reciente.",true)}else say("No se pudo enviar el enlace. Verifica tu correo o contacta al administrador.",true);return}setTime(cooldown);say("Si el correo corresponde a una cuenta autorizada, recibirás un enlace. Usa solo el más reciente, una sola vez. Revisa Spam.");requestForm.reset()}catch{say("No se pudo contactar al servidor.",true)}finally{byId("requestBtn").disabled=false}};
resetForm.onsubmit=async e=>{e.preventDefault();if(!recoveryVerified||!recoveryClient)return;let password=byId("newPassword").value;if(password.length<12||password.length>128||password!==byId("repeatPassword").value){say("Las contraseñas deben coincidir y tener entre 12 y 128 caracteres.",true);return}byId("resetBtn").disabled=true;say("Guardando…");try{const r=await recoveryClient.auth.updateUser({password});if(r.error){say("No se pudo cambiar la contraseña. Solicita un enlace nuevo si venció.",true);return}recoveryVerified=false;clearTime(marker);resetForm.reset();resetForm.hidden=true;await recoveryClient.auth.signOut({scope:"global"});say("Contraseña actualizada. Vuelve a iniciar sesión con la contraseña nueva.");byId("intro").textContent="Acceso restablecido."}catch{say("No se pudo contactar al servidor.",true)}finally{password="";resetForm.reset();byId("resetBtn").disabled=false}};
init().catch(()=>say("No se pudo verificar el enlace. Vuelve a intentar.",true));
