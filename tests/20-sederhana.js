// web sederhana sesuai tujuan RFP, dengan data contoh (SEED=1: 54 truk × 7 hari di 3 pool contoh + rekap lapangan NKLBA):
// Survei (capaian) → Truk tersurvei (statistik per pola) → Pool tersurvei pola itu (jam & daya ngecas) → Truk (urut hari terjauh, saringan warna) → Detail truk (diary 7 hari sebagai infografik);
// Pool → Gardu induk (kapasitas, beban, sistem) → Lihat di peta. Angka layar sama persis dengan Laporan Akhir.
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/',PG=URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html';
(async()=>{const b=await chromium.launch();let n=0,f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?n++:f++};
for(const [name,opt] of [['laptop',{viewport:{width:1366,height:768}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(3500);
// 1. data: nama dan sistem GI seragam, data grid lengkap
let a=await p.evaluate(()=>{const K=D.GI.filter(g=>g.pr==='Kalimantan Barat');return{k:Object.keys(D),bytes:document.documentElement.outerHTML.length,pre:D.GI.filter(g=>/^(GI|GIS|GITET|GISTET)\s/i.test(g.n)).length,up:K.filter(g=>g.n===g.n.toUpperCase()&&!/\d/.test(g.n)).length,sy:[...new Set(K.map(g=>g.sy))].join(),beda:D.DP.filter(d=>{const G=D.GI.find(x=>x.id===d.gi_id);return G&&(G.n!==d.gi_n||(G.mva&&G.mva!==d.gi_mva))}).length}});
ok(['SYS','GI','DP','GD','LN','TR'].every(k=>a.k.includes(k))&&a.bytes<6e6&&!a.pre&&!a.up&&a.sy==='Khatulistiwa'&&!a.beda,name+`: data depo–gardu lengkap (${(a.bytes/1e6).toFixed(2)} MB); nama GI seragam, sistem Kalimantan Barat = Khatulistiwa`);
// 2. Survei: capaian dan statistik per pola
await p.goto(PG+'#survei');await p.reload();await p.waitForTimeout(2000);
const S=await p.evaluate(()=>{const L=svLaporan(),PO=svPola(),t=document.getElementById('ly-main').innerText;return{t,truk:L.cap.truk,hari:L.cap.hari,P:L.P.map(x=>x.pool),PO,pintu:[...document.querySelectorAll('#ly-main .ly-door')].map(e=>e.getAttribute('href'))}});
const idn=v=>new Intl.NumberFormat('id-ID').format(v);
ok(S.t.includes(idn(S.truk)+' dari 500')&&/Kelompok komoditas\s*\d+ dari 8/.test(S.t)&&!/3\.500|[Ll]embar catatan|Operator/.test(S.t),name+`: Survei: capaian ${S.truk}/500 truk dan komoditas; lembar catatan dan operator besar dihapus`);
await p.$eval('#ly-main .ly-capd > summary',e=>e.click());/* klik langsung: pembungkus auto.js sudah membuka <details> induknya, klik lewat p.click akan menutupnya lagi */await p.waitForTimeout(400);
const KM=await p.evaluate(()=>{const L=svLaporan(),d=document.querySelector('#ly-main .ly-capd'),ti=[...d.querySelectorAll('.ly-kmt')];return{buka:d.open,n:ti.length,ok:ti.filter(e=>e.classList.contains('ok')).length,ada:L.cap.kom.filter(k=>k[1]>0).length,ikon:ti.every(e=>e.querySelector('.ly-kmi svg')),bel:ti.filter(e=>!e.classList.contains('ok')).every(e=>/belum/.test(e.innerText)),sum:d.querySelector('.ly-kmd').innerText}});
ok(KM.buka&&KM.n===8&&KM.ok===KM.ada&&KM.ikon&&KM.bel&&new RegExp(KM.ada+' sudah.*'+(8-KM.ada)+' belum').test(KM.sum),name+`: komoditas diklik → 8 kotak bersimbol, ${KM.ok} sudah / ${KM.n-KM.ok} belum`);
await p.$eval('#ly-main .ly-kmt.ok > summary',e=>e.click());await p.waitForTimeout(300);
ok(await p.evaluate(()=>/Sudah tersurvei: [\d.]+ truk/.test(document.querySelector('#ly-main .ly-kmt.ok').innerText)),name+': komoditas yang sudah → jumlah truk dan pool');
ok(!/menurut pola/.test(S.t),name+': statistik per pola tidak lagi di Survei (pindah ke Truk tersurvei)');
ok(S.P.length>=4&&S.pintu.length===0&&!/Pool tersurvei/.test(S.t),name+': Survei tidak lagi mendaftar pool; pool dibuka dari Truk tersurvei ('+S.P.join(', ')+')');
// 3. "Truk tersurvei" → statistik per pola dulu → pool tersurvei pola itu → profil pool → truk pool → (detail truk di langkah 5)
await p.click('#ly-main a[href="#truk"]');await p.waitForTimeout(500);
const T0=await p.evaluate(()=>{const T=svTrukSemua(),PO=svPola();return{t:document.getElementById('ly-main').innerText,pintu:[...document.querySelectorAll('#ly-main .ly-door')].map(e=>e.getAttribute('href')),row:document.querySelectorAll('#ly-main .ly-row').length,
 /* tiap pola berisi pintu ke pool yang punya truk pola itu, tepat sesuai data */
 pp:[...document.querySelectorAll('#ly-main details.ly-pola')].every((el,i)=>{const k=PO[i].k,want=[...new Set(T.filter(t=>t.polas.includes(k)).map(t=>t.pool))].sort(),got=[...el.querySelectorAll('a.ly-door')].map(a=>a.getAttribute('href').replace('#pool/','')).sort();return JSON.stringify(want)===JSON.stringify(got)})}});
ok(p.url().endsWith('#truk')&&/menurut pola/.test(T0.t)&&!T0.row&&S.PO.length===3&&S.PO.every(x=>x.hari>0&&x.km&&T0.t.includes(x.nama)&&T0.t.includes('median '+idn(Math.round(x.km.med))+' km'))&&T0.pp&&T0.pintu.length>0&&T0.pintu.every(h=>/^#pool\/[^/]+$/.test(h)),name+': klik "Truk tersurvei" → statistik per pola dulu (pelabuhan, quasi-shuttle, regional) dengan pintu ke pool tersurvei tiap pola: '+S.PO.map(x=>x.nama+' median '+(x.km&&x.km.med)+' km').join(' · '));
const TL=await p.evaluate(()=>{const t=document.getElementById('ly-main').innerText,PO=svPola();return{ok:PO.filter(x=>x.hari).every(x=>x.tol&&x.tol.n>0&&t.includes('Lewat tol')&&t.includes(Math.round(100*x.tol.p).toLocaleString('id-ID')+'% perjalanan')),txt:PO.map(x=>x.nama+' '+(x.tol?Math.round(100*x.tol.p)+'%':'–')).join(' · '),f3:svSkema().F3T.some(f=>f.k==='tol')&&svSkema().F3T.some(f=>f.k==='ruas')}});
ok(TL.ok&&TL.f3,name+': isian "Lewat tol?" dan "Ruas/gerbang tol" ada di formulir perjalanan F3; porsi perjalanan lewat tol per pola tampil: '+TL.txt);
const pp=T0.pintu[0].replace('#pool/','');await p.click(`#ly-main a[href="#pool/${pp}"] >> nth=0`);await p.waitForTimeout(500);
const D0=await p.evaluate(()=>({j:layar.jejak().join('>'),v:!!document.querySelector('#ly-main .ly-verdict'),t:document.getElementById('ly-main').innerText}));
await p.click(`#ly-main a[href="#pool/${pp}/truk"]`);await p.waitForTimeout(500);
const D1=await p.evaluate(pp=>{const R=[...document.querySelectorAll('#ly-main .ly-row')],km=R.map(r=>{const v=r.querySelector('em').textContent;return v==='–'?-1:+v.replace(/\D/g,'')});return{n:R.length,N:svTrukSemua().filter(t=>t.pool===pp).length,urut:km.every((v,i)=>!i||km[i-1]>=v),j:layar.jejak().join('>')}},pp);
ok(D0.j==='beranda>survei>truk'&&D0.v&&/Bila semua truk menjadi listrik/.test(D0.t)&&p.url().endsWith(`#pool/${pp}/truk`)&&D1.n===D1.N&&D1.n>0&&D1.urut&&D1.j===`beranda>survei>truk>pool/${pp}`,name+`: pola → profil Pool ${pp} (kesimpulan, kebutuhan mengecas) → daftar ${D1.n} truk pool, urut dari hari terjauh; jejak ${D1.j}`);
await p.goto(PG+'#pola/semua');await p.reload();await p.waitForTimeout(1200);
const D2=await p.evaluate(()=>({r:layar.rute(),pola:document.querySelectorAll('#ly-main details.ly-pola').length}));ok(D2.r==='truk'&&D2.pola===3,name+': tautan lama #pola/… dibuka sebagai Truk tersurvei');
// 4. Pool: jam & daya ngecas sama dengan Laporan Akhir
for(const pool of S.P){await p.goto(PG+'#pool/'+pool);await p.reload();await p.waitForTimeout(1200);
 const q=await p.evaluate(pool=>{const nf=(v,d=0)=>Number(v).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d}),a=svLaporan().P.find(x=>x.pool===pool),t=document.getElementById('ly-main').innerText,f=a.fit,
  dm=Math.floor(a.depM/10)*10,j=String(Math.floor(dm/60)%24).padStart(2,'0')+'.'+String(dm%60).padStart(2,'0'),kva=Math.round(a.kvaMx/10)*10;
  /* pool tanpa gardu induk terpetakan: tanpa petak porsi dan tanpa pintu gardu */
  return{t,want:['22.00–'+j,nf(a.E/1000,1)+' MWh',nf(kva)+' kVA','serentak '+nf(Math.round(a.kvaS/10)*10)+' kVA',`${nf(f.ok)} cocok · ${nf(f.mepet+f.warn+f.bad)} terbatas`].concat(a.giMva?[nf(100*kva/1000/a.giMva,1)+'%']:[]),verdict:!!document.querySelector('#ly-main .ly-verdict'),gi:!!document.querySelector('#ly-main a[href^="#gi/"]')===!!a.gi,porsi:/Porsi kapasitas/.test(t)===!!a.giMva,
  /* profil pool: temuan kunci, saran, kelistrikan F1 bagian C, profil F1 + F2, tanpa identitas rahasia */
  prof:['Temuan kunci hasil survei','Kelistrikan pool','Profil pool','operasi','armada','Jenis usaha','Pola dominan','Jam operasi pool','Ruang untuk charger','Rencana truk listrik','Persetujuan perusahaan','Kapan truk tiba di pool'].every(w=>t.toLowerCase().includes(w.toLowerCase()))&&(!a.pln||t.includes(nf(a.pln)+' kVA'))&&(!a.jamOp||t.includes(a.jamOp))&&(!a.kmMed||t.includes(nf(a.kmMed)+' km')),
  sar:document.querySelectorAll('#ly-main .ly-sar').length===svAnalisaTeks(pool).rek.length,jam:document.querySelectorAll('#ly-main .ly-hh>span').length===24}},pool);
 ok(q.want.every(w=>q.t.includes(w))&&q.verdict&&q.gi&&q.porsi,name+`: Pool ${pool}: kesimpulan, jam mengecas, energi per malam, daya bergilir/serentak, porsi GI, pintu Truk dan Gardu induk bila terpetakan (${q.want.slice(0,3).join(' · ')})`);
 ok(q.prof&&q.sar&&q.jam,name+`: Pool ${pool}: temuan kunci (grafik jam tiba 24 jam), saran, kelistrikan pool dibanding kebutuhan mengecas, profil dari formulir F1 dan data truk F2`)}
// 5. Truk pool: saringan warna, detail truk, diary 7 hari
const P0='NKLBA';await p.goto(PG+'#pool/'+P0);await p.reload();await p.waitForTimeout(1200);await p.click(`#ly-main a[href="#pool/${P0}/truk"]`);await p.waitForTimeout(500);
const T1=await p.evaluate(P0=>({n:document.querySelectorAll('#ly-main .ly-row').length,N:svTrukSemua().filter(t=>t.pool===P0).length}),P0);
await p.click('#ly-main [data-flt="k"]');await p.waitForTimeout(300);const T2=await p.evaluate(()=>{const R=[...document.querySelectorAll('#ly-main .ly-row')];return{n:R.length,semua:R.every(r=>r.classList.contains('st-k'))}});
await p.click('#ly-main [data-flt="k"]');await p.waitForTimeout(300);const T3=await p.evaluate(()=>document.querySelectorAll('#ly-main .ly-row').length);
ok(T1.n===T1.N&&T1.n>=50&&T2.n>0&&T2.semua&&T2.n<T1.n&&T3===T1.n,name+`: Truk pool ${P0}: ${T1.n} truk; saringan "Terbatas" → ${T2.n} truk kuning, klik lagi → semua`);
await p.click('#ly-main .ly-row >> nth=0');await p.waitForTimeout(500);
const d=await p.evaluate(()=>{const id=layar.rute().split('/')[1],t=svTrukSemua().find(x=>x.id===decodeURIComponent(id)),tx=document.getElementById('ly-main').innerText,nf=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:0});
 return{id:t.id,ok:[nf(t.kmMed)+' km',nf(t.kmMax)+' km',nf(t.ak.kwh)+' kWh',nf(t.ak.cls)+' kW'].every(v=>tx.includes(v)),hari:document.querySelectorAll('#ly-main details.ly-day').length,dy:t.dy.length,verdict:!!document.querySelector('#ly-main .ly-verdict'),jam:/22\.00/.test(tx)}});
/* klik langsung (pembungkus uji membuka <details> lebih dulu, sehingga klik biasa justru menutupnya) */await p.evaluate(()=>document.querySelector('#ly-main details.ly-day:not(.libur) summary').click());await p.waitForTimeout(200);const trip=await p.evaluate(()=>document.querySelectorAll('#ly-main details.ly-day[open] li').length);
const dg=await p.evaluate(async()=>{const id=decodeURIComponent(layar.rute().split('/')[1]),t=svTrukSemua().find(x=>x.id===id),B=[...document.querySelectorAll('#ly-main .ly-wk [data-hari]')],j=t.dy.find(d=>d.status==='J'&&d.trips.length),el=document.getElementById('ly-hari-'+j.hari);
 el.open=false;document.querySelector(`#ly-main .ly-wk [data-hari="${j.hari}"]`).click();await new Promise(r=>setTimeout(r,300));const buka=el.open,seg=el.querySelectorAll('.ly-tl .sg.jl').length,stp=el.querySelectorAll('.ly-stp[data-sorot]');
 stp[0].click();await new Promise(r=>setTimeout(r,100));const on=el.querySelectorAll('.sg.on').length,sor=el.querySelector('.ly-tlb').classList.contains('sorot');stp[0].click();
 return{n:B.length,km:B.filter(b=>!b.classList.contains('libur')).every((b,i)=>b.querySelector('em').textContent.length>0),buka,seg,trip:j.trips.length,stp:stp.length,on,sor,ikon:el.querySelectorAll('.ly-sti svg').length===stp.length,truk:!!el.querySelector('.ly-tlt svg'),bat:/batas satu kali isi baterai/.test(document.getElementById('ly-main').innerText)}});
const pf=await p.evaluate(async()=>{const id=decodeURIComponent(layar.rute().split('/')[1]),t=svTrukSemua().find(x=>x.id===id),S=svSkema(),tx=document.getElementById('ly-main').innerText,j=t.dy.find(d=>d.status==='J'&&d.trips.length),el=document.getElementById('ly-hari-'+j.hari),f3=el.querySelector('details.ly-f3');
 el.open=true;f3.open=true;await new Promise(r=>setTimeout(r,100));const tx2=f3.innerText,n=f3.querySelectorAll('tbody tr').length;
 return{f2:/Profil truk/.test(tx)&&S.F2.every(f=>tx.includes(f.l.replace(/\s*\(mis\.[^)]*\)/,''))),f3:S.F3T.every(f=>tx2.includes(f.l))&&tx2.includes('Odometer awal hari')&&n===j.trips.length,n}});
ok(pf.f2&&pf.f3,name+`: Detail truk: profil truk berisi semua isian formulir F2; tiap hari punya isian lengkap formulir F3 (${pf.n} baris perjalanan dengan semua kolom)`);
ok(dg.n===7&&dg.km&&dg.buka&&dg.seg>0&&dg.stp>=dg.trip&&dg.on>0&&dg.sor&&dg.ikon&&dg.truk&&dg.bat,name+`: diary infografik: grafik jarak 7 hari dengan garis batas baterai; ketuk batang → hari terbuka dengan garis waktu 24 jam (${dg.seg} ruas mengemudi, ikon truk bergerak), ${dg.stp} langkah bersimbol kegiatan; ketuk langkah → ruasnya disorot`);
ok(d.ok&&d.verdict&&d.hari===d.dy&&d.hari===7&&trip>0&&!d.jam,name+`: Detail truk ${d.id}: kecocokan baterai, 4 angka (median, terjauh, energi, pengisi daya), diary ${d.hari} hari; klik hari → ${trip} perjalanan; jam ngecas tidak diulang`);
await p.click('#ly-back');await p.waitForTimeout(400);ok(p.url().endsWith(`#pool/${P0}/truk`),name+': Kembali dari detail truk → daftar truk pool');
// 6. Gardu induk dari pool → peta
await p.goto(PG+'#pool/'+P0);await p.reload();await p.waitForTimeout(1200);await p.click('#ly-main a[href^="#gi/"]');await p.waitForTimeout(500);
const g=await p.evaluate(()=>{const t=document.getElementById('ly-main').innerText;return{t,j:layar.jejak().join('>')}});
ok(/Tegangan/.test(g.t)&&/120 MVA · 2 trafo/.test(g.t)&&/Beban puncak malam\s*belum ada data/.test(g.t)&&/Pasokan sistem Khatulistiwa/.test(g.t)&&/Depo yang bertumpu pada gardu ini/.test(g.t)&&/Kuota bila depo memakai truk listrik/.test(g.t)&&g.j.endsWith('pool/'+P0),name+': Gardu induk Siantan: tegangan, kapasitas per trafo, beban (belum ada data), pasokan sistem, kuota dan depo yang bertumpu; jejak dari Pool');
await p.click('#ly-main a[href^="#peta/"]');await p.waitForTimeout(1500);ok(await p.evaluate(()=>layar.peta().getZoom()>=12&&!document.getElementById('ly-peta').hidden),name+': "Lihat di peta" → peta diperbesar ke gardu itu');
ok(!/pertamina/i.test(S.t+g.t),name+': tanpa nama perusahaan');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': tanpa gulir mendatar');ok(!errs.length,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
console.log(`\n${n} lolos, ${f} gagal`);await b.close();process.exit(f?1:0)})();
