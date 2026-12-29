// adolphe-core.js — shared by every Adolphe page.
// Identity model:
//   • master + admin  → Firebase Auth (real email), profile = user-pro/<email>
//   • everyone else   → NO Firebase Auth. Profile = user-pro/<uid> (public), secrets = user-sec/<uid> (private).
//     Every protected write carries a one-time proof (auth-proofs/<pid>) created in the SAME batch;
//     Firestore rules compare it with the stored hash, so passwords never leave the browser unhashed
//     and hashes are never readable by visitors.
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,deleteField,writeBatch,onSnapshot,query,where,limit,orderBy,increment,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
export {collection,doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,deleteField,onSnapshot,query,where,limit,orderBy,increment,serverTimestamp};

export const CFG={apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"};
export const MASTER="rupaaime@gmail.com";
export const U="user-pro",SEC="user-sec",PH="phone-index",PR="auth-proofs",J="adolphe-jobs",A="adolphe-apps",M="adolphe-matches",D="adolphe-ads",BL="adolphe-blogs",LG="adolphe-log";
export const app=initializeApp(CFG),auth=getAuth(app),db=getFirestore(app);

export const ME={p:null,k:null,auth:false};
const subs=[];let busy=0,_r;
export const ready=new Promise(r=>{_r=r});
export const onMe=f=>subs.push(f);
const fire=()=>subs.forEach(f=>{try{f(ME.p)}catch(e){console.warn(e)}});
const rid=()=>crypto.randomUUID();
export const has=r=>!!ME.p?.roles?.includes(r);
export const staff=()=>["master","admin","assistant"].some(has);
export const top=()=>ME.auth&&["master","admin"].some(has);
export const rk=()=>has("master")?"master":has("admin")?"admin":"assistant";
export const nph=p=>{p=String(p||"").replace(/\D/g,"");return p.startsWith("250")?"0"+p.slice(3):p};
export const kdf=async(pw,salt)=>{
  const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
  const b=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},k,256);
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
};
const save=()=>{if(ME.k&&ME.p)localStorage.ac=JSON.stringify({id:ME.p.id,k:ME.k});else localStorage.removeItem("ac")};

async function fromAuth(u){
  try{
    const em=(u.email||"").toLowerCase(),r=doc(db,U,em);
    let p=await getDoc(r);
    if(!p.exists()&&em===MASTER){await setDoc(r,{name:"Master",email:em,roles:["master"],status:"active",at:serverTimestamp()});p=await getDoc(r)}
    if(p.exists()&&p.data().status!=="blocked"&&["master","admin"].some(x=>p.data().roles?.includes(x))){ME.p={id:p.id,...p.data()};ME.auth=true}
  }catch(e){console.warn(e)}
}
async function fromSession(){
  try{
    const s=JSON.parse(localStorage.ac||"null");if(!s)return;
    const p=await getDoc(doc(db,U,s.id));
    if(p.exists()&&p.data().status!=="blocked"){ME.p={id:p.id,...p.data()};ME.k=s.k}
  }catch(e){console.warn(e)}
}
async function settle(u){
  ME.p=null;ME.k=null;ME.auth=false;
  if(u)await fromAuth(u);            // Baho members signed in with Auth but without an Adolphe profile are simply ignored
  if(!ME.p)await fromSession();
  fire();_r();
}
onAuthStateChanged(auth,u=>{if(!busy)settle(u)});

// Errors are thrown as dictionary keys (e1, e2 ...); pages translate them with T(e.message)
export async function login(id,pw){
  id=String(id||"").trim().toLowerCase();busy=1;
  try{
    if(id.includes("@")){
      try{await signInWithEmailAndPassword(auth,id,pw)}
      catch(e){throw Error(e.code==="auth/network-request-failed"?"e10":e.code==="auth/too-many-requests"?"e8":"e2")}
      await settle(auth.currentUser);
      if(!ME.p){await signOut(auth);throw Error("e1")}
      return;
    }
    const ix=await getDoc(doc(db,PH,nph(id)));
    if(!ix.exists())throw Error("e1");
    const uid=ix.data().uid,pr=await getDoc(doc(db,U,uid));
    if(!pr.exists())throw Error("e1");
    if(pr.data().status==="blocked")throw Error("e3");
    const k=await kdf(pw,pr.data().sl);
    try{await setDoc(doc(db,PR,rid()),{by:uid,k,at:serverTimestamp()})}   // accepted by the rules only if k matches the stored hash
    catch(e){throw Error(e.code==="permission-denied"?"e2":"e10")}
    ME.p={id:uid,...pr.data()};ME.k=k;ME.auth=false;save();fire();
  }finally{busy=0}
}
export async function logout(){
  const a=ME.auth;localStorage.removeItem("ac");ME.p=null;ME.k=null;ME.auth=false;
  if(a)await signOut(auth);else fire();
}
export async function register(o){
  const uid=rid().replace(/-/g,"").slice(0,20),sl=rid(),hp=await kdf(o.pw,sl),b=writeBatch(db);
  b.set(doc(db,SEC,uid),{hp,nid:o.nid,phone:o.phone,at:serverTimestamp()});
  b.set(doc(db,U,uid),{name:o.name,email:o.email||"",loc:o.loc||"",roles:o.roles,img:"",pend:o.img||"",status:"active",terms:true,termsAt:serverTimestamp(),sl,at:serverTimestamp()});
  b.set(doc(db,PH,o.phone),{uid,at:serverTimestamp()});
  try{await b.commit()}catch(e){throw Error(e.code==="permission-denied"?"e4":"e10")}
  const p=await getDoc(doc(db,U,uid));
  ME.p={id:uid,...p.data()};ME.k=hp;ME.auth=false;save();fire();
}
// One batch = proof (non-Auth people only) + the real writes. fn(batch, tag): spread `tag` into every written document.
export async function run(fn){
  if(!ME.p)throw Error("e1");
  const b=writeBatch(db);let tag={};
  if(!ME.auth){const pid=rid();b.set(doc(db,PR,pid),{by:ME.p.id,k:ME.k,at:serverTimestamp()});tag={_b:ME.p.id,_p:pid}}
  fn(b,tag);
  try{await b.commit()}catch(e){throw Error(e.code==="permission-denied"?"e7":"e10")}
}
export const logb=(b,t,act,target="",detail="")=>b.set(doc(collection(db,LG)),{at:serverTimestamp(),by:ME.p.id,name:ME.p.name||"",role:rk(),act,target,detail,...t});
export async function changePw(pw){
  if(ME.auth||!ME.p)throw Error("e7");
  const sl=rid(),hp=await kdf(pw,sl),old=ME.k;
  await run((b,t)=>{b.update(doc(db,U,ME.p.id),{sl,...t});b.update(doc(db,SEC,ME.p.id),{hp,...t})});
  ME.k=hp;save();
}
