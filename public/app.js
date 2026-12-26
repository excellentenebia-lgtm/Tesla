const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const toast=msg=>{const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3500)};
const request=async(url,options={})=>{const res=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Something went wrong.");return data};
let authMode="login",signedInUser=null;
function showModal(id){$(id).classList.add("open");$(id).setAttribute("aria-hidden","false")}
function closeModals(){$$(".modal-backdrop").forEach(m=>{m.classList.remove("open");m.setAttribute("aria-hidden","true")})}
function setUser(user){signedInUser=user;$("#accountBtn").textContent=user?user.name.split(" ")[0]:"Sign in"}
function setAuthMode(mode){authMode=mode;const signup=mode==="signup";$("#authTitle").textContent=signup?"Create your account.":"Welcome back.";$("#nameField").classList.toggle("hidden",!signup);$("#nameField input").required=signup;$$("[data-mode]").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));$("#authSubmit").textContent=signup?"Create account ↗":"Sign in ↗";$("#authStatus").textContent=""}
$("#accountBtn").addEventListener("click",()=>{if(signedInUser){if(confirm("Sign out of your account?"))request("/api/auth/logout",{method:"POST"}).then(()=>{setUser(null);toast("You have signed out.")}).catch(e=>toast(e.message))}else{setAuthMode("login");showModal("#authModal")}});
$("#menuToggle").addEventListener("click",()=>{const isOpen=$("#nav").classList.toggle("open");$("#menuToggle").setAttribute("aria-expanded",String(isOpen));});
$("#nav").querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{$("#nav").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false");}));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModals();$("#nav").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false");}});
$$("[data-close]").forEach(b=>b.addEventListener("click",closeModals));
$$(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModals()}));
$$("[data-mode]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.mode)));
$("#authForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),payload=Object.fromEntries(f.entries());const status=$("#authStatus"),btn=$("#authSubmit");btn.disabled=true;status.textContent="Please wait…";try{const data=await request("/api/auth/"+(authMode==="signup"?"signup":"login"),{method:"POST",body:JSON.stringify(payload)});setUser(data.user);closeModals();e.currentTarget.reset();toast("Welcome, "+data.user.name.split(" ")[0]+".");}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
$$(".choose-plan").forEach(b=>b.addEventListener("click",()=>{if(!signedInUser){setAuthMode("login");showModal("#authModal");toast("Sign in or create an account to request a ride.");return}$("#ridePlan").value=b.dataset.plan;$("#rideStatus").textContent="";showModal("#rideModal")}));
$("#rideForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),payload=Object.fromEntries(f.entries()),status=$("#rideStatus");try{const data=await request("/api/rides",{method:"POST",body:JSON.stringify(payload)});status.textContent=data.message;e.currentTarget.reset();toast("Ride request received.");setTimeout(closeModals,1800)}catch(err){status.textContent=err.message;if(err.message.toLowerCase().includes("sign in")){closeModals();setAuthMode("login");showModal("#authModal")}}});
$("#contactForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),status=$("#contactStatus"),btn=e.currentTarget.querySelector("button");btn.disabled=true;status.textContent="Sending…";try{const data=await request("/api/contact",{method:"POST",body:JSON.stringify(Object.fromEntries(f.entries()))});status.textContent=data.message;e.currentTarget.reset()}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
(async()=>{try{const data=await request("/api/me");setUser(data.user)}catch{}})();


// Investment dashboard demo animations. All names and transactions are fictional.
(()=>{
 const feeds=[
  {id:"withdrawTypeOne",items:["@nova_drive withdrew $25,719 from savings","@alex_r withdrew $8,420 from demo wallet","@mila.works withdrew $12,600 from sample balance","@jordan_k withdrew $4,950 from demo wallet"]},
  {id:"withdrawTypeTwo",items:["@skylarx withdrew $3,280 from savings","@noah.v withdrew $19,450 from demo wallet","@aria_motion withdrew $6,715 from sample balance","@kai.electric withdrew $2,900 from demo wallet"]}
 ];
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 feeds.forEach((feed,index)=>{
  const node=document.getElementById(feed.id);if(!node)return;
  if(reduced){node.textContent=feed.items[0]+" · DEMO";return;}
  let item=0,pos=0,deleting=false;
  const tick=()=>{
   const value=feed.items[item]+" · DEMO";
   node.textContent=value.slice(0,pos);
   if(!deleting&&pos<value.length){pos++;setTimeout(tick,42+Math.random()*34);return;}
   if(!deleting){deleting=true;setTimeout(tick,2200);return;}
   if(pos>0){pos--;setTimeout(tick,18);return;}
   deleting=false;item=(item+1)%feed.items.length;setTimeout(tick,450+index*180);
  };
  setTimeout(tick,index*700);
 });
})();
