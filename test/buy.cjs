const {chromium}=require('/opt/node22/lib/node_modules/playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:414,height:896},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))});
await p.goto('http://localhost:8123/?emu');await W(2500);
await p.click('#btnSignup');await p.fill('#auUser','שוקי');await p.fill('#auEmail','s@t.com');await p.fill('#auPass','secret123');await p.click('#auGo');await W(3000);
await p.evaluate(()=>document.getElementById('pantry').scrollIntoView());await W(500);
const shop=()=>p.evaluate(()=>[...document.querySelectorAll('#shList .shi')].map(x=>x.textContent).join('|'));
// sugar: buy when little, level half
await p.click('#addItem');await W(400);await p.fill('#itName','סוכר');await p.click('#itLv [data-lv="half"]');await p.click('#itBuy [data-buy="little"]');await p.screenshot({path:'/home/user/test/b-sheet-level.png'});await p.click('#itSave');await W(600);
// sushi rice: buy when no closed, level lots
await p.click('#addItem');await W(400);await p.fill('#itName','אורז סושי');await p.click('#itLv [data-lv="lots"]');await p.click('#itBuy [data-buy="closed"]');await p.click('#itSave');await W(600);
// garlic default, little
await p.click('#addItem');await W(400);await p.fill('#itName','שום');await p.click('#itLv [data-lv="little"]');await p.click('#itSave');await W(600);
// tomatoes count 3, min 1
await p.click('#addItem');await W(400);await p.fill('#itName','עגבניות');await p.click('#itMode [data-mode="count"]');await p.click('[data-st="n:1"]');await p.click('[data-st="n:1"]');await p.click('[data-st="min:1"]');
await p.screenshot({path:'/home/user/test/b-sheet-count.png'});await p.click('#itSave');await W(800);
console.log('shop1',await shop());
// sugar cycle to little
await p.evaluate(()=>{const c=[...document.querySelectorAll('#items .it')].find(x=>x.textContent.includes('סוכר'));c.querySelector('[data-cyc]').click()});await W(500);
console.log('shop2',await shop());
// tomatoes minus twice -> 1 -> on list
for(let i=0;i<2;i++){await p.evaluate(()=>{const c=[...document.querySelectorAll('#items .it')].find(x=>x.textContent.includes('עגבניות'));c.querySelector('[data-inc="-1"]').click()});await W(400)}
console.log('tom card',await p.evaluate(()=>[...document.querySelectorAll('#items .it')].find(x=>x.textContent.includes('עגבניות')).querySelector('.cntv').textContent));
console.log('shop3',await shop());
await p.screenshot({path:'/home/user/test/b-pantry.png'});
// buy tomatoes on shopping list
await p.evaluate(()=>document.getElementById('shop').classList.add('open'));await W(300);
await p.evaluate(()=>[...document.querySelectorAll('#shList .shi')].find(x=>x.textContent.includes('עגבניות')).click());await W(400);
console.log('dlg val',await p.inputValue('#dlgIn'));await p.fill('#dlgIn','5');await p.click('#dlgY');await W(600);
console.log('shop4',await shop(),'tom',await p.evaluate(()=>[...document.querySelectorAll('#items .it')].find(x=>x.textContent.includes('עגבניות')).querySelector('.cntv').textContent));
await p.reload();await W(3000);console.log('after reload',await shop());
console.log(JSON.stringify(errs));await b.close()})();
