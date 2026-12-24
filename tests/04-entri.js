const auto=require('./auto.js');const {chromium,devices}=require('playwright');const fs=require('fs');const URL=process.env.URL||'http://localhost:8765/',PIN=process.env.PIN||'uji-1234',POOL=process.env.POOL||'P3';
(async()=>{const pilihPool=async(pg,id)=>{await pg.click('#en-pool');await pg.fill('#en-pq',id);await pg.click(`#en-pl [data-pool="${id}"]`);await pg.waitForTimeout(200)};
const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const ctx=await b.newContext({viewport:{width:1400,height:1000}});await ctx.addInitScript(()=>{window.SV_TUNDA=45000});const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});p.on('dialog',d=>d.accept());
await p.goto(URL);await p.waitForTimeout(3500);const T=id=>p.evaluate(i=>document.getElementById(i)?.textContent||'',id);
ok(/Contoh data/.test(await T('hs'))||/lembar diary/.test(await T('hs-sub')),'dashboard Hasil survei langsung tampil (contoh data berlabel bila belum ada diary)');await p.click('#tng [data-g="isi"]');await p.waitForTimeout(300);
// masuk
await pilihPool(p,POOL);await p.fill('#en-pin',PIN);await p.fill('#en-enm','Uji Otomatis');await p.click('#en-login button[type=submit]');await p.waitForTimeout(1500);
ok(/admin/.test(await T('en-st')),'masuk dengan PIN → '+(await T('en-st')).replace(/\n/g,' | '));
// F1
await p.click('.tab[data-tab=f1]');const set=async(k,v)=>{const el=p.locator(`#en-body [data-k="${k}"]`).first();const tag=await el.evaluate(e=>e.type==='hidden'?'SEG':e.tagName);if(tag==='SEG')await p.click(`#en-body .seg[data-seg="${k}"] button[data-v="${v}"]`);else if(tag==='SELECT')await el.selectOption(v);else await el.fill(String(v))};
for(const [k,v] of [['perusahaan','PT Uji Rahasia'],['nama_pool','Pool Uji'],['kab','Subang'],['prov','Jawa Barat'],['lat','-6.2637'],['lon','107.1758'],['jenis_usaha','3pl'],['pola','P'],['hdv_rigid','20'],['hdv_tt','40'],['pln_va','197000'],['jarak_gardu_m','150']])await set(k,v);
await p.locator('#en-body [data-k=komoditas] input[value="6"]').check();
const f1c=await T('f1-calc');ok(/60 unit/.test(f1c)&&/Sukatani · 2,9 km/.test(f1c)&&/120 MVA/.test(f1c)&&/197 kVA/.test(f1c),'F1 hitung otomatis: armada, GI terdekat, kapasitas GI, daya tersambung → '+f1c.replace(/\n/g,' ').slice(0,150));
await p.click('#f1f button[type=submit]:not([data-next])');await p.waitForTimeout(300);ok(await p.evaluate(()=>[...document.querySelectorAll('#f1f details.sec')].every(d=>/s-(ok|isi|kosong)/.test(d.className))&&/s-(ok|isi)/.test(document.querySelector('#f1f details.sec').className)&&document.querySelector('#en-alur [data-tab=f1]').classList.contains('s-ok')),'F1 tersimpan: langkah 1 hijau, tiap bagian diberi warna isian');
// F2: dua truk
await p.click('.tab[data-tab=f2]');
for(const t of [{kelas:'H',status:'U',jenis:'T',bodi:'car carrier',bbm:'S',kml:3.2,pola:'P',komoditas:'6',parkir:'A'},{kelas:'H',status:'U',jenis:'R',bodi:'box',bbm:'S',kml:4.0,pola:'P',komoditas:'6',parkir:'A'}]){for(const [k,v] of Object.entries(t))await set(k,v);await p.click('#f2f button[data-lagi]');await p.waitForTimeout(250)}
ok((await p.locator('#en-tkl .tk[data-truk]:not([data-truk="+"])').count())===2,'F2: dua truk terdaftar di daftar truk pool, kode otomatis '+(await p.locator('#en-tkl .tk .tkn b').allInnerTexts()).join(', '));
// F3 hari 1 truk 1
ok((await T('en-tkl')).includes('0 dari 14 lembar'),'daftar truk: 0 dari 14 lembar');
await p.click('.tab[data-tab=f3]');await p.waitForTimeout(300);ok(await p.evaluate(P=>document.querySelector('#en-tkl .tk.on').dataset.truk===P+'-001'&&document.querySelector('#f3-h button.on').textContent==='1',POOL),'langkah 3 membuka diary truk pertama, hari 1');
ok((await p.inputValue('#e-odo_awal'))==='','F3 hari 1: odometer awal kosong, diisi dari dasbor truk');await set('odo_awal',120000);
await set('mulai','06.00');
const trip=async(i,o)=>{for(const [k,v] of Object.entries(o)){const el=p.locator(`#f3-rows .tr[data-i="${i}"] [data-k="${k}"]`);if((await el.evaluate(e=>e.tagName))==='SELECT')await el.selectOption(v);else await el.fill(String(v))}};
await trip(0,{b:'06.30',ke:'Pelabuhan Patimban',t:'08.00',odo:120060,keg:'1',lama:90,muat:'K'});
await trip(1,{b:'09.30',dari:'Patimban',ke:'Cikarang',t:'12.30',odo:120170,keg:'2',lama:60,muat:'P'});
await p.click('#f3-add');await trip(2,{b:'13.30',dari:'Cikarang',ke:'Pool',t:'17.45',odo:120285,keg:'6',muat:'K'});
await set('odo_akhir',120285);await set('tiba_parkir','17.45');await set('parkir','A');
let chk=await T('f3-chk');ok(/285 km/.test(chk)&&/Lolos/.test(chk)&&/342 kWh/.test(chk),'F3 cek logika langsung: 285 km, lolos, setara 342 kWh');
// buat salah: odometer turun
await trip(1,{odo:120010});chk=await T('f3-chk');ok(/odometer turun/.test(chk)&&/Kualitas B/.test(chk),'F3 mendeteksi odometer turun → saran kualitas B');await trip(1,{odo:120170});
await p.click('#f3f button[data-next]');await p.waitForTimeout(400);
ok((await p.evaluate(()=>document.querySelector('#f3-h button.on').textContent))==='2'&&(await p.inputValue('#e-odo_awal'))==='120285','simpan & lanjut → hari 2, odometer awal 120285 dari hari 1');
// hari 2: lewat tengah malam + parkir di luar pool
await set('mulai','07.00');await trip(0,{b:'07.15',ke:'Karawang',t:'10.00',odo:120400,keg:'2',lama:45,muat:'P'});await trip(1,{b:'11.00',dari:'Karawang',ke:'Patimban',t:'01.20+1',odo:120650,keg:'1',lama:30,muat:'S'});
await set('odo_akhir',120650);await set('tiba_parkir','01.20+1');await set('parkir','B');await set('lokasi_parkir','Patimban');
chk=await T('f3-chk');ok(/365 km/.test(chk)&&/01\.20 \(\+1\)/.test(chk),'F3 menangani jam lewat tengah malam: 365 km, parkir 01.20 (+1)');console.log('   cek:',chk.replace(/\n+/g,' | ').slice(0,260));
await p.click('#f3f button[type=submit]:not([data-next])');await p.waitForTimeout(300);
// hari tidak jalan untuk truk 2
await p.click(`#en-tkl [data-truk="${POOL}-002"]`);await p.waitForTimeout(300);await set('status','T');await set('alasan','servis');await p.click('#f3f button[type=submit]:not([data-next])');await p.waitForTimeout(300);
// unggah
ok(/6\s+entri menunggu/.test(await T('en-st')),'entri menunggu unggah: '+(await T('en-st')).replace(/\n/g,' | '));
await p.click('#en-sync');await p.waitForTimeout(2500);ok(/Semua entri sudah terunggah/.test(await T('en-st')),'Unggah sekarang → '+(await T('en-st')).replace(/\n/g,' | '));
// hasil & monitoring ikut berubah
const hs=await T('hs');ok(/3 \/ 3\.500/.test(hs)&&/Berapa jauh truk berjalan/i.test(hs)&&/Di mana truk bermalam/i.test(hs)&&/Kebutuhan daya tiap pool/i.test(hs)&&!/NaN|undefined|Infinity/.test(hs),'Hasil survei terisi otomatis, tanpa NaN');
ok(/3 \/ 3\.500/.test(await T('hs'))&&/dihitung otomatis/.test(await T('mon-sub')),'Monitoring ikut terhitung dari entri: '+(await T('mon-sub')));
const row=await p.evaluate(P=>[...document.querySelectorAll('#hs .pane[data-pane=daya] table tbody tr')].map(r=>r.innerText.replace(/\t/g,' | ')).find(t=>t.startsWith(P)),POOL);console.log('   pool:',row);
ok(/60/.test(row)&&/197/.test(row)&&/Sukatani/.test(row),'tabel kebutuhan daya pool memakai armada F1, daya PLN, dan GI terdekat');
{const x=await p.evaluate(P=>{const q=s=>document.querySelector(s),tg=q('#sv-tg .pane[data-pane=tugas]'),row=[...tg.querySelectorAll('tbody tr')].find(r=>r.cells[0].textContent.startsWith(P));return{sim:q('#hs .sim').innerText,rek:document.querySelectorAll('#hs .rek li').length,kcl:!!q('#hs .kcl'),row:row.innerText.replace(/\s+/g,' '),cek:tg.querySelector('.cek').innerText.replace(/\s+/g,' '),todo:[...tg.querySelectorAll('.todo li')].map(l=>l.innerText.replace(/\s+/g,' ')).join(' / ')}},POOL);
 ok(/Hasil sementara · 3 dari 3\.500/.test(x.sim)&&/% hari operasi cocok/.test(x.sim)&&!/Belum bisa disimpulkan/.test(x.sim)&&!x.kcl&&x.rek>=2,'begitu ada entri, hasil dan rekomendasi langsung tampil (hasil sementara, '+x.rek+' rekomendasi)');
 ok(/2 \/ 50/.test(x.row)&&/Berjalan/.test(x.row)&&/Daftarkan 48 truk lagi/.test(x.row)&&/lembar diary lagi/.test(x.row),'daftar tugas mengikuti entri: '+x.row.slice(0,150));
 ok(/1 \/ 10/.test(x.cek)&&/2 \/ 500/.test(x.cek)&&new RegExp(POOL+' · Daftarkan 48 truk lagi').test(x.todo),'ketentuan RFP dan urutan tugas ikut terhitung')}
// pengunjung tanpa PIN: lihat hasil, tidak lihat identitas
const c2=await b.newContext({viewport:{width:1400,height:1000}});const v=auto(await c2.newPage());await v.goto(URL);await v.waitForTimeout(3500);await v.click('#tng [data-g="isi"]');await v.waitForTimeout(300);
const pub=await v.evaluate(P=>({hs:document.getElementById('hs').textContent+document.getElementById('sv-tg').textContent,st:surveiDebug.state(),html:document.body.textContent}),POOL);
ok(/3 \/ 3\.500/.test(pub.hs)&&!pub.st.auth,'pengunjung tanpa PIN melihat hasil yang sama (mode baca)');
ok(!JSON.stringify(pub.st.S).includes('PT Uji Rahasia')&&!pub.html.includes('PT Uji Rahasia')&&!JSON.stringify(pub.st.S).includes('Uji Otomatis'),'nama perusahaan & enumerator TIDAK terkirim ke pengunjung tanpa PIN');
await pilihPool(v,POOL);await v.click('.tab[data-tab=f1]');await v.waitForTimeout(200);ok(await v.locator('#f1f button[data-next]').isDisabled()&&await v.locator('#f1f button[type=submit]:not([data-next])').isDisabled(),'tanpa PIN, profil pool tidak bisa ditimpa');
// luring: entri tetap aman
await ctx.route('**/api/survey',r=>r.abort());await p.click('.tab[data-tab=f3]');await p.click(`#en-tkl [data-truk="${POOL}-002"]`);await p.click('#f3-h button[data-h="2"]');await p.waitForTimeout(300);await set('status','T');await set('alasan','libur');await p.click('#f3f button[type=submit]:not([data-next])');await p.click('#en-sync');await p.waitForTimeout(1500);
ok(/1\s+entri menunggu unggah/.test(await T('en-st'))&&/aman di perangkat/.test(await T('en-msg')),'tanpa sinyal: entri tetap tersimpan → '+(await T('en-msg')).slice(0,90));
await ctx.unroute('**/api/survey');await p.reload();await p.waitForTimeout(4000);ok(/Semua entri sudah terunggah/.test(await T('en-st')),'sinyal kembali + muat ulang → entri tertunda terunggah otomatis');
ok(/4 \/ 3\.500/.test(await T('hs')),'hasil sekarang 4 truk-hari');
// CSV
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-csv=trip]')]);const csv=fs.readFileSync(await dl.path(),'utf8');ok(csv.split('\n').length===6&&/Pelabuhan Patimban/.test(csv),'unduh CSV perjalanan: '+(csv.split('\n').length-1)+' baris');
const [dk]=await Promise.all([p.waitForEvent('download'),p.click('[data-csv=kamus]')]);{const B=fs.readFileSync(await dk.path(),'utf8').split('\n').map(b=>b.split(',').slice(0,2).join(':')),K=await p.evaluate(()=>{const S=svSkema(),k=(f,L)=>L.map(x=>f+':'+x.k);return[...k('F1',S.F1.flatMap(s=>s[1])),...k('F2',S.F2),...k('F3',S.F3H.concat(S.F3F)),...k('F3-perjalanan',S.F3T)]}),H=K.filter(k=>!B.includes(k));ok(K.length>35&&!H.length,'unduh kamus data: menjelaskan seluruh '+K.length+' isian formulir '+H.join())}
await p.locator('#en').screenshot({path:'e-matrix.png'});
ok(errs.length===0,'tanpa galat JS '+errs.join(' | '));await b.close();process.exit(fail?1:0)})();
