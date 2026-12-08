// web sederhana sesuai tujuan RFP: isi survei → hasil langsung keluar; data dan menu yang tidak relevan sudah dibuang.
// Jalankan dengan data contoh (SEED=1): 54 truk × 7 hari.
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();let n=0,f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?n++:f++};
for(const [name,opt] of [['laptop',{viewport:{width:1366,height:768}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(3500);
// 1. data yang tidak dipakai lagi tidak ikut dimuat
let a=await p.evaluate(()=>({k:Object.keys(D),gi:D.GI.some(g=>'hs' in g),bytes:document.documentElement.outerHTML.length}));
ok(!['PY','GDA','AMR','TD','GK'].some(k=>a.k.includes(k))&&!a.gi&&['GI','DP','GD','LN','GL','TR'].every(k=>a.k.includes(k)),name+`: data penyulang, gardu distribusi per GI, rekaman 15 menit, dan beban harian tidak dimuat (${(a.bytes/1e6).toFixed(2)} MB)`);
// 2. Hasil Survei: target RFP + 6 tab hasil yang mengikuti data
await p.click('#tng [data-g="hasil"]');await p.waitForTimeout(1500);
a=await p.evaluate(()=>({k:[...document.querySelectorAll('#hs>.kpis .kpi')].map(x=>x.innerText.replace(/\s+/g,' ')),t:[...document.querySelectorAll('#hs .hsp [data-nav]')].map(b=>b.textContent.trim()),demo:!!document.getElementById('hf-demo')}));
ok(a.k.length===6&&/106 \/ 500 truk disurvei/.test(a.k[0])&&/728 \/ 3\.500 hari diary terisi/.test(a.k[1]),name+': angka target RFP (contoh 54 truk + rekap Kalimantan 52 truk): '+a.k.slice(0,2).join(' | '));
ok(a.t.join('|')==='✅ Kesimpulan|🚛 Pola operasi|🔌 Waktu ngecas|⚡ Kebutuhan listrik|🏭 Depo vs gardu|📈 Statistik'&&!a.demo,name+': 6 tab hasil bernama jelas, tanpa tombol contoh tampilan');
for(const [pn,re] of [['simpul',/cocok untuk truk listrik/],['kondisi',/BERAPA JAUH TRUK BERJALAN PER HARI|Berapa jauh truk berjalan per hari/i],['charging',/Jam berapa truk tiba di pool/i],['proyeksi',/Bila seluruhnya beralih ke listrik/i],['daya',/Kebutuhan daya tiap pool/i],['statistik',/Statistik deskriptif travel diary/i]]){
 await p.evaluate(pn=>goView('hasil',pn),pn);await p.waitForTimeout(300);const t=await p.evaluate(pn=>document.querySelector(`#hs .pane[data-pane="${pn}"]`).innerText,pn);
 ok(re.test(t)&&!/NaN|undefined|Infinity/.test(t),name+`: tab ${pn} terisi dari data survei`)}
 // rekap lapangan Kalimantan (D.SV) ikut dihitung; identitas rahasia tidak ikut dimuat
 a=await p.evaluate(()=>{const S=D.SV,f1=S['f1:NKLBA'].data,ks=Object.values(S);return{f2:ks.filter(r=>r.k==='f2').length,f3:ks.filter(r=>r.k==='f3').length,trip:ks.filter(r=>r.k==='f3').reduce((a,r)=>a+(r.data.trips||[]).length,0),priv:['perusahaan','nama_pool','alamat','lat','lon','narasumber','hp'].some(k=>k in f1),gi:f1.gi_n,km:f1.gi_km,armada:f1.hdv_rigid+f1.hdv_tt}});
 ok(a.f2===52&&a.f3===350&&a.trip===2375&&!a.priv&&a.gi==='Siantan'&&a.km<1&&a.armada===52,name+`: rekap Kalimantan dimuat: ${a.f2} truk, ${a.f3} hari diary, ${a.trip} singgah, GI terdekat ${a.gi} ${a.km} km; tanpa identitas rahasia`);
 await p.evaluate(()=>goView('hasil','daya'));await p.waitForTimeout(300);ok(/NKLBA[\s\S]*Siantan/.test(await p.evaluate(()=>document.querySelector('#hs .pane[data-pane="daya"]').innerText)),name+': tab Depo vs gardu memuat pool Kalimantan (NKLBA) dan GI Siantan');
// 3. Isi Survei: diketik → hasil hari ini langsung keluar
await p.click('#tng [data-g="isi"]');await p.waitForTimeout(800);
await p.evaluate(()=>{const b=[...document.querySelectorAll('#en button')].find(b=>/Diary 7 hari/.test(b.textContent));b&&b.click()});await p.waitForTimeout(800);
a=await p.evaluate(()=>({t:$('f3-chk').innerText,n:document.querySelectorAll('#f3-chk .hht>div').length}));
ok(/Hasil hari ini/.test(a.t)&&a.n>=6&&/km/.test(a.t)&&/kWh/.test(a.t)&&/waktu ngecas/.test(a.t)&&/kW/.test(a.t),name+`: kotak "Hasil hari ini" (${a.n} angka: jarak, perjalanan, jam kerja, kWh, waktu ngecas, daya charger)`);
const km0=await p.evaluate(()=>+$('f3-chk').querySelector('.hht b').textContent.replace(/\D/g,''));
await p.evaluate(()=>{const e=$('e-odo_awal');e.value=String(+e.value-100);e.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(300);
const km1=await p.evaluate(()=>+$('f3-chk').querySelector('.hht b').textContent.replace(/\D/g,''));
ok(km1===km0+100,name+`: odometer diubah → jarak langsung berubah ${km0} → ${km1} km tanpa menekan Simpan`);
// 4. Depo & Gardu: kartu depo fokus ke gardu induk terdekat + tombol isi survei
await p.click('#tng [data-g="peta"]');await p.waitForTimeout(1200);await p.evaluate(()=>pick(D.DP.find(d=>d.gi_ld!=null&&!(window.svPoolOf&&window.svPoolOf(d.id))),false));await p.waitForTimeout(500);
a=await p.evaluate(()=>({t:$('side').innerText,b:[...document.querySelectorAll('#side .sbt button')].map(x=>x.textContent.trim())}));
ok(/GI terdekat/.test(a.t)&&/Sisa s\.d\. batas 80%/.test(a.t)&&a.b.join('|')==='📝 Isi survei depo ini',name+': kartu depo: GI terdekat, sisa kapasitas, dan satu tombol "Isi survei depo ini"');
// 5. Unduh
await p.click('#tng [data-g="unduh"]');await p.waitForTimeout(500);
ok(await p.evaluate(()=>['xlsx','shp','geojson','cetak'].every(k=>document.querySelector(`[data-unduh="${k}"]`)&&document.querySelector(`[data-unduh="${k}"]`).offsetHeight>0)),name+': menu Unduh: Excel, Shapefile, GeoJSON, formulir cetak');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': tanpa gulir mendatar');ok(!errs.length,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
console.log(`\n${n} lolos, ${f} gagal`);await b.close();process.exit(f?1:0)})();
