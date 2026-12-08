import {readFile} from 'node:fs/promises';
import mysql from 'mysql2/promise';
import {config} from './db.js';
import {randomBytes,scryptSync} from 'node:crypto';
const connection=await mysql.createConnection({...config,database:undefined,multipleStatements:true});
try {
 if(!/^[a-zA-Z0-9_]+$/.test(config.database)) throw Error('Nama database tidak valid');
 const sql=(await readFile(new URL('../database.sql',import.meta.url),'utf8')).replaceAll('ems2026',config.database);
 await connection.query(sql);
 await connection.query('USE `'+config.database+'`');
 const [reasonColumns]=await connection.query("SHOW COLUMNS FROM status_history LIKE 'reason'");
 if(!reasonColumns.length) await connection.query('ALTER TABLE status_history ADD COLUMN reason TEXT NULL');
 const [noteColumns]=await connection.query("SHOW COLUMNS FROM rfes LIKE 'quotation_notes'");
 if(!noteColumns.length) await connection.query('ALTER TABLE rfes ADD COLUMN quotation_notes TEXT NULL');
 const [columns]=await connection.query("SHOW COLUMNS FROM users LIKE 'password_hash'");
 if(!columns.length) await connection.query('ALTER TABLE users ADD COLUMN password_hash VARCHAR(128), ADD COLUMN password_salt VARCHAR(32)');
 const [mcpColumns]=await connection.query("SHOW COLUMNS FROM users LIKE 'must_change_password'");
 if(!mcpColumns.length) await connection.query('ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE');
 const [statusCol]=await connection.query("SHOW COLUMNS FROM rfes LIKE 'status'");
 if(statusCol[0]&&!statusCol[0].Type.includes("'OUTSTANDING'")){
  await connection.query("ALTER TABLE rfes MODIFY COLUMN status ENUM('OPEN','OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE') NOT NULL DEFAULT 'OUTSTANDING'");
  await connection.query("UPDATE rfes SET status='OUTSTANDING' WHERE status='OPEN'");
  await connection.query("UPDATE status_history SET old_status='OUTSTANDING' WHERE old_status='OPEN'");
  await connection.query("UPDATE status_history SET new_status='OUTSTANDING' WHERE new_status='OPEN'");
  await connection.query("ALTER TABLE rfes MODIFY COLUMN status ENUM('OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE') NOT NULL DEFAULT 'OUTSTANDING'");
 }
 await connection.query('CREATE TABLE IF NOT EXISTS sessions (token VARCHAR(64) PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, expires BIGINT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id))');
 await connection.query('CREATE TABLE IF NOT EXISTS role_permissions (role VARCHAR(30) PRIMARY KEY, permissions JSON NOT NULL)');
 for(const [code,name,role,password] of [['admin','Administrator','ADMIN','Admin123!'],['PUR01','Purchaser','PURCHASER',null]]){
  const salt=randomBytes(16).toString('hex');
  await connection.query('INSERT IGNORE INTO users(name,code,role,password_hash,password_salt) VALUES(?,?,?,?,?)',[name,code,role,password?scryptSync(password,salt,64).toString('hex'):null,password?salt:null]);
 }
 console.log('Database '+config.database+' siap. Schema database.sql dan akun lokal sudah terpasang.');
} finally {await connection.end(); }
