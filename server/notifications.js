export async function ensureNotificationTable(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS workflow_notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL,
  event_key VARCHAR(160) NOT NULL, kind VARCHAR(40) NOT NULL, rfe_number VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL, message TEXT NOT NULL, seen BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,event_key), INDEX notification_user(user_id,id)
 )`);
}

async function notify(connection,userId,key,kind,number,title,message){
 await connection.query('INSERT IGNORE INTO workflow_notifications(user_id,event_key,kind,rfe_number,title,message) VALUES(?,?,?,?,?,?)',[userId,key,kind,number,title,message]);
}

export async function notifyNewRfe(connection,rfeId,number){
 const [users]=await connection.query("SELECT id FROM users WHERE role='ESTIMATOR'");
 for(const user of users) await notify(connection,user.id,`new:${rfeId}`,'RFE_NEW',number,'RFE baru masuk',`${number} menunggu pengerjaan estimasi.`);
}

export async function notifyPceComplete(connection,rfe,estimateId){
 const [rows]=await connection.query('SELECT i.unit_price,d.details FROM rfe_items i LEFT JOIN item_estimation_details d ON d.item_id=i.id WHERE i.rfe_id=?',[rfe.id]);
 const complete=rows.length&&rows.every(row=>{
  const details=typeof row.details==='string'?JSON.parse(row.details):row.details;
  return row.unit_price>0&&details?.done!==false;
 });
 if(complete) await notify(connection,rfe.marketing_id,`pce:${estimateId}`,'PCE_COMPLETE',rfe.request_number,'PCE selesai, siap quotation',`Estimasi seluruh item ${rfe.request_number} selesai. Silakan siapkan quotation.`);
}

export async function refreshDeadlineNotifications(pool,user,now=new Date()){
 if(!['ADMIN','ESTIMATOR'].includes(user.role)) return;
 // Match the existing work queue: reminder after 1 day, overdue after 2 days (WIB).
 const [rows]=await pool.query(`SELECT r.id,r.request_number,r.request_date,
  (SELECT e.estimator_id FROM estimates e JOIN users u ON u.id=e.estimator_id AND u.role='ESTIMATOR' WHERE e.rfe_id=r.id ORDER BY e.id DESC LIMIT 1) estimator_id
  FROM rfes r WHERE r.status IN ('OUTSTANDING','SWG-TOBE-DONE')
  AND EXISTS(SELECT 1 FROM rfe_items i LEFT JOIN item_estimation_details d ON d.item_id=i.id
   WHERE i.rfe_id=r.id AND (i.unit_price<=0 OR JSON_EXTRACT(d.details,'$.done')=false
    OR (JSON_EXTRACT(d.details,'$.done') IS NULL AND NOT EXISTS(SELECT 1 FROM estimates e WHERE e.rfe_id=r.id AND e.status=1))))
 `);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(now);
 for(const row of rows){
  if(user.role==='ESTIMATOR'&&row.estimator_id&&row.estimator_id!==user.id) continue;
  const age=Math.floor((Date.parse(today+'T00:00:00Z')-Date.parse(row.request_date+'T00:00:00Z'))/86400000);
  if(age<1) continue;
  const overdue=age>=2;
  await notify(pool,user.id,`deadline:${row.id}:${overdue?'overdue':'soon'}`,overdue?'PCE_OVERDUE':'PCE_DUE',row.request_number,
   overdue?'Estimasi melewati tenggat':'Estimasi mendekati tenggat',
   `${row.request_number} belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.`);
 }
}

export async function workflowNotifications(pool,user){
 await refreshDeadlineNotifications(pool,user);
 const [rows]=await pool.query('SELECT id,kind,rfe_number,title,message,seen,created_at FROM workflow_notifications WHERE user_id=? ORDER BY id DESC LIMIT 100',[user.id]);
 return rows.map(row=>({...row,id:'workflow-'+row.id,reason:row.message}));
}
