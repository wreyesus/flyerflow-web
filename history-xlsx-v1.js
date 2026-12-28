/* Generates a native XLSX workbook with text cells (including leading-zero codes). */
(function(root){
"use strict";
function letters(n){let s="";for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
function buildHistoryXlsx(sheets){
 const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships",pr="http://schemas.openxmlformats.org/package/2006/relationships";
 const files=Object.create(null),sheetTags=[],rels=[],types=[];
 for(let i=0;i<sheets.length;i++){const sh=sheets[i],data=sh.data,last=letters(data[0].length-1),id=i+1;
  const cell=(v,row,col)=>{let ref=letters(col)+(row+1),style=row===0?' s="1"':"";if(v===null||v===undefined||v==="")return '<c r="'+ref+'"'+style+'/>';if(typeof v==="number"&&Number.isFinite(v))return '<c r="'+ref+'"'+style+'><v>'+v+'</v></c>';return '<c r="'+ref+'"'+style+' t="inlineStr"><is><t xml:space="preserve">'+escapeXml(v)+'</t></is></c>';};
  files["xl/worksheets/sheet"+id+".xml"]='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+data[0].map((h,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+(/Producto|Variante|Observación|Condiciones|Texto/.test(h)?40:21)+'" customWidth="1"/>').join("")+'</cols><sheetData>'+data.map((r,k)=>'<row r="'+(k+1)+'">'+r.map((v,j)=>cell(v,k,j)).join("")+'</row>').join("")+'</sheetData><autoFilter ref="A1:'+last+data.length+'"/></worksheet>';
  sheetTags.push('<sheet name="'+escapeXml(sh.name)+'" sheetId="'+id+'" r:id="rId'+id+'"/>');rels.push('<Relationship Id="rId'+id+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+id+'.xml"/>');types.push('<Override PartName="/xl/worksheets/sheet'+id+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
 }
 files["[Content_Types].xml"]='<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+types.join("")+'</Types>';
 files["_rels/.rels"]='<Relationships xmlns="'+pr+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files["xl/workbook.xml"]='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheetTags.join("")+'</sheets></workbook>';
 files["xl/_rels/workbook.xml.rels"]='<Relationships xmlns="'+pr+'">'+rels.join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>';
 files["xl/styles.xml"]='<styleSheet xmlns="'+ns+'"><fonts count="2"><font/><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF163D36"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 return zip(files);
}
root.buildHistoryXlsx=buildHistoryXlsx;
})(typeof window!=="undefined"?window:globalThis);
