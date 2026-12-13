const {chromium}=require('/opt/node22/lib/node_modules/playwright');
const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const errs=[];
async function user(name,email){const c=await b.newContext({viewport:{width:414,height:896},deviceScaleFactor:2,permissions:['clipboard-read','clipboard-write']});const p=await c.newPage();
 p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text().slice(0,200))});
 await p.goto('http://localhost:8123/?emu');await W(2500);
 await p.click('#btnSignup');await p.fill('#auUser',name);await p.fill('#auEmail',email);await p.fill('#auPass','secret123');await p.click('#auGo');await W(3000);return p}
const A=await user('הילה','h@t.com'),B=await user('שוקי','s@t.com');
// A adds a recipe
await A.evaluate(()=>document.getElementById('recipes').scrollIntoView());await W(400);
await A.click('#addRecipe');await W(500);await A.fill('#edName','שקשוקה');await A.fill('#edTime','20');await A.fill('#edIngs .in >> nth=0','ביצים');await A.click('#edSave');await W(1200);
// B requests A
await B.click('#tbMore');await W(500);await B.click('#meFriends');await W(500);await B.fill('#frIn','הילה');await B.click('#frForm button');await W(1500);
await A.click('#tbMore');await W(500);await A.click('#meFriends');await W(1000);await A.click('[data-a="accept"]');await W(1500);
// B opens A's page
await B.click('[data-a="open"]');await W(2000);
console.log('friend recipes',await B.evaluate(()=>document.querySelectorAll('#fpList .card').length));
await B.click('#fpList .card');await W(1200);
console.log('edit btn',await B.textContent('#rvEdit'));
await B.screenshot({path:'/home/user/test/s-foreign.png'});
await B.click('#rvShare');await W(500);console.log('clipboard',JSON.stringify((await B.evaluate(()=>navigator.clipboard.readText())).slice(0,80)));
// B reviews the friend's recipe
await B.click('#rvStars [data-s="4"]');await B.fill('#rvText','יצא מעולה!');await B.click('#rvSend');await W(1200);
// B adds to own
await B.click('#rvEdit');await W(1500);
await B.screenshot({path:'/home/user/test/s-copy.png'});
console.log('B own recipes',await B.evaluate(()=>Object.keys(window.S?S.recipes:{}).length));
// A opens own recipe and sees review
await A.keyboard.press('Escape');await A.reload();await W(3000);await A.evaluate(()=>document.getElementById('recipes').scrollIntoView());await W(500);
await A.click('#rmode');await W(400);await A.click('#cards .card');await W(1500);
console.log('A sees reviews',await A.evaluate(()=>document.querySelectorAll('#rvRevList .rev').length),await A.textContent('#rvRevAvg'));
await A.evaluate(()=>document.getElementById('rvRev').scrollIntoView());await W(300);
await A.screenshot({path:'/home/user/test/s-reviews.png'});
console.log(JSON.stringify(errs,null,1));await b.close()})();
