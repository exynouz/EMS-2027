export async function ensureActivityTable(connection) {
 await connection.query(`CREATE TABLE IF NOT EXISTS activity_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  legacy_status_id BIGINT UNSIGNED NULL UNIQUE,
  rfe_number VARCHAR(40) NOT NULL,
  actor_id BIGINT UNSIGNED NOT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_code VARCHAR(30) NOT NULL,
  action VARCHAR(80) NOT NULL,
  old_status VARCHAR(20) NULL,
  new_status VARCHAR(20) NULL,
  reason TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX activity_rfe (rfe_number,id)
 )`);
 await connection.query(`INSERT IGNORE INTO activity_history
  (legacy_status_id,rfe_number,actor_id,actor_name,actor_code,action,old_status,new_status,reason,created_at)
  SELECT h.id,r.request_number,u.id,u.name,COALESCE(u.code,''),
   CASE WHEN h.reason IS NOT NULL THEN 'Buka kembali RFE' WHEN h.old_status IS NULL THEN 'Buat RFE' ELSE 'Riwayat status' END,
   h.old_status,h.new_status,h.reason,h.changed_at
  FROM status_history h JOIN rfes r ON r.id=h.rfe_id JOIN users u ON u.id=h.user_id
  WHERE NOT EXISTS (SELECT 1 FROM activity_history a WHERE a.rfe_number=r.request_number)`);
}

export async function logActivity(connection,user,number,action,oldStatus=null,newStatus=null,reason=null) {
 await connection.query(`INSERT INTO activity_history
  (rfe_number,actor_id,actor_name,actor_code,action,old_status,new_status,reason) VALUES(?,?,?,?,?,?,?,?)`,
  [number,user.id,user.name,user.username,action,oldStatus,newStatus,reason]);
}
