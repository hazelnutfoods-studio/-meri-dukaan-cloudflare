process.env.STORE_SLUG="asha"; process.env.STORE_NAME="Hazelnut Foods"; process.env.FIREBASE_SERVICE_ACCOUNT="{}"; process.env.ADMIN_PASSWORD="pw-owner-1"; process.env.SESSION_SECRET="s"; process.env.RESEND_API_KEY="x";
require("./fake.js"); const crypto=require("crypto"), fs=require("fs"); const app=require("../src/server.js"); const {chromium}=require("playwright");
const real=global.fetch; global.fetch=(u,o)=>String(u).includes("resend.com")?Promise.resolve({ok:true,text:async()=>""}):real(u,o);
const tok=e=>{const b=Buffer.from(JSON.stringify({c:e,slug:"asha",exp:Date.now()+1e9})).toString("base64url");return b+"."+crypto.createHmac("sha256","s").update(b).digest("base64url")};
(async()=>{
 const srv=app.listen(3112),O="http://127.0.0.1:3112",M="/api/manage/asha",C="/api/store/asha/c";
 const call=async(p,m="GET",b,h={})=>{const r=await real(O+p,{method:m,headers:{"Content-Type":"application/json","x-key":"pw-owner-1",...h},body:b?JSON.stringify(b):undefined});return r.json().catch(()=>({}))};
 const realNow=Date.now; let shift=21; Date.now=()=>realNow()-shift*864e5; await call("/api/config"); const jpg=fs.readFileSync(__dirname+"/p.jpg.b64","utf8").trim();
 const mk=async(n,q)=>{const r=await call(M+"/products","POST",{name:n,price:120,mrp:150,cost:60,qty:q,tags:[]});await call(M+"/products/"+r.id+"/photos","POST",{data:jpg});await call(M+"/products/"+r.id,"PUT",{active:true});return r.id};
 const f=await mk("Cadbury Fudge Bar",0), c=await mk("Caramel Tub 200g",0), b=await mk("Brownie Bites",0), t=await mk("Toffee Pack",5);
 const ask=async(e,id,name,phone,daysAgo)=>{shift=daysAgo;await call(C+"/me","PUT",{name,phone},{"x-ctoken":tok(e),"x-key":""});await call(C+"/notify","PUT",{id,on:true},{"x-ctoken":tok(e),"x-key":""})};
 await ask("ravi@x.com",c,"Ravi K","9812345678",20); await ask("meena@x.com",b,"Meena D","9898989898",5); await ask("anil@x.com",f,"Anil Shah","9876543210",3); await ask("sita@x.com",f,"Sita Rao","",1); shift=0;
 await call(M+"/products/"+b,"PUT",{qtyDelta:6,stockReason:"Stock received"});
 const br=await chromium.launch(); const ctx=await br.newContext({viewport:{width:420,height:900},deviceScaleFactor:1}); const pg=await ctx.newPage(); const errs=[]; pg.on("pageerror",e=>errs.push(e.message)); pg.on("console",m=>{if(/Content Security|Refused/.test(m.text()))errs.push(m.text())});
 await pg.route(O+"/manage",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync(__dirname+"/../public/manage.html","utf8")}));
 await pg.route(O+"/",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync(__dirname+"/../public/store.html","utf8")}));
 await pg.addInitScript(()=>localStorage.setItem("login:asha",JSON.stringify({key:"pw-owner-1",tok:""})));
 await pg.goto(O+"/manage"); await pg.waitForTimeout(1200); await pg.evaluate(()=>go("need")); await pg.waitForTimeout(800);
 await pg.screenshot({path:"/tmp/n1.png",fullPage:true});
 await pg.evaluate(()=>{document.querySelectorAll(".nd details")[1].open=true}); await pg.screenshot({path:"/tmp/n2.png",fullPage:true});
 console.log("text:", (await pg.innerText("#view")).slice(0,400).replace(/\n+/g," | "));
 // shop: guest
 const sp=await ctx.newPage(); sp.on("pageerror",e=>errs.push("shop:"+e.message)); await sp.route(O+"/",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync(__dirname+"/../public/store.html","utf8")}));
 await sp.goto(O+"/"); await sp.waitForTimeout(1200); await sp.evaluate(id=>go("product",id),f); await sp.waitForTimeout(500); await sp.screenshot({path:"/tmp/n3.png"});
 await sp.click(".pbtn"); await sp.waitForTimeout(400); console.log("guest tap ->", await sp.evaluate(()=>view[0]+" pn="+LS.get("pn")));
 // shop: logged in customer, product they asked about
 const lp=await ctx.newPage(); lp.on("pageerror",e=>errs.push("shop2:"+e.message)); await lp.route(O+"/",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync(__dirname+"/../public/store.html","utf8")}));
 await lp.addInitScript(t=>localStorage.setItem("tok"+"asha",t),tok("anil@x.com")); await lp.goto(O+"/"); await lp.waitForTimeout(1500);
 await lp.evaluate(id=>go("product",id),f); await lp.waitForTimeout(500); await lp.screenshot({path:"/tmp/n4.png"});
 await lp.evaluate(id=>go("product",id),c); await lp.waitForTimeout(500); await lp.click(".pbtn"); await lp.waitForTimeout(600); await lp.screenshot({path:"/tmp/n5.png"});
 console.log("errors:",errs); await br.close(); srv.close(); process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
