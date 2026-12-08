import 'dotenv/config';
import mysql from 'mysql2/promise';
export const config={host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT)||3306,user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME||'ems2026',decimalNumbers:true,dateStrings:true};
export const pool=mysql.createPool({...config,connectionLimit:5});
