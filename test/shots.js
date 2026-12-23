const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const B='/kalkulator-saintifik/';let p=q.url.split('?')[0];if(!p.startsWith(B)){r.writeHead(404);return r.end()}p=p.slice(B.length)||'index.html';const f=path.join(__dirname,'..',p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))}).listen(8123);
module.exports=async fn=>{const b=await chromium.launch();try{await fn(b)}finally{await b.close();srv.close()}};
