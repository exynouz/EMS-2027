import {pool} from './db.js';

// Fixed demo numbers make reruns safe and keep existing records untouched.
const clients=[
 ['PT Demo Nusantara Teknik','Budi Santoso','Jakarta'],
 ['PT Demo Baja Mandiri','Siti Rahma','Cikarang'],
 ['PT Demo Energi Persada','Andi Pratama','Surabaya'],
 ['PT Demo Pangan Sejahtera','Dewi Lestari','Bandung'],
 ['PT Demo Kimia Sentosa','Rizky Saputra','Tangerang'],
 ['PT Demo Maritim Indonesia','Maya Putri','Semarang'],
];
const products=[
 ['Rubber Expansion Joint','Flange joint untuk jalur cooling water','DN100','EPDM',1500000,'PN16'],
 ['Metal Expansion Joint','Bellows untuk pipa steam','DN150','SS316',4250000,'PN16'],
 ['Flexible Hose','Hose fleksibel dengan braided cover','1 inch x 1500 mm','SS304',875000,'PN25'],
 ['Rubber Gasket','Gasket flange full face','DN80 x 3 mm','NBR',125000,'PN16'],
 ['Butterfly Valve','Valve manual lever untuk air proses','DN200','Ductile Iron / EPDM',2850000,'PN16'],
 ['Pipe Support','Support pipa dengan rubber lining','DN100','Carbon Steel',450000,'N/A'],
];
const stages=['waiting','estimating','ready','quoted','done','noquote','closed','waiting','estimating','ready','done','quoted'];
const demoEstimators=['RZA','WID','ARI','MNR','YOG','ANF','IFA'];
const addDays=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
function demoEstimationDetails(date,stage,pce,dt,estimator){
 const done=stage!=='estimating';
 return {
  calculate:addDays(date,1),
  drawing:addDays(date,1),
  sample:done?addDays(date,2):'',
  priceDate:done?addDays(date,2):'',
  spec:done?addDays(date,3):'',
  estimator,
  pce,
  dt,
  done,
 };
}
const c=await pool.getConnection();
let created=0,skipped=0,backfilled=0;
try{
 await c.beginTransaction();
 const [users]=await c.query('SELECT id,code FROM users WHERE code IN (?,?)',['admin','PUR01']);
 const id=code=>{const u=users.find(u=>u.code===code);if(!u)throw Error('Jalankan npm run db:setup terlebih dahulu.');return u.id;};
 for(let n=0;n<stages.length;n++){
  const number='RFE-'+String(900001+n);
  const stage=stages[n];
  const date=`2027-11-${String(16+n).padStart(2,'0')}`;
  const [existing]=await c.query('SELECT id,request_date FROM rfes WHERE request_number=?',[number]);
  if(existing.length){
   if(stage!=='waiting'){
    const [[est]]=await c.query('SELECT pce_number,dt_estimate,status FROM estimates WHERE rfe_id=? ORDER BY id DESC LIMIT 1',[existing[0].id]);
    if(est){
     const [existingItems]=await c.query('SELECT i.id FROM rfe_items i LEFT JOIN item_estimation_details d ON d.item_id=i.id WHERE i.rfe_id=? AND d.item_id IS NULL ORDER BY i.id',[existing[0].id]);
     for(let j=0;j<existingItems.length;j++){
      const details=demoEstimationDetails(existing[0].request_date||date,est.status?stage:'estimating',est.pce_number,est.dt_estimate,demoEstimators[(n+j)%demoEstimators.length]);
      await c.query('INSERT IGNORE INTO item_estimation_details(item_id,details) VALUES(?,?)',[existingItems[j].id,JSON.stringify(details)]);
      backfilled++;
     }
    }
   }
   skipped++;continue;
  }
  const [name,pic,city]=clients[n%clients.length];
  const [found]=await c.query('SELECT id FROM clients WHERE name=? ORDER BY id LIMIT 1',[name]);
  let clientId=found[0]?.id;
  if(!clientId){const [result]=await c.query('INSERT INTO clients(name,address) VALUES(?,?)',[name,'Kawasan Industri Demo, '+city]);clientId=result.insertId;}
  const [contacts]=await c.query('SELECT id FROM contacts WHERE client_id=? AND name=? LIMIT 1',[clientId,pic]);
  let contactId=contacts[0]?.id;
  if(!contactId){const [result]=await c.query('INSERT INTO contacts(client_id,name,contact) VALUES(?,?,?)',[clientId,pic,`pic${n%clients.length+1}@example.com`]);contactId=result.insertId;}
  const status=stage==='done'?'DONE':stage==='noquote'?'NO QUOTE':stage==='closed'?'CLOSE':'OUTSTANDING';
  const [r]=await c.query('INSERT INTO rfes(request_number,request_date,client_id,contact_id,requestor,marketing_id,purchaser_id,status,reference_url) VALUES(?,?,?,?,?,?,?,?,?)',[number,date,clientId,contactId,pic,id('admin'),id('PUR01'),status,null]);
  const items=[];
  for(let j=0;j<1+n%3;j++){
   const [product,description,dimensions,material,price,pressure]=products[(n+j)%products.length];
   await c.query('INSERT INTO products(name) VALUES(?) ON DUPLICATE KEY UPDATE name=VALUES(name)',[product]);
   const [[p]]=await c.query('SELECT id FROM products WHERE name=?',[product]);
   const qty=2+(n+j)%7,discount=n%3===0?5:0;
   const [item]=await c.query('INSERT INTO rfe_items(rfe_id,product_id,description,dimensions,material,quantity,uom,part_number,pressure_rating,supporting_reference,has_reference,requested_lead_time,unit_price,discount_pct) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[r.insertId,p.id,description,dimensions,material,qty,'PCS',`DEMO-${n+1}-${j+1}`,pressure,`Drawing demo ${n+1}, revisi A`,true,'14 Days',price,discount]);
   items.push({id:item.insertId,qty,price,discount});
  }
  if(stage!=='waiting'){
   const done=stage!=='estimating';
   const pceNumber=`PCE-DEMO-${String(n+1).padStart(3,'0')}`;
   const dtEstimate=stage==='noquote'?'NQ':'7 Days';
   const [e]=await c.query('INSERT INTO estimates(rfe_id,estimator_id,pce_number,dt_estimate,status) VALUES(?,?,?,?,?)',[r.insertId,id('admin'),pceNumber,dtEstimate,done]);
   for(let j=0;j<items.length;j++){
    const item=items[j];
    await c.query('INSERT INTO estimate_items VALUES(?,?,?)',[e.insertId,item.id,r.insertId]);
    const details=demoEstimationDetails(date,stage,pceNumber,dtEstimate,demoEstimators[(n+j)%demoEstimators.length]);
    await c.query('INSERT INTO item_estimation_details(item_id,details) VALUES(?,?)',[item.id,JSON.stringify(details)]);
   }
  }
  if(['quoted','done'].includes(stage)){
   const [q]=await c.query('INSERT INTO quotations(rfe_id,quotation_number,quote_date) VALUES(?,?,?)',[r.insertId,`QTN-DEMO-${String(n+1).padStart(3,'0')}`,'2027-11-30']);
   for(const item of items)await c.query('INSERT INTO quotation_items VALUES(?,?,?,?,?,?)',[q.insertId,item.id,r.insertId,item.qty,item.price,item.discount]);
   if(stage==='done')await c.query('INSERT INTO purchase_orders(quotation_id,po_number) VALUES(?,?)',[q.insertId,`PO-DEMO-${String(n+1).padStart(3,'0')}`]);
  }
  await c.query('INSERT INTO status_history(rfe_id,user_id,old_status,new_status) VALUES(?,?,NULL,?)',[r.insertId,id('admin'),'OUTSTANDING']);
  if(status!=='OUTSTANDING')await c.query('INSERT INTO status_history(rfe_id,user_id,old_status,new_status) VALUES(?,?,?,?)',[r.insertId,id('admin'),'OUTSTANDING',status]);
  created++;
 }
 await c.commit();
 console.log(`Data dummy: ${created} RFE ditambahkan, ${skipped} nomor yang sudah ada dilewati, ${backfilled} detail estimasi dilengkapi.`);
}catch(error){await c.rollback();console.error(error.message);process.exitCode=1;}finally{c.release();await pool.end();}
