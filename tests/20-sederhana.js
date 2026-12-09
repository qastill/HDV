// web sederhana sesuai tujuan RFP: isi survei → hasil langsung keluar; data dan menu yang tidak relevan sudah dibuang.
// Jalankan dengan data contoh (SEED=1): 54 truk × 7 hari.
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();let n=0,f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?n++:f++};
for(const [name,opt] of [['laptop',{viewport:{width:1366,height:768}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(3500);
// 1. data analisa grid tambahan dimuat lagi, nama dan sistem GI seragam
let a=await p.evaluate(()=>{const K=D.GI.filter(g=>g.pr==='Kalimantan Barat');return{k:Object.keys(D),gi:D.GI.some(g=>'hs' in g),bytes:document.documentElement.outerHTML.length,pre:D.GI.filter(g=>/^(GI|GIS|GITET|GISTET)\s/i.test(g.n)).length,up:K.filter(g=>g.n===g.n.toUpperCase()&&!/\d/.test(g.n)).length,sy:[...new Set(K.map(g=>g.sy))].join(),beda:D.DP.filter(d=>{const G=D.GI.find(x=>x.id===d.gi_id);return G&&(G.n!==d.gi_n||(G.mva&&G.mva!==d.gi_mva))}).length,pop:giPop(D.GI.find(g=>g.n==='Siantan')).replace(/<[^>]+>/g,' ')}});
ok(['PY','GDA','AMR','TD','GK','SYS','GI','DP','GD','LN','GL','TR'].every(k=>a.k.includes(k))&&a.gi&&a.bytes<6e6,name+`: data penyulang, gardu distribusi per GI, rekaman 15 menit, beban harian, dan kondisi sistem dimuat (${(a.bytes/1e6).toFixed(2)} MB)`);
ok(!a.pre&&!a.up&&a.sy==='Khatulistiwa'&&!a.beda,name+': nama GI seragam (tanpa awalan GI/GIS/GITET, tanpa huruf besar semua), sistem Kalimantan Barat = Khatulistiwa, nama dan kapasitas GI di data depo sama dengan peta');
ok(/GI Siantan/.test(a.pop)&&/belum ada/.test(a.pop)&&/Sistem Khatulistiwa/.test(a.pop)&&/22\.00/.test(a.pop)&&!/NaN|undefined/.test(a.pop),name+': kartu GI tanpa data beban: kapasitas + kondisi sistem + saran jam ngecas');
// 2. Hasil Survei: target RFP + 7 tab hasil yang mengikuti data
await p.click('#tng [data-g="hasil"]');await p.waitForTimeout(1500);
a=await p.evaluate(()=>({k:[...document.querySelectorAll('#hs>.kpis .kpi')].map(x=>x.innerText.replace(/\s+/g,' ')),t:[...document.querySelectorAll('#hs .hsp [data-nav]')].map(b=>b.textContent.trim()),demo:!!document.getElementById('hf-demo')}));
ok(a.k.length===6&&/106 \/ 500 truk disurvei/.test(a.k[0])&&/728 \/ 3\.500 hari diary terisi/.test(a.k[1])&&/1 \/ 3 operator besar/.test(a.k[3]),name+': angka target RFP (contoh 54 truk + rekap Kalimantan 52 truk; pool Kalimantan = operator besar): '+[0,1,3].map(i=>a.k[i]).join(' | '));
ok(a.t.join('|')==='✅ Kesimpulan|📑 Analisa akhir|🚛 Pola operasi|🔌 Waktu ngecas|⚡ Kebutuhan listrik|🏭 Depo vs gardu|📈 Statistik'&&!a.demo,name+': 7 tab hasil bernama jelas, tanpa tombol contoh tampilan');
for(const [pn,re] of [['simpul',/cocok untuk truk listrik/],['akhir',/Bisakah truk di pool ini diganti truk listrik/],['kondisi',/BERAPA JAUH TRUK BERJALAN PER HARI|Berapa jauh truk berjalan per hari/i],['charging',/Jam berapa truk tiba di pool/i],['proyeksi',/Bila seluruhnya beralih ke listrik/i],['daya',/Kebutuhan daya tiap pool/i],['statistik',/Statistik deskriptif travel diary/i]]){
 await p.evaluate(pn=>goView('hasil',pn),pn);await p.waitForTimeout(300);const t=await p.evaluate(pn=>document.querySelector(`#hs .pane[data-pane="${pn}"]`).innerText,pn);
 ok(re.test(t)&&!/NaN|undefined|Infinity/.test(t),name+`: tab ${pn} terisi dari data survei`)}
 // rekap lapangan Kalimantan (D.SV) ikut dihitung; identitas rahasia tidak ikut dimuat
 a=await p.evaluate(()=>{const S=D.SV,f1=S['f1:NKLBA'].data,ks=Object.values(S);return{f2:ks.filter(r=>r.k==='f2').length,f3:ks.filter(r=>r.k==='f3').length,trip:ks.filter(r=>r.k==='f3').reduce((a,r)=>a+(r.data.trips||[]).length,0),priv:['perusahaan','nama_pool','alamat','lat','lon','narasumber','hp'].some(k=>k in f1),gi:f1.gi_n,km:f1.gi_km,armada:f1.hdv_rigid+f1.hdv_tt,ob:f1.op_besar}});
 ok(a.f2===52&&a.f3===350&&a.trip===2375&&!a.priv&&a.gi==='Siantan'&&a.km<1&&a.armada===52&&a.ob==='Y',name+`: rekap Kalimantan dimuat: ${a.f2} truk, ${a.f3} hari diary, ${a.trip} singgah, GI terdekat ${a.gi} ${a.km} km; tanpa identitas rahasia`);
 await p.evaluate(()=>goView('hasil','daya'));await p.waitForTimeout(300);ok(/NKLBA[\s\S]*Siantan/.test(await p.evaluate(()=>document.querySelector('#hs .pane[data-pane="daya"]').innerText)),name+': tab Depo vs gardu memuat pool Kalimantan (NKLBA) dan GI Siantan');
// 2-akhir. Analisa akhir per pool: jawaban, saran, yang belum diketahui, bisa dicetak; angkanya sama di semua tab
await p.evaluate(()=>goView('hasil','akhir'));await p.waitForTimeout(300);await p.selectOption('#ak-pool','NKLBA');await p.waitForTimeout(400);
a=await p.evaluate(()=>{const e=document.querySelector('#hs .pane[data-pane="akhir"]'),d=svAnalisa('NKLBA'),x=svAnalisaTeks('NKLBA'),g=svGridPools().find(r=>r.pool==='NKLBA');return{t:e.innerText,cetak:!!e.querySelector('[data-ak-cetak]'),nT:d.nT,nD:d.truk.length,fit:d.fit,kva:[d.kvaJ,d.kvaMx,d.kvaS],E:[d.E,g.kwh,d.Emx,g.mx],S:[d.kvaS,g.kvaS],mix:d.mix.reduce((s,m)=>s+m[1],0),rek:x.rek.length,belum:x.belum.length,v:x.v.judul}});
ok(/Bisakah truk di pool ini diganti truk listrik/.test(a.t)&&/Yang kami sarankan/.test(a.t)&&/Yang belum kami ketahui/.test(a.t)&&/Cara hitung/.test(a.t)&&a.cetak&&!/NaN|undefined|Infinity/.test(a.t),name+': Analisa akhir NKLBA: jawaban singkat, saran, yang belum diketahui, cara hitung, tombol Cetak / PDF');
ok(a.nT===52&&a.nD===50&&a.fit.ok+a.fit.mepet+a.fit.warn+a.fit.bad===a.nD&&a.mix===a.nD&&a.kva[0]<=a.kva[1]&&a.kva[1]<a.kva[2]&&a.rek>=4&&a.belum>=3,name+`: ${a.nT} truk (${a.nD} punya diary): ${a.fit.ok} cocok, ${a.fit.mepet} baterai mepet; daya bergantian ${Math.round(a.kva[0])}–${Math.round(a.kva[1])} kVA < bersamaan ${Math.round(a.kva[2])} kVA; ${a.rek} saran, ${a.belum} hal belum diketahui`);
ok(Math.abs(a.E[0]-a.E[1])<1&&Math.abs(a.E[2]-a.E[3])<1&&Math.abs(a.S[0]-a.S[1])<1,name+': energi per malam dan daya bersamaan sama persis di Analisa akhir dan Uji sambungan depo');
await p.evaluate(()=>goView('hasil','simpul'));await p.waitForTimeout(300);ok(/Listrik Kalimantan Barat sedang (kurang|pas-pasan|cukup)/.test(await p.evaluate(()=>document.querySelector('#hs .pane[data-pane="simpul"]').innerText)),name+': Kesimpulan memuat kartu kondisi listrik Kalimantan Barat');
// 2a. angka target bisa diklik: komoditas/operator/pool/kualitas membuka rincian; truk membuka Detail Truk
for(const [k,re] of [['kom',/Energi & tambang[\s\S]*truk/],['op',/⭐ NKLBA/],['pool',/NKLBA[\s\S]*Lihat truk/],['mutu',/Lengkap, lolos semua cek/]]){await p.click(`[data-kpi="${k}"]`);await p.waitForTimeout(250);const t=await p.evaluate(()=>{const d=document.getElementById('kpi-det');return d.hidden?'':d.innerText});ok(re.test(t),name+`: klik angka ${k} → rincian muncul`)}
await p.click('[data-kpi="mutu"]');await p.waitForTimeout(200);ok(await p.evaluate(()=>document.getElementById('kpi-det').hidden),name+': klik lagi → rincian tertutup');
await p.click('[data-kpi="pool"]');await p.waitForTimeout(200);await p.evaluate(()=>[...document.querySelectorAll('#kpi-det [data-kpool]')].find(b=>b.dataset.kpool==='NKLBA').click());await p.waitForTimeout(500);
a=await p.evaluate(()=>({g:document.querySelector('#tng .on').dataset.g+'/'+PANE.hasil,ids:[...document.querySelectorAll('#tk-b tr[data-tk]')].map(r=>r.dataset.tk),sel:document.getElementById('tk-pool').value}));
ok(a.g==='hasil/truk'&&a.sel==='NKLBA'&&a.ids.length===52&&a.ids.every(x=>x.startsWith('NKLBA')),name+': pool NKLBA → Lihat truk membuka Detail Truk tersaring 52 truk NKLBA');
await p.click('#tng [data-g="hasil"]');await p.waitForTimeout(300);await p.click('[data-kpi="truk"]');await p.waitForTimeout(500);
ok(await p.evaluate(()=>document.querySelector('#tng .on').dataset.g==='hasil'&&PANE.hasil==='truk'&&!document.getElementById('tk-pool').value),name+': klik "truk disurvei" → Detail Truk, semua pool (menu atas tetap Hasil Survei)');
await p.click('.tkbk');await p.waitForTimeout(300);ok(await p.evaluate(()=>PANE.hasil==='simpul'&&!document.querySelector('#tng [data-g="truk"]')),name+': tombol Kembali di Detail Truk → Kesimpulan; menu atas tidak lagi punya Detail Truk');
// 2b. Detail Truk: daftar semua truk → klik → profil F2 (merek dll) + diary 7 hari F3 → klik hari → tiap perjalanan
await p.click('[data-kpi="truk"]');await p.waitForTimeout(500);
a=await p.evaluate(()=>({n:document.querySelectorAll('#tk-b tr[data-tk]').length,km:[...document.querySelectorAll('#tk-b tr[data-tk]')].map(r=>+(r.children[3].textContent.replace(/\./g,'').replace(',','.'))||0)}));
ok(a.n===106&&a.km.every((v,i,A)=>!i||A[i-1]>=v),name+`: Detail Truk mendaftar ${a.n} truk, urut km per hari terbesar`);
await p.evaluate(()=>{const r=[...document.querySelectorAll('#tk-b tr[data-tk]')].find(r=>r.dataset.tk.startsWith('NKLBA'));r.click()});await p.waitForTimeout(400);
a=await p.evaluate(()=>{const d=document.getElementById('tk-d');return{t:d.innerText,days:d.querySelectorAll('details.ptday').length,seg:d.querySelectorAll('.ptln i').length,on:document.querySelector('#tk-b tr.on').dataset.tk}});
ok(/^NKLBA/.test(a.on)&&/Profil truk \(F2\)/.test(a.t)&&/Merek & tipe\s+(Hino|Isuzu|Mitsubishi|UD|Mercedes)/.test(a.t)&&/Bodi\s+tangki · \d+ KL/.test(a.t)&&/Rute utama/.test(a.t)&&/Diary 7 hari \(F3\)/.test(a.t)&&a.days===7&&a.seg>20&&/kWh/.test(a.t)&&!/NaN|undefined/.test(a.t),name+`: klik truk ${a.on} → profil F2 (merek, bodi, rute), 7 hari diary bergaris waktu (${a.seg} ruas)`);
await p.evaluate(()=>document.querySelector('#tk-d details.ptday summary').click());await p.waitForTimeout(300);
a=await p.evaluate(()=>{const t=document.querySelector('#tk-d details.ptday[open] table');return t?{n:t.querySelectorAll('tbody tr').length,t:t.innerText}:null});
ok(a&&a.n>0&&/→/.test(a.t)&&/Muat|Bongkar|Isi BBM|Kembali ke pool/.test(a.t),name+`: klik hari → ${a&&a.n} perjalanan dengan asal → tujuan, kegiatan, muatan`);
await p.fill('#tk-q','NKLBA-01');await p.waitForTimeout(300);a=await p.evaluate(()=>[...document.querySelectorAll('#tk-b tr[data-tk]')].map(r=>r.dataset.tk));
ok(a.length===10&&a.every(x=>x.startsWith('NKLBA-01')),name+': cari "NKLBA-01" menyaring daftar menjadi '+a.length+' truk');
await p.fill('#tk-q','');await p.selectOption('#tk-urut','kode');await p.waitForTimeout(300);a=await p.evaluate(()=>[...document.querySelectorAll('#tk-b tr[data-tk]')].map(r=>r.dataset.tk));
ok(a.join()===[...a].sort((x,y)=>x.localeCompare(y,'id',{numeric:true})).join(),name+': urut A→Z kode truk');
// 3. Isi Survei (mode entri, tautan #isi): diketik → hasil hari ini langsung keluar
await p.evaluate(()=>{document.body.classList.add('entri');goView('hasil','entri')});await p.waitForTimeout(800);
await p.evaluate(()=>{const b=[...document.querySelectorAll('#en button')].find(b=>/Diary 7 hari/.test(b.textContent));b&&b.click()});await p.waitForTimeout(800);
a=await p.evaluate(()=>({t:$('f3-chk').innerText,n:document.querySelectorAll('#f3-chk .hht>div').length}));
ok(/Hasil hari ini/.test(a.t)&&a.n>=6&&/km/.test(a.t)&&/kWh/.test(a.t)&&/waktu ngecas/.test(a.t)&&/kW/.test(a.t),name+`: kotak "Hasil hari ini" (${a.n} angka: jarak, perjalanan, jam kerja, kWh, waktu ngecas, daya charger)`);
const km0=await p.evaluate(()=>+$('f3-chk').querySelector('.hht b').textContent.replace(/\D/g,''));
await p.evaluate(()=>{const e=$('e-odo_awal');e.value=String(+e.value-100);e.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(300);
const km1=await p.evaluate(()=>+$('f3-chk').querySelector('.hht b').textContent.replace(/\D/g,''));
ok(km1===km0+100,name+`: odometer diubah → jarak langsung berubah ${km0} → ${km1} km tanpa menekan Simpan`);
// 4. Depo & Gardu: kartu depo fokus ke gardu induk terdekat; tombol isi survei tidak tampil di luar mode entri
await p.evaluate(()=>document.body.classList.remove('entri'));await p.click('#tng [data-g="peta"]');await p.waitForTimeout(1200);await p.evaluate(()=>pick(D.DP.find(d=>d.gi_ld!=null&&!(window.svPoolOf&&window.svPoolOf(d.id))),false));await p.waitForTimeout(500);
a=await p.evaluate(()=>({t:$('side').innerText,b:[...document.querySelectorAll('#side .sbt button')].filter(x=>x.offsetWidth>0).map(x=>x.textContent.trim())}));
ok(/GI terdekat/.test(a.t)&&/Sisa s\.d\. batas 80%/.test(a.t)&&a.b.length===0,name+': kartu depo: GI terdekat dan sisa kapasitas; tombol isi survei tidak tampil');
// 4b. Depo & Gardu → ⚡ Analisa grid (tambahan): uji sambungan depo, saringan wilayah, catatan wilayah tanpa data beban
await p.click('#peta .dgsw [data-sw="mon"]');await p.waitForTimeout(900);
a=await p.evaluate(()=>({v:document.querySelector('.view.on').id,g:document.querySelector('#tng .on').dataset.g,pane:document.getElementById('mon').dataset.pane,t:$('uj').innerText,tab:[...document.querySelectorAll('#g-tab button')].map(b=>b.textContent.trim()).length,r:[...document.querySelectorAll('#bs-r button')].map(b=>b.textContent.trim()).join('|')}));
ok(a.v==='mon'&&a.g==='peta'&&a.pane==='uji'&&a.tab===7&&/Kalimantan Barat/.test(a.r),name+': tombol "Analisa grid" membuka tab Uji sambungan depo; menu atas tetap Depo & Gardu; 7 tab grid; saringan wilayah memuat Kalimantan Barat');
ok(/depo dinilai/.test(a.t)&&/NKLBA/.test(a.t)&&/Sambungan:/.test(a.t)&&/Jam ngecas:/.test(a.t)&&/Gardu induk tumpuan banyak depo|Gardu induk/.test(a.t)&&!/NaN|undefined|Infinity/.test(a.t),name+': Uji sambungan depo: ringkasan, kartu pool tersurvei dengan saran sambungan dan jam ngecas, tabel depo');
await p.evaluate(()=>{[...document.querySelectorAll('#bs-r button')].find(b=>b.dataset.r==='Kalimantan Barat').click();goView('mon','beban')});await p.waitForTimeout(600);
ok(await p.evaluate(()=>!$('g-na').hidden&&/belum punya data beban per trafo/.test($('g-na').innerText)),name+': wilayah tanpa beban per trafo (Kalimantan Barat) diberi catatan, bukan grafik kosong');
await p.evaluate(()=>{[...document.querySelectorAll('#bs-r button')].find(b=>!b.dataset.r).click();goView('mon','beban')});await p.waitForTimeout(600);
ok(await p.evaluate(()=>$('g-na').hidden&&document.querySelectorAll('#mon .pane[data-pane="beban"] svg circle').length>50),name+': semua wilayah → grafik beban siang vs malam terisi');
await p.click('#mon .dgsw [data-sw="peta"]');await p.waitForTimeout(600);ok(await p.evaluate(()=>document.querySelector('.view.on').id==='peta'),name+': tombol "Peta depo & gardu" kembali ke peta');
// 5. Unduh
await p.click('#tng [data-g="unduh"]');await p.waitForTimeout(500);
ok(await p.evaluate(()=>['xlsx','shp','geojson','cetak'].every(k=>document.querySelector(`[data-unduh="${k}"]`)&&document.querySelector(`[data-unduh="${k}"]`).offsetHeight>0)),name+': menu Unduh: Excel, Shapefile, GeoJSON, formulir cetak');
a=await p.evaluate(()=>{const h=window.unduh.laporanHTML(),t=h.replace(/<img[^>]*>/g,'').replace(/<style[\s\S]*?<\/style>/,'').replace(/<[^>]+>/g,' '),L=window.svLaporan();return{bad:(t.match(/NaN|undefined|Infinity|\bnull\b/)||[])[0]||'',pool:L.P.length,tb:(h.match(/<figure class="tb"/g)||[]).length,gb:(h.match(/<figure class="gb"/g)||[]).length,ada:L.P.every(x=>t.includes(x.pool)),btn:['laporan','laporanpdf'].every(k=>{const b=document.querySelector('[data-unduh="'+k+'"]');return b&&b.offsetHeight>0})}});
ok(!a.bad&&a.pool>=2&&a.ada&&a.tb>=12&&a.gb>=2&&a.btn,name+`: menu Unduh: Laporan Akhir dari data terkini (${a.pool} pool, ${a.tb} tabel, ${a.gb} gambar) tanpa angka rusak ${a.bad}`);
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': tanpa gulir mendatar');ok(!errs.length,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
console.log(`\n${n} lolos, ${f} gagal`);await b.close();process.exit(f?1:0)})();
