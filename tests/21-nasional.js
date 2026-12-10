// Peta → Depo dan gardu nasional (rekap per provinsi, jarak depo ke gardu, kapasitas dan beban gardu induk) + pola operasi NKLBA.
// Tiap angka di layar dihitung ulang dari data D; rekap dan daftar tanpa nama depo/perusahaan (nama hanya di profil depo: kartu peta dan Detail depo,
// kecuali pool tersurvei yang tetap tanpa nama); pola satu pool mengikuti diary.
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/',PG=URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html';
(async()=>{const b=await chromium.launch();let n=0,f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?n++:f++};
for(const [name,opt] of [['laptop',{viewport:{width:1366,height:768}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(3500);
const buka=async r=>{await p.goto(PG+'#'+r);await p.reload();await p.waitForTimeout(r==='peta'?2200:1200)};
const teks=()=>p.evaluate(()=>{document.querySelectorAll('#ly-main details').forEach(e=>e.open=true);return document.getElementById('ly-main').innerText});
// 1. pola: satu pool satu pola. Truk yang di rekap berkode regional tetapi tiap malam pulang ke pool dan tujuan bongkarnya satu → quasi-shuttle; kode asal disimpan
const P=await p.evaluate(()=>{const F=Object.values(D.SV).filter(e=>e.k==='f2'&&e.pool==='NKLBA'),T=svTrukSemua().filter(t=>t.pool==='NKLBA'),A=T.filter(t=>t.x&&t.x.pola_asal==='R');
 return{n:F.length,q:F.filter(e=>e.data.pola==='Q').length,asal:F.filter(e=>e.data.pola_asal==='R').length,pol:[...new Set(T.flatMap(t=>t.polas||[]))].join(),nq:T.filter(t=>(t.polas||[]).includes('Q')).length,
  /* dasar penetapan, dihitung ulang dari diary: semua malam parkir di pool, bongkar di paling banyak satu tujuan */
  dasar:A.filter(t=>(t.dy||[]).length).every(t=>t.dy.every(h=>!h.parkir||h.parkir==='A')&&new Set(t.dy.flatMap(h=>(h.trips||[]).filter(x=>x.keg==='2').map(x=>x.ke))).size<=1),ada:A.filter(t=>(t.dy||[]).length).length,id:(A.find(t=>(t.dy||[]).length)||{}).id}});
ok(P.n===52&&P.q===52&&P.asal===10&&P.pol==='Q'&&P.dasar&&P.ada===8,name+`: Pool NKLBA satu pola, quasi-shuttle (${P.q} dari ${P.n} truk); ${P.asal} truk yang di rekap berkode regional tetap tercatat kode asalnya, dan ${P.ada} yang punya diary memang pulang ke pool tiap malam dengan satu tujuan bongkar`);
await buka('truk');let t=await teks();
ok(new RegExp('Quasi-shuttle\\s*'+P.nq+' truk').test(t)&&/Regional multi-tujuan\s*belum ada data/.test(t)&&!/jarak jauh|long haul/i.test(t),name+`: Truk tersurvei → Quasi-shuttle ${P.nq} truk, Regional multi-tujuan belum ada data, tanpa istilah "jarak jauh"`);
await buka('truk/'+P.id);t=await teks();ok(/Dasar penetapan pola\s*Di rekap berkode regional/.test(t)&&/Quasi-shuttle/.test(t),name+`: detail truk ${P.id} menampilkan dasar penetapan pola`);
// 2. pintu dari Peta, lalu menu Depo dan gardu nasional
await buka('peta');await p.$eval('#ly-ring a[href="#jaringan"]',e=>e.click());await p.waitForTimeout(600);
const M=await p.evaluate(()=>({r:layar.rute(),j:layar.jejak().join('>'),h:[...document.querySelectorAll('#ly-main a.ly-door')].map(a=>a.getAttribute('href')).join(),t:document.getElementById('ly-main').innerText,dp:D.DP.length,gi:D.GI.length}));
ok(M.r==='jaringan'&&M.j==='beranda>peta'&&M.h==='#daftar,#jaringan/pola,#jaringan/provinsi,#jaringan/jarak,#jaringan/beban,#gardu'&&M.t.includes(M.dp+' depo')&&M.t.includes(M.gi+' gardu induk'),name+`: Peta → "Depo dan gardu nasional" → 6 pilihan (daftar, pola dan sektor, provinsi, jarak, beban, gardu tumpuan); ${M.dp} depo, ${M.gi} gardu induk`);
// 3. rekap per provinsi
await buka('jaringan/provinsi');
const V=await p.evaluate(()=>{/* kapasitas gardu = g.cap (jumlah trafo dari data beban) bila ada, selain itu g.mva: sama dengan layar Gardu induk dan unduhan */const cap=g=>g.cap||g.mva||0,nf=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:0}),nm=s=>s==='DIY'?'DI Yogyakarta':s,W={};D.GI.forEach(g=>{const o=W[nm(g.pr)]=W[nm(g.pr)]||{gi:0,mva:0,dp:[]};o.gi++;o.mva+=cap(g)});D.DP.forEach(d=>{(W[nm(d.provinsi)]=W[nm(d.provinsi)]||{gi:0,mva:0,dp:[]}).dp.push(d.id)});
 const E=[...document.querySelectorAll('#ly-main details.ly-prv')];E.forEach(e=>e.open=true);const salah=[];
 E.forEach(e=>{const k=e.querySelector('summary b').innerText.trim(),o=W[k],s=e.querySelector('summary').innerText,got=[...e.querySelectorAll('a[href^="#depo/"]')].map(a=>a.getAttribute('href').slice(6)).sort();
  if(!o||!s.includes(nf(o.dp.length)+' depo')||!s.includes(nf(o.gi)+' GI')||!s.includes(nf(o.mva)+' MVA')||JSON.stringify(got)!==JSON.stringify(o.dp.slice().sort()))salah.push(k)});
 const t=document.getElementById('ly-main').innerText;
 return{n:E.length,N:Object.keys(W).length,salah,dp:E.reduce((a,e)=>a+e.querySelectorAll('a[href^="#depo/"]').length,0),DP:D.DP.length,lok:E.every(e=>e.querySelector('summary b').hasAttribute('data-lok')),
  nama:D.DP.filter(d=>(d.nama&&t.includes(d.nama))||(d.perusahaan&&t.includes(d.perusahaan))).length,gi:[...document.querySelectorAll('#ly-main .ly-prv a[href^="#gi/"]')].every(a=>D.GI.some(g=>'#gi/'+g.id===a.getAttribute('href'))),x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(V.n===V.N&&V.n>=34&&!V.salah.length&&V.dp===V.DP&&V.lok,name+`: rekap ${V.n} provinsi: jumlah depo, gardu induk, dan MVA tiap provinsi sama dengan data; ${V.dp} depo terdaftar tepat sekali `+V.salah.join());
ok(V.nama===0&&V.gi&&!V.x,name+': rekap provinsi tanpa nama depo/perusahaan, tautan gardu sah, tanpa gulir mendatar');
// 4. jarak depo ke gardu: tegangan tinggi (GI) dan titik 20 kV dua tingkat
await buka('jaringan/jarak');
const J=await p.evaluate(()=>{const T=D.DP.map(d=>titik20(d)),E=[...document.querySelectorAll('#ly-main .ly-bins')].map(s=>[...s.querySelectorAll('details.ly-bin')].map(e=>{e.open=true;return e.querySelectorAll('a[href^="#depo/"]').length}).reduce((a,b)=>a+b,0));
 const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2},km=v=>v<1?Math.round(v*1000/10)*10+' m':v.toLocaleString('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1})+' km';
 /* tiap depo di kelompok 20 kV diukur ke titik yang benar: gardu distribusi bila lokasinya ada, selain itu rel 20 kV gardu induk terdekat (dihitung ulang dengan haversine) */
 const hav=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))},G20=D.GI.filter(g=>/\/(20|25)$/.test(g.v||'')&&g.lat!=null);
 const beda=D.DP.filter((d,i)=>{const o=T[i];if(d.gd_jarak_m!=null&&!o)return true;if(d.gd_jarak_m!=null)return o.j!=='gd'||Math.abs(o.km-d.gd_jarak_m/1000)>1e-9;const m=Math.min(...G20.map(g=>hav(d.lat,d.lon,g.lat,g.lon)));if(m>50)return !!o;if(!o)return true;return o.j!=='gi'||Math.abs(o.km-m)>1e-6}).length;
 return{bins:E,gd:T.filter(o=>o&&o.j==='gd').length,gi:T.filter(o=>o&&o.j==='gi').length,beda,t:document.getElementById('ly-main').innerText,medGi:km(med(D.DP.map(d=>d.gi_km).filter(v=>v!=null))),n:D.DP.length,luar:D.DP.filter(d=>d.gi_km==null).length,tl:T.filter(o=>!o).length,x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(J.bins.length===2&&J.bins.every(v=>v===J.n)&&J.t.includes(J.medGi),name+`: jarak ke gardu induk dan ke titik 20 kV: tiap depo masuk tepat satu kelompok jarak (${J.bins.join(' / ')} dari ${J.n}); median ke gardu induk ${J.medGi}`);
ok(J.gd>=25&&J.gd+J.gi+J.tl===J.n&&J.tl===J.luar&&J.luar>0&&!J.beda&&J.t.includes('Untuk '+J.gd+' depo')&&J.t.includes('Untuk '+J.gi+' depo')&&J.t.includes(J.luar+' depo berjarak lebih dari 50 km')&&!J.x,name+`: titik 20 kV dua tingkat dan dinyatakan di layar: gardu distribusi untuk ${J.gd} depo, rel 20 kV gardu induk untuk ${J.gi} depo, ${J.luar} depo di luar jangkauan (lebih dari 50 km) tanpa gardu tumpuan; jarak sama dengan hitung ulang`);
// 5. kapasitas dan beban gardu induk
await buka('jaringan/beban');
const B=await p.evaluate(()=>{const nf=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:0}),S={};D.GI.forEach(g=>{const o=S[g.sy]=S[g.sy]||{n:0,mva:0};o.n++;o.mva+=g.cap||g.mva||0});
 const R=[...document.querySelectorAll('#ly-main .ly-sys')],salah=R.filter(e=>{const k=e.querySelector('b').innerText.trim(),o=S[k];return!o||!e.innerText.includes(nf(o.n)+' GI')||!e.innerText.includes(nf(o.mva)+' MVA')}).length;
 const L=D.GI.filter(g=>g.ld!=null),E=[...document.querySelectorAll('#ly-main details.ly-bin')];E.forEach(e=>e.open=true);const A=[...document.querySelectorAll('#ly-main .ly-bin a[href^="#gi/"]')].map(a=>a.getAttribute('href').slice(4));
 return{sys:R.length,SYS:Object.keys(S).length,salah,ld:L.length,a:A.length,unik:new Set(A).size,sah:A.every(id=>L.some(g=>String(g.id)===id)),t:document.getElementById('ly-main').innerText,gi:D.GI.length,mva:D.GI.filter(g=>g.cap||g.mva).length,x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(B.sys===B.SYS&&!B.salah&&B.t.includes(B.mva+' dari '+B.gi+' gardu induk'),name+`: kapasitas ${B.gi} gardu induk menurut ${B.sys} sistem kelistrikan, jumlah GI dan MVA tiap sistem sama dengan data`);
ok(B.ld===172&&B.a===B.ld&&B.unik===B.ld&&B.sah&&B.t.includes('172 gardu')&&!B.x,name+`: kondisi beban untuk ${B.ld} gardu yang datanya ada, tiap gardu masuk tepat satu kelompok beban dan bisa dibuka`);
// 6. detail depo: titik 20 kV terdekat; unduhan Depo membawa kolom yang sama
const dp=await p.evaluate(()=>D.DP.find(d=>d.gd_jarak_m==null).id);await buka('depo/'+dp);t=await teks();
const X=await p.evaluate(()=>{const o=titik20(D.DP.find(d=>d.gd_jarak_m==null));return{n:o.n,j:layar.jejak().join('>')}});
ok(/Titik 20 kV terdekat\s*rel 20 kV /.test(t)&&t.includes(X.n),name+`: detail ${dp} menampilkan titik 20 kV terdekat (rel 20 kV ${X.n})`);
// 7. peta: dua lapisan (depo, jaringan kelistrikan), saringan wilayah, warna depo, insight
await buka('peta');await p.waitForTimeout(800);
/* di ponsel panel insight dan keterangan terlipat: dibuka dulu supaya isinya terbaca */
const hit=()=>p.evaluate(()=>{document.querySelectorAll('#ly-ring details,#ly-leg details').forEach(e=>e.open=true);return 0}).then(()=>p.waitForTimeout(50)).then(()=>p.evaluate(()=>({dp:document.querySelectorAll('#ly-map .ly-dp').length,gi:document.querySelectorAll('#ly-map .ly-gi').length,pl:document.querySelectorAll('#ly-map .ly-pl').length,ring:document.getElementById('ly-ring').innerText.replace(/\s+/g,' '),leg:document.getElementById('ly-leg').innerText.replace(/\s+/g,' ')})));
const klik=async q=>{await p.$eval(q,e=>e.click());await p.waitForTimeout(700)};
const A0=await hit(),tb=await p.evaluate(()=>[...document.querySelectorAll('#ly-saring [data-lapis]')].map(b=>b.dataset.lapis+':'+b.innerText.trim()).join());
await klik('#ly-saring [data-lapis="grid"]');const A1=await hit();await klik('#ly-saring [data-lapis="grid"]');await klik('#ly-saring [data-lapis="depo"]');const A2=await hit();await klik('#ly-saring [data-lapis="depo"]');const A3=await hit();
ok(tb==='depo:Depo,grid:Jaringan kelistrikan'&&A0.dp>=100&&A0.gi>900&&A0.pl>=1&&A1.gi===0&&A1.dp===A0.dp&&A2.dp===0&&A2.pl===0&&A2.gi===A0.gi&&A3.dp===A0.dp&&A3.gi===A0.gi,name+`: peta punya 2 saringan lapisan; Jaringan kelistrikan mati → ${A1.gi} gardu (depo tetap ${A1.dp}); Depo mati → ${A2.dp} depo dan ${A2.pl} pool (gardu tetap ${A2.gi})`);
/* wilayah: hanya depo provinsi di pulau itu yang tampil; gardu = gardu pulau itu (+ tumpuan depo dari luar) */
await p.selectOption('#ly-saring select[data-wilayah]','Kalimantan');await p.waitForTimeout(2000);
const W=await p.evaluate(()=>{const K=x=>/^Kalimantan /.test(x.pr||x.provinsi||'');return{dp:D.DP.filter(d=>K(d)&&!svPoolOf(d.id)).length,gi:D.GI.filter(K).length,mva:D.GI.filter(K).reduce((s,g)=>s+(g.cap||g.mva||0),0).toLocaleString('id-ID',{maximumFractionDigits:0})}}),A4=await hit();
ok(A4.dp===W.dp&&A4.gi>=W.gi&&A4.gi<W.gi+5&&A4.ring.includes('Di tampilan ini: '+W.dp+' depo')&&A4.ring.includes('Wilayah: Kalimantan')&&A4.ring.includes(W.gi+' gardu induk, kapasitas '+W.mva+' MVA'),name+`: saringan wilayah Kalimantan → ${A4.dp} depo dan ${A4.gi} gardu di peta; insight menyebut ${W.dp} depo, ${W.gi} gardu induk, ${W.mva} MVA`);
await p.selectOption('#ly-saring select[data-wilayah]','');await p.waitForTimeout(1800);
/* warna depo: jarak (bawaan), pola, kuota; keterangan dan penanda ikut berubah */
const warna=async k=>{await klik(`#ly-saring [data-warna="${k}"]`);return p.evaluate(()=>{const c={};document.querySelectorAll('#ly-map .ly-dp').forEach(e=>{const k=(e.className.match(/q-(\w)/)||[])[1];c[k]=(c[k]||0)+1});return{c,leg:document.getElementById('ly-leg').innerText.replace(/\s+/g,' ')}})};
const DD=await p.evaluate(()=>{const X=D.DP.filter(d=>!svPoolOf(d.id)),po=d=>/^Pelabuhan/.test(d.pola_operasi_iesr)?'P':/^Quasi/.test(d.pola_operasi_iesr)?'Q':/^Regional/.test(d.pola_operasi_iesr)?'R':'L',h=f=>{const o={};X.forEach(d=>{o[f(d)]=(o[f(d)]||0)+1});return o};return{j:h(d=>d.gi_km==null?'n':d.gi_km<=2?'a':d.gi_km<=5?'b':'c'),p:h(po),n:X.length}});
const sama=(x,y)=>JSON.stringify(Object.entries(x).sort())===JSON.stringify(Object.entries(y).sort());
const WJ=await p.evaluate(()=>{const c={};document.querySelectorAll('#ly-map .ly-dp').forEach(e=>{const k=(e.className.match(/q-(\w)/)||[])[1];c[k]=(c[k]||0)+1});return c}),WP=await warna('pola'),WK=await warna('kuota');await klik('#ly-saring [data-warna="jarak"]');
ok(sama(WJ,DD.j)&&sama(WP.c,DD.p)&&/menurut pola operasi/.test(WP.leg)&&WP.leg.includes('Pelabuhan · '+DD.p.P)&&WP.leg.includes('Regional (long haul) · '+DD.p.R)&&/menurut kuota gardu/.test(WK.leg)&&A0.leg.includes('Sampai 2 km · '+DD.j.a)&&A0.leg.includes('Lebih dari 50 km · '+DD.j.n),name+`: warna depo menurut jarak (${JSON.stringify(DD.j)}), pola (${JSON.stringify(DD.p)}), atau kuota; penanda dan keterangan cocok dengan data`);
{const RP=await p.evaluate(()=>[...document.querySelectorAll('#ly-ring a.ly-rp')].map(a=>[a.querySelector('.ly-rpt>small').textContent,a.getAttribute('href')]));
ok(A0.ring.includes('Di tampilan ini: '+DD.n+' depo')&&A0.ring.includes(DD.j.a+' dalam 2 km')&&A0.ring.includes('Pelabuhan '+DD.p.P)&&/Sektor terbanyak/.test(A0.ring)&&/gardu induk, kapasitas/.test(A0.ring)&&!/Tumpuan terbanyak|Pool tersurvei/.test(A0.ring)&&JSON.stringify(RP.map(x=>x[0]))===JSON.stringify(['Jarak depo ke gardu induk','Pola operasi','Sektor terbanyak','Gardu induk','Kuota gardu (50 truk listrik per depo)'])&&RP.every(x=>/^#(jaringan\/|gardu$)/.test(x[1])),name+': insight peta berupa poin "Label : nilai" (jarak ke gardu, pola operasi, sektor, gardu induk, kuota), tiap poin menaut langsung ke layar rinciannya; tanpa tumpuan terbanyak dan pool tersurvei '+JSON.stringify(RP))}
// 8. daftar: versi daftar dari peta
await klik('#ly-saring a[href="#daftar"]');
const F=await p.evaluate(()=>{const R=[...document.querySelectorAll('#ly-main .ly-row2')];return{r:layar.rute(),j:layar.jejak().join('>'),n:R.length,N:D.DP.length,href:R.every(e=>/^#depo\/DEPO-/.test(e.querySelector('a.ly-row').getAttribute('href'))),pin:R.filter(e=>e.querySelector('a.ly-pin')).length,unik:new Set(R.map(e=>e.querySelector('a.ly-row').getAttribute('href'))).size,
 pola:R.every(e=>/Pelabuhan|Quasi-shuttle|Regional \(long haul\)/.test(e.innerText)),nama:D.DP.filter(d=>(d.nama&&document.getElementById('ly-main').innerText.includes(d.nama))).length,x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(F.r==='daftar'&&F.j==='beranda>peta'&&F.n===F.N&&F.unik===F.N&&F.href&&F.pin===F.N&&F.pola&&F.nama===0&&!F.x,name+`: "Lihat daftar" → ${F.n} depo, tiap baris berisi pola dan menuju Detail depo, dengan tanda lokasi ke peta; tanpa nama depo`);
await klik('#ly-main [data-warna="pola"]');await klik('#ly-main [data-fld="Q"]');const FQ=await p.evaluate(()=>document.querySelectorAll('#ly-main .ly-row2').length);await klik('#ly-main [data-fld="Q"]');await klik('#ly-main [data-warna="jarak"]');
await p.selectOption('#ly-main select[data-wilayah]','Sulawesi');await p.waitForTimeout(700);
const FS=await p.evaluate(()=>({n:document.querySelectorAll('#ly-main .ly-row2').length,N:D.DP.filter(d=>/^(Sulawesi |Gorontalo)/.test(d.provinsi)).length,t:document.getElementById('ly-main').innerText}));
await klik('#ly-main [data-tabd="gi"]');const FG=await p.evaluate(()=>({n:document.querySelectorAll('#ly-main .ly-row2').length,N:D.GI.filter(g=>/^(Sulawesi |Gorontalo)/.test(g.pr)).length,href:[...document.querySelectorAll('#ly-main .ly-row2 a.ly-row')].every(a=>/^#gi\//.test(a.getAttribute('href')))}));
ok(FQ===DD.p.Q&&FS.n===FS.N&&FS.n>0&&/Insight/.test(FS.t)&&FG.n===FG.N&&FG.n>50&&FG.href,name+`: daftar bisa disaring: pola quasi-shuttle ${FQ} depo; wilayah Sulawesi ${FS.n} depo dan ${FG.n} gardu induk`);
await klik('#ly-main .ly-row2 a.ly-pin');await p.waitForTimeout(1800);
const FP=await p.evaluate(()=>({r:layar.rute(),z:layar.peta().getZoom(),pop:!!document.querySelector('.ly-pop'),gi:document.querySelectorAll('#ly-map .ly-gi').length}));
ok(/^peta\/GI-/.test(FP.r)&&FP.z>=12&&FP.pop&&FP.gi>0,name+': tanda lokasi di daftar → peta diperbesar ke gardu itu dan kartunya terbuka');
await p.selectOption('#ly-saring select[data-wilayah]','');await p.waitForTimeout(1500);
// 9. gambaran pola operasi dan sektor
await buka('jaringan/pola');
const G9=await p.evaluate(()=>{const h=f=>{const o={};D.DP.forEach(d=>{o[f(d)]=(o[f(d)]||0)+1});return o},S=[...document.querySelectorAll('#ly-main section.ly-card')],jml=s=>[...s.querySelectorAll('.ly-bin')].map(e=>+(e.querySelector('em').innerText.split('·')[0].replace(/\D/g,''))),t=document.getElementById('ly-main').innerText;
 const kartu=n=>S.find(s=>s.querySelector('h2').innerText.trim()===n),sm=a=>a.reduce((x,y)=>x+y,0);[...document.querySelectorAll('#ly-main details.ly-bin')].forEach(e=>e.open=true);
 return{pola:jml(kartu('Pola operasi')),sek:jml(kartu('Sektor muatan')),tipe:jml(kartu('Jenis fasilitas')),N:D.DP.length,nSek:Object.keys(h(d=>d.komoditas_indikatif)).length,nTipe:Object.keys(h(d=>d.tipe_fasilitas)).length,sm:[sm(jml(kartu('Pola operasi'))),sm(jml(kartu('Sektor muatan'))),sm(jml(kartu('Jenis fasilitas')))],
  lk:kartu('Pola operasi').querySelectorAll('.ly-bin a[href^="#depo/"]').length,baris:[...kartu('Sebaran per pulau dan provinsi').querySelectorAll('tbody tr')].map(r=>[r.className,...[...r.children].map(c=>c.innerText.trim())]),prov:h(d=>d.provinsi),pool:!!kartu('Pool tersurvei')&&/Quasi-shuttle/.test(kartu('Pool tersurvei').innerText),t,x:document.getElementById('ly').scrollWidth>innerWidth}});
const nol=v=>v==='–'?0:+v,tot=G9.baris[G9.baris.length-1],PL=G9.baris.slice(0,-1).filter(r=>r[0]==='plu'),PV=G9.baris.filter(r=>r[0]!=='plu'),jb=PL.reduce((s,r)=>s+nol(r[2]),0),jp=PV.reduce((s,r)=>s+nol(r[2]),0);
/* tiap pulau = jumlah provinsi di bawahnya; tiap provinsi = hitung ulang dari data; provinsi tanpa depo tetap tampil */
let sub=true,cocok=true,i=0;for(const r of G9.baris.slice(0,-1)){if(r[0]==='plu'){let n=0,j=G9.baris.indexOf(r)+1;while(G9.baris[j]&&G9.baris[j][0]!=='plu'){n+=nol(G9.baris[j][2]);j++}if(n!==nol(r[2]))sub=false}else if(nol(r[2])!==(G9.prov[r[1]]||0))cocok=false}
ok(tot[1]==='Jumlah'&&+tot[2]===G9.N&&jb===G9.N&&jp===G9.N&&+tot[3]===DD.p.P&&+tot[4]===DD.p.Q&&+tot[5]===DD.p.R&&PL.slice(0,5).map(r=>r[1]).join()==='Pulau Sumatera,Pulau Jawa,Pulau Kalimantan,Pulau Sulawesi,Pulau Papua'&&PL.length===7&&PV.length===38&&sub&&cocok&&PV.some(r=>r[2]==='–'),name+`: sebaran per pulau dan provinsi: 5 pulau besar + 2 gugus kepulauan, 38 provinsi (${PV.filter(r=>r[2]==='–').length} masih kosong); jumlah pulau ${jb} dan jumlah provinsi ${jp} sama dengan ${G9.N} depo; tiap baris cocok dengan data`);
ok(G9.pool&&/perkiraan dari jenis fasilitas/.test(G9.t)&&/Lima pulau besar: Sumatera/.test(G9.t)&&!G9.x,name+': pool tersurvei tampil dengan pola dari diary; dasar perkiraan disebut; ringkasan lima pulau besar');
/* ketuk provinsi di tabel → layar yang sama tersaring ke provinsi itu, dirinci per kabupaten/kota dan per jenis */
const pv=PV.filter(r=>r[0]!=='nol').sort((a,b)=>nol(b[2])-nol(a[2])).find(r=>/Sulawesi|Sumatera|Papua/.test(r[1]))[1];
await p.$eval(`#ly-main [data-kewil="${pv}"]`,e=>e.click());await p.waitForTimeout(500);
const G10=await p.evaluate(pv=>{const S=[...document.querySelectorAll('#ly-main section.ly-card')],kartu=n=>S.find(s=>s.querySelector('h2').innerText.trim()===n),X=D.DP.filter(d=>d.provinsi===pv),K=kartu('Sebaran per kabupaten dan kota'),jml=s=>[...s.querySelectorAll('.ly-bin')].map(e=>+(e.querySelector('em').innerText.split('·')[0].replace(/\D/g,''))).reduce((a,b)=>a+b,0);
 const R=K?[...K.querySelectorAll('tbody tr')].map(r=>[...r.children].map(c=>c.innerText.trim())):[];return{n:X.length,sel:document.querySelector('#ly-main select[data-wilayah]').value,kab:new Set(X.map(d=>d.kab||String(d.lokasi||'').split(',').pop().trim())).size,R,tipe:jml(kartu('Jenis fasilitas')),nt:new Set(X.map(d=>d.tipe_fasilitas)).size,ntb:kartu('Jenis fasilitas').querySelectorAll('.ly-bin').length,x:document.getElementById('ly').scrollWidth>innerWidth}},pv);
ok(G10.sel===pv&&G10.R.length===G10.kab+1&&G10.R.slice(0,-1).reduce((s,r)=>s+nol(r[1]),0)===G10.n&&+G10.R[G10.R.length-1][1]===G10.n&&G10.tipe===G10.n&&G10.ntb===G10.nt&&!G10.x,name+`: ketuk provinsi di tabel → tersaring ke provinsi itu: ${G10.n} depo di ${G10.kab} kabupaten/kota, ${G10.nt} jenis fasilitas`);
/* saringan kota/kabupaten: pilihannya = kota/kabupaten provinsi itu yang punya depo atau gardu induk; ketuk baris kabupaten/kota → tersaring ke sana */
const KT=await p.evaluate(pv=>{const o=[...document.querySelectorAll('#ly-main select[data-kota] option')].map(x=>x.value).filter(Boolean),S=new Set([...D.DP,...D.GI].map(x=>x.kab).filter(k=>k&&D.KAB[k]===pv)),n={};D.DP.filter(d=>d.provinsi===pv).forEach(d=>n[d.kab]=(n[d.kab]||0)+1);
 return{o:o.length,S:S.size,sama:o.every(k=>S.has(k)),semua:[...D.DP,...D.GI].every(x=>x.kab&&D.KAB[x.kab]),k:Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0]}},pv);
await p.$eval(`#ly-main [data-kekota="${KT.k}"]`,e=>e.click());await p.waitForTimeout(500);
const hitK=k=>p.evaluate(k=>({dp:D.DP.filter(d=>d.kab===k).length,dpP:D.DP.filter(d=>d.kab===k&&d.lat!=null&&!svPoolOf(d.id)).length,gi:D.GI.filter(g=>g.kab===k).length,sel:document.querySelector('#ly-main select[data-kota]')?.value,sub:document.querySelector('#ly-main .ly-sub')?.innerText||'',baris:document.querySelectorAll('#ly-main .ly-row2').length,tb:document.querySelectorAll('#ly-main table.ly-sbr tbody tr').length,x:document.getElementById('ly').scrollWidth>innerWidth}),k);
/* pindah layar lewat tombol (bukan muat ulang) supaya saringan terbawa, seperti pengguna */
const K1=await hitK(KT.k);await klik('#ly-main a.ly-kd[href="#daftar"]');const K2=await hitK(KT.k);await klik('#ly-main [data-tabd="gi"]');const K3=await hitK(KT.k);await klik('#ly-main [data-tabd="depo"]');
ok(KT.semua&&KT.o===KT.S&&KT.o>0&&KT.sama&&K1.sel===KT.k&&K1.sub.startsWith(K1.dp+' depo')&&K1.tb===2&&K2.sel===KT.k&&K2.baris===K2.dp&&K2.dp>0&&/kota\/kabupaten yang dipilih/.test(K2.sub)&&K3.baris===K3.gi&&!K1.x&&!K2.x,name+`: saringan kota/kabupaten: ${KT.o} pilihan di provinsi itu; ${KT.k} → ${K2.dp} depo dan ${K3.gi} gardu induk di Pola dan sektor dan di Daftar`);
await klik('#ly-main a.ly-kd[href="#peta"]');await p.waitForTimeout(2200);const K4=await hit(),K4s=await p.$eval('#ly-saring select[data-kota]',e=>e.value);
await p.selectOption('#ly-saring select[data-wilayah]','');await p.waitForTimeout(1800);const K5=await hit(),K5s=await p.$eval('#ly-saring select[data-kota]',e=>e.value+'|'+e.options.length),nK=await p.evaluate(()=>Object.keys(D.KAB).length);
ok(K4s===KT.k&&K4.dp===K1.dpP&&K4.ring.includes('Di tampilan ini: '+K1.dpP+' depo')&&K4.ring.includes(KT.k)&&K5s===('|'+(nK+1))&&K5.dp===A0.dp&&K5.gi===A0.gi,name+`: peta mengikuti saringan kota (${K4.dp} depo di ${KT.k}); ganti wilayah → saringan kota kembali ke semua (${nK} pilihan, ${K5.dp} depo)`);
/* profil depo: nama tempat dan bidang usaha tampil; nama badan usaha migas disamarkan; depo yang sudah menjadi pool tersurvei tetap tanpa nama */
const PF=await p.evaluate(async()=>{const lihat=async id=>{location.hash='depo/'+id;layar.tampil();await new Promise(r=>setTimeout(r,80));return{h:document.querySelector('#ly-main h1').innerText,t:document.getElementById('ly-main').innerText}},sm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const a=D.DP.find(d=>/pertamina/i.test(d.nama)&&!svPoolOf(d.id)),b=D.DP.find(d=>!/pertamina/i.test(d.nama+d.perusahaan)&&/^PT /.test(d.perusahaan||'')&&sm(d.nama)!==sm(d.perusahaan)&&!svPoolOf(d.id)),A=await lihat(a.id),B=await lihat(b.id);
 /* data uji tidak punya depo yang sudah jadi pool tersurvei: depo b dianggap tersurvei sebentar (svPoolOf diganti lalu dikembalikan) */
 let c=D.DP.find(d=>svPoolOf(d.id)),tiru=false;const asli=window.svPoolOf;if(!c){c=b;tiru=true;window.svPoolOf=id=>id===b.id?'UJI':asli(id)}let C;try{C=await lihat(c.id)}finally{window.svPoolOf=asli}
 return{a:A.h.length>3&&!/pertamina/i.test(A.t)&&/Distribusi bahan bakar minyak/.test(A.t),b:B.t.includes(b.perusahaan)&&B.h===String(b.nama).replace(/\s+/g,' ').replace(/^[\s.,\-–]+|[\s,\-–]+$/g,'')&&/Bidang usaha/.test(B.t)&&!/belum disurvei/.test(B.t),c:C.h==='Depo '+c.id&&!C.t.includes(c.nama)&&!(c.perusahaan&&C.t.includes(c.perusahaan)),tiru,ids:[a.id,b.id,c.id].join()}});
ok(PF.a&&PF.b&&PF.c,name+`: profil depo (${PF.ids}): nama tempat, perusahaan, bidang usaha; nama badan usaha migas disamarkan; depo yang jadi pool tersurvei${PF.tiru?' (ditiru)':''} tetap tanpa nama`);
await buka('jaringan/pola');
ok(!/[Pp]ertamina/.test(t+J.t+B.t+M.t),name+': tanpa nama perusahaan');ok(!errs.length,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
console.log(`\n${n} lolos, ${f} gagal`);await b.close();process.exit(f?1:0)})();
