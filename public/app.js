const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const toast=msg=>{const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3500)};
const request=async(url,options={})=>{const res=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Something went wrong.");return data};
let authMode="login",signedInUser=null;
function showModal(id){$(id).classList.add("open");$(id).setAttribute("aria-hidden","false")}
function closeModals(){$$(".modal-backdrop").forEach(m=>{m.classList.remove("open");m.setAttribute("aria-hidden","true")})}
function setUser(user){signedInUser=user;$("#accountBtn").textContent=user?(user.role==="admin"?"Admin":user.name.split(" ")[0]):"Sign in";$("#dashboardBtn").hidden=!user;$("#dashboardBtn").textContent=user?.role==="admin"?"Admin dashboard":"My dashboard";}
function setAuthMode(mode){authMode=mode;const signup=mode==="signup";$("#authTitle").textContent=signup?"Create your account.":"Welcome back.";$("#nameField").classList.toggle("hidden",!signup);$("#nameField input").required=signup;$("#phoneField").classList.toggle("hidden",!signup);$("#phoneField input").required=signup;$("[data-mode]").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));$("#authSubmit").textContent=signup?"Create account ↗":"Sign in ↗";$("#authStatus").textContent=""}
$("#accountBtn").addEventListener("click",()=>{if(signedInUser){if(confirm("Sign out of your account?"))request("/api/auth/logout",{method:"POST"}).then(()=>{setUser(null);toast("You have signed out.")}).catch(e=>toast(e.message))}else{setAuthMode("login");showModal("#authModal")}});
$("#menuToggle").addEventListener("click",()=>{const isOpen=$("#nav").classList.toggle("open");$("#menuToggle").setAttribute("aria-expanded",String(isOpen));});
$("#nav").querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{$("#nav").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false");}));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModals();$("#nav").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false");}});
$$("[data-close]").forEach(b=>b.addEventListener("click",closeModals));
$$(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModals()}));
$("[data-mode]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.mode)));
document.querySelectorAll("[data-password-toggle]").forEach(button=>button.addEventListener("click",()=>{const input=button.parentElement.querySelector("input");const show=input.type==="password";input.type=show?"text":"password";button.textContent=show?"Hide":"Show";button.setAttribute("aria-label",show?"Hide password":"Show password");button.setAttribute("aria-pressed",String(show));}));
$("#authForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),payload=Object.fromEntries(f.entries());const status=$("#authStatus"),btn=$("#authSubmit");btn.disabled=true;status.textContent="Please wait…";try{const data=await request("/api/auth/"+(authMode==="signup"?"signup":"login"),{method:"POST",body:JSON.stringify(payload)});setUser(data.user);closeModals();e.currentTarget.reset();toast("Welcome, "+data.user.name.split(" ")[0]+".");}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
$$(".choose-plan").forEach(b=>b.addEventListener("click",()=>{if(!signedInUser){setAuthMode("login");showModal("#authModal");toast("Sign in or create an account to request a ride.");return}$("#ridePlan").value=b.dataset.plan;$("#rideStatus").textContent="";showModal("#rideModal")}));
$("#rideForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),payload=Object.fromEntries(f.entries()),status=$("#rideStatus");try{const data=await request("/api/rides",{method:"POST",body:JSON.stringify(payload)});status.textContent=data.message;e.currentTarget.reset();toast("Ride request received.");setTimeout(closeModals,1800)}catch(err){status.textContent=err.message;if(err.message.toLowerCase().includes("sign in")){closeModals();setAuthMode("login");showModal("#authModal")}}});
$("#investorForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,status=$("#investorStatus"),btn=form.querySelector('button[type="submit"]');btn.disabled=true;status.textContent="Submitting your request…";try{const data=await request("/api/investor-requests",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form).entries()))});status.textContent=data.message;form.reset();toast("Investor interest request received.");}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
$("#contactForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),status=$("#contactStatus"),btn=e.currentTarget.querySelector("button");btn.disabled=true;status.textContent="Sending…";try{const data=await request("/api/contact",{method:"POST",body:JSON.stringify(Object.fromEntries(f.entries()))});status.textContent=data.message;e.currentTarget.reset()}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
(async()=>{try{const data=await request("/api/me");setUser(data.user);if(data.user?.role==="admin")loadAdminDashboard()}catch{}})();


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


// Savings-goal calculator: straight-line savings only, with no assumed return.
(()=>{
 const form=document.getElementById("goalForm");
 const output=document.getElementById("goalResult");
 if(!form||!output)return;
 const money=value=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(value);
 const calculate=()=>{
  const target=Number(document.getElementById("goalTarget").value);
  const saved=Number(document.getElementById("goalSaved").value);
  const months=Number(document.getElementById("goalMonths").value);
  if(!Number.isFinite(target)||!Number.isFinite(saved)||!Number.isInteger(months)||target<=0||saved<0||months<1||target>100000000||saved>100000000){
   output.innerHTML="<span>CHECK YOUR INPUTS</span><strong>—</strong><small>Enter valid positive amounts and a whole number of months.</small>";return;
  }
  const monthly=Math.max(0,target-saved)/months;
  output.innerHTML="<span>YOUR MONTHLY SAVINGS TARGET</span><strong>"+money(monthly)+"</strong><small>"+(saved>=target?"Your entered savings already meet the target.":"Based on the remaining goal over "+months+" months · no interest or investment return assumed.")+"</small>";
 };
 form.addEventListener("submit",event=>{event.preventDefault();calculate()});
 ["goalTarget","goalSaved","goalMonths"].forEach(id=>document.getElementById(id).addEventListener("input",calculate));
 calculate();
})();

/* Vehicle configurator */
const configVehicle=$("#configVehicle"),configColor=$("#configColor"),configSummary=$("#configSummary"),configCar=$("#configCar");
function updateBuild(){const color=configColor.value;configCar.style.background="linear-gradient(160deg,#fff 0%,"+color+" 32%,#292d34 78%,#08090b 100%)";configSummary.textContent=configVehicle.value+" · "+configColor.options[configColor.selectedIndex].text+" · "+$("#configWheels").value+" · "+$("#configInterior").value;$("#orderVehicle").value=configVehicle.value;$("#orderConfigNote").textContent=configSummary.textContent}
[configVehicle,configColor,$("#configWheels"),$("#configInterior")].forEach(el=>el.addEventListener("change",updateBuild));updateBuild();
$("#orderConfigured").addEventListener("click",()=>{if(!signedInUser){setAuthMode("login");showModal("#authModal");toast("Sign in to submit a vehicle enquiry.");return}$("#orderVehicle").value=configVehicle.value;$("#orderConfigNote").textContent=configSummary.textContent;document.getElementById("vehicleOrderForm").scrollIntoView({behavior:"smooth",block:"center"})});
$$("[data-compare-order]").forEach(btn=>btn.addEventListener("click",()=>{configVehicle.value=btn.dataset.compareOrder;updateBuild();$("#configurator").scrollIntoView({behavior:"smooth"})}));
/* Planning calculators */
function financeCalc(){const price=Number($("#financePrice").value),deposit=Number($("#financeDeposit").value),rate=Number($("#financeRate").value),months=Number($("#financeTerm").value);if(price<=0||deposit<0||deposit>=price||rate<0||rate>50||months<1||months>120){$("#financeResult").textContent="Check the price, deposit, rate and term.";return}const principal=price-deposit,r=rate/1200,payment=r===0?principal/months:principal*r/(1-Math.pow(1+r,-months));$("#financeResult").textContent="Estimated monthly payment: "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(payment)+" · excludes fees and taxes."}
["financePrice","financeDeposit","financeRate","financeTerm"].forEach(id=>$("#"+id).addEventListener("input",financeCalc));financeCalc();
function tradeCalc(){const value=Number($("#tradeValue").value),age=Number($("#tradeAge").value),factor=Number($("#tradeCondition").value);if(value<0||age<0||age>60){$("#tradeResult").textContent="Enter valid values.";return}const estimate=value*Math.pow(.91,age)*factor;$("#tradeResult").textContent="Indicative planning range: "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(estimate*.85)+" – "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(estimate*1.05)+" · not a valuation."}
["tradeValue","tradeAge","tradeCondition"].forEach(id=>$("#"+id).addEventListener("input",tradeCalc));tradeCalc();
/* Customer requests */
async function bindCustomerForm(id,endpoint,statusId){const form=$("#"+id);if(!form)return;form.addEventListener("submit",async e=>{e.preventDefault();if(!signedInUser){setAuthMode("login");showModal("#authModal");toast("Please sign in first.");return}const btn=form.querySelector("button[type=submit],button:not([type])");if(btn)btn.disabled=true;try{const data=await request(endpoint,{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form).entries()))});$("#"+statusId).textContent=data.message;form.reset();toast("Request submitted.");}catch(err){$("#"+statusId).textContent=err.message}finally{if(btn)btn.disabled=false}})}
bindCustomerForm("testDriveForm","/api/test-drives","testDriveStatus");
bindCustomerForm("serviceForm","/api/service","serviceStatus");
bindCustomerForm("vehicleOrderForm","/api/orders","orderStatus");
/* Wishlists, account dashboard and referral code */
$$("[data-wishlist]").forEach(btn=>btn.addEventListener("click",async()=>{if(!signedInUser){setAuthMode("login");showModal("#authModal");toast("Sign in to save vehicles.");return}try{await request("/api/wishlist",{method:"POST",body:JSON.stringify({vehicle:btn.dataset.wishlist})});btn.textContent="♥ Saved";toast(btn.dataset.wishlist+" saved to your wishlist.");}catch(e){toast(e.message)}}));
async function loadCustomerDashboard(){const node=$("#customerDashboard");node.textContent="Loading…";try{const d=await request("/api/dashboard");const group=(title,items,render)=>'<div class="dash-section"><h3>'+title+'</h3>'+(items.length?items.map(render).join(""):"<p>No records yet.</p>")+"</div>";node.innerHTML='<div class="dash-stats"><div class="dash-stat"><strong>'+d.orders.length+'</strong>Vehicle enquiries</div><div class="dash-stat"><strong>'+d.rides.length+'</strong>Ride requests</div><div class="dash-stat"><strong>'+d.service.length+'</strong>Service requests</div></div><div class="dash-section"><h3>Your referral code</h3><p><b>'+d.referralCode+'</b> <button class="ghost small" id="copyReferral">Copy code</button></p><small>Referral rewards are not active until terms are published.</small></div>'+group("Vehicle enquiries",d.orders,x=>'<div class="dash-row"><span>'+x.vehicle+'<small> · '+x.status+'</small></span><small>'+x.createdAt+'</small></div>')+group("Ride requests",d.rides,x=>'<div class="dash-row"><span>'+x.vehicle+' · '+x.plan+'</span><small>'+x.date+' · '+x.status+'</small></div>')+group("Test drives",d.testDrives,x=>'<div class="dash-row"><span>'+x.vehicle+'</span><small>'+x.date+' · '+x.status+'</small></div>')+group("Service requests",d.service,x=>'<div class="dash-row"><span>'+x.vehicle+' · '+x.serviceType+'</span><small>'+x.date+' · '+x.status+'</small></div>')+'<div class="dash-section"><h3>Notification centre</h3>'+(d.notifications.length?d.notifications.map(n=>'<div class="dash-row"><span>'+n.title+'<small> · '+n.body+'</small></span><button class="ghost small" data-read-notification="'+n.id+'" '+(n.isRead?'disabled':'')+'>'+(n.isRead?'Read':'Mark read')+'</button></div>').join(""):"<p>No notifications yet.</p>")+'</div>'+'<div class="dash-section"><h3>Wishlist</h3><p>'+(d.wishlist.join(", ")||"No saved vehicles yet.")+'</p></div>';node.querySelectorAll("[data-read-notification]").forEach(btn=>btn.addEventListener("click",async()=>{try{await request("/api/notifications/read",{method:"POST",body:JSON.stringify({id:Number(btn.dataset.readNotification)})});btn.textContent="Read";btn.disabled=true}catch(err){toast(err.message)}}));const copy=$("#copyReferral");if(copy)copy.addEventListener("click",()=>{navigator.clipboard?.writeText(d.referralCode);toast("Referral code copied.")})}catch(e){node.textContent=e.message}}
$("#dashboardBtn").addEventListener("click",()=>{if(signedInUser?.role==="admin"){showModal("#adminDashboardModal");loadAdminDashboard()}else{showModal("#dashboardModal");loadCustomerDashboard()}});
$("#openDashboardReferral").addEventListener("click",()=>{if(!signedInUser){setAuthMode("login");showModal("#authModal");return}showModal("#dashboardModal");loadCustomerDashboard()});
/* Separate restricted admin sign-in */
$("#openAdminLogin").addEventListener("click",()=>{closeModals();showModal("#adminModal")});
$("#adminForm").addEventListener("submit",async e=>{e.preventDefault();const btn=$("#adminSubmit"),status=$("#adminStatus");btn.disabled=true;status.textContent="Checking credentials…";try{const data=await request("/api/admin/login",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget).entries()))});setUser(data.user);closeModals();showModal("#adminDashboardModal");await loadAdminDashboard();toast("Admin access granted.")}catch(err){status.textContent=err.message}finally{btn.disabled=false}});
const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
async function loadAdminDashboard(){const node=$("#adminDashboard");if(!node)return;node.textContent="Loading admin records…";try{const [d,settings]=await Promise.all([request("/api/admin/overview"),request("/api/admin/settings")]);const stats=Object.entries(d.stats).map(([k,v])=>'<div class="dash-stat"><strong>'+v+'</strong>'+k+'</div>').join("");const section=(title,key,type)=>'<div class="dash-section"><h3>'+title+'</h3>'+(d[key].length?d[key].map(x=>{const heading=x.vehicle||x.subject||x.name||"Record";const detail=type==="investors"?[x.email,x.interest,x.phone,x.message].filter(Boolean).join(" · "):(x.status||"new");return '<div class="dash-row"><span>#'+x.id+' · '+escapeHTML(heading)+'<small> · '+escapeHTML(detail)+'</small></span><span><select data-admin-type="'+type+'" data-admin-id="'+x.id+'"><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></span></div>'}).join(""):"<p>No records.</p>")+"</div>";node.innerHTML='<div class="dash-section admin-contact-settings"><h3>Admin contact email</h3><p>New website enquiries and booking notifications will be sent to this address.</p><form id="adminContactEmailForm"><label>Notification email<input type="email" name="contactEmail" required maxlength="254" value="'+escapeHTML(settings.contactEmail)+'"></label><button class="btn red" type="submit">Save contact email</button><span id="adminEmailStatus" role="status"></span></form></div><div class="dash-stats">'+stats+'</div>'+section("Vehicle orders","orders","orders")+section("Ride requests","rides","rides")+section("Test-drive requests","testDrives","testDrives")+section("Service requests","service","service")+section("Investor interest requests","investors","investors")+'<div class="dash-section"><h3>Contact messages</h3>'+d.messages.map(x=>'<div class="dash-row"><span>'+escapeHTML(x.name)+' · '+escapeHTML(x.subject)+'<small> '+escapeHTML(x.email)+' · '+escapeHTML(x.message)+'</small></span><small>'+escapeHTML(x.createdAt)+'</small></div>').join("")+'</div>';const emailForm=$("#adminContactEmailForm");emailForm.addEventListener("submit",async event=>{event.preventDefault();const status=$("#adminEmailStatus"),button=emailForm.querySelector("button");button.disabled=true;status.textContent="Saving…";try{const saved=await request("/api/admin/settings",{method:"PUT",body:JSON.stringify({contactEmail:new FormData(emailForm).get("contactEmail")})});emailForm.elements.contactEmail.value=saved.contactEmail;status.textContent="Saved. Future notifications will use this address.";toast("Admin contact email updated.");}catch(error){status.textContent=error.message;}finally{button.disabled=false;}});node.querySelectorAll("[data-admin-type]").forEach(sel=>{const item=d[sel.dataset.adminType].find(x=>String(x.id)===sel.dataset.adminId);if(item)sel.value=item.status;sel.addEventListener("change",async()=>{try{await request("/api/admin/requests/"+sel.dataset.adminType+"/"+sel.dataset.adminId,{method:"PATCH",body:JSON.stringify({status:sel.value})});toast("Request status updated.")}catch(err){toast(err.message)}})})}catch(e){node.textContent=e.message}}
/* Theme preference */
$("#themeToggle").addEventListener("click",()=>{document.body.classList.toggle("light-theme");localStorage.setItem("tesla-theme",document.body.classList.contains("light-theme")?"light":"dark")});
if(localStorage.getItem("tesla-theme")==="light")document.body.classList.add("light-theme");

/* Lightweight interface language selector (navigation and key calls-to-action). */
const languageCopy={
 en:{vehicles:"Vehicles",configure:"Configure",ownership:"Ownership",charging:"Charging",support:"Support",contact:"Contact",drive:"Explore vehicles",test:"Request a test drive"},
 fr:{vehicles:"Véhicules",configure:"Configurer",ownership:"Propriété",charging:"Recharge",support:"Assistance",contact:"Contact",drive:"Découvrir les véhicules",test:"Demander un essai"},
 es:{vehicles:"Vehículos",configure:"Configurar",ownership:"Propiedad",charging:"Carga",support:"Ayuda",contact:"Contacto",drive:"Explorar vehículos",test:"Solicitar prueba"}
};
$("#languageSelect").addEventListener("change",e=>{const lang=e.target.value,dict=languageCopy[lang];document.documentElement.lang=lang;const links=$("#nav").querySelectorAll("a");const labels=[dict.vehicles,dict.configure,dict.ownership,dict.charging,dict.contact];links.forEach((a,i)=>{if(labels[i])a.textContent=labels[i]});document.querySelector(".hero .btn.red").textContent=dict.drive+" ↗";});
