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

const app = express();
if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) throw new Error("SESSION_SECRET must be set in production.");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
const dataDir = process.env.SESSION_DIR || path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(process.env.DB_PATH || path.join(dataDir, "tesla.db"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS contact_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL,
 message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ride_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL, plan TEXT NOT NULL, vehicle TEXT NOT NULL,
 start_date TEXT NOT NULL, notes TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
`);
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
const emailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const clean=v=>String(v||"").trim();
const currentUser=req=>req.session.user ? {id:req.session.user.id,name:req.session.user.name,email:req.session.user.email}:null;
function requireAuth(req,res,next){if(!req.session.user)return res.status(401).json({error:"Please sign in to continue."});next();}
app.get("/api/health",(req,res)=>res.json({ok:true,service:"Tesla Experience API"}));
app.get("/api/me",(req,res)=>res.json({user:currentUser(req)}));
app.post("/api/auth/signup",authLimiter,async(req,res)=>{
 const name=clean(req.body.name),email=clean(req.body.email).toLowerCase(),password=String(req.body.password||"");
 if(name.length<2||name.length>80||!emailOk(email)||password.length<10||password.length>72)return res.status(400).json({error:"Enter a valid name and email. Password must be 10–72 characters."});
 try{
  const hash=await bcrypt.hash(password,12);
  const result=db.prepare("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)").run(name,email,hash);
  req.session.user={id:Number(result.lastInsertRowid),name,email};
  res.status(201).json({user:currentUser(req)});
 }catch(e){if(String(e.code).includes("SQLITE_CONSTRAINT"))return res.status(409).json({error:"An account with this email already exists."});console.error(e);res.status(500).json({error:"Could not create your account."});}
});
app.post("/api/auth/login",authLimiter,async(req,res)=>{
 const email=clean(req.body.email).toLowerCase(),password=String(req.body.password||"");
 const user=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if(!user||!(await bcrypt.compare(password,user.password_hash)))return res.status(401).json({error:"Email or password is incorrect."});
 req.session.regenerate(err=>{if(err)return res.status(500).json({error:"Could not start your session."});req.session.user={id:user.id,name:user.name,email:user.email};res.json({user:currentUser(req)});});
});
app.post("/api/auth/logout",(req,res)=>req.session.destroy(()=>{res.clearCookie("connect.sid");res.json({ok:true});}));
app.post("/api/contact",contactLimiter,(req,res)=>{
 const name=clean(req.body.name),email=clean(req.body.email),subject=clean(req.body.subject),message=clean(req.body.message);
 if(name.length<2||name.length>80||!emailOk(email)||subject.length<3||subject.length>120||message.length<10||message.length>3000)return res.status(400).json({error:"Please complete all fields with valid details."});
 db.prepare("INSERT INTO contact_messages(name,email,subject,message) VALUES(?,?,?,?)").run(name,email,subject,message);
 res.status(201).json({message:"Your message has been received. Our team will be in touch."});
});
app.post("/api/rides",requireAuth,(req,res)=>{
 const plan=clean(req.body.plan),vehicle=clean(req.body.vehicle),start=clean(req.body.startDate),notes=clean(req.body.notes);
 if(!["Essential","Performance","Signature"].includes(plan)||!["Model 3","Model Y","Model S","Model X","Cybertruck"].includes(vehicle)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||notes.length>500)return res.status(400).json({error:"Please check your subscription details."});
 const result=db.prepare("INSERT INTO ride_requests(user_id,plan,vehicle,start_date,notes) VALUES(?,?,?,?,?)").run(req.session.user.id,plan,vehicle,start,notes);
 res.status(201).json({message:"Your monthly ride request has been submitted. Our team will contact you to confirm availability.",requestId:Number(result.lastInsertRowid)});
});
app.get("/api/rides",requireAuth,(req,res)=>{
 const rows=db.prepare("SELECT id,plan,vehicle,start_date AS startDate,status,created_at AS createdAt FROM ride_requests WHERE user_id=? ORDER BY id DESC").all(req.session.user.id);
 res.json({requests:rows});
});
app.use(express.static(path.join(__dirname,"public")));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log("Tesla Experience running on port "+PORT));
