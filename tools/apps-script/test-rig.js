const http=require('http'),fs=require('fs'),vm=require('vm'),path=require('path'),R=process.env.HOME+'/Developer/donjek-glacier-hike/';
const book={};const mk=n=>{const d=[];return{d,getLastRow:()=>d.length,appendRow:r=>d.push(r.slice()),setFrozenRows(){},getRange:(r,c,n=1,m=1)=>({getValues:()=>d.slice(r-1,r-1+n).map(q=>q.slice(c-1,c-1+m)),setValue:v=>{d[r-1][c-1]=v},setFontWeight(){}})}};
const cache={};let ctx={JSON,Date,String,Number,Error,console,
SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>book[n]||null,insertSheet:n=>book[n]=mk(n)}),flush(){}},
CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>'test-code'})},
LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})}};
vm.createContext(ctx);vm.runInContext('var __D=Date;',ctx);vm.runInContext(fs.readFileSync(R+'tools/apps-script/Code.gs','utf8'),ctx);
const T={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',jpg:'image/jpeg',webp:'image/webp',png:'image/png',gif:'image/gif'};
let down=false;
http.createServer((q,a)=>{const u=decodeURIComponent(q.url.split('?')[0]);
 if(u==='/down'){down=!down;return a.end(String(down))}
 if(u==='/sheet')return a.end(JSON.stringify(book['Photo places']?.d||[]));
 if(u==='/exec'){if(down){a.statusCode=500;return a.end('x')}let b='';q.on('data',c=>b+=c);q.on('end',()=>setTimeout(()=>{a.setHeader('content-type','application/json');a.end((q.method==='POST'?ctx.doPost({postData:{contents:b}}):ctx.doGet()).t)},300));return}
 const f=path.join(R,u==='/'?'index.html':u);if(!f.startsWith(R)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){a.statusCode=404;return a.end()}
 a.setHeader('cache-control','no-store');a.setHeader('content-type',T[f.split('.').pop()]||'application/octet-stream');
 let d=fs.readFileSync(f);if(u==='/site.js')d=d.toString().replace(/var PLACES = '[^']*'/,"var PLACES = '/exec'");a.end(d)}).listen(8767,'127.0.0.1',()=>console.log('up'));
