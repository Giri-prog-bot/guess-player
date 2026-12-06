// Guess the Player – online server. No packages needed. Run: node server.js
const http=require("http"),fs=require("fs"),path=require("path"),os=require("os");
const {P,isMatch}=require("./players.js");
const CLUE_MS=12000,REV_MS=6000,ROUNDS=10,PORT=process.env.PORT||3000;
const rooms={};
const rid=()=>Math.random().toString(36).slice(2,10);
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function newCode(){const L="ABCDEFGHJKLMNPQRSTUVWXYZ";let c;do{c="";for(let i=0;i<4;i++)c+=L[Math.floor(Math.random()*L.length)]}while(rooms[c]);return c}
function startGame(rm){rm.g={ph:"play",r:0,n:1,sc:[0,0],lock:[0,0],last:null,got:-1,gpt:0,ts:Date.now(),list:shuffle(P.map((_,i)=>i)).slice(0,ROUNDS)}}
function tick(rm){const g=rm.g;if(!g)return;const now=Date.now();
 if(g.ph==="play"&&now-g.ts>=CLUE_MS){if(g.n<6){g.n++;g.lock=[0,0]}else{g.ph="rev";g.got=-1;g.gpt=0}g.ts=now}
 else if(g.ph==="rev"&&now-g.ts>=REV_MS){if(g.r<ROUNDS-1){g.r++;g.n=1;g.lock=[0,0];g.ph="play";g.last=null}else g.ph="end";g.ts=now}}
function view(rm,idx){const g=rm.g,nm=rm.pl.map(p=>p.name);
 if(!g)return{ph:"wait",code:rm.code,you:idx,nm,sc:[0,0]};
 const p=P[g.list[g.r]],rev=g.ph==="rev"||g.ph==="end";
 const lim=g.ph==="play"?CLUE_MS:REV_MS;
 return{ph:g.ph,code:rm.code,you:idx,nm,sc:g.sc,r:g.r,rounds:ROUNDS,n:g.n,lock:g.lock,last:g.last,got:g.got,gpt:g.gpt,
  clues:g.ph==="end"?[]:p[2].slice(0,rev?6:g.n),ans:g.ph==="rev"?p[0]:null,left:Math.max(0,lim-(Date.now()-g.ts))}}
function find(code,pid){const rm=rooms[String(code||"").toUpperCase()];if(!rm)return[null,-1];return[rm,rm.pl.findIndex(p=>p.id===pid)]}
function body(req){return new Promise(r=>{let d="";req.on("data",c=>{d+=c;if(d.length>5000)req.destroy()});req.on("end",()=>{try{r(JSON.parse(d||"{}"))}catch(e){r({})}})})}
function send(res,o,c){res.writeHead(c||200,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(o))}
setInterval(()=>{const t=Date.now();for(const c in rooms)if(t-rooms[c].seen>2*3600*1000)delete rooms[c]},600000);
http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://x");
 if(req.method==="GET"&&u.pathname==="/"){return fs.readFile(fs.existsSync(path.join(__dirname,"index.html"))?path.join(__dirname,"index.html"):path.join(__dirname,"public","index.html"),(e,d)=>{res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(d)})}
 if(req.method==="GET"&&u.pathname==="/api/state"){const[rm,i]=find(u.searchParams.get("code"),u.searchParams.get("pid"));if(!rm||i<0)return send(res,{err:"Game not found"},404);rm.seen=Date.now();tick(rm);return send(res,view(rm,i))}
 if(req.method==="POST"){const b=await body(req);
  if(u.pathname==="/api/create"){const code=newCode(),pid=rid();rooms[code]={code,pl:[{id:pid,name:String(b.name||"Player 1").slice(0,14)}],g:null,seen:Date.now()};return send(res,{code,pid})}
  if(u.pathname==="/api/join"){const rm=rooms[String(b.code||"").toUpperCase()];if(!rm)return send(res,{err:"No game with that code"},404);if(rm.pl.length>=2)return send(res,{err:"Game is full"},400);const pid=rid();rm.pl.push({id:pid,name:String(b.name||"Player 2").slice(0,14)});startGame(rm);rm.seen=Date.now();return send(res,{code:rm.code,pid})}
  const[rm,i]=find(b.code,b.pid);if(!rm||i<0)return send(res,{err:"Game not found"},404);
  rm.seen=Date.now();tick(rm);const g=rm.g;
  if(u.pathname==="/api/guess"&&g&&g.ph==="play"&&!g.lock[i]){const text=String(b.text||"").slice(0,40);if(text.trim()){
   if(isMatch(text,P[g.list[g.r]])){g.sc[i]+=7-g.n;g.ph="rev";g.got=i;g.gpt=7-g.n;g.last={w:i,t:text.slice(0,24),ok:1};g.ts=Date.now()}
   else{g.sc[i]-=1;g.lock[i]=1;g.last={w:i,t:text.slice(0,24),ok:0}}}}
  if(u.pathname==="/api/again"&&i===0&&g&&g.ph==="end")startGame(rm);
  return send(res,view(rm,i));}
 res.writeHead(404);res.end("Not found");
}).listen(PORT,"0.0.0.0",()=>{
 console.log("\n🏏 Guess the Player server is running!\n");
 console.log("  On this computer:  http://localhost:"+PORT);
 const ips=[];try{for(const l of Object.values(os.networkInterfaces()))for(const a of l)if(a.family==="IPv4"&&!a.internal)ips.push(a.address)}catch(e){}
 ips.forEach(ip=>console.log("  Your friend (same Wi-Fi):  http://"+ip+":"+PORT));
 if(!ips.length)console.log("  Find this phone's Wi-Fi IP in Settings > Wi-Fi, then your friend opens  http://THAT-IP:"+PORT+"\n  (If using your hotspot, it is usually  http://192.168.43.1:"+PORT+")");
 console.log("\nKeep this window open while playing. Press Ctrl+C to stop.\n")});
