// Peta → Depo dan gardu nasional (rekap per provinsi, jarak depo ke gardu, kapasitas dan beban gardu induk) + pola operasi NKLBA.
// Tiap angka di layar dihitung ulang dari data D; nama depo/perusahaan tidak boleh tampil; pola satu pool mengikuti diary.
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
ok(M.r==='jaringan'&&M.j==='beranda>peta'&&M.h==='#jaringan/provinsi,#jaringan/jarak,#jaringan/beban,#gardu'&&M.t.includes(M.dp+' depo')&&M.t.includes(M.gi+' gardu induk'),name+`: Peta → "Depo dan gardu nasional" → 4 pilihan (provinsi, jarak, beban, gardu tumpuan); ${M.dp} depo, ${M.gi} gardu induk`);
// 3. rekap per provinsi
await buka('jaringan/provinsi');
const V=await p.evaluate(()=>{/* kapasitas gardu = g.cap (jumlah trafo dari data beban) bila ada, selain itu g.mva: sama dengan layar Gardu induk dan unduhan */const cap=g=>g.cap||g.mva||0,nf=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:0}),nm=s=>s==='DIY'?'DI Yogyakarta':s,W={};D.GI.forEach(g=>{const o=W[nm(g.pr)]=W[nm(g.pr)]||{gi:0,mva:0,dp:[]};o.gi++;o.mva+=cap(g)});D.DP.forEach(d=>{(W[nm(d.provinsi)]=W[nm(d.provinsi)]||{gi:0,mva:0,dp:[]}).dp.push(d.id)});
 const E=[...document.querySelectorAll('#ly-main details.ly-prv')];E.forEach(e=>e.open=true);const salah=[];
 E.forEach(e=>{const k=e.querySelector('summary b').innerText.trim(),o=W[k],s=e.querySelector('summary').innerText,got=[...e.querySelectorAll('a[href^="#depo/"]')].map(a=>a.getAttribute('href').slice(6)).sort();
  if(!o||!s.includes(nf(o.dp.length)+' depo')||!s.includes(nf(o.gi)+' GI')||!s.includes(nf(o.mva)+' MVA')||JSON.stringify(got)!==JSON.stringify(o.dp.slice().sort()))salah.push(k)});
 const t=document.getElementById('ly-main').innerText;
 return{n:E.length,N:Object.keys(W).length,salah,dp:E.reduce((a,e)=>a+e.querySelectorAll('a[href^="#depo/"]').length,0),DP:D.DP.length,lok:E.every(e=>e.querySelector('summary b').hasAttribute('data-lok')),
  nama:D.DP.filter(d=>(d.nama&&t.includes(d.nama))||(d.perusahaan&&t.includes(d.perusahaan))).length,gi:[...document.querySelectorAll('#ly-main .ly-prv a[href^="#gi/"]')].every(a=>D.GI.some(g=>'#gi/'+g.id===a.getAttribute('href'))),x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(V.n===V.N&&V.n===34&&!V.salah.length&&V.dp===V.DP&&V.lok,name+`: rekap ${V.n} provinsi: jumlah depo, gardu induk, dan MVA tiap provinsi sama dengan data; ${V.dp} depo terdaftar tepat sekali `+V.salah.join());
ok(V.nama===0&&V.gi&&!V.x,name+': rekap provinsi tanpa nama depo/perusahaan, tautan gardu sah, tanpa gulir mendatar');
// 4. jarak depo ke gardu: tegangan tinggi (GI) dan titik 20 kV dua tingkat
await buka('jaringan/jarak');
const J=await p.evaluate(()=>{const T=D.DP.map(d=>titik20(d)),E=[...document.querySelectorAll('#ly-main .ly-bins')].map(s=>[...s.querySelectorAll('details.ly-bin')].map(e=>{e.open=true;return e.querySelectorAll('a[href^="#depo/"]').length}).reduce((a,b)=>a+b,0));
 const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2},km=v=>v<1?Math.round(v*1000/10)*10+' m':v.toLocaleString('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1})+' km';
 /* tiap depo di kelompok 20 kV diukur ke titik yang benar: gardu distribusi bila lokasinya ada, selain itu rel 20 kV gardu induk terdekat (dihitung ulang dengan haversine) */
 const hav=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))},G20=D.GI.filter(g=>/\/(20|25)$/.test(g.v||'')&&g.lat!=null);
 const beda=D.DP.filter((d,i)=>{const o=T[i];if(!o)return true;if(d.gd_jarak_m!=null)return o.j!=='gd'||Math.abs(o.km-d.gd_jarak_m/1000)>1e-9;const m=Math.min(...G20.map(g=>hav(d.lat,d.lon,g.lat,g.lon)));return o.j!=='gi'||Math.abs(o.km-m)>1e-6}).length;
 return{bins:E,gd:T.filter(o=>o&&o.j==='gd').length,gi:T.filter(o=>o&&o.j==='gi').length,beda,t:document.getElementById('ly-main').innerText,medGi:km(med(D.DP.map(d=>d.gi_km))),n:D.DP.length,x:document.getElementById('ly').scrollWidth>innerWidth}});
ok(J.bins.length===2&&J.bins.every(v=>v===J.n)&&J.t.includes(J.medGi),name+`: jarak ke gardu induk dan ke titik 20 kV: tiap depo masuk tepat satu kelompok jarak (${J.bins.join(' / ')} dari ${J.n}); median ke gardu induk ${J.medGi}`);
ok(J.gd===25&&J.gi===89&&!J.beda&&J.t.includes('Untuk 25 depo')&&J.t.includes('Untuk 89 depo')&&!J.x,name+`: titik 20 kV dua tingkat dan dinyatakan di layar: gardu distribusi untuk ${J.gd} depo, rel 20 kV gardu induk untuk ${J.gi} depo; jarak sama dengan hitung ulang`);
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
ok(!/[Pp]ertamina/.test(t+J.t+B.t+M.t),name+': tanpa nama perusahaan');ok(!errs.length,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
console.log(`\n${n} lolos, ${f} gagal`);await b.close();process.exit(f?1:0)})();
