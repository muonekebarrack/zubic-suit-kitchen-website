'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
// tiny .env loader (real env vars win)
try{for(const line of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)){const m=line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^["']|["']$/g,'');}}catch{}
const PORT=process.env.PORT||3000;
const STAFF_CODE=process.env.STAFF_CODE||'';
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,'data');
const DB=path.join(DATA_DIR,'orders.json');
const PUB=path.join(__dirname,'public');
fs.mkdirSync(DATA_DIR,{recursive:true});
let orders=[];try{orders=JSON.parse(fs.readFileSync(DB,'utf8'));}catch{}
function save(){const t=DB+'.tmp';fs.writeFileSync(t,JSON.stringify(orders,null,2));fs.renameSync(t,DB);}
const MENU=[
 ['egusi','Soup','Egusi Soup and Eba',6000],['ogbono','Soup','Ogbono Soup and Semo',6000],
 ['vegetable','Soup','Vegetable Soup and Fufu',6000],['native','Soup','Native Soup and Eba',6000],
 ['nsala','Soup','White Soup (Nsala) and Fufu',8000],['oha','Soup','Oha Soup and Eba',6000],
 ['anara','Soup','Anara Soup and Eba',6000],['okra','Soup','Okra Soup and Eba',6000],
 ['rice-vegetable','Rice','Rice and Vegetable Stew',5000],['rice-tomato','Rice','Rice and Tomato Sauce',5000],
 ['fried-rice','Rice','Fried Rice and Chicken',5000],['jollof','Rice','Jollof Rice and Chicken',5000],
 ['rice-carrot','Rice','Rice and Carrot Sauce with Boiled Egg',5000],
 ['plantain-egg','Breakfast','Fried Plantain and Egg Sauce',3000],['yam-egg','Breakfast','Yam and Egg Sauce',3000],
 ['fried-yam-egg','Breakfast','Fried Yam and Egg Sauce',3000],['indomie-egg','Breakfast','Indomie and Egg',3000],
 ['spaghetti-egg','Breakfast','Spaghetti with Boiled Egg',5000],
 ['roasted-chicken','Meat','Roasted Chicken',15000],['fish-barbecue','Meat','Fish Barbecue',15000],
 ['pepper-soup-goat','Meat','Pepper Soup and Goat Meat',3000],['porridge-chicken','Meat','Porridge Chicken Meat',3000],
 ['alcohol','Drinks','Alcohol',1500],['soft-drink','Drinks','Soft Drink',1000],
].map(([id,cat,name,price])=>({id,cat,name,price,img:`/assets/food/${id}.jpg`,
  choices:id==='alcohol'?['Beer','Red Wine']:id==='soft-drink'?['Coke','Fanta','Sprite','Malt','Bottled Water']:[]}));
const byId=Object.fromEntries(MENU.map(m=>[m.id,m]));
const DELIVERY_FEE=1500, MINUTES=[10,20,30,35,40,45,50,75];
const sessions=new Map(), attempts=new Map();
const normPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('234'))d='0'+d.slice(3);return d;};
const validPhone=p=>/^0[789]\d{9}$/.test(normPhone(p));
function json(res,code,obj){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(b);}
function body(req){return new Promise((res,rej)=>{let s='';req.on('data',c=>{s+=c;if(s.length>65536){rej(new Error('too large'));req.destroy();}});req.on('end',()=>{try{res(s?JSON.parse(s):{});}catch{rej(new Error('bad json'));}});});}
function publicOrder(o){return{id:o.id,items:o.items,subtotal:o.subtotal,deliveryFee:o.deliveryFee,total:o.total,type:o.type,place:o.place,phone:o.phone,status:o.status,etaMinutes:o.etaMinutes,createdAt:o.createdAt,paidAt:o.paidAt,confirmedAt:o.confirmedAt};}
function isStaff(req){const t=(req.headers.authorization||'').replace(/^Bearer /,'');const exp=sessions.get(t);if(!exp||exp<Date.now()){sessions.delete(t);return false;}return true;}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
 const url=new URL(req.url,'http://x'),p=url.pathname;
 try{
  if(p==='/api/menu')return json(res,200,{menu:MENU,deliveryFee:DELIVERY_FEE});
  if(p==='/api/orders'&&req.method==='POST'){
    const b=await body(req);
    if(!validPhone(b.phone))return json(res,400,{error:'Enter a valid phone number.'});
    if(!['room','table','delivery'].includes(b.type))return json(res,400,{error:'Choose room, table or delivery.'});
    const place=String(b.place||'').trim().slice(0,200);
    if(!place)return json(res,400,{error:b.type==='delivery'?'Enter your delivery address.':`Enter your ${b.type} number.`});
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)return json(res,400,{error:'Your cart is empty.'});
    const items=[];let subtotal=0;
    for(const it of b.items){const m=byId[it.id];const qty=Math.floor(it.qty);
      if(!m||!(qty>=1&&qty<=99))return json(res,400,{error:'Invalid item in cart.'});
      const choice=m.choices.length?(m.choices.includes(it.choice)?it.choice:null):'';
      if(choice===null)return json(res,400,{error:`Choose a type for ${m.name}.`});
      items.push({id:m.id,name:m.name,choice,qty,price:m.price});subtotal+=m.price*qty;}
    const deliveryFee=b.type==='delivery'?DELIVERY_FEE:0;
    const o={id:crypto.randomUUID(),name:String(b.name||'').trim().slice(0,80),phone:normPhone(b.phone),type:b.type,place,items,subtotal,deliveryFee,total:subtotal+deliveryFee,status:'awaiting_payment',etaMinutes:null,createdAt:new Date().toISOString(),paidAt:null,confirmedAt:null};
    orders.unshift(o);save();return json(res,201,{order:publicOrder(o)});
  }
  const paid=p.match(/^\/api\/orders\/([\w-]+)\/paid$/);
  if(paid&&req.method==='POST'){const b=await body(req);const o=orders.find(x=>x.id===paid[1]);
    if(!o||normPhone(b.phone)!==o.phone)return json(res,404,{error:'Order not found for that phone number.'});
    if(o.status==='awaiting_payment'){o.status='payment_to_check';o.paidAt=new Date().toISOString();save();}
    return json(res,200,{order:publicOrder(o)});}
  if(p==='/api/my-orders'&&req.method==='GET'){const phone=normPhone(url.searchParams.get('phone'));
    if(!validPhone(phone))return json(res,400,{error:'Enter the phone number you ordered with.'});
    return json(res,200,{orders:orders.filter(o=>o.phone===phone).slice(0,10).map(publicOrder)});}
  if(p==='/api/staff/login'&&req.method==='POST'){
    if(!STAFF_CODE)return json(res,503,{error:'Staff login is not set up on the server yet.'});
    const ip=req.socket.remoteAddress||'';const a=attempts.get(ip)||{n:0,until:0};
    if(a.until>Date.now())return json(res,429,{error:'Too many tries. Wait a few minutes and try again.'});
    const b=await body(req);const given=Buffer.from(String(b.code||'')),real=Buffer.from(STAFF_CODE);
    const ok=given.length===real.length&&crypto.timingSafeEqual(given,real);
    if(!ok){a.n++;if(a.n>=5){a.until=Date.now()+5*60*1000;a.n=0;}attempts.set(ip,a);return json(res,401,{error:'Wrong staff code.'});}
    attempts.delete(ip);const token=crypto.randomBytes(32).toString('hex');
    sessions.set(token,Date.now()+12*60*60*1000);return json(res,200,{token});}
  if(p.startsWith('/api/staff/')){
    if(!isStaff(req))return json(res,401,{error:'Login needed.'});
    if(p==='/api/staff/orders'&&req.method==='GET')return json(res,200,{orders:orders.slice(0,100).map(o=>({...publicOrder(o),name:o.name})),minutes:MINUTES});
    const act=p.match(/^\/api\/staff\/orders\/([\w-]+)\/(confirm|status)$/);
    if(act&&req.method==='POST'){const b=await body(req);const o=orders.find(x=>x.id===act[1]);
      if(!o)return json(res,404,{error:'Order not found.'});
      if(act[2]==='confirm'){if(!MINUTES.includes(b.minutes))return json(res,400,{error:'Choose a delivery time.'});
        o.status='payment_confirmed';o.etaMinutes=b.minutes;o.confirmedAt=new Date().toISOString();}
      else{if(!['cooking','delivered'].includes(b.status))return json(res,400,{error:'Invalid status.'});o.status=b.status;}
      save();return json(res,200,{order:publicOrder(o)});}
    return json(res,404,{error:'Not found.'});
  }
  if(p.startsWith('/api/'))return json(res,404,{error:'Not found.'});
  // static
  let file=p==='/'?'/index.html':decodeURIComponent(p);
  const full=path.normalize(path.join(PUB,file));
  if(!full.startsWith(PUB)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){
    const idx=path.join(PUB,'index.html');res.writeHead(200,{'Content-Type':MIME['.html'],'Cache-Control':'no-store, no-cache, must-revalidate'});return res.end(fs.readFileSync(idx));}
  res.writeHead(200,{'Content-Type':MIME[path.extname(full)]||'application/octet-stream',
    'Cache-Control':['/index.html','/sw.js','/manifest.webmanifest'].includes(file)?'no-store, no-cache, must-revalidate':'public, max-age=604800'});
  fs.createReadStream(full).pipe(res);
 }catch(e){json(res,400,{error:'Something went wrong. Please try again.'});}
});
server.listen(PORT,()=>console.log(`Zubic Suite Delivery listening on ${PORT}`));
