import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,doc,collection,setDoc,updateDoc,getDoc,getDocs,query,where,writeBatch,arrayUnion,arrayRemove,deleteField} from 'firebase/firestore';
let n=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const expectFail=async(p,m)=>{try{await p;ok(false,m+' (should be denied)')}catch(e){ok(e.code==='permission-denied',m+' denied ['+e.code+']')}};
const DEF={pantryCats:['a'],recipeCats:['b']};
async function mk(name){const app=initializeApp({projectId:'recipes-191bd',apiKey:'x'},name);const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8085);
  const cred=await createUserWithEmailAndPassword(auth,name+'@t.com','secret123');const uid=cred.user.uid;const hid=doc(collection(db,'houses')).id;
  const b=writeBatch(db);b.set(doc(db,'usernames',name.toLowerCase()),{uid,username:name});b.set(doc(db,'houses',hid),{name:'h '+name,members:[uid],invited:[],...DEF});b.set(doc(db,'users',uid),{username:name,houseId:hid});await b.commit();
  return {app,db,uid,hid,name}}
const A=await mk('Alice'),B=await mk('Bob'),C=await mk('Carl');ok(true,'3 signups');
// duplicate username
{const app=initializeApp({projectId:'recipes-191bd',apiKey:'x'},'dup');const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8085);
 const cred=await createUserWithEmailAndPassword(auth,'dup@t.com','secret123');await expectFail(setDoc(doc(db,'usernames','alice'),{uid:cred.user.uid,username:'alice'}),'taking existing username')}
// items
await setDoc(doc(A.db,'houses',A.hid,'items','i1'),{name:'milk',level:'lots'});ok(true,'A writes own item');
await expectFail(getDoc(doc(B.db,'houses',A.hid,'items','i1')),'B reads A item');
await expectFail(setDoc(doc(B.db,'houses',A.hid,'items','x'),{name:'evil'}),'B writes A item');
await expectFail(getDoc(doc(B.db,'houses',A.hid)),'B reads A house');
await expectFail(updateDoc(doc(B.db,'houses',A.hid),{members:arrayUnion(B.uid)}),'B joins A house uninvited');
// recipes
await setDoc(doc(A.db,'recipes','r1'),{name:'pub',owner:A.uid,houseId:A.hid,private:false});
await setDoc(doc(A.db,'recipes','r2'),{name:'priv',owner:A.uid,houseId:A.hid,private:true});ok(true,'A writes recipes');
await expectFail(setDoc(doc(B.db,'recipes','r3'),{name:'x',owner:A.uid,houseId:A.hid,private:false}),'B forges recipe as A');
await expectFail(getDocs(query(collection(B.db,'recipes'),where('owner','==',A.uid),where('private','==',false))),'non-friend B lists A recipes');
ok((await getDocs(query(collection(A.db,'recipes'),where('houseId','==',A.hid)))).size===2,'A lists house recipes');
// friend request
{const w=writeBatch(B.db);w.set(doc(B.db,'users',B.uid,'friends',A.uid),{status:'out',at:1});w.set(doc(B.db,'users',A.uid,'friends',B.uid),{status:'in',at:1});await w.commit();ok(true,'B requests A')}
await expectFail(updateDoc(doc(B.db,'users',A.uid,'friends',B.uid),{status:'friend'}),'B self-accepts in A list');
{const w=writeBatch(A.db);w.update(doc(A.db,'users',A.uid,'friends',B.uid),{status:'friend'});w.update(doc(A.db,'users',B.uid,'friends',A.uid),{status:'friend'});await w.commit();ok(true,'A accepts')}
{const s=await getDocs(query(collection(B.db,'recipes'),where('owner','==',A.uid),where('private','==',false)));ok(s.size===1&&s.docs[0].data().name==='pub','friend B sees only public recipe')}
await expectFail(getDoc(doc(B.db,'recipes','r2')),'friend B reads private recipe');
await expectFail(getDocs(query(collection(C.db,'recipes'),where('owner','==',A.uid),where('private','==',false))),'stranger C lists A recipes');
// symbiont: A invites B
{const w=writeBatch(A.db);w.update(doc(A.db,'users',A.uid,'friends',B.uid),{sym:'out'});w.update(doc(A.db,'users',B.uid,'friends',A.uid),{sym:'in'});w.update(doc(A.db,'houses',A.hid),{invited:arrayUnion(B.uid)});await w.commit();ok(true,'A invites B as symbiont')}
await expectFail(updateDoc(doc(C.db,'houses',A.hid),{members:arrayUnion(C.uid)}),'C joins A house uninvited');
await expectFail(updateDoc(doc(B.db,'houses',A.hid),{members:arrayUnion(B.uid,C.uid),invited:arrayRemove(B.uid)}),'B adds C too');
await setDoc(doc(B.db,'houses',B.hid,'items','bi'),{name:'eggs'});await setDoc(doc(B.db,'recipes','rb'),{name:'bobs',owner:B.uid,houseId:B.hid,private:false});
await updateDoc(doc(B.db,'houses',A.hid),{members:arrayUnion(B.uid),invited:arrayRemove(B.uid)});ok(true,'B joins A house');
{const old=await getDocs(collection(B.db,'houses',B.hid,'items'));const w=writeBatch(B.db);old.docs.forEach(d=>w.set(doc(B.db,'houses',A.hid,'items',d.id),d.data()));await w.commit();ok(true,'B copies items')}
await updateDoc(doc(B.db,'users',B.uid),{houseId:A.hid});ok(true,'B sets houseId');
{const mine=await getDocs(query(collection(B.db,'recipes'),where('owner','==',B.uid),where('houseId','==',B.hid)));const w=writeBatch(B.db);mine.docs.forEach(d=>w.update(d.ref,{houseId:A.hid}));await w.commit();ok(mine.size===1,'B moves recipes')}
await updateDoc(doc(B.db,'houses',B.hid),{members:arrayRemove(B.uid)});ok(true,'B leaves old house');
{const w=writeBatch(B.db);w.update(doc(B.db,'users',B.uid,'friends',A.uid),{sym:deleteField()});w.update(doc(B.db,'users',A.uid,'friends',B.uid),{sym:deleteField()});await w.commit();ok(true,'clear sym')}
ok((await getDocs(collection(B.db,'houses',A.hid,'items'))).size===2,'B sees shared pantry');
ok((await getDocs(query(collection(B.db,'recipes'),where('houseId','==',A.hid)))).size===3,'B sees house recipes incl private');
await expectFail(updateDoc(doc(C.db,'users',C.uid),{houseId:A.hid}),'C points houseId at A house');
await expectFail(updateDoc(doc(B.db,'users',B.uid),{username:'Hacker'}),'username change');
{const rs=await getDocs(query(collection(A.db,'recipes'),where('houseId','==',A.hid)));const rid=rs.docs[0].id;
await setDoc(doc(C.db,'recipes',rid,'reviews',C.uid),{name:'C',rating:4,text:'טעים',at:1});ok(true,'C reviews recipe');
await expectFail(setDoc(doc(C.db,'recipes',rid,'reviews',A.uid),{name:'C',rating:1,text:'x',at:1}),'C writes as A');
await expectFail(setDoc(doc(C.db,'recipes',rid,'reviews',C.uid),{name:'C',rating:1,evil:1}),'extra keys');
await expectFail(setDoc(doc(C.db,'recipes','nope','reviews',C.uid),{name:'C',rating:1,text:'',at:1}),'review on missing recipe');
ok((await getDocs(collection(A.db,'recipes',rid,'reviews'))).size===1,'A reads reviews');}
for(const x of [A,B,C])await deleteApp(x.app);process.exit()
