import {initializeApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,setPersistence,browserLocalPersistence,browserSessionPersistence,sendPasswordResetEmail,deleteUser} from 'firebase/auth';
import {connectFirestoreEmulator,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,setDoc,updateDoc,deleteDoc,getDoc,getDocs,onSnapshot,query,where,writeBatch,arrayUnion,arrayRemove,deleteField} from 'firebase/firestore';
const CFG={apiKey:"AIzaSyBM5_0JqXxS18JZir8RImF_mjR0n54JWjU",authDomain:"recipes-191bd.firebaseapp.com",projectId:"recipes-191bd",storageBucket:"recipes-191bd.firebasestorage.app",messagingSenderId:"1060126065055",appId:"1:1060126065055:web:9c86f7cc9843d541a63daa"};
const fbApp=initializeApp(CFG);const auth=getAuth(fbApp);
const EMU=location.hostname==='localhost'&&location.search.includes('emu');if(EMU)connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
let fdb;try{fdb=initializeFirestore(fbApp,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){fdb=initializeFirestore(fbApp,{ignoreUndefinedProperties:true})}
if(EMU)connectFirestoreEmulator(fdb,'127.0.0.1',8085);

const $=s=>document.querySelector(s);
const app=$('#app');
const LV=[['closed','יש סגור'],['lots','הרבה'],['half','חצי'],['little','קצת'],['out','נגמר']];
const LVT=Object.fromEntries(LV);
const LVN={closed:4,lots:3,half:2,little:1,out:0};
const READY='מוכן לאכילה';
const DEF={pantryCats:[READY,'ירקות ופירות','מוצרי חלב','בשר ודגים','מזווה','מקפיא','תבלינים','משקאות'],recipeCats:['מהיר','חלבי','בשרי','פרווה','דג','צמחוני','בוקר','קינוח','בריא','פרטי'],members:[]};
const S={items:{},recipes:{},meta:{...DEF},loaded:false};
const PRIV='פרטי';
const ui={pcat:'הכל',pq:'',rq:'',rsel:new Set(),rall:false};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const dayDiff=s=>{const [y,m,d]=s.split('-').map(Number);const a=new Date(y,m-1,d),t=new Date();t.setHours(0,0,0,0);return Math.round((a-t)/864e5)};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const isExp=it=>!!it.exp&&it.exp<today();
const isCnt=it=>!!it&&it.unit==='count';
const cnt=it=>Math.max(0,Math.floor(+it.n||0));
const avail=it=>(isCnt(it)?cnt(it)>0:it.level!=='out')&&!isExp(it);
const BUY=[['out','רק כשנגמר'],['little','כשנשאר קצת'],['half','כשנשאר חצי'],['closed','כשאין סגור']];
const LRANK={closed:0,lots:1,half:2,little:3,out:4},BRANK={closed:1,half:2,little:3,out:4};
const needBuy=it=>!it.skip&&isExp(it)||!it.skip&&(isCnt(it)?cnt(it)<=Math.max(0,+it.min||0):(LRANK[it.level]??1)>=(BRANK[it.buy]||4));
/* level used for colours: count items map their number to a level */
const lvOf=it=>{if(!it||isExp(it))return'out';if(isCnt(it)){const n=cnt(it),m=Math.max(0,+it.min||0);return n<=0?'out':n<=m?'little':'lots'}return LVT[it.level]?it.level:'lots'};
const stateTxt=it=>isCnt(it)?(cnt(it)?`יש ${cnt(it)}`:'נגמר'):LVT[lvOf(it)];
const arr=v=>Array.isArray(v)?v:[];
const fmtTime=m=>{m=+m;if(!m)return '';if(m<60)return m+' דק׳';const h=Math.floor(m/60),r=m%60;if(!r)return h===1?'שעה':h===2?'שעתיים':h+' שעות';return h+':'+pad(r)+' ש׳'};
const photoSrc=p=>{if(!p)return '';if(p.asset&&/^[\w.~:@+-]+$/.test(p.asset))return '/_blob/'+p.asset;if(typeof p.data==='string'&&p.data.startsWith('data:image/'))return p.data;return ''};

function findItem(name){const n=norm(name);if(n.length<2)return null;let best=null;
  for(const it of Object.values(S.items)){const m=norm(it.name);if(!m)continue;
    if(m===n)return it;
    if(m.length>1&&(m.includes(n)||n.includes(m))){if(!best||(!avail(best)&&avail(it)))best=it}}
  return best}
function missingOf(r){return arr(r.ings).filter(i=>norm(i.name)).filter(i=>{const it=findItem(i.name);return !it||!avail(it)})}

/* ---------- toast & dialogs ---------- */
let tt;
function toast(msg,btn,fn){$('#toastT').textContent=msg;const b=$('#toastB');b.classList.toggle('hide',!btn);b.textContent=btn||'';b.onclick=()=>{fn&&fn();$('#toast').classList.remove('open')};$('#toast').classList.add('open');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('open'),btn?5000:2600)}
function dialog(q,withInput,yes,o={}){return new Promise(res=>{const d=$('#dlg'),inp=$('#dlgIn');$('#dlgQ').textContent=q;inp.value=o.val||'';inp.inputMode=o.num?'numeric':'text';inp.classList.toggle('hide',!withInput);$('#dlgY').textContent=yes||'אישור';d.classList.add('open');$('#scrim').classList.add('open');$('#scrim').dataset.dlg='1';if(withInput)setTimeout(()=>{inp.focus();inp.select()},50);
  const done=v=>{d.classList.remove('open');if(!$('#sheet').classList.contains('open'))$('#scrim').classList.remove('open');delete $('#scrim').dataset.dlg;$('#dlgY').onclick=$('#dlgN').onclick=inp.onkeydown=null;res(v)};
  $('#dlgY').onclick=()=>done(withInput?inp.value.trim()||null:true);$('#dlgN').onclick=()=>done(withInput?null:false);
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();done(inp.value.trim()||null)}}})}

/* ---------- store (Firebase) ---------- */
let assets=null;
function dbErr(e){const c=e&&e.code;console.warn(e);if(c==='permission-denied')toast('אין הרשאה לפעולה הזו');else if(c==='unavailable')toast('אין חיבור לאינטרנט, נשמר כשיחזור');else toast('משהו השתבש, נסי שוב')}
function needLogin(){toast('צריך להתחבר קודם','התחברות',()=>openAuth('login'))}
function ready(){if(!ME||!ME.houseId){needLogin();return false}return true}
const clean=o=>JSON.parse(JSON.stringify(o));
function put(coll,id,obj){if(!ready())return;const {id:_,...body}=obj;body.updated=Date.now();
  if(coll==='items'){const pv=S.items[id];if(body.skip&&pv&&pv.skip&&(isCnt(body)?cnt(body)>cnt(pv):(LRANK[body.level]??1)<(LRANK[pv.level]??1)))body.skip=false;S.items[id]={...body,id};setDoc(doc(fdb,'houses',ME.houseId,'items',id),clean(body)).catch(dbErr)}
  else{const prev=S.recipes[id];body.owner=(prev&&prev.owner)||ME.uid;body.houseId=ME.houseId;body.private=arr(body.cats).includes(PRIV);S.recipes[id]={...body,id};setDoc(doc(fdb,'recipes',id),clean(body)).catch(dbErr)}
  renderAll()}
function del(coll,id){if(!ready())return;delete S[coll][id];(coll==='items'?deleteDoc(doc(fdb,'houses',ME.houseId,'items',id)):deleteDoc(doc(fdb,'recipes',id))).catch(dbErr);renderAll()}
function putMeta(m){if(!ready())return;const up={};if(m.pantryCats)up.pantryCats=m.pantryCats;if(m.recipeCats)up.recipeCats=m.recipeCats;if(typeof m.houseName==='string')up.name=m.houseName;
  S.meta={...S.meta,...m};updateDoc(doc(fdb,'houses',ME.houseId),up).catch(dbErr);renderAll()}
function note(t){const n=$('#syncnote');n.textContent=t||'';n.classList.toggle('hide',!t)}
const fromSnap=s=>{const o={};for(const d of s.docs){o[d.id]={...d.data(),id:d.id}}return o};

let ME=null,HOUSE=null,subs=[],houseSubs=[],FR={};const NAMES={};
async function resolveNames(ids){await Promise.all(ids.filter(id=>id&&!(id in NAMES)).map(async id=>{try{const s=await getDoc(doc(fdb,'users',id));NAMES[id]=s.exists()?s.data().username:''}catch(e){NAMES[id]=''}}))}
function stopHouse(){houseSubs.forEach(f=>{try{f()}catch(e){}});houseSubs=[]}
function stopSubs(){stopHouse();subs.forEach(f=>{try{f()}catch(e){}});subs=[]}
function watchHouse(h){stopHouse();S.items={};S.recipes={};S.loaded=false;renderAll();
  houseSubs.push(onSnapshot(doc(fdb,'houses',h),async s=>{if(!s.exists())return;const d=s.data();HOUSE={id:h,...d};
    await resolveNames(arr(d.members));
    S.meta={pantryCats:arr(d.pantryCats).length?d.pantryCats:DEF.pantryCats,recipeCats:arr(d.recipeCats).length?d.recipeCats:DEF.recipeCats,houseName:d.name||'',members:arr(d.members).map(id=>NAMES[id]).filter(Boolean)};
    renderAll()},dbErr));
  houseSubs.push(onSnapshot(collection(fdb,'houses',h,'items'),s=>{S.items=fromSnap(s);S.loaded=true;renderAll()},e=>{S.loaded=true;dbErr(e)}));
  houseSubs.push(onSnapshot(query(collection(fdb,'recipes'),where('houseId','==',h)),s=>{S.recipes=fromSnap(s);renderAll()},dbErr))}
function startAuth(){
  auth.languageCode='he';
  onAuthStateChanged(auth,u=>{
    stopSubs();ME=null;HOUSE=null;FR={};S.items={};S.recipes={};S.meta={...DEF};
    if(!u){S.loaded=true;setAuthUI();renderAll();return}
    S.loaded=false;setAuthUI();renderAll();
    subs.push(onSnapshot(doc(fdb,'users',u.uid),s=>{if(!s.exists())return;const d=s.data();const prev=ME&&ME.houseId;
      ME={uid:u.uid,username:d.username,houseId:d.houseId};NAMES[u.uid]=d.username;
      if(prev!==d.houseId&&d.houseId)watchHouse(d.houseId);setAuthUI();renderMe()},dbErr));
    subs.push(onSnapshot(collection(fdb,'users',u.uid,'friends'),async s=>{FR=fromSnap(s);await resolveNames(Object.keys(FR));renderFriends();renderMe();setAuthUI()},dbErr));
  })}

/* ---------- sign up / log in ---------- */
let authMode='login';
const AUTHERR={'auth/invalid-credential':'המייל או הסיסמה לא נכונים','auth/wrong-password':'המייל או הסיסמה לא נכונים','auth/user-not-found':'לא מצאתי משתמש עם המייל הזה','auth/invalid-email':'כתובת המייל לא תקינה','auth/email-already-in-use':'כבר יש משתמש עם המייל הזה. אולי להתחבר?','auth/weak-password':'הסיסמה צריכה להיות באורך 6 תווים לפחות','auth/too-many-requests':'יותר מדי ניסיונות, נסי שוב בעוד כמה דקות','auth/network-request-failed':'אין חיבור לאינטרנט','username-taken':'שם המשתמש הזה כבר תפוס','username-bad':'שם משתמש: 2 עד 20 אותיות או ספרות, בלי רווחים','auth/missing-password':'צריך סיסמה'};
function setAuthUI(){const inn=!!auth.currentUser;$('#authBtns').classList.toggle('hide',inn);
  const n=Object.values(FR).filter(f=>f.status==='in'||f.sym==='in').length;$('#tbBadge').classList.toggle('hide',!n);$('#tbBadge').textContent=n}
function openAuth(mode){authMode=mode;closeAll();drawAuth();openOv('auth');setTimeout(()=>$(mode==='signup'?'#auUser':'#auEmail').focus(),300)}
function drawAuth(){const su=authMode==='signup';$('#auTitle').textContent=su?'הרשמה':'התחברות';$('#auUserRow').classList.toggle('hide',!su);
  $('#auGo').textContent=su?'יצירת משתמש':'התחברות';$('#auSwitch').textContent=su?'כבר יש לי משתמש, להתחברות':'אין לי משתמש עדיין, להרשמה';$('#auForgot').classList.toggle('hide',su);$('#auErr').textContent='';
  $('#auPass').autocomplete=su?'new-password':'current-password'}
$('#auSwitch').onclick=()=>{authMode=authMode==='signup'?'login':'signup';drawAuth()};
$('#btnSignup').onclick=()=>openAuth('signup');$('#btnLogin').onclick=()=>openAuth('login');
$('#auForgot').onclick=async()=>{const em=$('#auEmail').value.trim();if(!em){$('#auErr').textContent='כתבי את המייל ואז לחצי שוב';return}
  try{await sendPasswordResetEmail(auth,em);$('#auErr').textContent='שלחתי מייל לאיפוס הסיסמה'}catch(e){$('#auErr').textContent=AUTHERR[e.code]||'לא הצלחתי לשלוח'}};
$('#auForm').onsubmit=async e=>{e.preventDefault();const em=$('#auEmail').value.trim(),pw=$('#auPass').value,rem=$('#auRem').checked,un=$('#auUser').value.trim();
  $('#auErr').textContent='';$('#auGo').disabled=true;
  try{await setPersistence(auth,rem?browserLocalPersistence:browserSessionPersistence);
    if(authMode==='signup')await signup(un,em,pw);else await signInWithEmailAndPassword(auth,em,pw);
    closeOv('auth');$('#auPass').value='';toast(authMode==='signup'?`ברוכה הבאה, ${un}!`:'התחברת')}
  catch(err){$('#auErr').textContent=AUTHERR[err.code]||'משהו השתבש, נסי שוב';console.warn(err)}
  $('#auGo').disabled=false};
async function signup(un,em,pw){
  if(!/^[\p{L}\p{N}_.-]{2,20}$/u.test(un))throw {code:'username-bad'};
  const cred=await createUserWithEmailAndPassword(auth,em,pw);const id=cred.user.uid;const hid=doc(collection(fdb,'houses')).id;
  const b=writeBatch(fdb);
  b.set(doc(fdb,'usernames',un.toLowerCase()),{uid:id,username:un});
  b.set(doc(fdb,'houses',hid),{name:'הבית של '+un,members:[id],invited:[],pantryCats:DEF.pantryCats,recipeCats:DEF.recipeCats,created:Date.now()});
  b.set(doc(fdb,'users',id),{username:un,houseId:hid,created:Date.now()});
  try{await b.commit()}catch(e){try{await deleteUser(cred.user)}catch(_){}throw {code:'username-taken'}}}

/* ---------- friends & symbionts ---------- */
const friendRef=(a,b)=>doc(fdb,'users',a,'friends',b);
function renderFriends(){const L=Object.values(FR),nm=id=>esc(NAMES[id]||'...');
  const inc=L.filter(f=>f.status==='in'),out=L.filter(f=>f.status==='out'),fr=L.filter(f=>f.status==='friend'),sym=fr.filter(f=>f.sym==='in');
  $('#frBody').innerHTML=
   (sym.length?'<div class="melbl">שאלות</div>'+sym.map(f=>`<div class="frq"><span>האם את/ה סימביונט של <b>${nm(f.id)}</b>?</span><span class="frbtns"><button class="mini y" data-a="symYes" data-u="${esc(f.id)}">כן</button><button class="mini" data-a="symNo" data-u="${esc(f.id)}">לא</button></span></div>`).join(''):'')+
   (inc.length?'<div class="melbl">בקשות חברות</div>'+inc.map(f=>`<div class="frq"><span><b>${nm(f.id)}</b> רוצה להיות חבר/ה</span><span class="frbtns"><button class="mini y" data-a="accept" data-u="${esc(f.id)}">אישור</button><button class="mini" data-a="remove" data-u="${esc(f.id)}">דחייה</button></span></div>`).join(''):'')+
   '<div class="melbl">החברים שלי</div>'+(fr.length?'<div class="mesym">'+fr.map(f=>`<button class="chip" data-a="open" data-u="${esc(f.id)}">${nm(f.id)}${HOUSE&&arr(HOUSE.members).includes(f.id)?' 🏠':''}</button>`).join('')+'</div>':'<p class="frnote">עוד אין חברים. אפשר לחפש לפי שם משתמש למעלה.</p>')+
   (out.length?'<div class="melbl">ממתינים לאישור</div>'+out.map(f=>`<div class="frq"><span>${nm(f.id)}</span><button class="mini" data-a="remove" data-u="${esc(f.id)}">ביטול</button></div>`).join(''):'')}
$('#frForm').onsubmit=async e=>{e.preventDefault();if(!ready())return;const un=$('#frIn').value.trim();if(!un)return;
  try{const s=await getDoc(doc(fdb,'usernames',un.toLowerCase()));if(!s.exists()){toast('לא מצאתי משתמש בשם הזה');return}
    const other=s.data().uid;if(other===ME.uid){toast('זה השם שלך 🙂');return}
    if(FR[other]){toast(FR[other].status==='friend'?'אתם כבר חברים':'כבר יש בקשה ביניכם');return}
    const b=writeBatch(fdb);b.set(friendRef(ME.uid,other),{status:'out',at:Date.now()});b.set(friendRef(other,ME.uid),{status:'in',at:Date.now()});await b.commit();
    NAMES[other]=s.data().username;$('#frIn').value='';toast('בקשת החברות נשלחה')}catch(err){dbErr(err)}};
$('#frBody').onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const u=b.dataset.u,a=b.dataset.a;
  try{
    if(a==='open')return openFriend(u);
    if(a==='accept'){const w=writeBatch(fdb);w.update(friendRef(ME.uid,u),{status:'friend'});w.update(friendRef(u,ME.uid),{status:'friend'});await w.commit();toast('אתם חברים עכשיו')}
    if(a==='remove'){const w=writeBatch(fdb);w.delete(friendRef(ME.uid,u));w.delete(friendRef(u,ME.uid));await w.commit()}
    if(a==='symNo'){const w=writeBatch(fdb);w.update(friendRef(ME.uid,u),{sym:deleteField()});w.update(friendRef(u,ME.uid),{sym:deleteField()});await w.commit()}
    if(a==='symYes')await joinHouseOf(u)}catch(err){dbErr(err)}};
async function joinHouseOf(u){
  const us=await getDoc(doc(fdb,'users',u));const nh=us.data().houseId,oh=ME.houseId;if(!nh||nh===oh)return;
  if(!await dialog(`לעבור לגור בבית של ${NAMES[u]||''}? המצרכים והמתכונים שלך יעברו איתך`,false,'כן, לעבור'))return;
  toast('עוברים דירה...');
  await updateDoc(doc(fdb,'houses',nh),{members:arrayUnion(ME.uid),invited:arrayRemove(ME.uid)});
  try{const old=await getDocs(collection(fdb,'houses',oh,'items'));const nowS=await getDocs(collection(fdb,'houses',nh,'items'));const have=new Set(nowS.docs.map(d=>norm(d.data().name)));
    const w=writeBatch(fdb);let n=0;old.docs.forEach(d=>{if(!have.has(norm(d.data().name))&&n<450){w.set(doc(fdb,'houses',nh,'items',d.id),d.data());n++}});if(n)await w.commit()}catch(e){console.warn(e)}
  await updateDoc(doc(fdb,'users',ME.uid),{houseId:nh});
  try{const mine=await getDocs(query(collection(fdb,'recipes'),where('owner','==',ME.uid),where('houseId','==',oh)));const w=writeBatch(fdb);mine.docs.forEach(d=>w.update(d.ref,{houseId:nh}));if(mine.size)await w.commit()}catch(e){console.warn(e)}
  try{await updateDoc(doc(fdb,'houses',oh),{members:arrayRemove(ME.uid)})}catch(e){console.warn(e)}
  const w=writeBatch(fdb);w.update(friendRef(ME.uid,u),{sym:deleteField()});w.update(friendRef(u,ME.uid),{sym:deleteField()});await w.commit();
  toast('ברוכה הבאה לבית החדש! 🏠')}
/* friend page */
let fpId=null;const FOREIGN={};
async function openFriend(u){fpId=u;$('#fpName').textContent=NAMES[u]||'';$('#fpList').innerHTML='<p class="frnote">טוען מתכונים...</p>';drawFpBtns();openOv('fp');
  try{const s=await getDocs(query(collection(fdb,'recipes'),where('owner','==',u),where('private','==',false)));
    const list=s.docs.map(d=>({...d.data(),id:d.id}));list.forEach(r=>FOREIGN[r.id]=r);list.sort((a,b)=>((+a.time||9999)-(+b.time||9999)));
    $('#fpList').innerHTML=list.length?list.map(r=>{const src=photoSrc(r.photo);return `<button class="card" data-id="${esc(r.id)}"><div class="plate">${src?`<img src="${esc(src)}" alt="" loading="lazy">`:''}</div><div class="ctx"><div class="t">${esc(r.name)}</div><div class="tags">${r.time?`<span class="tag">⏱ ${esc(fmtTime(r.time))}</span>`:''}${arr(r.cats).slice(0,4).map(c=>`<span class="tag k-${esc(c)}">${esc(c)}</span>`).join('')}</div></div></button>`}).join(''):'<p class="frnote">עוד אין כאן מתכונים לשתף</p>'}
  catch(e){$('#fpList').innerHTML='<p class="frnote">לא הצלחתי לטעון את המתכונים</p>';console.warn(e)}}
function drawFpBtns(){const f=FR[fpId]||{};const same=HOUSE&&arr(HOUSE.members).includes(fpId);
  $('#fpSym').textContent=same?'🏠 גרים יחד':f.sym==='out'?'ממתין לתשובה...':f.sym==='in'?'ביקש/ה שתהיו סימביונטים':'סימביונט?';$('#fpSym').disabled=!!(same||f.sym)}
$('#fpSym').onclick=async()=>{if(!ready()||!fpId)return;if(!await dialog(`להזמין את ${NAMES[fpId]||''} לגור איתך בבית?`,false,'להזמין'))return;
  try{const w=writeBatch(fdb);w.update(friendRef(ME.uid,fpId),{sym:'out'});w.update(friendRef(fpId,ME.uid),{sym:'in'});w.update(doc(fdb,'houses',ME.houseId),{invited:arrayUnion(fpId)});await w.commit();toast('נשלחה שאלה');drawFpBtns()}catch(e){dbErr(e)}};
$('#fpDel').onclick=async()=>{if(!fpId)return;if(!await dialog(`להסיר את ${NAMES[fpId]||''} מהחברים?`,false,'הסרה'))return;
  try{const w=writeBatch(fdb);w.delete(friendRef(ME.uid,fpId));w.delete(friendRef(fpId,ME.uid));await w.commit();closeOv('fp')}catch(e){dbErr(e)}};
$('#fpList').onclick=e=>{const c=e.target.closest('.card');if(c)openView(c.dataset.id)};

/* ---------- navigation ---------- */
const go=id=>$('#'+id).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
requestAnimationFrame(()=>{app.scrollTop=$('#home').offsetTop});
const act=(el,fn)=>{el.addEventListener('click',fn);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}})};
act($('#goFridge'),()=>go('pantry'));
act($('#goEat'),()=>go('eat'));
act($('#goShop'),()=>openOv('shop'));
function openOv(id){if(id==='shop')renderShop();$('#'+id).classList.add('open');$('#'+id).scrollTop=0}
function closeOv(id){$('#'+id).classList.remove('open');if(id==='rv')stopReviews()}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeOv(b.dataset.close));

/* ---------- pantry ---------- */
function renderPantry(){
  const cats=S.meta.pantryCats;
  if(!cats.includes(ui.pcat))ui.pcat='הכל';
  $('#pcats').innerHTML=cats.map(c=>`<button class="chip ${c===ui.pcat?'on':'off'}" data-c="${esc(c)}">${esc(c)}</button>`).join('')+(cats.length%2===0?'<span></span>':'')+'<button class="chip off add" data-new aria-label="קטגוריה חדשה">+</button>';
  const q=norm(ui.pq);
  const all=Object.values(S.items);
  let list=all.filter(it=>(ui.pcat==='הכל'||it.cat===ui.pcat)&&(!q||norm(it.name).includes(q)));
  list.sort((a,b)=>(avail(b)-avail(a))||String(a.name).localeCompare(String(b.name),'he'));
  $('#pcount').textContent=all.length?`${all.filter(avail).length} מצרכים בבית`:'';
  $('#items').innerHTML=list.map(it=>{
    const lv=isCnt(it)?lvOf({...it,exp:''}):(LVT[it.level]?it.level:'lots'),ex=isExp(it);
    let badge='';
    if(ex)badge='<span class="badge">פג תוקף</span>';
    else if(it.exp&&it.level!=='out'){const d=dayDiff(it.exp);if(d<=3)badge=`<span class="badge soon">${d===0?'פג היום':d===1?'פג מחר':'פג בעוד '+d+' ימים'}</span>`}
    return `<div class="it lv-${lv}${ex?' expd':''}" data-id="${esc(it.id)}">${badge}<button class="nm" data-edit style="text-align:start">${esc(it.name)}</button>${it.cat?`<div class="cat">${esc(it.cat)}</div>`:''}<div class="bot">${isCnt(it)?`<span class="cntbox"><button class="cb" data-inc="1" aria-label="עוד אחד">+</button><b class="lvp cntv">${cnt(it)}</b><button class="cb" data-inc="-1" aria-label="אחד פחות">−</button></span>`:`<button class="lvp" data-cyc aria-label="מצב: ${esc(LVT[lv])}, לחיצה לשינוי">${esc(LVT[lv])}</button><span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`}</div></div>`}).join('');
  $('#pempty').innerHTML=list.length?'':(all.length?'<div class="empty" style="color:#3F646B">לא נמצא מצרך כזה</div>':(!auth.currentUser?'<div class="empty" style="color:#3F646B"><b>צריך להתחבר</b>כדי לשמור את המצרכים שלך<br><button class="mini" data-login style="margin-top:10px">התחברות</button></div>':S.loaded?'<div class="empty" style="color:#3F646B"><b>עוד אין מצרכים</b>לחצי על הצנצנת למעלה כדי להוסיף את מה שיש בבית</div>':'<div class="empty" style="color:#3F646B">טוען...</div>'));
}
$('#pcats').onclick=async e=>{if(e.target.closest('[data-new]')){if(!ready())return;const n=await dialog('שם הקטגוריה החדשה',true,'הוספה');if(!n)return;if(!S.meta.pantryCats.includes(n))putMeta({pantryCats:[...S.meta.pantryCats,n]});ui.pcat=n;renderPantry();return}
  const b=e.target.closest('[data-c]');if(!b)return;ui.pcat=ui.pcat===b.dataset.c?'הכל':b.dataset.c;renderPantry()};
$('#pq').oninput=e=>{ui.pq=e.target.value;renderPantry()};
$('#items').onclick=e=>{const card=e.target.closest('.it');if(!card)return;const it=S.items[card.dataset.id];if(!it)return;
  const inc=e.target.closest('[data-inc]');if(inc){put('items',it.id,{...it,n:Math.max(0,cnt(it)+(+inc.dataset.inc))});return}
  if(e.target.closest('[data-cyc]')){const order=LV.map(l=>l[0]);const lv=order[(order.indexOf(it.level)+1)%order.length];put('items',it.id,{...it,level:lv})}
  else openItem(it)};
$('#addItem').onclick=()=>openItem(null);

/* item sheet */
let cur=null;
function openItem(it){
  cur=it?{...it}:{id:uid('i'),name:'',cat:ui.pcat!=='הכל'?ui.pcat:'',level:'closed',exp:''};
  $('#shTitle').textContent=it?'עריכת מצרך':'מצרך חדש';
  $('#itName').value=cur.name||'';$('#itExp').value=cur.exp||'';
  $('#itDel').classList.toggle('hide',!it);
  drawSheet();$('#sheet').classList.add('open');$('#scrim').classList.add('open');
  if(!it)setTimeout(()=>$('#itName').focus(),280)}
function drawSheet(){
  const c=isCnt(cur);
  $('#itMode').innerHTML=`<button type="button" class="chip ${c?'off':'on'}" data-mode="level">הרבה / חצי / קצת</button><button type="button" class="chip ${c?'on':'off'}" data-mode="count">לפי מספר</button>`;
  $('#itLvF').classList.toggle('hide',c);$('#itBuyF').classList.toggle('hide',c);$('#itCntF').classList.toggle('hide',!c);
  $('#itBuy').innerHTML=BUY.map(([k,t])=>`<button type="button" class="chip ${(cur.buy||'out')===k?'on':'off'}" data-buy="${k}">${t}</button>`).join('');
  $('#itN').textContent=cnt(cur);$('#itMin').textContent=Math.max(0,+cur.min||0);
  $('#itLv').innerHTML=LV.map(([k,t])=>`<button type="button" class="lv-${k}${cur.level===k?' sel':''}" data-lv="${k}">${t}</button>`).join('');
  $('#itCats').innerHTML=S.meta.pantryCats.map(c=>`<button type="button" class="chip ${cur.cat===c?'on':'off'}" data-c="${esc(c)}">${esc(c)}</button>`).join('')+'<button type="button" class="chip off" data-new>+ חדשה</button>'}
function closeSheet(){$('#sheet').classList.remove('open');if(!$('#scrim').dataset.dlg)$('#scrim').classList.remove('open')}
$('#itMode').onclick=e=>{const b=e.target.closest('[data-mode]');if(!b)return;
  if(b.dataset.mode==='count'){if(!isCnt(cur)){cur.unit='count';if(cur.n==null)cur.n=avail({...cur,unit:''})?1:0}}else{if(isCnt(cur)){cur.unit='';cur.level=cnt(cur)>0?'lots':'out'}}drawSheet()};
$('#itBuy').onclick=e=>{const b=e.target.closest('[data-buy]');if(b){cur.buy=b.dataset.buy;drawSheet()}};
$('#itCntF').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;const [f,d]=b.dataset.st.split(':');
  if(f==='n')cur.n=Math.max(0,cnt(cur)+(+d));else cur.min=Math.max(0,Math.min(99,(+cur.min||0)+(+d)));drawSheet()};
$('#itLv').onclick=e=>{const b=e.target.closest('[data-lv]');if(b){cur.level=b.dataset.lv;drawSheet()}};
$('#itCats').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.new!==undefined){const n=await dialog('שם הקטגוריה החדשה',true,'הוספה');if(n){if(!S.meta.pantryCats.includes(n))putMeta({pantryCats:[...S.meta.pantryCats,n]});cur.cat=n;drawSheet()}return}
  cur.cat=cur.cat===b.dataset.c?'':b.dataset.c;drawSheet()};
$('#itExpClr').onclick=()=>{$('#itExp').value=''};
$('#itSave').onclick=()=>{const name=$('#itName').value.trim();if(!name){$('#itName').focus();toast('צריך שם למצרך');return}
  const dup=Object.values(S.items).find(x=>x.id!==cur.id&&norm(x.name)===norm(name));
  if(dup&&!S.items[cur.id]){toast(`"${name}" כבר ברשימה, עדכנתי אותו`);put('items',dup.id,{...dup,level:cur.level,unit:cur.unit||'',n:cur.n??null,min:cur.min??null,buy:cur.buy||dup.buy||'out',exp:$('#itExp').value||'',cat:cur.cat||dup.cat});closeSheet();return}
  put('items',cur.id,{...cur,name,exp:$('#itExp').value||''});closeSheet()};
$('#itDel').onclick=async()=>{const it=S.items[cur.id];if(!it)return;closeSheet();del('items',it.id);toast(`"${it.name}" נמחק`,'ביטול',()=>put('items',it.id,it))};
$('#scrim').onclick=()=>{if($('#scrim').dataset.dlg)return;closeSheet()};

/* ---------- shopping list ---------- */
function shopItems(){return Object.values(S.items).filter(needBuy)}
function renderShop(){
  const list=shopItems();const groups={};
  for(const it of list){const g=it.cat||'שונות';(groups[g]=groups[g]||[]).push(it)}
  $('#shList').innerHTML=list.length?Object.keys(groups).sort((a,b)=>a.localeCompare(b,'he')).map(g=>`<div class="shgroup">${esc(g)}</div>`+groups[g].sort((a,b)=>String(a.name).localeCompare(String(b.name),'he')).map(it=>`<div class="shrow"><button class="shi" data-id="${esc(it.id)}"><span class="ck">✓</span>${esc(it.name)}<span class="why">${isExp(it)&&avail({...it,exp:''})?'פג תוקף':avail(it)?esc(stateTxt(it)):''}</span></button><button class="shskip" data-skip="${esc(it.id)}" aria-label="לא צריך לקנות את ${esc(it.name)}">לא צריך</button></div>`).join('')).join('')+'<p style="text-align:center;color:#9a7650;font-size:14px;margin-top:18px">לחיצה על פריט מסמנת שקנית אותו, והוא חוזר למקרר כ"יש סגור" (או שואלת כמה קנית)</p>'
  :'<div class="empty"><b>אין מה לקנות 🎉</b>כשמצרך מסומן "נגמר" או שעבר התאריך שלו, הוא יופיע כאן לבד</div>';
  const n=list.length;$('#shopBadge').classList.toggle('hide',!n);$('#shopN').textContent=n>99?'99+':n}
$('#shList').onclick=async e=>{const sk=e.target.closest('[data-skip]');if(sk){const it=S.items[sk.dataset.skip];if(!it)return;
    put('items',it.id,{...it,skip:true});toast(`"${it.name}" ירד מהרשימה`,'ביטול',()=>put('items',it.id,it));return}
  const b=e.target.closest('.shi');if(!b)return;const it=S.items[b.dataset.id];if(!it)return;
  if(isCnt(it)){const v=await dialog(`כמה ${it.name} קנית?`,true,'שמירה',{num:true,val:String(Math.max(1,(+it.min||0)+1-cnt(it)))});const k=parseInt(v,10);if(!(k>0))return;
    put('items',it.id,{...it,n:(isExp(it)?0:cnt(it))+k,exp:''});toast(`"${it.name}": יש ${(isExp(it)?0:cnt(it))+k}`,'ביטול',()=>put('items',it.id,it));return}
  put('items',it.id,{...it,level:'closed',exp:''});toast(`"${it.name}" נקנה`,'ביטול',()=>put('items',it.id,it))};
$('#shForm').onsubmit=e=>{e.preventDefault();const name=$('#shIn').value.trim();if(!name)return;
  const ex=Object.values(S.items).find(x=>norm(x.name)===norm(name));
  if(ex)put('items',ex.id,isCnt(ex)?{...ex,n:0,skip:false}:{...ex,level:'out',skip:false});else put('items',uid('i'),{name,cat:'',level:'out',exp:''});
  $('#shIn').value=''};
$('#shCopy').onclick=()=>{const t='🛒 רשימת קניות:\n'+shopItems().map(i=>'• '+i.name).join('\n');shareText(t,'הרשימה הועתקה, אפשר להדביק בוואטסאפ')};

/* ---------- bubbles ---------- */
const stage=$('#stage');const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let W=0,H=0,top0=0,bot0=0,bs=[],running=false,visible=false,last=0,t=0,menuFor=null;
function measure(){W=stage.clientWidth;H=stage.clientHeight;top0=Math.min(130,H*.17);bot0=60}
const SZ={closed:1.15,lots:1.1,half:.92,little:.76};
function syncBubbles(){
  const want=Object.values(S.items).filter(it=>it.cat===READY&&avail(it));
  const ids=new Set(want.map(i=>i.id));
  bs=bs.filter(b=>{if(!ids.has(b.id)){b.el.remove();return false}return true});
  measure();const base=Math.max(40,Math.min(W||360,480)*(want.length>10?.11:.145));
  for(const it of want){let b=bs.find(x=>x.id===it.id);
    if(!b){const el=document.createElement('div');el.className='b';const s=document.createElement('span');el.appendChild(s);stage.appendChild(el);
      b={id:it.id,el,s,x:(W||360)*(.2+Math.random()*.6),y:top0+((H||600)-top0-bot0)*(.15+Math.random()*.7),vx:(Math.random()-.5)*44,vy:(Math.random()-.5)*44,ph:Math.random()*6.28,w:.5+Math.random()*.5,kick:0,r:base};
      el.onclick=()=>tapBubble(b);bs.push(b)}
    b.s.textContent=it.name;b.r0=base*(SZ[lvOf(it)]||1)*(0.85+((it.name.length*37)%10)/40)}
  $('#eatEmpty').classList.toggle('hide',!!want.length);
  $('#eatEmpty').innerHTML=want.length?'':'<b style="font-size:20px">אין כרגע משהו מוכן לאכילה</b><br>במסך המצרכים, סמני מצרכים בקטגוריה "מוכן לאכילה" והם יצופו כאן כבועות';
  if(menuFor&&!ids.has(menuFor.id))hideMenu();
  if(!running&&visible)start(); else if(!visible)drawOnce()}
function size(b){b.el.style.width=b.el.style.height=(2*b.r)+'px';b.s.style.fontSize=Math.max(13,b.r*0.34)+'px'}
function drawOnce(){for(const b of bs){b.r=b.r0||b.r;size(b);b.el.style.transform=`translate(${b.x-b.r}px,${b.y-b.r}px)`}}
function step(now){
  if(!visible||reduce){running=false;if(reduce)drawOnce();return}
  const dt=Math.min(.05,(now-last)/1000);last=now;t+=dt;
  for(const b of bs){
    b.r=b.r0*(1+0.14*Math.sin(t*b.w+b.ph));
    b.vx+=Math.sin(t*0.7+b.ph*2)*8*dt;b.vy+=(Math.cos(t*0.6+b.ph)*8-2)*dt;
    const sp=Math.hypot(b.vx,b.vy),max=34;if(sp>max){b.vx*=max/sp;b.vy*=max/sp}
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x-b.r<4){b.x=4+b.r;b.vx=Math.abs(b.vx)}
    if(b.x+b.r>W-4){b.x=W-4-b.r;b.vx=-Math.abs(b.vx)}
    if(b.y-b.r<top0){b.y=top0+b.r;b.vy=Math.abs(b.vy)}
    if(b.y+b.r>H-bot0){b.y=H-bot0-b.r;b.vy=-Math.abs(b.vy)}
    b.kick*=Math.pow(.02,dt)}
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
    const a=bs[i],c=bs[j],dx=c.x-a.x,dy=c.y-a.y,d=Math.hypot(dx,dy)||1,m=a.r+c.r+6;
    if(d<m){const nx=dx/d,ny=dy/d,o=(m-d)/2;a.x-=nx*o;a.y-=ny*o;c.x+=nx*o;c.y+=ny*o;
      const rv=(c.vx-a.vx)*nx+(c.vy-a.vy)*ny;if(rv<0){a.vx+=rv*nx;a.vy+=rv*ny;c.vx-=rv*nx;c.vy-=rv*ny}}}
  for(const b of bs){size(b);const wob=Math.sin(t*2.2+b.ph)*0.03+Math.sin(t*14)*0.12*b.kick;
    b.el.style.transform=`translate(${b.x-b.r}px,${b.y-b.r}px) scale(${1+wob},${1-wob})`}
  requestAnimationFrame(step)}
function start(){measure();running=true;requestAnimationFrame(n=>{last=n;step(n)})}
new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible&&!running)start();if(!visible)hideMenu()},{threshold:.15}).observe($('#eat'));
const stageRO=new ResizeObserver(measure);stageRO.observe(stage);
function tapBubble(b){b.kick=1;b.vx+=(Math.random()-.5)*60;b.vy-=20;const it=S.items[b.id];if(!it)return;menuFor=b;
  const m=$('#bubMenu');m.innerHTML=`<b>${esc(it.name)}</b><span style="color:#7FA3AA;font-weight:600">${esc(stateTxt(it)||'')}</span><button class="mini" data-a="less">לקחתי, פחות</button><button class="mini" data-a="out">נגמר</button>`;m.classList.remove('hide')}
function hideMenu(){menuFor=null;$('#bubMenu').classList.add('hide')}
$('#bubMenu').onclick=e=>{const a=e.target.closest('[data-a]');if(!a||!menuFor)return;const it=S.items[menuFor.id];if(!it)return hideMenu();
  if(isCnt(it)){const n=a.dataset.a==='out'?0:Math.max(0,cnt(it)-1);put('items',it.id,{...it,n});toast(needBuy({...it,n})?`"${it.name}" עבר לרשימת הקניות`:`"${it.name}": נשארו ${n}`,'ביטול',()=>put('items',it.id,it));return hideMenu()}
  const order=['closed','lots','half','little','out'];const lv=a.dataset.a==='out'?'out':order[Math.min(4,order.indexOf(it.level)+1)];
  put('items',it.id,{...it,level:lv});toast(lv==='out'?`"${it.name}" עבר לרשימת הקניות`:`"${it.name}": ${LVT[lv]}`,'ביטול',()=>put('items',it.id,it));hideMenu()};
stage.addEventListener('click',e=>{if(!e.target.closest('.b'))hideMenu()});

/* ---------- recipes ---------- */
function renderRecipes(){
  const cats=S.meta.recipeCats;for(const c of [...ui.rsel])if(!cats.includes(c))ui.rsel.delete(c);
  $('#rcats').innerHTML=cats.map(c=>`<button class="chip ${ui.rsel.has(c)?'on':'off'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  const q=norm(ui.rq);const all=Object.values(S.recipes);
  let list=all.map(r=>({r,miss:missingOf(r)}))
    .filter(({r})=>[...ui.rsel].every(c=>arr(r.cats).includes(c)))
    .filter(({r})=>!q||norm(r.name).includes(q)||arr(r.ings).some(i=>norm(i.name).includes(q)));
  const can=list.filter(x=>!x.miss.length);
  if(!ui.rall)list=can;
  list.sort((a,b)=>((+a.r.time||9999)-(+b.r.time||9999))||String(a.r.name).localeCompare(String(b.r.name),'he'));
  $('#rcount').innerHTML=all.length?(ui.rall?`<b>${list.length} מתכונים</b> · ⏱ מהקצר לארוך`:`<b>${can.length} מתכונים</b> שאפשר להכין עכשיו`):'';
  $('#rmode').textContent=all.length?(ui.rall?'רק מה שאפשר להכין':'הצג את כל המתכונים'):'';
  $('#cards').innerHTML=list.map(({r,miss})=>{const src=photoSrc(r.photo);const likes=arr(r.likes).length;
    return `<button class="card" data-id="${esc(r.id)}"><div class="plate">${src?`<img src="${esc(src)}" alt="" loading="lazy">`:''}</div><div class="ctx"><div class="t">${esc(r.name)}</div><div class="tags">${r.time?`<span class="tag">⏱ ${esc(fmtTime(r.time))}</span>`:''}${arr(r.cats).slice(0,4).map(c=>`<span class="tag k-${esc(c)}">${esc(c)}</span>`).join('')}</div><div class="foot">${miss.length?`<span class="miss">חסר: ${esc(miss.slice(0,3).map(i=>i.name).join(', '))}${miss.length>3?'…':''}</span>`:'<span class="ok">✓ יש הכל בבית</span>'}${likes?`<span class="likes">♥ אהוב על ${likes}</span>`:(r.rating?`<span class="likes">${'★'.repeat(Math.min(5,+r.rating||0))}</span>`:'')}</div></div></button>`}).join('');
  let em='';
  if(!auth.currentUser)em='<div class="empty" style="color:#B76577"><b>צריך להתחבר</b>כדי לשמור מתכונים<br><button class="mini" data-login style="margin-top:10px">התחברות</button></div>';
  else if(!S.loaded)em='<div class="empty" style="color:#B76577">טוען...</div>';
  else if(!all.length)em='<div class="empty" style="color:#B76577"><b>עוד אין מתכונים</b>לחצי על המחברת למעלה כדי להוסיף את המתכון הראשון</div>';
  else if(!list.length)em=`<div class="empty" style="color:#B76577">${ui.rall||ui.rsel.size||q?'לא נמצא מתכון מתאים':'<b>אין מתכון שאפשר להכין עם מה שיש</b>אפשר לראות את כל המתכונים ומה חסר בכל אחד'}</div>`;
  $('#rempty').innerHTML=em}
$('#rcats').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;ui.rsel.has(c)?ui.rsel.delete(c):ui.rsel.add(c);renderRecipes()};
$('#rq').oninput=e=>{ui.rq=e.target.value;renderRecipes()};
$('#rmode').onclick=()=>{ui.rall=!ui.rall;renderRecipes()};
$('#cards').onclick=e=>{const c=e.target.closest('.card');if(c)openView(c.dataset.id)};
$('#addRecipe').onclick=()=>openEditor(null);

/* recipe view */
let viewId=null;
function openView(id){viewId=id;ui.amt='';renderView();openOv('rv');const r=S.recipes[id]||FOREIGN[id];if(r)watchReviews(r)}
function amtBlock(r){const names=[...new Set(arr(r.ings).map(i=>String(i.name||'').trim()).filter(n=>norm(n)))];if(!names.length)return'';
  if(ui.amt&&!names.includes(ui.amt))ui.amt='';
  const chips=names.map(n=>{const it=findItem(n),lv=it?lvOf(it):'out';
    return `<button class="chip ingc lv-${lv}${ui.amt===n?' sel':''}" data-n="${esc(n)}">${esc(n)}<span class="ingl">${esc(it?stateTxt(it):'נגמר')}</span></button>`}).join('');
  const it=ui.amt?findItem(ui.amt):null,cur=it?(isExp(it)?'out':it.level):'out';
  if(it&&isCnt(it))return `<div class="rvamt" id="rvAmt"><h4>כמה נשאר?</h4><p class="amtnote">לחיצה על מצרך ואז בחירה כמה נשאר ממנו בבית</p><div class="wrap">${chips}</div>
  <div class="amtpick"><div class="amtt">כמה ${esc(ui.amt)} יש?</div><div class="stepper"><button type="button" data-inc="1">+</button><b>${isExp(it)?0:cnt(it)}</b><button type="button" data-inc="-1">−</button></div></div></div>`;
  return `<div class="rvamt" id="rvAmt"><h4>כמה נשאר?</h4><p class="amtnote">לחיצה על מצרך ואז בחירה כמה נשאר ממנו בבית</p><div class="wrap">${chips}</div>
  ${ui.amt?`<div class="amtpick"><div class="amtt">כמה ${esc(ui.amt)} נשאר?</div><div class="lvrow">${LV.map(([k,t])=>`<button type="button" class="lv-${k}${cur===k?' sel':''}" data-lv="${k}">${t}</button>`).join('')}</div></div>`:''}</div>`}
function renderView(){const own=!!S.recipes[viewId];const r=S.recipes[viewId]||FOREIGN[viewId];if(!r){closeOv('rv');return}$('#rvEdit').textContent=own?'עריכה':'הוספה למתכונים שלי';
  const miss=missingOf(r),src=photoSrc(r.photo);
  const likes=arr(r.likes),rating=Math.min(5,+r.rating||0);
  $('#rvBody').innerHTML=`<div class="rvhead"><div class="plate">${src?`<img src="${esc(src)}" alt="">`:''}</div><h3>${esc(r.name)}</h3>
  <div class="tags" style="justify-content:center">${r.time?`<span class="tag">⏱ ${esc(fmtTime(r.time))}</span>`:''}${arr(r.cats).map(c=>`<span class="tag k-${esc(c)}">${esc(c)}</span>`).join('')}</div>
  ${rating?`<div style="color:#C9A227;font-size:24px;letter-spacing:2px">${'★'.repeat(rating)}<span style="color:#E8DDB0">${'★'.repeat(5-rating)}</span></div>`:''}
  ${likes.length?`<div class="likes" style="font-weight:700">♥ ${esc(likes.join(', '))}</div>`:''}</div>
  <h4>מצרכים</h4><ul>${arr(r.ings).filter(i=>norm(i.name)).map(i=>{const it=findItem(i.name),has=it&&avail(it);return `<li><span class="mk ${has?'y':'n'}">${has?'✓':'✕'}</span>${esc(i.name)}<span class="am">${esc(i.amt||'')}</span></li>`}).join('')||'<li>לא נכתבו מצרכים</li>'}</ul>
  ${miss.length?`<button class="bigbtn" id="rvMiss">הוספת ${miss.length} החסרים לרשימת הקניות</button>`:'<p class="ok" style="font-weight:700;margin:12px 0 0">✓ יש בבית את כל המצרכים</p>'}
  ${r.steps?`<h4>הוראות</h4><div class="txt">${esc(r.steps)}</div>`:''}
  ${r.notes?`<h4>הערות</h4><div class="txt">${esc(r.notes)}</div>`:''}
  ${amtBlock(r)}`;
  const ac=$('#rvAmt');if(ac)ac.onclick=e=>{const c=e.target.closest('[data-n]');if(c){ui.amt=ui.amt===c.dataset.n?'':c.dataset.n;return renderView()}
    const inc=e.target.closest('[data-inc]');if(inc&&ui.amt&&ready()){const it=findItem(ui.amt);if(it){const n=Math.max(0,(isExp(it)?0:cnt(it))+(+inc.dataset.inc));put('items',it.id,{...it,n,exp:isExp(it)?'':it.exp})}return}
    const l=e.target.closest('[data-lv]');if(!l||!ui.amt||!ready())return;const it=findItem(ui.amt),lv=l.dataset.lv;
    if(it)put('items',it.id,{...it,level:lv,...(lv!=='out'&&isExp(it)?{exp:''}:{})});else put('items',uid('i'),{name:ui.amt,cat:'',level:lv,exp:''});
    toast(`${ui.amt}: ${LVT[lv]}`);ui.amt='';renderView()};
  const mb=$('#rvMiss');if(mb)mb.onclick=()=>{if(!ready())return;let n=0;for(const i of miss){const it=findItem(i.name);
      if(it){if(!needBuy(it)){put('items',it.id,{...it,skip:false});n++}continue}
      put('items',uid('i'),{name:i.name.trim(),cat:'',level:'out',exp:''});n++}
    toast(n?`נוספו ${n} לרשימת הקניות`:'הם כבר ברשימת הקניות')}}
$('#rvEdit').onclick=()=>{if(!viewId)return;if(S.recipes[viewId])return openEditor(S.recipes[viewId]);const r=FOREIGN[viewId];if(!r||!ready())return;
  const key=revKeyOf(r);const have=Object.values(S.recipes).find(x=>x.id===key||x.origin===key);if(have){toast('המתכון הזה כבר אצלך');return openView(have.id)}
  const {id,owner,houseId,private:_p,rating:_r,likes:_l,...rest}=r;const nid=uid('r');
  put('recipes',nid,{...rest,cats:arr(r.cats).filter(c=>c!==PRIV),likes:[],rating:0,origin:key,originOwner:r.originOwner||owner,created:Date.now()});
  toast('המתכון נוסף למתכונים שלך, אפשר לדרג אותו');openView(nid)};
function recipeText(r){const L=['🍽 '+r.name];if(r.time)L.push('⏱ '+fmtTime(r.time));if(arr(r.cats).length)L.push(arr(r.cats).filter(c=>c!==PRIV).join(' · '));
  const ings=arr(r.ings).filter(i=>norm(i.name));if(ings.length){L.push('','מצרכים:');ings.forEach(i=>L.push('• '+i.name+(i.amt?' – '+i.amt:'')))}
  if(r.steps)L.push('','הוראות:',r.steps);if(r.notes)L.push('','הערות:',r.notes);L.push('','(מהאפליקציה "מה יש לאכול?")');return L.join('\n')}
async function shareText(t,okMsg){if(navigator.share){try{await navigator.share({text:t});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);toast(okMsg)}catch(e){toast('ההעתקה לא עבדה כאן')}}
$('#rvShare').onclick=()=>{const r=S.recipes[viewId]||FOREIGN[viewId];if(r)shareText(recipeText(r),'המתכון הועתק, אפשר להדביק בוואטסאפ')};
/* reviews */
let revUnsub=null,revKey=null,REV=[],myRev={rating:0},revDirty=false;
const revKeyOf=r=>r.origin||r.id;
function stopReviews(){if(revUnsub){try{revUnsub()}catch(e){}}revUnsub=null;revKey=null}
function watchReviews(r){const k=revKeyOf(r);if(k===revKey)return;stopReviews();revKey=k;REV=[];myRev={rating:+r.rating||0};revDirty=false;$('#rvText').value='';drawRevStars();drawRevList();
  $('#rvRev').classList.toggle('hide',!auth.currentUser);if(!auth.currentUser)return;
  revUnsub=onSnapshot(collection(fdb,'recipes',k,'reviews'),s=>{REV=s.docs.map(d=>({...d.data(),id:d.id}));const mine=REV.find(x=>x.id===auth.currentUser.uid);
    if(mine&&!revDirty){myRev={rating:+mine.rating||myRev.rating||0};$('#rvText').value=mine.text||'';drawRevStars()}drawRevList()},e=>{console.warn(e);$('#rvRevList').innerHTML='<p class="frnote">לא הצלחתי לטעון תגובות</p>'})}
const starStr=n=>'★'.repeat(n)+'<span style="color:#E8DDB0">'+'★'.repeat(5-n)+'</span>';
function drawRevList(){const me=auth.currentUser&&auth.currentUser.uid;const others=REV.filter(x=>x.id!==me&&(x.rating||x.text));
  const rated=others.filter(x=>+x.rating);const avg=rated.length?rated.reduce((a,x)=>a+(+x.rating),0)/rated.length:0;
  $('#rvRevAvg').innerHTML=rated.length?`<div class="revavg">דירוג החברים: <span style="color:#C9A227">★</span> ${avg.toFixed(1)} (${rated.length})</div>`:'';
  others.sort((a,b)=>(b.at||0)-(a.at||0));
  $('#rvRevList').innerHTML=others.length?others.map(x=>{const d=x.at?new Date(x.at):null;const n=Math.max(0,Math.min(5,+x.rating||0));return `<div class="rev"><div class="who2"><span>${esc(x.name||'חבר/ה')}</span>${n?`<span class="st">${starStr(n)}</span>`:''}</div>${x.text?`<p>${esc(x.text)}</p>`:''}${d?`<time>${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}</time>`:''}</div>`}).join(''):'<p class="frnote" style="color:#9a8a4a">עוד אין תגובות של חברים</p>'}
function drawRevStars(){$('#rvStars').innerHTML=[1,2,3,4,5].map(i=>{const f=i<=myRev.rating;return `<button type="button" data-s="${i}" aria-label="${i} כוכבים"><svg width="38" height="38" viewBox="0 0 44 44"><path d="M22 5 L27 16.5 L39.5 17.5 L30 26 L33 38.5 L22 32 L11 38.5 L14 26 L4.5 17.5 L17 16.5 Z" fill="${f?'#FBE36E':'#FFFBEA'}" stroke="${f?'#9a7a1e':'#D9C98A'}" stroke-width="3" stroke-linejoin="round"/></svg></button>`}).join('')}
$('#rvStars').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;const v=+b.dataset.s;myRev.rating=myRev.rating===v?0:v;revDirty=true;drawRevStars()};
$('#rvText').oninput=()=>{revDirty=true};
$('#rvSend').onclick=async()=>{if(!ready()||!revKey)return;const t=$('#rvText').value.trim();
  try{await setDoc(doc(fdb,'recipes',revKey,'reviews',ME.uid),{name:ME.username,rating:myRev.rating||0,text:t,at:Date.now()});revDirty=false;
    const own=S.recipes[viewId];if(own&&(+own.rating||0)!==(myRev.rating||0))put('recipes',own.id,{...own,rating:myRev.rating||0});toast('התגובה נשמרה')}catch(e){dbErr(e)}};

/* ---------- recipe editor ---------- */
let ed=null;
function openEditor(r){
  ed=r?{...r,cats:new Set(arr(r.cats)),likes:new Set(arr(r.likes)),photo:r.photo||null}:{id:uid('r'),cats:new Set(),likes:new Set(),rating:0,photo:null};
  $('#edTitle').textContent=r?'עריכת מתכון':'מתכון חדש';
  $('#edName').value=r?.name||'';$('#edTime').value=r?.time||'';$('#edSteps').value=r?.steps||'';$('#edNotes').value=r?.notes||'';
  $('#edDel').classList.toggle('hide',!r);
  $('#edIngs').innerHTML='';const ings=arr(r?.ings).filter(i=>i&&norm(i.name));(ings.length?ings:[{},{}]).forEach(i=>addIng(i));
  drawPlate();drawEdCats();drawStars();drawWho();
  $('#edTq').innerHTML=[10,20,30,45,60].map(m=>`<button type="button" class="tq" data-m="${m}">${fmtTime(m)}</button>`).join('');
  $('#edSave').disabled=false;openOv('ed');autosize($('#edSteps'));autosize($('#edNotes'))}
function drawPlate(){const src=photoSrc(ed.photo);
  $('#edPlate').innerHTML=src?`<img src="${esc(src)}" alt="">`:'<svg width="56" height="44" viewBox="-28 -22 56 44" style="position:relative;z-index:1"><rect x="-24" y="-15" width="48" height="32" rx="8" fill="#FFF1E2" stroke="#7E5A3A" stroke-width="3"/><rect x="-10" y="-21" width="20" height="8" rx="3" fill="#FFF1E2" stroke="#7E5A3A" stroke-width="3"/><circle cx="0" cy="1" r="9" fill="#E0F2F4" stroke="#7E5A3A" stroke-width="3"/><circle cx="-3" cy="-2" r="2.4" fill="#fff"/><circle cx="16" cy="-8" r="2.5" fill="#EA96A9"/></svg>';
  $('#edPhotoLbl').textContent=src?'החלפת תמונה':'הוספת תמונה'}
function drawEdCats(){const cs=S.meta.recipeCats;$('#edCats').innerHTML=cs.map(c=>`<button type="button" class="chip ${ed.cats.has(c)?'on':'off'}" data-c="${esc(c)}">${esc(c)}</button>`).join('')+(cs.length%2===0?'<span></span>':'')+'<button type="button" class="chip off add" data-new aria-label="קטגוריה חדשה">+</button>'}
function drawStars(){$('#edStars').innerHTML=[1,2,3,4,5].map(i=>{const f=i<=ed.rating;return `<button type="button" data-s="${i}" aria-label="${i} כוכבים"><svg width="44" height="44" viewBox="0 0 44 44"><path d="M22 5 L27 16.5 L39.5 17.5 L30 26 L33 38.5 L22 32 L11 38.5 L14 26 L4.5 17.5 L17 16.5 Z" fill="${f?'#FBE36E':'#FFF4E6'}" stroke="${f?'#9a7a1e':'#C29767'}" stroke-width="3" stroke-linejoin="round"/>${f?'<path d="M15 19 L19 18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>':''}</svg></button>`}).join('')}
function drawWho(){const ms=S.meta.members;$('#edWho').innerHTML=ms.length>1||(ms.length&&!ME)?ms.map(m=>`<button type="button" class="chip ${ed.likes.has(m)?'on':'off'}" data-m="${esc(m)}">${esc(m)}</button>`).join(''):(ms.map(m=>`<button type="button" class="chip ${ed.likes.has(m)?'on':'off'}" data-m="${esc(m)}">${esc(m)}</button>`).join('')+'<span class="frnote" style="color:#B08355">כשיגורו איתך סימביונטים, הם יופיעו כאן</span>')}
function addIng(i={},focus){const row=document.createElement('div');row.className='ing';
  row.innerHTML='<i class="dot"></i><input class="in" placeholder="מצרך" maxlength="60" enterkeyhint="next"><input class="am" placeholder="כמות" maxlength="30" enterkeyhint="next"><button type="button" class="x" aria-label="הסרה">×</button>';
  row.querySelector('.in').value=i.name||'';row.querySelector('.am').value=i.amt||'';
  row.querySelector('.x').onclick=()=>row.remove();
  row.querySelector('.am').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addIng({},true)}};
  row.querySelector('.in').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();row.querySelector('.am').focus()}};
  $('#edIngs').appendChild(row);if(focus)row.querySelector('.in').focus()}
$('#edAddIng').onclick=()=>addIng({},true);
$('#edTq').onclick=e=>{const b=e.target.closest('[data-m]');if(b)$('#edTime').value=b.dataset.m};
$('#edCats').onclick=async e=>{if(e.target.closest('[data-new]')){const n=await dialog('שם הקטגוריה החדשה',true,'הוספה');if(!n)return;if(!S.meta.recipeCats.includes(n))putMeta({recipeCats:[...S.meta.recipeCats,n]});ed.cats.add(n);drawEdCats();return}
  const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;ed.cats.has(c)?ed.cats.delete(c):ed.cats.add(c);drawEdCats()};
$('#edStars').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;const v=+b.dataset.s;ed.rating=ed.rating===v?0:v;drawStars()};
$('#edWho').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  const m=b.dataset.m;ed.likes.has(m)?ed.likes.delete(m):ed.likes.add(m);drawWho()};
function autosize(el){el.style.height='auto';el.style.height=Math.max(120,el.scrollHeight)+'px'}
['#edSteps','#edNotes'].forEach(s=>$(s).addEventListener('input',e=>autosize(e.target)));
$('#edFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  $('#edPhotoLbl').textContent='מעלה תמונה...';
  try{
    if(assets){const blob=await shrink(f,1100,.82,'blob');const a=await assets.upload(blob);ed.photo={asset:a.id}}
    else{ed.photo={data:await shrink(f,520,.72,'data')}}
    drawPlate()}catch(err){drawPlate();toast(err&&err.code==='unsupported_type'?String(err.message):'לא הצלחתי לטעון את התמונה')}};
function shrink(file,max,q,kind){return new Promise((res,rej)=>{const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    if(kind==='data')res(c.toDataURL('image/jpeg',q));else c.toBlob(b=>b?res(b):rej(new Error('blob')),'image/jpeg',q)};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('img'))};img.src=url})}
$('#edSave').onclick=()=>{const name=$('#edName').value.trim();if(!name){$('#edName').focus();toast('צריך לתת שם למתכון');return}
  const ings=[...$('#edIngs').querySelectorAll('.ing')].map(r=>({name:r.querySelector('.in').value.trim(),amt:r.querySelector('.am').value.trim()})).filter(i=>i.name);
  const time=Math.max(0,Math.min(999,parseInt($('#edTime').value,10)||0));
  const rec={name,time,cats:[...ed.cats],ings,steps:$('#edSteps').value.trim(),notes:$('#edNotes').value.trim(),rating:ed.rating||0,likes:[...ed.likes],photo:ed.photo||null,created:ed.created||Date.now()};
  put('recipes',ed.id,rec);closeOv('ed');
  if(ME&&rec.rating){const k=ed.origin||ed.id;setDoc(doc(fdb,'recipes',k,'reviews',ME.uid),{name:ME.username,rating:rec.rating,at:Date.now()},{merge:true}).catch(e=>console.warn(e))}
  if($('#rv').classList.contains('open'))renderView();
  toast('המתכון נשמר')};
$('#edDel').onclick=async()=>{const r=S.recipes[ed.id];if(!r)return;const ok=await dialog(`למחוק את "${r.name}"?`,false,'מחיקה');if(!ok)return;closeOv('ed');closeOv('rv');del('recipes',r.id);toast('המתכון נמחק','ביטול',()=>put('recipes',r.id,r))};

/* ---------- render all ---------- */
function renderAll(){renderPantry();renderRecipes();syncBubbles();renderShop();if($('#rv').classList.contains('open'))renderView();if($('#sheet').classList.contains('open'))drawSheet();if($('#me').classList.contains('open'))renderMe()}
/* ---------- arc title (letter by letter, so iPhone shows it the right way round) ---------- */
function layArc(){
  const P0=[26,716],C=[207,590],P2=[388,716],N=240,pts=[],len=[0];
  for(let i=0;i<=N;i++){const t=i/N,u=1-t;pts.push([u*u*P0[0]+2*u*t*C[0]+t*t*P2[0],u*u*P0[1]+2*u*t*C[1]+t*t*P2[1]]);if(i)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))}
  const L=len[N];const at=s=>{let i=1;while(i<N&&len[i]<s)i++;const a=pts[i-1],b=pts[i],k=(s-len[i-1])/((len[i]-len[i-1])||1);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI]};
  const cx=document.createElement('canvas').getContext('2d');cx.font='700 50px Fredoka, "Varela Round", sans-serif';
  const chars=[...'מה יש לאכול'],ws=chars.map(c=>cx.measureText(c).width),tot=ws.reduce((a,b)=>a+b,0);let cum=(L-tot)/2;
  const html=chars.map((c,i)=>{const s=L-(cum+ws[i]/2);cum+=ws[i];if(c===' ')return '';const [x,y,a]=at(Math.max(0,Math.min(L,s)));return `<text text-anchor="middle" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${a.toFixed(1)})">${c}</text>`}).join('');
  ['#at0','#at1','#at2'].forEach(id=>{$(id).innerHTML=html})}
layArc();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(layArc);

/* ---------- bottom toolbar ---------- */
let curScr='home',navStack=[],navBack=false,scrT;
function setScr(n){if(n===curScr){navBack=false;return}if(!navBack)navStack.push(curScr);navBack=false;curScr=n;if(navStack.length>40)navStack.shift()}
const secIO=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const id=e.target.id;clearTimeout(scrT);scrT=setTimeout(()=>setScr(id),350)}},{threshold:.6});
document.querySelectorAll('#app>section').forEach(sec=>secIO.observe(sec));
const topOv=()=>['auth','ed','rv','fp','fr','shop','me'].find(id=>$('#'+id).classList.contains('open'));
function closeAll(){if($('#dlg').classList.contains('open'))$('#dlgN').click();closeSheet();['auth','ed','rv','fp','fr','shop','me'].forEach(closeOv)}
$('#tbBack').onclick=()=>{
  if($('#dlg').classList.contains('open'))return $('#dlgN').click();
  if($('#sheet').classList.contains('open'))return closeSheet();
  const o=topOv();if(o)return closeOv(o);
  let t;while(navStack.length&&(t=navStack.pop())===curScr){}
  navBack=true;go(t&&t!==curScr?t:'home')};
$('#tbHome').onclick=()=>{closeAll();go('home')};
$('#tbMore').onclick=()=>{if($('#me').classList.contains('open'))return closeOv('me');closeAll();renderMe();openOv('me')};
$('#me').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.go){const g=b.dataset.go;closeAll();if(g==='shop')openOv('shop');else if(g==='newItem'){go('pantry');openItem(null)}else if(g==='newRecipe')openEditor(null);else go(g);return}
  if(b.id==='meLogin')return openAuth('login');
  if(!ME)return needLogin();
  if(b.id==='meHouse'){const n=await dialog('איך נקרא הבית שלכם?',true,'שמירה');if(n)putMeta({houseName:n});return}
  if(b.id==='meFriends'){renderFriends();openOv('fr');return}
  if(b.id==='meOut'){if(await dialog('להתנתק מהמשתמש?',false,'התנתקות')){closeAll();await signOut(auth);go('home')}return}
  if(b.dataset.u)return openFriend(b.dataset.u)};
function renderMe(){const inn=!!ME;$('#meFriends').classList.toggle('hide',!auth.currentUser);$('#meLogin').classList.toggle('hide',!!auth.currentUser);$('#meOut').classList.toggle('hide',!auth.currentUser);
  $('#meName').textContent=inn?ME.username:(auth.currentUser?'...':'אורח/ת');$('#meHouse').textContent=inn?(S.meta.houseName||'הבית שלנו'):'עוד אין בית';
  const others=HOUSE?arr(HOUSE.members).filter(id=>ME&&id!==ME.uid):[];
  $('#meSym').innerHTML=others.length?others.map(id=>`<button class="chip" data-u="${esc(id)}">${esc(NAMES[id]||'...')}</button>`).join(''):'<p class="frnote">כאן יופיעו מי שגרים איתך. מוסיפים סימביונט מהדף של חבר.</p>';
  const n=Object.values(FR).filter(f=>f.status==='in'||f.sym==='in').length;$('#meFriends').textContent=n?`חברים (${n} חדשים)`:'חברים'}

layArc();startAuth();

document.addEventListener('click',e=>{if(e.target.closest('[data-login]'))openAuth('login')});
