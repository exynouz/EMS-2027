import {monitoringStatuses,nextFollowUp,jakartaToday,monitoringValues} from '../shared/monitoring.js';
import {logActivity} from './activity.js';
import {productRequestNumber} from '../shared/rfeNumber.js';

export async function ensureMonitoringTables(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_monitoring (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, quotation_id BIGINT UNSIGNED NOT NULL UNIQUE,
  status VARCHAR(30) NOT NULL DEFAULT 'Follow Up', entered_date DATE NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_followups (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, monitoring_id BIGINT UNSIGNED NOT NULL,
  sequence_no INT UNSIGNED NOT NULL, completed_date DATE NOT NULL, notes TEXT NOT NULL,
  actor_name VARCHAR(120) NOT NULL, actor_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE(monitoring_id,sequence_no)
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_item_monitoring (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, quotation_id BIGINT UNSIGNED NOT NULL,
  item_id BIGINT UNSIGNED NOT NULL, legacy_monitoring_id BIGINT UNSIGNED NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Follow Up', entered_date DATE NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE(quotation_id,item_id)
 )`);
 await pool.query(`CREATE TABLE IF NOT EXISTS quotation_item_followups (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, monitoring_id BIGINT UNSIGNED NOT NULL,
  sequence_no INT UNSIGNED NOT NULL, completed_date DATE NOT NULL, notes TEXT NOT NULL,
  actor_name VARCHAR(120) NOT NULL, actor_id BIGINT UNSIGNED NOT NULL,
  inherited BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE(monitoring_id,sequence_no)
 )`);
 // Keep the original quotation records intact and migrate their state once to each product.
 const [lossColumns]=await pool.query("SHOW COLUMNS FROM quotation_item_monitoring LIKE 'lost_reason'");
 if(!lossColumns.length) await pool.query("ALTER TABLE quotation_item_monitoring ADD COLUMN lost_reason VARCHAR(2000) NOT NULL DEFAULT '', ADD COLUMN competitor VARCHAR(200) NOT NULL DEFAULT ''");
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  await c.query(`INSERT IGNORE INTO quotation_item_monitoring(quotation_id,item_id,legacy_monitoring_id,status,entered_date)
   SELECT m.quotation_id,qi.item_id,m.id,m.status,m.entered_date FROM quotation_monitoring m
   JOIN quotation_items qi ON qi.quotation_id=m.quotation_id`);
  await c.query(`INSERT IGNORE INTO quotation_item_followups(monitoring_id,sequence_no,completed_date,notes,actor_name,actor_id,inherited,created_at)
   SELECT m.id,f.sequence_no,f.completed_date,f.notes,f.actor_name,f.actor_id,TRUE,f.created_at
   FROM quotation_item_monitoring m JOIN quotation_followups f ON f.monitoring_id=m.legacy_monitoring_id
   WHERE m.version=0`);
  await c.commit();
 }catch(error){await c.rollback();throw error;}finally{c.release();}
}

export async function registerMonitoring(connection,rfeId){
 await connection.query(`INSERT IGNORE INTO quotation_item_monitoring(quotation_id,item_id,entered_date)
  SELECT q.id,qi.item_id,? FROM quotations q JOIN rfes r ON r.id=q.rfe_id JOIN quotation_items qi ON qi.quotation_id=q.id
  WHERE r.id=? AND r.status='DONE' AND q.id=(SELECT MAX(q2.id) FROM quotations q2 WHERE q2.rfe_id=r.id)`,[jakartaToday(),rfeId]);
}

const base=`FROM quotation_item_monitoring m JOIN quotations q ON q.id=m.quotation_id
 JOIN quotation_items qi ON qi.quotation_id=m.quotation_id AND qi.item_id=m.item_id
 JOIN rfe_items i ON i.id=m.item_id JOIN products p ON p.id=i.product_id
 JOIN rfes r ON r.id=q.rfe_id JOIN clients c ON c.id=r.client_id JOIN contacts ct ON ct.id=r.contact_id
 JOIN users u ON u.id=r.marketing_id
 WHERE r.status='DONE' AND q.id=(SELECT MAX(q2.id) FROM quotations q2 WHERE q2.rfe_id=r.id)`;
const fields=`m.id,m.quotation_id,m.item_id,m.status,m.lost_reason,m.competitor,m.entered_date,m.version,q.quotation_number,q.quote_date,
 r.request_number rfe_number,c.name client,ct.name marketing,u.name owner,
 p.name product,i.description,i.dimensions,i.material,i.uom,qi.quantity qty,qi.unit_price price,qi.discount_pct discount,
 (SELECT COUNT(*) FROM rfe_items sibling WHERE sibling.rfe_id=r.id AND sibling.id<i.id) line_index,
 qi.quantity*qi.unit_price*(1-qi.discount_pct/100) total`;
function productRow(row){return {...row,item_number:productRequestNumber(row.rfe_number,row.line_index)};}
function mapFollowups(rows){return rows.map(row=>({id:row.id,sequence:row.sequence_no,date:row.completed_date,notes:row.notes,actor:row.actor_name,inherited:Boolean(row.inherited)}));}
const invalid=message=>Object.assign(Error(message),{status:400});
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;

export function monitoringRoutes(app,{pool,wrap,requirePermission}){
 const view=requirePermission('monitoringView','Tidak memiliki akses Monitoring.');
 const edit=requirePermission('monitoringEdit','Tidak memiliki akses untuk mengubah Monitoring.');
 app.get('/api/monitoring',view,wrap(async(req,res)=>{
  // Include existing DONE quotations once; future DONE transitions register within their transaction.
  await pool.query(`INSERT IGNORE INTO quotation_item_monitoring(quotation_id,item_id,entered_date)
   SELECT q.id,qi.item_id,COALESCE((SELECT DATE(MAX(h.changed_at)) FROM status_history h WHERE h.rfe_id=r.id AND h.new_status='DONE'),q.quote_date)
   FROM quotations q JOIN rfes r ON r.id=q.rfe_id JOIN quotation_items qi ON qi.quotation_id=q.id WHERE r.status='DONE'
   AND q.id=(SELECT MAX(q2.id) FROM quotations q2 WHERE q2.rfe_id=r.id)`);
  const page=Math.max(1,Math.min(100000,parseInt(req.query.page,10)||1));
  const search=String(req.query.search||'').trim().slice(0,200);
  const status=String(req.query.status||'');
  if(status&&!monitoringStatuses.includes(status)) throw invalid('Status Monitoring tidak valid.');
  let extra='';const params=[];
  if(search){extra+=' AND (q.quotation_number LIKE ? OR r.request_number LIKE ? OR c.name LIKE ? OR ct.name LIKE ? OR p.name LIKE ? OR i.description LIKE ? OR CONCAT(r.request_number,\'-\',LPAD((SELECT COUNT(*) FROM rfe_items s WHERE s.rfe_id=r.id AND s.id<=i.id),2,\'0\')) LIKE ?)';params.push(...Array(7).fill('%'+search+'%'));}
  if(status){extra+=' AND m.status=?';params.push(status);}
  const [[{total}]]=await pool.query('SELECT COUNT(*) total '+base+extra,params);
  const [rows]=await pool.query('SELECT '+fields+' '+base+extra+' ORDER BY m.id DESC LIMIT 25 OFFSET ?',[...params,(page-1)*25]);
  const [followups]=rows.length?await pool.query('SELECT * FROM quotation_item_followups WHERE monitoring_id IN (?) ORDER BY sequence_no',[rows.map(row=>row.id)]):[[]];
  const [summary]=await pool.query('SELECT m.status,COUNT(*) count '+base+' GROUP BY m.status');
  const amount='qi.quantity*qi.unit_price*(1-qi.discount_pct/100)';
  const [[metrics]]=await pool.query(`SELECT COUNT(*) totalItems,COUNT(DISTINCT q.id) quotationCount,
   COALESCE(SUM(${amount}),0) totalValue,
   COALESCE(SUM(CASE WHEN m.status IN ('Follow Up','Negotiation','Waiting for PO') THEN ${amount} ELSE 0 END),0) activeValue,
   COALESCE(SUM(${amount}*CASE m.status WHEN 'Follow Up' THEN 0.4 WHEN 'Negotiation' THEN 0.6 WHEN 'Waiting for PO' THEN 0.9 WHEN 'Won' THEN 1 ELSE 0 END),0) weightedValue,
   COALESCE(SUM(CASE WHEN m.status='Won' THEN ${amount} ELSE 0 END),0) wonValue,
   COALESCE(SUM(CASE WHEN m.status='Lost / Cancelled' THEN ${amount} ELSE 0 END),0) lostValue,
   COALESCE(SUM(m.status='Won'),0) wonCount,
   COALESCE(SUM(m.status='Lost / Cancelled'),0) lostCount ${base}`);
  metrics.winRate=metrics.wonCount+metrics.lostCount?metrics.wonCount/(metrics.wonCount+metrics.lostCount):0;
  res.json({rows:rows.map(row=>{const fu=mapFollowups(followups.filter(item=>item.monitoring_id===row.id));return {...productRow(row),...monitoringValues(row.status,row.total),followups:fu,next:nextFollowUp(row.entered_date,fu,row.status)};}),total,page,pageSize:25,summary,metrics});
 }));
 app.get('/api/monitoring-analytics',view,wrap(async(req,res)=>{
  const [rows]=await pool.query(`SELECT COALESCE(m.status,'Follow Up') status,TRIM(ct.name) sales,
   COUNT(*) count,SUM(qi.quantity*qi.unit_price*(1-qi.discount_pct/100)) value
   FROM quotation_items qi JOIN quotations q ON q.id=qi.quotation_id
   JOIN rfes r ON r.id=q.rfe_id JOIN contacts ct ON ct.id=r.contact_id
   LEFT JOIN quotation_item_monitoring m ON m.quotation_id=q.id AND m.item_id=qi.item_id
   WHERE r.status='DONE' AND q.id=(SELECT MAX(q2.id) FROM quotations q2 WHERE q2.rfe_id=r.id)
   GROUP BY COALESCE(m.status,'Follow Up'),TRIM(ct.name)`);
  res.json({rows});
 }));
 app.get('/api/monitoring/:id',view,wrap(async(req,res)=>{
  const [[row]]=await pool.query('SELECT '+fields+' '+base+' AND m.id=?',[req.params.id]);
  if(!row) throw Object.assign(Error('Quotation Monitoring tidak tersedia atau belum DONE.'),{status:404});
  const [fu]=await pool.query('SELECT * FROM quotation_item_followups WHERE monitoring_id=? ORDER BY sequence_no',[row.id]);
  const followups=mapFollowups(fu);
  res.json({...productRow(row),...monitoringValues(row.status,row.total),followups,next:nextFollowUp(row.entered_date,followups,row.status)});
 }));
 app.patch('/api/monitoring/:id',view,edit,wrap(async(req,res)=>{
  const payload=req.body||{};
  if(!monitoringStatuses.includes(payload.status)||!Number.isInteger(payload.version)) throw invalid('Status atau versi Monitoring tidak valid.');
  const c=await pool.getConnection();
  try{
   await c.beginTransaction();
   const [[lookup]]=await c.query('SELECT q.rfe_id FROM quotation_item_monitoring m JOIN quotations q ON q.id=m.quotation_id WHERE m.id=?',[req.params.id]);
   if(!lookup) throw invalid('Monitoring tidak ditemukan.');
   const [[r]]=await c.query('SELECT id,status,request_number FROM rfes WHERE id=? FOR UPDATE',[lookup.rfe_id]);
   const [[latest]]=await c.query('SELECT MAX(id) id FROM quotations WHERE rfe_id=?',[r.id]);
   const [[m]]=await c.query('SELECT * FROM quotation_item_monitoring WHERE id=? FOR UPDATE',[req.params.id]);
   if(r.status!=='DONE'||latest.id!==m.quotation_id) throw invalid('Monitoring hanya dapat diubah untuk quotation DONE versi terbaru.');
   if(m.version!==payload.version) throw Object.assign(Error('Monitoring sudah diperbarui pengguna lain. Tutup dan buka detail kembali.'),{status:409});
   const lostReason=payload.lostReason??m.lost_reason;
   const competitor=payload.competitor??m.competitor;
   if(typeof lostReason!=='string'||lostReason.length>2000||typeof competitor!=='string'||competitor.length>200) throw invalid('Alasan Lost atau kompetitor tidak valid.');
   if(payload.status==='Lost / Cancelled'&&!lostReason.trim()) throw invalid('Isi alasan Lost / Cancelled.');
   const [rows]=await c.query('SELECT * FROM quotation_item_followups WHERE monitoring_id=? ORDER BY sequence_no',[m.id]);
   const [[item]]=await c.query('SELECT COUNT(*) line FROM rfe_items WHERE rfe_id=? AND id<=?',[r.id,m.item_id]);
   let reason=productRequestNumber(r.request_number,item.line-1)+' · Status: '+m.status+' → '+payload.status;
   if(payload.followup!==undefined){
    const f=payload.followup;
    if(!f||typeof f.notes!=='string'||!f.notes.trim()||f.notes.trim().length>5000||!validDate(f.date)) throw invalid('Isi tanggal dan catatan follow-up (maksimal 5000 karakter).');
    if(['Won','Lost / Cancelled'].includes(m.status)) throw invalid('Ubah status Monitoring menjadi aktif sebelum mencatat follow-up.');
    if(rows.length>=3) throw invalid('Maksimal tiga follow-up per produk dalam quotation.');
    if(f.date>jakartaToday()||f.date<(rows.at(-1)?.completed_date||m.entered_date)) throw invalid('Tanggal follow-up harus berurutan, sejak masuk Monitoring sampai hari ini.');
    await c.query('INSERT INTO quotation_item_followups(monitoring_id,sequence_no,completed_date,notes,actor_name,actor_id) VALUES(?,?,?,?,?,?)',[m.id,rows.length+1,f.date,f.notes.trim(),req.user.name,req.user.id]);
    reason+=' · FU '+(rows.length+1)+' ('+f.date+'): '+f.notes.trim();
   }
   await c.query('UPDATE quotation_item_monitoring SET status=?,lost_reason=?,competitor=?,version=version+1 WHERE id=?',[payload.status,lostReason.trim(),competitor.trim(),m.id]);
   if(lostReason.trim()!==m.lost_reason||competitor.trim()!==m.competitor) reason+=' · Alasan: '+lostReason.trim()+' · Kompetitor: '+competitor.trim();
   await logActivity(c,req.user,r.request_number,'Update Monitoring',m.status,payload.status,reason);
   await c.commit();res.json({ok:true});
  }catch(error){await c.rollback();throw error;}finally{c.release();}
 }));
}
