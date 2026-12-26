"use strict";
const recoveryHash=new URLSearchParams(location.hash.slice(1));
if(recoveryHash.get("type")==="recovery"&&recoveryHash.has("access_token")){
 location.replace(new URL("recover.html"+location.hash,location.href).href);
}
