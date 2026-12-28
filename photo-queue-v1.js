/* In-memory photo selection; each capture appends one page, independent of file names.
   No storage, upload, or device permission request is performed here. */
(function(root){
 "use strict";
 const max=100, limit=10*1024*1024;
 function queue(){let files=[];return {
  list:()=>files.slice(),
  add(items){const added=Array.from(items||[]);if(files.length+added.length>max)throw Error("Puedes seleccionar hasta 100 fotos.");if(added.some(f=>!f||!f.size))throw Error("Una foto está vacía. Selecciónala nuevamente.");files=files.concat(added);return files.slice()},
  remove(i){if(Number.isInteger(i)&&i>=0&&i<files.length)files.splice(i,1);return files.slice()},
  move(i,d){const j=i+d;if(Number.isInteger(i)&&Number.isInteger(j)&&i>=0&&j>=0&&i<files.length&&j<files.length){const x=files[i];files[i]=files[j];files[j]=x}return files.slice()},
  consume(n){if(Number.isInteger(n)&&n>=0)files=files.slice(n);return files.slice()},
  clear(){files=[]}
 }}
 const api={queue,limit,oversize:f=>f.size>limit};
 root.FlyerPhotoQueue=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
