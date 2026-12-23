// aturan alur: tiap layar punya tautan sendiri, jejak + satu tombol Kembali ke induknya, paling banyak 2 pilihan besar di Beranda/Analisa,
// tiap simbol bisa diklik, angka tidak diulang di layar lain, tanpa gulir mendatar; tautan lama mendarat di layar yang benar; formulir hanya lewat #isi
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/',PG=URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html';
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const [name,opt] of [['laptop 1366×768',{viewport:{width:1366,height:768}}],['layar 1920×1080',{viewport:{width:1920,height:1080}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(3500);
const I=await p.evaluate(()=>{const L=svLaporan(),a=L.P[0],t=svTrukSemua().find(t=>t.ak&&t.pool===a.pool),g=D.GI.find(g=>g.n===a.gi&&g.pr===a.prov);return{pv:[...new Set(svTrukSemua().filter(t=>t.polas.includes('Q')).map(t=>L.P.find(x=>x.pool===t.pool).prov.toLowerCase().replace(/[^a-z]+/g,'-')))],pool:a.pool,truk:t.id,gi:g.id,dp:D.DP.find(d=>!svPoolOf(d.id)).id}});
const R=[['beranda',[]],['unduh',['beranda']],['analisa',[]],['survei',['beranda']],['peta',['beranda']],['pool/'+I.pool,['beranda','survei','truk']],
 ['truk/'+I.truk,['beranda','survei','truk','pool/'+I.pool]],['truk',['beranda','survei']],['pola/semua',['beranda','survei']],['pola/Q',['beranda','survei','truk']],...I.pv.map(v=>['pola/Q/'+v,['beranda','survei','truk','pola/Q']]),['komoditas',['beranda','survei']],['komoditas/1',['beranda','survei','komoditas']],['gardu',['beranda','peta']],['daftar',['beranda','peta']],['jaringan',['beranda','peta']],['jaringan/pola',['beranda','peta','jaringan']],['jaringan/provinsi',['beranda','peta','jaringan']],['jaringan/jarak',['beranda','peta','jaringan']],['jaringan/beban',['beranda','peta','jaringan']],['depo/'+I.dp,['beranda','peta']],['gi/'+I.gi,['beranda','peta']]];
const bad=[],T={};
for(const [r,j] of R){await p.goto(PG+(r==='beranda'?'':'#'+r));await p.reload();await p.waitForTimeout(r==='peta'?2000:1200);
 const m=await p.evaluate(()=>({jejak:layar.jejak(),back:document.getElementById('ly-bar').hidden?null:document.getElementById('ly-back').getAttribute('href'),crumb:document.getElementById('ly-crumb').innerText,
  x:document.documentElement.scrollWidth>innerWidth||document.getElementById('ly').scrollWidth>innerWidth,txt:document.getElementById('ly-main').hidden?'':document.getElementById('ly-main').innerText,
  pintu:[...document.querySelectorAll('#ly-main .ly-door')].length,
  /* simbol (ikon, panah, titik warna) harus berada di dalam tautan/tombol/ringkasan yang bisa diklik */
  mati:[...document.querySelectorAll('#ly i,#ly .ly-go,#ly svg.ly-ic,#ly .ly-ill,#ly-map .leaflet-marker-icon')].filter(e=>e.offsetWidth>0&&!e.closest('a[href],button,summary,.leaflet-interactive')).length}));
 T[r]=m.txt;const back=j.length?'#'+(j[j.length-1]==='beranda'?'':j[j.length-1]):null;
 if(JSON.stringify(m.jejak)!==JSON.stringify(j)||m.back!==back||m.x||m.mati)bad.push(r+' '+JSON.stringify({jejak:m.jejak,back:m.back,x:m.x,mati:m.mati}));
 if((r==='beranda'||r==='analisa')&&m.pintu!==2)bad.push(r+': '+m.pintu+' pilihan')}
ok(bad.length===0,name+': '+R.length+' layar dibuka langsung dari tautannya: jejak dan tombol Kembali menuju induk yang benar, tanpa gulir mendatar, tiap simbol bisa diklik, Beranda/Analisa 2 pilihan '+bad.join(' | '));
/* tanpa angka ganda: angka layar anak tidak tampil di layar induk */
const N=await p.evaluate(pool=>{const nf=(v,d=0)=>Number(v).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d}),a=svLaporan().P.find(x=>x.pool===pool),t=svTrukSemua().find(t=>t.ak&&t.pool===pool);return{E:nf(a.E/1000,1)+' MWh',kva:nf(Math.round(a.kvaMx/10)*10)+' kVA',kwh:nf(t.ak.kwh)+' kWh'}},I.pool);
const dobel=[];for(const [k,v] of Object.entries(N))for(const [r,t] of Object.entries(T)){const pemilik=k==='kwh'?'truk/'+I.truk:'pool/'+I.pool;if(r!==pemilik&&t.includes(v))dobel.push(v+' juga di '+r);if(r===pemilik&&!t.includes(v))dobel.push(v+' tidak ada di '+r)}
ok(dobel.length===0,name+`: angka hanya di satu layar (${N.E} dan ${N.kva} di Pool, ${N.kwh} di Detail truk) `+dobel.join(' | '));
/* jejak mengikuti jalur yang dilalui: Peta → Pool, Pool → Gardu induk, Truk tersurvei → pola → Pool → Truk → Detail truk */
await p.goto(PG+'#peta');await p.reload();await p.waitForTimeout(2000);await p.click('#ly-map .ly-pl >> nth=0');await p.waitForTimeout(400);const j1=await p.evaluate(()=>layar.jejak().join('>'));
await p.click(`#ly-main a[href="#gi/${I.gi}"]`);await p.waitForTimeout(400);const j2=await p.evaluate(()=>layar.jejak().join('>'));
await p.click('#ly-back');await p.waitForTimeout(400);const r3=await p.evaluate(()=>layar.rute());
await p.goto(PG+'#truk');await p.reload();await p.waitForTimeout(1200);const K4=await p.evaluate(t=>svTrukSemua().find(x=>x.id===t).polas[0],I.truk);await p.click(`#ly-main a.ig-pk[href="#pola/${K4}"]`);await p.waitForTimeout(400);const V4=await p.evaluate(id=>svLaporan().P.find(a=>a.pool===id).prov.toLowerCase().replace(/[^a-z]+/g,'-'),I.pool);await p.click(`#ly-main a.ly-dprov[href="#pola/${K4}/${V4}"]`);await p.waitForTimeout(400);await p.click(`#ly-main a[href="#pool/${I.pool}"] >> nth=0`);await p.waitForTimeout(400);
await p.click(`#ly-main a[href="#truk/${I.truk}"]`);await p.waitForTimeout(400);const j4=await p.evaluate(()=>layar.jejak().join('>'));
ok(j1==='beranda>peta'&&j2==='beranda>peta>pool/'+I.pool&&r3==='pool/'+I.pool&&j4===`beranda>survei>truk>pola/${K4}>pola/${K4}/${V4}>pool/${I.pool}`,name+`: jejak mengikuti jalur (${j1} · ${j2}); Kembali kembali ke Pool; Truk tersurvei → pool pola → kartu truk → detail: ${j4}`);
/* tautan lama */
for(const [h,r] of [['#pool/'+I.pool+'/truk','pool/'+I.pool],['#mon','peta'],['#rek','survei'],['#hasil','survei'],['#rfp','peta'],['#grid','peta']]){await p.goto(PG+h);await p.reload();await p.waitForTimeout(1500);ok(await p.evaluate(()=>layar.rute())===r&&await p.evaluate(()=>!document.getElementById('ly').hidden),name+`: tautan lama ${h} mendarat di ${r}`)}
await p.goto(PG+'#entri');await p.reload();await p.waitForTimeout(2500);
ok(await p.evaluate(()=>document.body.classList.contains('entri')&&(!document.getElementById('ly')||getComputedStyle(document.getElementById('ly')).display==='none')&&document.querySelector('#tng .on').dataset.g==='isi'&&document.querySelector('#en').offsetHeight>0),name+': tautan #entri membuka formulir lapangan (tampilan lama), layar alur tersembunyi');
await p.goto(PG);await p.reload();await p.waitForTimeout(2000);
ok(await p.evaluate(()=>![...document.querySelectorAll('[data-mulai],[data-lanjut],#en,#tng')].some(e=>e.offsetWidth>0)),name+': tanpa tautan #isi tidak ada formulir atau menu lama yang tampil');
ok(await p.evaluate(()=>{const h=document.querySelector('.ly-top').getBoundingClientRect();return h.top===0&&h.width>=innerWidth-1&&h.height<90}),name+': bilah atas selebar layar');
ok(errs.length===0,name+': tanpa galat JS '+errs.join('|'));await ctx.close()}
await b.close();process.exit(fail?1:0)})();
