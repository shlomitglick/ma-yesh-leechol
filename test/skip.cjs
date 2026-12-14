const {chromium}=require('/opt/node22/lib/node_modules/playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:414,height:896},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))});
await p.goto('http://localhost:8123/?emu');await W(2500);
await p.click('#btnSignup');await p.fill('#auUser','שוקי');await p.fill('#auEmail','s@t.com');await p.fill('#auPass','secret123');await p.click('#auGo');await W(3000);
const shop=()=>p.evaluate(()=>[...document.querySelectorAll('#shList .shi')].map(x=>x.textContent).join('|'));
await p.evaluate(()=>document.getElementById('pantry').scrollIntoView());await W(500);
for(const [n,lv] of [['סלק','out'],['סוכר','little']]){await p.click('#addItem');await W(400);await p.fill('#itName',n);await p.click(`#itLv [data-lv="${lv}"]`);if(n==='סוכר')await p.click('#itBuy [data-buy="little"]');await p.click('#itSave');await W(600)}
console.log('shop1',await shop());
await p.evaluate(()=>document.getElementById('shop').classList.add('open'));await W(300);
await p.screenshot({path:'/home/user/test/k-shop.png'});
for(const n of ['סלק','סוכר']){await p.evaluate(n=>[...document.querySelectorAll('.shrow')].find(x=>x.textContent.includes(n)).querySelector('[data-skip]').click(),n);await W(500)}
console.log('shop2',await shop());
await p.reload();await W(3000);console.log('reload',await shop());
await p.evaluate(()=>document.getElementById('recipes').scrollIntoView());await W(500);
await p.click('#addRecipe');await W(500);await p.fill('#edName','סלט סלק');await p.fill('#edIngs .in >> nth=0','סלק');await p.click('#edAddIng');await W(200);await p.fill('#edIngs .in >> nth=2','לימון');await p.click('#edSave');await W(1200);
await p.click('#rmode');await W(300);await p.click('#cards .card');await W(800);
console.log('btn',await p.textContent('#rvMiss'));await p.click('#rvMiss');await W(800);
console.log('shop3',await shop());
console.log(JSON.stringify(errs));await b.close()})();
