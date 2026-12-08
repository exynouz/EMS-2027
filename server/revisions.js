import {logActivity} from './activity.js';
import {workflowNotifications} from './notifications.js';

export async function ensureRevisionTables(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_revision_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, rfe_number VARCHAR(40) NOT NULL,
  quotation_id BIGINT UNSIGNED NOT NULL, quotation_number VARCHAR(80) NOT NULL,
  requester_id BIGINT UNSIGNED NOT NULL, requester_name VARCHAR(120) NOT NULL,
  reason TEXT NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  reviewer_id BIGINT UNSIGNED NULL, revision_number VARCHAR(80) NULL,
  seen BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL, INDEX revision_status(status,id)
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_archives (
  quotation_id BIGINT UNSIGNED PRIMARY KEY, rfe_number VARCHAR(40) NOT NULL,
  quotation_number VARCHAR(80) NOT NULL, snapshot JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
 )`);
}

export function revisionRoutes(app,{pool,wrap,requireRole,readRfes}){
 const invalid=message=>Object.assign(Error(message),{status:400});
 app.get('/api/notifications',wrap(async(req,res)=>{
  const admin=req.user.role==='ADMIN';
  const [rows]=await pool.query(`SELECT * FROM quotation_revision_requests WHERE ${admin?"status='PENDING' OR requester_id=?":"requester_id=?"} ORDER BY id DESC LIMIT 100`,[req.user.id]);
  const workflow=await workflowNotifications(pool,req.user);
  const unread=rows.filter(row=>admin&&row.status==='PENDING'||row.requester_id===req.user.id&&row.status!=='PENDING'&&!row.seen).length+workflow.filter(row=>!row.seen).length;
  const combined=[...rows.map(row=>({...row,kind:'REVISION'})),...workflow].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  res.json({rows:combined,unread});
 }));
 app.post('/api/notifications/:id/read',wrap(async(req,res)=>{
  if(/^workflow-\d+$/.test(req.params.id)){
   await pool.query('UPDATE workflow_notifications SET seen=TRUE WHERE id=? AND user_id=?',[req.params.id.slice(9),req.user.id]);
   return res.json({ok:true});
  }
  await pool.query('UPDATE quotation_revision_requests SET seen=TRUE WHERE id=? AND requester_id=? AND status<>?', [req.params.id,req.user.id,'PENDING']);
  res.json({ok:true});
 }));
 app.get('/api/rfes/:number/quotation-versions',wrap(async(req,res)=>{
  if(!req.user.permissions?.quoteView) return res.status(403).json({error:'Tidak memiliki akses quotation.'});
  const [rows]=await pool.query('SELECT quotation_id,quotation_number,snapshot FROM quotation_archives WHERE rfe_number=? ORDER BY quotation_id DESC',[req.params.number]);
  res.json(rows.map(row=>({...row,snapshot:typeof row.snapshot==='string'?JSON.parse(row.snapshot):row.snapshot})));
 }));
 app.post('/api/rfes/:number/revision-requests',requireRole('MARKETING','ESTIMATOR'),wrap(async(req,res)=>{
  const reason=req.body?.reason;
  if(typeof reason!=='string'||!reason.trim()||reason.trim().length>2000) throw invalid('Isi alasan revisi (maksimal 2000 karakter).');
  const c=await pool.getConnection();
  try{
   await c.beginTransaction();
   const [[r]]=await c.query('SELECT id,status FROM rfes WHERE request_number=? FOR UPDATE',[req.params.number]);
   if(!r||r.status!=='DONE') throw invalid('Revisi hanya untuk quotation berstatus DONE.');
   const [[q]]=await c.query('SELECT id,quotation_number FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]);
   if(!q) throw invalid('Quotation tidak ditemukan.');
   const [pending]=await c.query("SELECT id FROM quotation_revision_requests WHERE quotation_id=? AND status='PENDING'",[q.id]);
   if(pending.length) throw invalid('Pengajuan revisi quotation ini masih menunggu persetujuan Admin.');
   await c.query('INSERT INTO quotation_revision_requests(rfe_number,quotation_id,quotation_number,requester_id,requester_name,reason) VALUES(?,?,?,?,?,?)',[req.params.number,q.id,q.quotation_number,req.user.id,req.user.name,reason.trim()]);
   await logActivity(c,req.user,req.params.number,'Ajukan revisi quotation','DONE','DONE',reason.trim());
   await c.commit();res.status(201).json({ok:true});
  }catch(error){await c.rollback();throw error;}finally{c.release();}
 }));
 app.post('/api/revision-requests/:id/decision',requireRole('ADMIN'),wrap(async(req,res)=>{
  if(!['APPROVED','REJECTED'].includes(req.body?.decision)) throw invalid('Keputusan tidak valid.');
  const c=await pool.getConnection();
  try{
   await c.beginTransaction();
   const [[lookup]]=await c.query('SELECT rfe_number FROM quotation_revision_requests WHERE id=?',[req.params.id]);
   if(!lookup) throw invalid('Pengajuan tidak ditemukan.');
   const [[r]]=await c.query('SELECT * FROM rfes WHERE request_number=? FOR UPDATE',[lookup.rfe_number]);
   const [[request]]=await c.query('SELECT * FROM quotation_revision_requests WHERE id=? FOR UPDATE',[req.params.id]);
   if(request.status!=='PENDING') throw invalid('Pengajuan sudah diproses.');
   let revisionNumber=null;
   if(req.body.decision==='APPROVED'){
    if(!r||r.status!=='DONE') throw invalid('Quotation sumber harus masih berstatus DONE.');
    const [[q]]=await c.query('SELECT * FROM quotations WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[r.id]);
    if(!q||q.id!==request.quotation_id) throw invalid('Versi quotation sumber sudah berubah.');
    const snapshot=(await readRfes(c)).find(row=>row.number===lookup.rfe_number);
    await c.query('INSERT INTO quotation_archives(quotation_id,rfe_number,quotation_number,snapshot) VALUES(?,?,?,?)',[q.id,lookup.rfe_number,q.quotation_number,JSON.stringify(snapshot)]);
    const base=q.quotation_number.replace(/ Rev \d+$/i,'');
    const revision=Number(q.quotation_number.match(/ Rev (\d+)$/i)?.[1]||0)+1;
    revisionNumber=base+' Rev '+String(revision).padStart(2,'0');
    const [insert]=await c.query('INSERT INTO quotations(rfe_id,quotation_number,quote_date) VALUES(?,?,?)',[r.id,revisionNumber,q.quote_date]);
    await c.query('INSERT INTO quotation_items(quotation_id,item_id,rfe_id,quantity,unit_price,discount_pct) SELECT ?,item_id,rfe_id,quantity,unit_price,discount_pct FROM quotation_items WHERE quotation_id=?',[insert.insertId,q.id]);
    await c.query('INSERT INTO purchase_orders(quotation_id,po_number) SELECT ?,po_number FROM purchase_orders WHERE quotation_id=?',[insert.insertId,q.id]);
    await c.query("UPDATE rfes SET status='OUTSTANDING' WHERE id=?",[r.id]);
    await c.query("INSERT INTO status_history(rfe_id,user_id,old_status,new_status,reason) VALUES(?,?,'DONE','OUTSTANDING',?)",[r.id,req.user.id,'Revisi disetujui: '+revisionNumber]);
   }
   await c.query('UPDATE quotation_revision_requests SET status=?,reviewer_id=?,revision_number=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?',[req.body.decision,req.user.id,revisionNumber,request.id]);
   await logActivity(c,req.user,lookup.rfe_number,req.body.decision==='APPROVED'?'Setujui revisi quotation':'Tolak revisi quotation','DONE',revisionNumber?'OUTSTANDING':'DONE',request.reason+(revisionNumber?' · '+revisionNumber:''));
   await c.commit();res.json({ok:true,revisionNumber});
  }catch(error){await c.rollback();throw error;}finally{c.release();}
 }));
}
