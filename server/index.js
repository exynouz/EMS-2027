import 'dotenv/config';
import express from 'express';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pool} from './db.js';
import {ensureActivityTable,logActivity} from './activity.js';
import {ensureRevisionTables,revisionRoutes} from './revisions.js';
import {ensureNotificationTable,notifyNewRfe,notifyPceComplete} from './notifications.js';
import {ensureMonitoringTables,registerMonitoring,monitoringRoutes} from './monitoring.js';
import {parseReferenceBody,readReferenceBody,saveReferences} from './references.js';

import {productRequestNumber} from '../shared/rfeNumber.js';
import {defaultRolePermissions,sanitizePermissions} from '../shared/permissions.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'1mb'}));
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const invalid=message=>Object.assign(new Error(message),{status:400});
const required=(value,keys)=>Boolean(value)&&keys.every(key=>typeof value[key]==='string'&&value[key].trim());
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const attempts=new Map();
const loginRoles=['ADMIN','MARKETING','ESTIMATOR'];
const roleLabels={ADMIN:'Administrator',MARKETING:'Marketing',ESTIMATOR:'Estimator'};
let roleTableReady=false;
async function ensureRolePermissionsTable(){
 if(roleTableReady) return;
 const [reasonColumns]=await pool.query("SHOW COLUMNS FROM status_history LIKE 'reason'");
 if(!reasonColumns.length) await pool.query('ALTER TABLE status_history ADD COLUMN reason TEXT NULL');
 await ensureActivityTable(pool);
 await ensureRevisionTables(pool);
 await ensureNotificationTable(pool);
 await ensureMonitoringTables(pool);
 const [noteColumns]=await pool.query("SHOW COLUMNS FROM rfes LIKE 'quotation_notes'");
 if(!noteColumns.length) await pool.query('ALTER TABLE rfes ADD COLUMN quotation_notes TEXT NULL');
 await pool.query('CREATE TABLE IF NOT EXISTS role_permissions (role VARCHAR(30) PRIMARY KEY, permissions JSON NOT NULL)');
 const [mcpColumns]=await pool.query("SHOW COLUMNS FROM users LIKE 'must_change_password'");
 if(!mcpColumns.length) await pool.query('ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE');
 roleTableReady=true;
}
async function readRolePermissions(connection=pool){
 await ensureRolePermissionsTable();
 const [rows]=await connection.query('SELECT role,permissions FROM role_permissions');
 const map={
  ADMIN:sanitizePermissions('ADMIN'),
  MARKETING:sanitizePermissions('MARKETING'),
  ESTIMATOR:sanitizePermissions('ESTIMATOR'),
 };
 for(const row of rows){
  if(row.role==='MARKETING'||row.role==='ESTIMATOR'){
   const parsed=typeof row.permissions==='string'?JSON.parse(row.permissions):row.permissions;
   map[row.role]=sanitizePermissions(row.role,parsed);
  }
 }
 return map;
}
const sessionUser=(u,roleMap=defaultRolePermissions)=>({
 id:u.id,
 username:u.username||u.code,
 name:u.name||u.username||u.code,
 role:u.role,
 accountRole:roleLabels[u.role]||u.role,
 mustChangePassword:Boolean(u.must_change_password),
 permissions:roleMap[u.role]||sanitizePermissions(u.role),
});
const requireRole=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'Anda tidak memiliki akses untuk tindakan ini.'});
const requirePermission=(key,message)=>(req,res,next)=>req.user.permissions?.[key]?next():res.status(403).json({error:message||'Role Anda tidak memiliki akses untuk tindakan ini.'});
app.post('/api/login',wrap(async(req,res)=>{
 const entry=attempts.get(req.ip);
 if(entry?.count>=10&&entry.until>Date.now()) return res.status(429).json({error:'Terlalu banyak percobaan. Coba lagi 15 menit.'});
 const {username,password}=req.body||{};
 await ensureRolePermissionsTable();
 const [users]=await pool.query("SELECT * FROM users WHERE code=? AND role IN ('ADMIN','MARKETING','ESTIMATOR')",[typeof username==='string'?username:'']);
 const u=users[0];
 if(!u?.password_hash||typeof password!=='string'||password.length>200||!timingSafeEqual(Buffer.from(u.password_hash,'hex'),scryptSync(password,u.password_salt,64))){
  attempts.set(req.ip,{count:entry?.until>Date.now()?entry.count+1:1,until:Date.now()+900000});
  return res.status(401).json({error:'Username atau password salah.'});
 }
 attempts.delete(req.ip);
 const token=randomBytes(32).toString('hex');
 await pool.query('DELETE FROM sessions WHERE expires<?',[Date.now()]);
 await pool.query('INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)',[token,u.id,Date.now()+86400000]);
 res.setHeader('Set-Cookie',`ems_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`);
 const roleMap=await readRolePermissions();
 res.json(sessionUser(u,roleMap));
}));
app.use('/api',wrap(async(req,res,next)=>{
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('ems_session='))?.slice(12)||'';
 await ensureRolePermissionsTable();
 const [rows]=await pool.query("SELECT u.id,u.code username,u.name,u.role,u.must_change_password FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=? AND expires>? AND u.role IN ('ADMIN','MARKETING','ESTIMATOR')",[token,Date.now()]);
 if(!rows.length) return res.status(401).json({error:'Silakan login kembali.'});
 const roleMap=await readRolePermissions();
 req.user=sessionUser(rows[0],roleMap);req.token=token;next();
}));
app.get('/api/me',(req,res)=>res.json(req.user));
app.get('/api/activity',requireRole('ADMIN'),wrap(async(req,res)=>{
 const page=Math.max(1,Math.min(1000000,parseInt(req.query.page,10)||1));
 const search=String(req.query.search||'').trim().slice(0,200);
 const where=search?'WHERE rfe_number LIKE ? OR actor_name LIKE ? OR actor_code LIKE ? OR action LIKE ? OR reason LIKE ?':'';
 const params=search?Array(5).fill('%'+search+'%'):[];
 const [[{total}]]=await pool.query('SELECT COUNT(*) total FROM activity_history '+where,params);
 const [rows]=await pool.query('SELECT id,rfe_number,actor_name,actor_code,action,old_status,new_status,reason,UNIX_TIMESTAMP(created_at)*1000 timestamp FROM activity_history '+where+' ORDER BY id DESC LIMIT 25 OFFSET ?',[...params,(page-1)*25]);
 res.json({rows,total,page,pageSize:25});
}));
app.get('/api/roles',requireRole('ADMIN'),wrap(async(req,res)=>{
 res.json(await readRolePermissions());
}));
app.put('/api/roles/:role',requireRole('ADMIN'),wrap(async(req,res)=>{
 const targetRole=String(req.params.role||'').toUpperCase();
 if(!['MARKETING','ESTIMATOR'].includes(targetRole)) return res.status(400).json({error:'Hanya aturan role Marketing dan Estimator yang dapat diubah.'});
 const clean=sanitizePermissions(targetRole,req.body?.permissions??req.body);
 await ensureRolePermissionsTable();
 await pool.query('INSERT INTO role_permissions(role,permissions) VALUES(?,?) ON DUPLICATE KEY UPDATE permissions=VALUES(permissions)',[targetRole,JSON.stringify(clean)]);
 res.json(await readRolePermissions());
}));
app.get('/api/users',requireRole('ADMIN'),wrap(async(req,res)=>{
 const [users]=await pool.query("SELECT id,code username,name,role,must_change_password FROM users WHERE role IN ('ADMIN','MARKETING','ESTIMATOR') ORDER BY FIELD(role,'ADMIN','MARKETING','ESTIMATOR'),id");
 res.json(users.map(u=>({id:u.id,username:u.username,name:u.name,role:u.role,accountRole:roleLabels[u.role]||u.role,mustChangePassword:Boolean(u.must_change_password)})));
}));
app.post('/api/users',requireRole('ADMIN'),wrap(async(req,res)=>{
 const {username,name,password,role,mustChangePassword=true}=req.body||{};
 const cleanCode=typeof username==='string'?username.trim():'';
 const cleanName=typeof name==='string'?name.trim():'';
 if(!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanCode)) return res.status(400).json({error:'Username harus 3 sampai 30 karakter (huruf, angka, titik, _ atau -).'});
 if(!cleanName||cleanName.length>120) return res.status(400).json({error:'Nama lengkap wajib diisi (maks. 120 karakter).'});
 if(!['MARKETING','ESTIMATOR','ADMIN'].includes(role)) return res.status(400).json({error:'Role harus Marketing, Estimator, atau Admin.'});
 if(typeof password!=='string'||password.length<8||password.length>200) return res.status(400).json({error:'Password harus 8 sampai 200 karakter.'});
 const [existing]=await pool.query('SELECT id FROM users WHERE code=?',[cleanCode]);
 if(existing.length) return res.status(409).json({error:'Username sudah digunakan.'});
 const salt=randomBytes(16).toString('hex');
 const hash=scryptSync(password,salt,64).toString('hex');
 const mustChange=Boolean(mustChangePassword);
 const [insert]=await pool.query('INSERT INTO users(name,code,role,password_hash,password_salt,must_change_password) VALUES(?,?,?,?,?,?)',[cleanName,cleanCode,role,hash,salt,mustChange]);
 res.status(201).json({id:insert.insertId,username:cleanCode,name:cleanName,role,accountRole:roleLabels[role]||role,mustChangePassword:mustChange});
}));
app.patch('/api/users/:id',requireRole('ADMIN'),wrap(async(req,res)=>{
 if(!/^\d+$/.test(req.params.id)) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const targetId=Number(req.params.id);
 const {username,name,role,password,mustChangePassword}=req.body||{};
 const cleanCode=typeof username==='string'?username.trim():'';
 const cleanName=typeof name==='string'?name.trim():'';
 const nextRole=String(role||'').toUpperCase();
 if(!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanCode)) return res.status(400).json({error:'Username harus 3 sampai 30 karakter (huruf, angka, titik, _ atau -).'});
 if(!cleanName||cleanName.length>120) return res.status(400).json({error:'Nama lengkap wajib diisi (maks. 120 karakter).'});
 if(!['MARKETING','ESTIMATOR','ADMIN'].includes(nextRole)) return res.status(400).json({error:'Role harus Marketing, Estimator, atau Admin.'});
 if(targetId===req.user.id&&nextRole!=='ADMIN') return res.status(400).json({error:'Tidak dapat mengubah role akun Admin yang sedang digunakan.'});
 if(password&&((typeof password!=='string')||password.length<8||password.length>200)) return res.status(400).json({error:'Password baru harus 8 sampai 200 karakter.'});
 const [[target]]=await pool.query("SELECT id,must_change_password FROM users WHERE id=? AND role IN ('ADMIN','MARKETING','ESTIMATOR')",[targetId]);
 if(!target) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const [dup]=await pool.query('SELECT id FROM users WHERE code=? AND id<>?',[cleanCode,targetId]);
 if(dup.length) return res.status(409).json({error:'Username sudah digunakan.'});
 let nextMustChange=targetId===req.user.id?false:(typeof mustChangePassword==='boolean'?mustChangePassword:Boolean(target.must_change_password));
 if(password){
  if(typeof mustChangePassword!=='boolean'&&targetId!==req.user.id) nextMustChange=true;
  const salt=randomBytes(16).toString('hex');
  await pool.query('UPDATE users SET code=?,name=?,role=?,password_hash=?,password_salt=?,must_change_password=? WHERE id=?',[cleanCode,cleanName,nextRole,scryptSync(password,salt,64).toString('hex'),salt,nextMustChange,targetId]);
 }else{
  await pool.query('UPDATE users SET code=?,name=?,role=?,must_change_password=? WHERE id=?',[cleanCode,cleanName,nextRole,nextMustChange,targetId]);
 }
 await pool.query('DELETE FROM sessions WHERE user_id=? AND token<>?',[targetId,req.token]);
 res.json({id:targetId,username:cleanCode,name:cleanName,role:nextRole,accountRole:roleLabels[nextRole]||nextRole,mustChangePassword:nextMustChange});
}));
app.patch('/api/users/:id/role',requireRole('ADMIN'),wrap(async(req,res)=>{
 if(!/^\d+$/.test(req.params.id)) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const targetId=Number(req.params.id);
 const nextRole=String(req.body?.role||'').toUpperCase();
 if(!['MARKETING','ESTIMATOR','ADMIN'].includes(nextRole)) return res.status(400).json({error:'Role harus Marketing, Estimator, atau Admin.'});
 if(targetId===req.user.id&&nextRole!=='ADMIN') return res.status(400).json({error:'Tidak dapat mengubah role akun Admin yang sedang digunakan.'});
 const [[target]]=await pool.query("SELECT id FROM users WHERE id=? AND role IN ('ADMIN','MARKETING','ESTIMATOR')",[targetId]);
 if(!target) return res.status(404).json({error:'Akun tidak ditemukan.'});
 await pool.query('UPDATE users SET role=? WHERE id=?',[nextRole,targetId]);
 await pool.query('DELETE FROM sessions WHERE user_id=? AND token<>?',[targetId,req.token]);
 res.json({ok:true,role:nextRole,accountRole:roleLabels[nextRole]||nextRole});
}));
app.patch('/api/users/:id/password',requireRole('ADMIN'),wrap(async(req,res)=>{
 if(!/^\d+$/.test(req.params.id)) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const {newPassword,mustChangePassword}=req.body||{};
 if(typeof newPassword!=='string'||newPassword.length<8||newPassword.length>200) return res.status(400).json({error:'Password baru harus 8 sampai 200 karakter.'});
 const [[target]]=await pool.query("SELECT id FROM users WHERE id=? AND role IN ('ADMIN','MARKETING','ESTIMATOR')",[req.params.id]);
 if(!target) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const mustChange=typeof mustChangePassword==='boolean'?mustChangePassword:target.id!==req.user.id;
 const salt=randomBytes(16).toString('hex');
 await pool.query('UPDATE users SET password_hash=?,password_salt=?,must_change_password=? WHERE id=?',[scryptSync(newPassword,salt,64).toString('hex'),salt,mustChange,target.id]);
 await pool.query('DELETE FROM sessions WHERE user_id=? AND token<>?',[target.id,req.token]);
 res.json({ok:true,mustChangePassword:mustChange});
}));
app.delete('/api/users/:id',requireRole('ADMIN'),wrap(async(req,res)=>{
 if(!/^\d+$/.test(req.params.id)) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const targetId=Number(req.params.id);
 if(targetId===req.user.id) return res.status(400).json({error:'Tidak dapat menghapus akun yang sedang digunakan.'});
 const [[target]]=await pool.query("SELECT id FROM users WHERE id=? AND role IN ('ADMIN','MARKETING','ESTIMATOR')",[targetId]);
 if(!target) return res.status(404).json({error:'Akun tidak ditemukan.'});
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  await c.query('DELETE FROM sessions WHERE user_id=?',[targetId]);
  await c.query('DELETE FROM users WHERE id=?',[targetId]);
  await c.commit();
  res.json({ok:true});
 }catch(err){
  await c.rollback();
  if(err.code==='ER_ROW_IS_REFERENCED_2'||err.errno===1451) return res.status(400).json({error:'Akun sudah memiliki riwayat RFE/estimasi sehingga tidak dapat dihapus.'});
  throw err;
 }finally{c.release();}
}));
app.post('/api/logout',wrap(async(req,res)=>{await pool.query('DELETE FROM sessions WHERE token=?',[req.token]);res.setHeader('Set-Cookie','ems_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');res.json({ok:true});}));
app.post('/api/password',wrap(async(req,res)=>{
 const {currentPassword,newPassword}=req.body||{};
 const skipCurrent=req.user.mustChangePassword||(req.user.role==='ADMIN'&&(currentPassword===undefined||currentPassword===''));
 if(typeof newPassword!=='string'||newPassword.length<8||newPassword.length>200) return res.status(400).json({error:'Password baru harus 8 sampai 200 karakter.'});
 if(!skipCurrent&&(typeof currentPassword!=='string'||currentPassword.length>200)) return res.status(400).json({error:'Password saat ini wajib diisi.'});
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[user]]=await c.query('SELECT password_hash,password_salt FROM users WHERE id=? FOR UPDATE',[req.user.id]);
  if(!skipCurrent&&!timingSafeEqual(Buffer.from(user.password_hash,'hex'),scryptSync(currentPassword,user.password_salt,64))){await c.rollback();return res.status(400).json({error:'Password saat ini salah.'});}
  const salt=randomBytes(16).toString('hex');
  await c.query('UPDATE users SET password_hash=?,password_salt=?,must_change_password=FALSE WHERE id=?',[scryptSync(newPassword,salt,64).toString('hex'),salt,req.user.id]);
  await c.query('DELETE FROM sessions WHERE user_id=? AND token<>?',[req.user.id,req.token]);
  await c.commit();res.json({ok:true});
 }catch(error){await c.rollback();throw error;}finally{c.release();}
}));
app.use('/api',(req,res,next)=>{
 if(req.user.mustChangePassword) return res.status(403).json({error:'Silakan buat password baru terlebih dahulu.'});
 next();
});
async function readRfes(connection=pool){
 const [references]=await connection.query('SELECT id,rfe_id,relative_path path,byte_size size FROM rfe_references ORDER BY id');
 const referencesByRfe=new Map();
 for(const {rfe_id,id,path,size} of references){
  if(!referencesByRfe.has(rfe_id)) referencesByRfe.set(rfe_id,[]);
  referencesByRfe.get(rfe_id).push({id,path,size});
 }
 const [rfes]=await connection.query(`SELECT r.*,c.name client,c.address,ct.name pic,ct.contact,m.code marketing,p.code purchaser FROM rfes r JOIN clients c ON c.id=r.client_id JOIN contacts ct ON ct.id=r.contact_id JOIN users m ON m.id=r.marketing_id JOIN users p ON p.id=r.purchaser_id ORDER BY r.id DESC`);
 const [items]=await connection.query('SELECT i.*,p.name product FROM rfe_items i JOIN products p ON p.id=i.product_id ORDER BY i.id');
 const [detailRows]=await connection.query('SELECT item_id,details FROM item_estimation_details');
 const itemDetails=new Map(detailRows.map(d=>[d.item_id,typeof d.details==='string'?JSON.parse(d.details):d.details]));
 const [estimates]=await connection.query('SELECT e.*,u.name estimator FROM estimates e JOIN users u ON u.id=e.estimator_id ORDER BY e.id');
 const [quotes]=await connection.query('SELECT q.*, (SELECT po_number FROM purchase_orders WHERE quotation_id=q.id ORDER BY id DESC LIMIT 1) po FROM quotations q ORDER BY id');
 return rfes.map(r=>({number:r.request_number,date:r.request_date,client:r.client,pic:r.pic,contact:r.contact,requestor:r.requestor,marketing:r.marketing,purchaser:r.purchaser,status:r.status,reference:r.reference_url||'',references:referencesByRfe.get(r.id)||[],address:r.address||'',quoteNotes:r.quotation_notes||'',items:items.filter(i=>i.rfe_id===r.id).map((i,index)=>({id:i.id,estimationDetails:itemDetails.get(i.id)||{},requestNumber:productRequestNumber(r.request_number,index),product:i.product,description:i.description,dimensions:i.dimensions,material:i.material,qty:i.quantity,uom:i.uom,support:i.supporting_reference,part:i.part_number||'',pressure:i.pressure_rating||'',price:i.unit_price,discount:i.discount_pct})),estimate:(()=>{const e=estimates.filter(e=>e.rfe_id===r.id).at(-1);return e?{estimator:e.estimator,pce:e.pce_number,dt:e.dt_estimate,done:!!e.status}:undefined;})(),quote:(()=>{const q=quotes.filter(q=>q.rfe_id===r.id).at(-1);return q?{id:q.id,number:q.quotation_number,date:q.quote_date,po:q.po||''}:undefined;})()}));
}
app.get('/api/rfes',wrap(async(req,res)=>res.json(await readRfes())));
app.post('/api/rfes',requirePermission('rfeCreate','Role Anda tidak memiliki akses untuk membuat RFE.'),parseReferenceBody,wrap(async(req,res)=>{
 const {record:r,files}=await readReferenceBody(req);
 const validStatuses=['OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE'];
 const initialStatus=r?.status||'OUTSTANDING';
 if(!r||!/^RFE-\d{6}$/.test(r.number)||!validDate(r.date)||!required(r,['client','pic','requestor','purchaser'])||!validStatuses.includes(initialStatus)) return res.status(400).json({error:'Lengkapi header RFE, status, dan tanggal yang valid.'});
 if(!Array.isArray(r.items)||!r.items.length||r.items.length>200) return res.status(400).json({error:'Isi 1 sampai 200 item.'});
 for(const i of r.items) if(!required(i,['product','description','dimensions','material','uom'])||(i.support!=null&&(typeof i.support!=='string'||i.support.length>2000))||!Number.isFinite(i.qty)||i.qty<=0) return res.status(400).json({error:'Spesifikasi atau nilai item tidak valid.'});
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [purchasers]=await c.query("SELECT id FROM users WHERE code=? AND role='PURCHASER'",[r.purchaser]);
  if(!purchasers.length) throw Object.assign(Error('Kode purchaser tidak ditemukan.'),{status:400});
  const [client]=await c.query('INSERT INTO clients(name,address) VALUES(?,?)',[r.client,r.address||'']);
  const [contact]=await c.query('INSERT INTO contacts(client_id,name,contact) VALUES(?,?,?)',[client.insertId,r.pic,r.contact||'']);
  const [record]=await c.query('INSERT INTO rfes(request_number,request_date,client_id,contact_id,requestor,marketing_id,purchaser_id,status,reference_url) VALUES(?,?,?,?,?,?,?,?,?)',[r.number,r.date,client.insertId,contact.insertId,r.requestor,req.user.id,purchasers[0].id,initialStatus,r.reference||null]);
  await saveReferences(c,record.insertId,files);
  for(const i of r.items){
   await c.query('INSERT IGNORE INTO products(name) VALUES(?)',[i.product]);
   const [products]=await c.query('SELECT id FROM products WHERE name=?',[i.product]);
   await c.query('INSERT INTO rfe_items(rfe_id,product_id,description,dimensions,material,quantity,uom,supporting_reference,has_reference,part_number,pressure_rating,unit_price,discount_pct) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',[record.insertId,products[0].id,i.description,i.dimensions,i.material,i.qty,i.uom,i.support||'',Boolean(i.support?.trim()),i.part||null,i.pressure||null,0,0]);
  }
  await c.query('INSERT INTO status_history(rfe_id,user_id,old_status,new_status) VALUES(?,?,NULL,?)',[record.insertId,req.user.id,initialStatus]);
  await logActivity(c,req.user,r.number,'Buat RFE',null,initialStatus);
  if(['OUTSTANDING','SWG-TOBE-DONE'].includes(initialStatus)) await notifyNewRfe(c,record.insertId,r.number);
  await c.commit();res.status(201).json({ok:true});
 }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.post('/api/rfes/:number/references',wrap(async(req,res,next)=>{
 if(!req.user.permissions?.rfeEdit&&!req.user.permissions?.pceEdit&&!req.user.permissions?.pceCreate) return res.status(403).json({error:'Role Anda tidak memiliki akses untuk mengunggah lampiran.'});
 next();
}),parseReferenceBody,wrap(async(req,res)=>{
 const {files}=await readReferenceBody(req);
 if(!files.length) throw invalid('Pilih file atau folder referensi.');
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[rfe]]=await c.query('SELECT id,status FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  if(!rfe) throw Object.assign(new Error('RFE tidak ditemukan.'),{status:404});
  if(['NO QUOTE','DONE','CLOSE'].includes(rfe.status)) throw invalid('RFE sudah selesai dan terkunci.');
  await saveReferences(c,rfe.id,files);
  await logActivity(c,req.user,req.params.number,'Unggah lampiran',null,null,files.length+' file');
  await c.commit();
  res.status(201).json({ok:true});
 }catch(error){await c.rollback();throw error;}finally{c.release();}
}));
app.get('/api/rfes/:number/references/:id',wrap(async(req,res)=>{
 if(!/^\d+$/.test(req.params.id)) return res.status(404).json({error:'File referensi tidak ditemukan.'});
 const [[file]]=await pool.query(
  'SELECT f.relative_path,f.content FROM rfe_references f JOIN rfes r ON r.id=f.rfe_id WHERE r.request_number=? AND f.id=?',
  [req.params.number,req.params.id]
 );
 if(!file) return res.status(404).json({error:'File referensi tidak ditemukan.'});
 res.attachment(file.relative_path.split('/').at(-1));
 res.set({'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'});
 res.send(file.content);
}));
app.put('/api/rfes/:number',wrap(async(req,res)=>{
 const payload=req.body??{};
 const updatesEstimate=Object.hasOwn(payload,'estimate');
 const updatesQuotation=Object.hasOwn(payload,'status')||Object.hasOwn(payload,'quote');
 if(updatesEstimate===updatesQuotation) throw invalid('Kirim perubahan estimasi atau quotation/status dalam satu permintaan.');
 if(updatesEstimate&&!req.user.permissions?.pceCreate&&!req.user.permissions?.pceEdit) return res.status(403).json({error:'Role Anda tidak memiliki akses untuk mengelola PCE.'});
 if(updatesQuotation&&!req.user.permissions?.quoteEdit) return res.status(403).json({error:'Role Anda tidak memiliki akses untuk mengelola Quotation & PO.'});
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [rows]=await c.query('SELECT * FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  const r=rows[0];if(!r) throw Object.assign(Error('RFE tidak ditemukan.'),{status:404});
  if(['NO QUOTE','DONE','CLOSE'].includes(r.status)) throw invalid('RFE sudah selesai dan terkunci.');
  if(updatesEstimate){
   if(!['OUTSTANDING','SWG-TOBE-DONE','DONE'].includes(r.status)) throw invalid('RFE sudah ditutup.');
   const e=payload.estimate;
   if(!required(e,['pce','dt'])||typeof e.done!=='boolean') throw invalid('Lengkapi data estimasi.');
   const [quotes]=await c.query('SELECT id FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]);

   const pricedItems=req.body.items;
   const [storedItems]=await c.query('SELECT id FROM rfe_items WHERE rfe_id=? ORDER BY id',[r.id]);
   if(!Array.isArray(pricedItems)||pricedItems.length!==storedItems.length||new Set(pricedItems.map(i=>i?.id)).size!==storedItems.length||pricedItems.some(i=>!i||!storedItems.some(x=>x.id===i.id)||!Number.isFinite(i.price)||i.price<0||i.price>9999999999999999||!Number.isFinite(i.discount)||i.discount<0||i.discount>100)) throw invalid('Isi harga dan diskon valid untuk seluruh item RFE.');
   const hasPerItemDone=pricedItems.some(i=>typeof i.estimationDetails?.done==='boolean');
   const [existingEstRows]=await c.query('SELECT id FROM estimates WHERE rfe_id=?',[r.id]);
   const [existingItemRows]=await c.query('SELECT i.id,i.unit_price,d.details FROM rfe_items i LEFT JOIN item_estimation_details d ON d.item_id=i.id WHERE i.rfe_id=?',[r.id]);
   if(hasPerItemDone){
    for(const i of pricedItems){
     const prev=existingItemRows.find(x=>x.id===i.id);
     const prevDetails=prev?.details?(typeof prev.details==='string'?JSON.parse(prev.details):prev.details):{};
     const hadPce=Boolean(prevDetails?.pce)||(existingEstRows.length>0&&(existingItemRows.length===1||prev?.unit_price>0));
     const d=i.estimationDetails||{};
     if(d.pce===e.pce){
      if(!hadPce&&!req.user.permissions?.pceCreate) throw Object.assign(Error('Role Anda tidak memiliki akses untuk membuat PCE.'),{status:403});
      if(hadPce&&!req.user.permissions?.pceEdit) throw Object.assign(Error('Role Anda tidak memiliki akses untuk mengedit PCE.'),{status:403});
     }
    }
   }else{
    const hadPce=existingEstRows.length>0;
    if(!hadPce&&!req.user.permissions?.pceCreate) throw Object.assign(Error('Role Anda tidak memiliki akses untuk membuat PCE.'),{status:403});
    if(hadPce&&!req.user.permissions?.pceEdit) throw Object.assign(Error('Role Anda tidak memiliki akses untuk mengedit PCE.'),{status:403});
   }
   if(hasPerItemDone){
    for(const i of pricedItems){
     const d=i.estimationDetails;
     if(d?.done&&String(d.dt??e.dt??'').trim().toUpperCase()!=='NQ'){
      if(i.price<=0) throw invalid('Harga item harus lebih dari nol sebelum estimasi selesai.');
      for(const key of ['calculate','drawing','sample','priceDate','spec','estimator']){
       if(!String(d[key]??'').trim()) throw invalid('Lengkapi Calculate, Drawing, Sample, Price, Spec, dan Estimator sebelum estimasi selesai.');
      }
     }
    }
   }else if(e.done&&e.dt.trim().toUpperCase()!=='NQ'&&pricedItems.some(i=>i.price<=0)) throw invalid('Harga setiap item harus lebih dari nol sebelum estimasi selesai.');
   for(const i of pricedItems) await c.query('UPDATE rfe_items SET unit_price=?,discount_pct=? WHERE id=? AND rfe_id=?',[i.price,i.discount,i.id,r.id]);
   for(const i of pricedItems) {
    if(i.estimationDetails!==undefined) {
     const d=i.estimationDetails;
     if(!d||typeof d!=='object'||Array.isArray(d)) throw invalid('Detail estimasi tidak valid.');
     const clean={};
     for(const key of ['calculate','drawing','sample','priceDate','spec','estimator','pceFolder','pceDocument','pce','dt']) {
      const value=d[key]??'';
      if(typeof value!=='string'||value.length>2000) throw invalid('Detail estimasi tidak valid.');
      if(['calculate','drawing','sample','priceDate','spec'].includes(key)&&value&&!validDate(value)) throw invalid('Tanggal estimasi tidak valid.');
      if(['pceFolder','pceDocument'].includes(key)&&value&&!/^https?:\/\//i.test(value)) throw invalid('Link PCE harus menggunakan http atau https.');
      clean[key]=value;
     }
     if(typeof d.done==='boolean') clean.done=d.done;
     if(d.margin!==undefined) {
      if(typeof d.margin!=='number'||!Number.isFinite(d.margin)||d.margin<0||d.margin>100) throw invalid('Margin harus antara 0 dan 100%.');
      clean.margin=d.margin;
     }
     await c.query('INSERT INTO item_estimation_details(item_id,details) VALUES(?,?) ON DUPLICATE KEY UPDATE details=VALUES(details)',[i.id,JSON.stringify(clean)]);
    }
   }
   const [existing]=await c.query('SELECT id FROM estimates WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]);
   let estimateId=existing[0]?.id;
   if(estimateId) await c.query('UPDATE estimates SET estimator_id=?,pce_number=?,dt_estimate=?,status=? WHERE id=?',[req.user.id,e.pce,e.dt,e.done,estimateId]);
   else {const [insert]=await c.query('INSERT INTO estimates(rfe_id,estimator_id,pce_number,dt_estimate,status) VALUES(?,?,?,?,?)',[r.id,req.user.id,e.pce,e.dt,e.done]);estimateId=insert.insertId;}
   await c.query('DELETE FROM estimate_items WHERE estimate_id=?',[estimateId]);
   await c.query('INSERT INTO estimate_items(estimate_id,item_id,rfe_id) SELECT ?,id,rfe_id FROM rfe_items WHERE rfe_id=?',[estimateId,r.id]);
   if(e.done&&!quotes.length) await notifyPceComplete(c,r,estimateId);
   if(quotes.length){
    const quoteId=quotes[0].id;
    await c.query('DELETE FROM quotation_items WHERE quotation_id=?',[quoteId]);
    await c.query('INSERT INTO quotation_items(quotation_id,item_id,rfe_id,quantity,unit_price,discount_pct) SELECT ?,id,rfe_id,quantity,unit_price,discount_pct FROM rfe_items WHERE rfe_id=?',[quoteId,r.id]);
   }
  }else{
   const [estimates]=await c.query('SELECT id FROM estimates WHERE rfe_id=? AND status=1',[r.id]);
   if(!estimates.length) throw invalid('Tunggu estimasi selesai.');
   const {status,quote:q}=payload;
   const quoteNotes=payload.quoteNotes;
   if(quoteNotes!==undefined&&(typeof quoteNotes!=='string'||quoteNotes.length>5000)) throw invalid('Keterangan maksimal 5000 karakter.');
   if(!['OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE'].includes(status)) throw invalid('Status tidak valid.');
   if(q&&(!required(q,['number'])||!validDate(q.date))) throw invalid('Lengkapi nomor dan tanggal quotation.');
   if(status==='DONE'&&!q){ const [saved]=await c.query('SELECT id FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]); if(!saved.length||Object.hasOwn(payload,'quote')) throw invalid('Status DONE memerlukan quotation.'); }
   const [existing]=await c.query('SELECT id FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]);
   const [archives]=await c.query('SELECT quotation_id FROM quotation_archives WHERE rfe_number=?',[req.params.number]);
   if(archives.length&&Object.hasOwn(payload,'quote')){
    const [[current]]=await c.query('SELECT quotation_number FROM quotations WHERE id=?',[existing[0]?.id||0]);
    if(!q||q.number!==current?.quotation_number) throw invalid('Nomor quotation revisi tidak dapat diubah atau dihapus.');
   }
   if(q){
    let id=existing[0]?.id;
    if(id) await c.query('UPDATE quotations SET quotation_number=?,quote_date=? WHERE id=?',[q.number,q.date,id]);
    else {const [insert]=await c.query('INSERT INTO quotations(rfe_id,quotation_number,quote_date) VALUES(?,?,?)',[r.id,q.number,q.date]);id=insert.insertId;}
    await c.query('DELETE FROM quotation_items WHERE quotation_id=?',[id]);
    await c.query('INSERT INTO quotation_items(quotation_id,item_id,rfe_id,quantity,unit_price,discount_pct) SELECT ?,id,rfe_id,quantity,unit_price,discount_pct FROM rfe_items WHERE rfe_id=?',[id,r.id]);
    await c.query('DELETE FROM purchase_orders WHERE quotation_id=?',[id]);
    if(q.po) await c.query('INSERT INTO purchase_orders(quotation_id,po_number) VALUES(?,?)',[id,q.po]);
   }else if(Object.hasOwn(payload,'quote')&&existing.length){await c.query('DELETE FROM quotation_items WHERE quotation_id=?',[existing[0].id]);await c.query('DELETE FROM purchase_orders WHERE quotation_id=?',[existing[0].id]);await c.query('DELETE FROM quotations WHERE id=?',[existing[0].id]);}
   if(quoteNotes!==undefined) await c.query('UPDATE rfes SET quotation_notes=? WHERE id=?',[quoteNotes,r.id]);
   await c.query('UPDATE rfes SET status=? WHERE id=?',[status,r.id]);
   if(status==='DONE') await registerMonitoring(c,r.id);
  }
  await c.query('INSERT INTO status_history(rfe_id,user_id,old_status,new_status) SELECT id,?,?,status FROM rfes WHERE id=?',[req.user.id,r.status,r.id]);
  await logActivity(c,req.user,req.params.number,updatesEstimate?'Simpan PCE':'Simpan quotation / status',r.status,updatesEstimate?r.status:payload.status);
  await c.commit();res.json({ok:true});
 }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.patch('/api/rfes/:number',requirePermission('rfeEdit','Role Anda tidak memiliki akses untuk mengedit RFE.'),parseReferenceBody,wrap(async(req,res)=>{
 const {record:r,files}=await readReferenceBody(req);
 const validStatuses=['OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE'];
 const lockedStatuses=['NO QUOTE','DONE','CLOSE'];
 const nextStatus=r?.status||'OUTSTANDING';
 if(!r||!validDate(r.date)||!required(r,['client','pic','requestor','purchaser'])||!validStatuses.includes(nextStatus)) throw invalid('Lengkapi header RFE, status, dan tanggal yang valid.');
 if(!Array.isArray(r.items)||!r.items.length||r.items.length>200) throw invalid('Isi 1 sampai 200 item.');
 for(const i of r.items) if(!required(i,['product','description','dimensions','material','uom'])||(i.support!=null&&(typeof i.support!=='string'||i.support.length>2000))||!Number.isFinite(i.qty)||i.qty<=0) throw invalid('Spesifikasi atau nilai item tidak valid.');
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[existing]]=await c.query('SELECT * FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  if(!existing) throw Object.assign(Error('RFE tidak ditemukan.'),{status:404});
  if(lockedStatuses.includes(existing.status)) throw invalid('RFE dengan status DONE atau CLOSE tidak dapat diedit.');

  const [purchasers]=await c.query("SELECT id FROM users WHERE code=? AND role='PURCHASER'",[r.purchaser]);
  if(!purchasers.length) throw invalid('Kode purchaser tidak ditemukan.');
  await c.query('UPDATE clients SET name=?,address=? WHERE id=?',[r.client,r.address||'',existing.client_id]);
  await c.query('UPDATE contacts SET name=? WHERE id=?',[r.pic,existing.contact_id]);
  await c.query('UPDATE rfes SET request_date=?,requestor=?,purchaser_id=?,status=? WHERE id=?',[r.date,r.requestor,purchasers[0].id,nextStatus,existing.id]);
  const [storedItems]=await c.query('SELECT id FROM rfe_items WHERE rfe_id=?',[existing.id]);
  const storedIds=new Set(storedItems.map(x=>x.id));
  const keptIds=new Set();
  for(const i of r.items){
   await c.query('INSERT IGNORE INTO products(name) VALUES(?)',[i.product]);
   const [products]=await c.query('SELECT id FROM products WHERE name=?',[i.product]);
   if(i.id&&storedIds.has(Number(i.id))){
    keptIds.add(Number(i.id));
    await c.query('UPDATE rfe_items SET product_id=?,description=?,dimensions=?,material=?,quantity=?,uom=?,supporting_reference=?,has_reference=?,part_number=?,pressure_rating=? WHERE id=? AND rfe_id=?',[products[0].id,i.description,i.dimensions,i.material,i.qty,i.uom,i.support||'',Boolean(i.support?.trim()),i.part||null,i.pressure||null,i.id,existing.id]);
   }else{
    await c.query('INSERT INTO rfe_items(rfe_id,product_id,description,dimensions,material,quantity,uom,supporting_reference,has_reference,part_number,pressure_rating,unit_price,discount_pct) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',[existing.id,products[0].id,i.description,i.dimensions,i.material,i.qty,i.uom,i.support||'',Boolean(i.support?.trim()),i.part||null,i.pressure||null,0,0]);
   }
  }
  const removedIds=[...storedIds].filter(id=>!keptIds.has(id));
  if(removedIds.length){
   const placeholders=removedIds.map(()=>'?').join(',');
   await c.query(`DELETE FROM estimate_items WHERE rfe_id=? AND item_id IN (${placeholders})`,[existing.id,...removedIds]);
   await c.query(`DELETE FROM quotation_items WHERE rfe_id=? AND item_id IN (${placeholders})`,[existing.id,...removedIds]);
   await c.query(`DELETE FROM item_estimation_details WHERE item_id IN (${placeholders})`,removedIds);
   await c.query(`DELETE FROM rfe_items WHERE rfe_id=? AND id IN (${placeholders})`,[existing.id,...removedIds]);
  }
  await saveReferences(c,existing.id,files);
  if(existing.status!==nextStatus) await c.query('INSERT INTO status_history(rfe_id,user_id,old_status,new_status) VALUES(?,?,?,?)',[existing.id,req.user.id,existing.status,nextStatus]);
  await logActivity(c,req.user,req.params.number,'Edit RFE',existing.status,nextStatus);
  await c.commit();res.json({ok:true});
 }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.delete('/api/rfes/:number',requirePermission('rfeDelete','Role Anda tidak memiliki akses untuk menghapus RFE.'),wrap(async(req,res)=>{
 const lockedStatuses=['NO QUOTE','DONE','CLOSE'];
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[existing]]=await c.query('SELECT * FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  if(!existing) throw Object.assign(Error('RFE tidak ditemukan.'),{status:404});
  if(lockedStatuses.includes(existing.status)) throw invalid('RFE dengan status DONE atau CLOSE tidak dapat dihapus.');

  await c.query('DELETE po FROM purchase_orders po JOIN quotations q ON q.id=po.quotation_id WHERE q.rfe_id=?',[existing.id]);
  await c.query('DELETE FROM quotation_items WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM quotations WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM estimate_items WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM estimates WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE d FROM item_estimation_details d JOIN rfe_items i ON i.id=d.item_id WHERE i.rfe_id=?',[existing.id]);
  await c.query('DELETE FROM rfe_items WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM rfe_references WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM status_history WHERE rfe_id=?',[existing.id]);
  await c.query('DELETE FROM rfes WHERE id=?',[existing.id]);
  await logActivity(c,req.user,req.params.number,'Hapus RFE',existing.status,null);
  await c.commit();res.json({ok:true});
 }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.delete('/api/rfes/:number/pce/:itemId',requirePermission('pceDelete','Role Anda tidak memiliki akses untuk menghapus PCE.'),wrap(async(req,res)=>{
 const lockedStatuses=['NO QUOTE','DONE','CLOSE'];
 const rawIds=String(req.params.itemId||'').split(',').filter(Boolean);
 if(!rawIds.length||rawIds.some(id=>!/^\d+$/.test(id))) throw invalid('Item tidak valid.');
 const itemIds=rawIds.map(Number);
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[existing]]=await c.query('SELECT * FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  if(!existing) throw Object.assign(Error('RFE tidak ditemukan.'),{status:404});
  if(lockedStatuses.includes(existing.status)) throw invalid('PCE dengan status DONE atau CLOSE tidak dapat dihapus.');
  const [quotes]=await c.query('SELECT id FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[existing.id]);

  const placeholders=itemIds.map(()=>'?').join(',');
  const [matched]=await c.query(`SELECT id FROM rfe_items WHERE rfe_id=? AND id IN (${placeholders})`,[existing.id,...itemIds]);
  if(matched.length!==itemIds.length) throw Object.assign(Error('Item RFE tidak ditemukan.'),{status:404});
  await c.query(`DELETE FROM item_estimation_details WHERE item_id IN (${placeholders})`,itemIds);
  await c.query(`UPDATE rfe_items SET unit_price=0,discount_pct=0 WHERE rfe_id=? AND id IN (${placeholders})`,[existing.id,...itemIds]);
  const [remaining]=await c.query(`SELECT i.id,i.unit_price,d.details FROM rfe_items i LEFT JOIN item_estimation_details d ON d.item_id=i.id WHERE i.rfe_id=? AND i.id NOT IN (${placeholders})`,[existing.id,...itemIds]);
  const hasOtherPce=remaining.some(row=>{
   const details=typeof row.details==='string'?JSON.parse(row.details):row.details;
   return Boolean(details?.pce)||row.unit_price>0;
  });
  if(!hasOtherPce){
   await c.query('DELETE FROM estimate_items WHERE rfe_id=?',[existing.id]);
   await c.query('DELETE FROM estimates WHERE rfe_id=?',[existing.id]);
  }
  await logActivity(c,req.user,req.params.number,'Hapus PCE',existing.status,existing.status,'Item ID: '+itemIds.join(', '));
  await c.commit();res.json({ok:true});
 }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.post('/api/rfes/:number/reopen',requireRole('ADMIN'),wrap(async(req,res)=>{
 const reason=req.body?.reason;
 if(typeof reason!=='string'||!reason.trim()||reason.trim().length>2000) throw invalid('Isi alasan membuka kembali RFE (maksimal 2000 karakter).');
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [[r]]=await c.query('SELECT id,status FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
  if(!r) throw Object.assign(Error('RFE tidak ditemukan.'),{status:404});
  if(!['NO QUOTE','DONE','CLOSE'].includes(r.status)) throw invalid('RFE ini masih terbuka.');
  await c.query("UPDATE rfes SET status='OUTSTANDING' WHERE id=?",[r.id]);
  await c.query("INSERT INTO status_history(rfe_id,user_id,old_status,new_status,reason) VALUES(?,?,?,'OUTSTANDING',?)",[r.id,req.user.id,r.status,reason.trim()]);
  await logActivity(c,req.user,req.params.number,'Buka kembali RFE',r.status,'OUTSTANDING',reason.trim());
  await c.commit();res.json({ok:true});
 }catch(error){await c.rollback();throw error;}finally{c.release();}
}));
revisionRoutes(app,{pool,wrap,requireRole,readRfes});
monitoringRoutes(app,{pool,wrap,requirePermission});
app.use('/api',(req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));
app.use(express.static(path.join(root,'dist')));
app.get('/{*path}',(req,res)=>res.sendFile(path.join(root,'dist','index.html')));
app.use((err,req,res,next)=>{
 if(err.status===413) return res.status(413).json({error:'Ukuran total lampiran maksimal 40 MB per RFE.'});
 const status=err.code==='ER_DUP_ENTRY'?409:err.status||500;
 if(status===500) console.error(err);
 res.status(status).json({error:err.code==='ER_DUP_ENTRY'?'Nomor RFE, PCE, atau quotation sudah digunakan.':status===500?'Database/server bermasalah. Periksa MySQL dan terminal backend.':err.message});
});
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) app.listen(Number(process.env.PORT)||3001,'127.0.0.1',()=>console.log('EMS: http://localhost:'+(process.env.PORT||3001)));
