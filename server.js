require("dotenv").config();
const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");

const app = express();
if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) throw new Error("SESSION_SECRET must be set in production.");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
const dataDir = process.env.SESSION_DIR || path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(process.env.DB_PATH || path.join(dataDir, "edix.db"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 phone TEXT NOT NULL DEFAULT '',
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS contact_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL,
 message TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ride_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL, plan TEXT NOT NULL, vehicle TEXT NOT NULL,
 start_date TEXT NOT NULL, notes TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS vehicle_orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, vehicle TEXT NOT NULL,
 configuration TEXT NOT NULL DEFAULT '{}', contact_phone TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'received',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS test_drive_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, vehicle TEXT NOT NULL,
 preferred_date TEXT NOT NULL, location TEXT NOT NULL, phone TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS service_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, vehicle TEXT NOT NULL,
 service_type TEXT NOT NULL, preferred_date TEXT NOT NULL, location TEXT NOT NULL,
 notes TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS wishlists (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, vehicle TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,vehicle),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS investor_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '', interest TEXT NOT NULL, message TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notifications (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL,
 body TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS site_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL);
`);
const messageColumns=db.prepare("PRAGMA table_info(contact_messages)").all().map(column=>column.name);
if(!messageColumns.includes("phone"))db.exec("ALTER TABLE contact_messages ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
const userColumns=db.prepare("PRAGMA table_info(users)").all().map(column=>column.name);
if(!userColumns.includes("phone"))db.exec("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
const initialContactEmail=process.env.ADMIN_CONTACT_EMAIL||"teslacompany@gmail.com";
db.prepare("INSERT OR IGNORE INTO site_settings(setting_key,setting_value) VALUES('admin_contact_email',?)").run(initialContactEmail);
function getAdminContactEmail(){return db.prepare("SELECT setting_value FROM site_settings WHERE setting_key='admin_contact_email'").get()?.setting_value||initialContactEmail;}
app.disable("x-powered-by");
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"20kb"}));
app.use(express.urlencoded({extended:false,limit:"20kb"}));
app.use(session({
 secret:process.env.SESSION_SECRET || "development-only-change-this-secret",
 resave:false, saveUninitialized:false,
 store:new SQLiteStore({db:"sessions.sqlite",dir:process.env.SESSION_DIR || path.join(__dirname,"data")}),
 cookie:{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:7*24*60*60*1000}
}));
const authLimiter=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:true,legacyHeaders:false});
const contactLimiter=rateLimit({windowMs:60*60*1000,limit:8,standardHeaders:true,legacyHeaders:false});
const investorLimiter=rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:true,legacyHeaders:false});
const mailTransporter=process.env.SMTP_HOST&&process.env.SMTP_USER&&process.env.SMTP_PASS?nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:String(process.env.SMTP_SECURE||"false")==="true",auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}}):null;
async function notifyAdmin(subject,text){if(!mailTransporter)return false;try{await mailTransporter.sendMail({from:process.env.MAIL_FROM||process.env.SMTP_USER,to:getAdminContactEmail(),subject,text});return true;}catch(error){console.error("Admin email notification failed:",error.message);return false;}}
function requestResponse(res,message,requestId,emailSent){return res.status(201).json({message:message+(emailSent?" Admin email notification sent.":" Your request is saved; email notification is not configured or could not be sent."),requestId,emailSent});}
const emailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const clean=v=>String(v||"").trim();
const currentUser=req=>req.session.admin ? {name:req.session.admin.username,role:"admin"} : req.session.user ? {id:req.session.user.id,name:req.session.user.name,email:req.session.user.email,phone:req.session.user.phone||"",role:"customer"}:null;
function requireAdmin(req,res,next){if(!req.session.admin)return res.status(401).json({error:"Admin sign-in required."});next();}
function requireCustomer(req,res,next){if(!req.session.user||req.session.admin)return res.status(401).json({error:"Please sign in with a customer account."});next();}

function requireAuth(req,res,next){if(!req.session.user)return res.status(401).json({error:"Please sign in to continue."});next();}
app.get("/api/health",(req,res)=>res.json({ok:true,service:"Edix Limited API"}));
app.get("/api/me",(req,res)=>res.json({user:currentUser(req)}));
app.post("/api/admin/login",authLimiter,(req,res)=>{
 const username=clean(req.body.username),password=String(req.body.password||"");
 const expectedUser=process.env.ADMIN_USERNAME,expectedPassword=process.env.ADMIN_PASSWORD;
 if(!expectedUser||!expectedPassword)return res.status(503).json({error:"Admin access has not been configured by the site operator."});
 const userOk=username===expectedUser,passwordOk=password===expectedPassword;
 if(!userOk||!passwordOk)return res.status(401).json({error:"Username or password is incorrect."});
 req.session.regenerate(err=>{if(err)return res.status(500).json({error:"Could not start admin session."});req.session.admin={username:expectedUser};res.json({user:currentUser(req)});});
});
app.get("/api/admin/settings",requireAdmin,(req,res)=>res.json({contactEmail:getAdminContactEmail()}));
app.put("/api/admin/settings",requireAdmin,(req,res)=>{
 const email=clean(req.body.contactEmail).toLowerCase();
 if(!emailOk(email)||email.length>254)return res.status(400).json({error:"Enter a valid contact email address."});
 db.prepare("INSERT INTO site_settings(setting_key,setting_value) VALUES('admin_contact_email',?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value").run(email);
 res.json({ok:true,contactEmail:email});
});
app.get("/api/admin/overview",requireAdmin,(req,res)=>{
 const count=table=>db.prepare("SELECT COUNT(*) AS count FROM "+table).get().count;
 const recent=(table,columns)=>db.prepare("SELECT "+columns+" FROM "+table+" ORDER BY id DESC LIMIT 20").all();
 res.json({stats:{customers:count("users"),messages:count("contact_messages"),rides:count("ride_requests"),orders:count("vehicle_orders"),testDrives:count("test_drive_requests"),service:count("service_requests"),investorRequests:count("investor_requests")},investors:recent("investor_requests","id,name,email,phone,interest,message,status,created_at AS createdAt"),messages:recent("contact_messages","id,name,email,subject,message,created_at AS createdAt"),rides:recent("ride_requests","id,user_id,plan,vehicle,start_date AS date,status,created_at AS createdAt"),orders:recent("vehicle_orders","id,user_id,vehicle,configuration,contact_phone AS phone,status,created_at AS createdAt"),testDrives:recent("test_drive_requests","id,user_id,vehicle,preferred_date AS date,location,phone,status,created_at AS createdAt"),service:recent("service_requests","id,user_id,vehicle,service_type AS serviceType,preferred_date AS date,location,status,created_at AS createdAt")});
});
app.patch("/api/admin/requests/:type/:id",requireAdmin,(req,res)=>{
 const tables={rides:"ride_requests",orders:"vehicle_orders",testDrives:"test_drive_requests",service:"service_requests",investors:"investor_requests"};
 const table=tables[req.params.type],status=clean(req.body.status),id=Number(req.params.id);
 if(!table||!Number.isInteger(id)||id<1||!["pending","confirmed","in_progress","completed","cancelled"].includes(status))return res.status(400).json({error:"Invalid request update."});
 const record=table==="investor_requests"?{user_id:null}:db.prepare("SELECT user_id FROM "+table+" WHERE id=?").get(id);
 if(!record)return res.status(404).json({error:"Request not found."});
 db.prepare("UPDATE "+table+" SET status=? WHERE id=?").run(status,id);
 if(record.user_id)db.prepare("INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)").run(record.user_id,"Request status updated","Your "+req.params.type+" request #"+id+" is now "+status.replace("_"," ")+".");
 res.json({ok:true});
});
app.post("/api/auth/signup",authLimiter,async(req,res)=>{
 const name=clean(req.body.name),email=clean(req.body.email).toLowerCase(),phone=clean(req.body.phone),password=String(req.body.password||"");
 if(name.length<2||name.length>80||!emailOk(email)||phone.length<6||phone.length>30||password.length<10||password.length>72)return res.status(400).json({error:"Enter a valid name, email and phone number. Password must be 10–72 characters."});
 try{
  const hash=await bcrypt.hash(password,12);
  const result=db.prepare("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)").run(name,email,phone,hash);
  req.session.user={id:Number(result.lastInsertRowid),name,email,phone};
  res.status(201).json({user:currentUser(req)});
 }catch(e){if(String(e.code).includes("SQLITE_CONSTRAINT"))return res.status(409).json({error:"An account with this email already exists."});console.error(e);res.status(500).json({error:"Could not create your account."});}
});
app.post("/api/auth/login",authLimiter,async(req,res)=>{
 const email=clean(req.body.email).toLowerCase(),password=String(req.body.password||"");
 const user=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if(!user||!(await bcrypt.compare(password,user.password_hash)))return res.status(401).json({error:"Email or password is incorrect."});
 req.session.regenerate(err=>{if(err)return res.status(500).json({error:"Could not start your session."});req.session.user={id:user.id,name:user.name,email:user.email,phone:user.phone||""};res.json({user:currentUser(req)});});
});
app.post("/api/auth/logout",(req,res)=>req.session.destroy(()=>{res.clearCookie("connect.sid");res.json({ok:true});}));
app.post("/api/contact",contactLimiter,(req,res)=>{
 const name=clean(req.body.name),phone=clean(req.body.phone),subject=clean(req.body.subject),message=clean(req.body.message);
 if(name.length<2||name.length>80||phone.length<6||phone.length>30||subject.length<3||subject.length>120||message.length<10||message.length>3000)return res.status(400).json({error:"Please complete all fields with valid details."});
 const result=db.prepare("INSERT INTO contact_messages(name,email,subject,message,phone) VALUES(?,?,?,?,?)").run(name,"",subject,message,phone);
 requestResponse(res,"Your message has been received.",Number(result.lastInsertRowid));
});
app.post("/api/investor-requests",investorLimiter,async(req,res)=>{
 const name=clean(req.body.name),email=clean(req.body.email).toLowerCase(),phone=clean(req.body.phone),interest=clean(req.body.interest),message=clean(req.body.message);
 if(name.length<2||name.length>80||!emailOk(email)||phone.length>30||!["Shareholder information","Business or strategic partnership","Institutional or professional enquiry","General investor interest"].includes(interest)||message.length<10||message.length>2000)return res.status(400).json({error:"Please complete the investor interest form with valid details."});
 const result=db.prepare("INSERT INTO investor_requests(name,email,phone,interest,message) VALUES(?,?,?,?,?)").run(name,email,phone,interest,message);
 const emailSent=await notifyAdmin("New investor interest request #"+Number(result.lastInsertRowid),"Name: "+name+"\nEmail: "+email+"\nPhone: "+(phone||"Not provided")+"\nInterest: "+interest+"\n\nMessage:\n"+message);
 requestResponse(res,"Your investor interest request has been submitted. This is not an investment offer or confirmation.",Number(result.lastInsertRowid),emailSent);
});
app.post("/api/orders",requireCustomer,async(req,res)=>{
 const vehicle=clean(req.body.vehicle),phone=clean(req.body.phone),configuration=JSON.stringify(req.body.configuration||{});
 if(!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle)||phone.length<6||phone.length>30||configuration.length>3000)return res.status(400).json({error:"Check your vehicle order details."});
 const result=db.prepare("INSERT INTO vehicle_orders(user_id,vehicle,configuration,contact_phone) VALUES(?,?,?,?)").run(req.session.user.id,vehicle,configuration,phone);
 db.prepare("INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)").run(req.session.user.id,"Vehicle enquiry received","Your "+vehicle+" enquiry has been received. The team will confirm details.");
 const emailSent=await notifyAdmin("New vehicle order enquiry #"+Number(result.lastInsertRowid),"Customer: "+req.session.user.name+" ("+req.session.user.email+")\nVehicle: "+vehicle+"\nPhone: "+phone+"\nConfiguration: "+configuration);
 requestResponse(res,"Your vehicle enquiry has been received. Pricing, availability and terms must be confirmed.",Number(result.lastInsertRowid),emailSent);
});
app.post("/api/test-drives",requireCustomer,async(req,res)=>{
 const vehicle=clean(req.body.vehicle),date=clean(req.body.date),location=clean(req.body.location),phone=clean(req.body.phone);
 if(!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||location.length<2||location.length>120||phone.length<6||phone.length>30)return res.status(400).json({error:"Complete all test-drive details."});
 const result=db.prepare("INSERT INTO test_drive_requests(user_id,vehicle,preferred_date,location,phone) VALUES(?,?,?,?,?)").run(req.session.user.id,vehicle,date,location,phone);
 db.prepare("INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)").run(req.session.user.id,"Test-drive request received","Your preferred test-drive date is "+date+". This is not confirmed until the team contacts you.");
 const emailSent=await notifyAdmin("New test-drive request #"+Number(result.lastInsertRowid),"Customer: "+req.session.user.name+" ("+req.session.user.email+")\nVehicle: "+vehicle+"\nDate: "+date+"\nLocation: "+location+"\nPhone: "+phone);
 requestResponse(res,"Test-drive request received. It is not confirmed until the team contacts you.",Number(result.lastInsertRowid),emailSent);
});
app.post("/api/service",requireCustomer,async(req,res)=>{
 const vehicle=clean(req.body.vehicle),type=clean(req.body.serviceType),date=clean(req.body.date),location=clean(req.body.location),notes=clean(req.body.notes);
 if(!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle)||!["Maintenance","Repair","Inspection","Other"].includes(type)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||location.length<2||location.length>120||notes.length>1000)return res.status(400).json({error:"Complete all service request details."});
 const result=db.prepare("INSERT INTO service_requests(user_id,vehicle,service_type,preferred_date,location,notes) VALUES(?,?,?,?,?,?)").run(req.session.user.id,vehicle,type,date,location,notes);
 db.prepare("INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)").run(req.session.user.id,"Service request received","Your "+type.toLowerCase()+" request has been received.");
 const emailSent=await notifyAdmin("New service request #"+Number(result.lastInsertRowid),"Customer: "+req.session.user.name+" ("+req.session.user.email+")\nVehicle: "+vehicle+"\nService: "+type+"\nDate: "+date+"\nLocation: "+location+"\nNotes: "+notes);
 requestResponse(res,"Service request received. Appointment availability will be confirmed by the team.",Number(result.lastInsertRowid),emailSent);
});
app.get("/api/dashboard",requireCustomer,(req,res)=>{
 const id=req.session.user.id;
 const rides=db.prepare("SELECT id,plan,vehicle,start_date AS date,status,created_at AS createdAt FROM ride_requests WHERE user_id=? ORDER BY id DESC").all(id);
 const orders=db.prepare("SELECT id,vehicle,configuration,status,created_at AS createdAt FROM vehicle_orders WHERE user_id=? ORDER BY id DESC").all(id);
 const testDrives=db.prepare("SELECT id,vehicle,preferred_date AS date,location,status FROM test_drive_requests WHERE user_id=? ORDER BY id DESC").all(id);
 const service=db.prepare("SELECT id,vehicle,service_type AS serviceType,preferred_date AS date,location,status FROM service_requests WHERE user_id=? ORDER BY id DESC").all(id);
 const wishlist=db.prepare("SELECT vehicle FROM wishlists WHERE user_id=? ORDER BY id DESC").all(id).map(x=>x.vehicle);
 const notifications=db.prepare("SELECT id,title,body,is_read AS isRead,created_at AS createdAt FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 30").all(id);
 res.json({rides,orders,testDrives,service,wishlist,notifications,referralCode:"EXSK-"+String(id).padStart(6,"0")});
});
app.post("/api/notifications/read",requireCustomer,(req,res)=>{
 const id=Number(req.body.id);
 if(!Number.isInteger(id)||id<1)return res.status(400).json({error:"Invalid notification."});
 db.prepare("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?").run(id,req.session.user.id);
 res.json({ok:true});
});
app.post("/api/wishlist",requireCustomer,(req,res)=>{
 const vehicle=clean(req.body.vehicle);
 if(!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle))return res.status(400).json({error:"Choose a valid vehicle."});
 db.prepare("INSERT OR IGNORE INTO wishlists(user_id,vehicle) VALUES(?,?)").run(req.session.user.id,vehicle);
 res.json({ok:true});
});
app.delete("/api/wishlist/:vehicle",requireCustomer,(req,res)=>{
 const vehicle=clean(req.params.vehicle);
 db.prepare("DELETE FROM wishlists WHERE user_id=? AND vehicle=?").run(req.session.user.id,vehicle);
 res.json({ok:true});
});
app.post("/api/rides",requireAuth,async(req,res)=>{
 const plan=clean(req.body.plan),vehicle=clean(req.body.vehicle),start=clean(req.body.startDate),notes=clean(req.body.notes);
 if(!["Essential","Performance","Signature"].includes(plan)||!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||notes.length>500)return res.status(400).json({error:"Please check your subscription details."});
 const result=db.prepare("INSERT INTO ride_requests(user_id,plan,vehicle,start_date,notes) VALUES(?,?,?,?,?)").run(req.session.user.id,plan,vehicle,start,notes);
 const emailSent=await notifyAdmin("New monthly ride request #"+Number(result.lastInsertRowid),"Customer: "+req.session.user.name+" ("+req.session.user.email+")\nPlan: "+plan+"\nVehicle: "+vehicle+"\nStart date: "+start+"\nNotes: "+notes);
 requestResponse(res,"Your monthly ride request has been submitted. Our team will contact you to confirm availability.",Number(result.lastInsertRowid),emailSent);
});
app.get("/api/rides",requireAuth,(req,res)=>{
 const rows=db.prepare("SELECT id,plan,vehicle,start_date AS startDate,status,created_at AS createdAt FROM ride_requests WHERE user_id=? ORDER BY id DESC").all(req.session.user.id);
 res.json({requests:rows});
});
app.use(express.static(path.join(__dirname,"public")));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log("Edix Limited running on port "+PORT));
