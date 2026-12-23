// dasar: halaman dibuka di Beranda (2 pilihan: Survei diary truk | Peta depo; Unduh laporan di kanan atas) → Peta berisi gardu induk, depo, dan logo pool yang semuanya bisa diklik; tanpa galat
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const [name,opt] of [['desktop',{viewport:{width:1400,height:1000}}],['mobile',{...devices['iPhone 13']}]]){
const ctx=await b.newContext({...opt,timezoneId:'Europe/London'});const p=auto(await ctx.newPage());const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts|status of 401|tile/.test(m.text()))errs.push(m.text())});
await p.goto(URL);await p.waitForTimeout(3000);
ok(p.url().includes('pantau_hdv_depo_gardu.html'),name+': root / mengarah ke dasbor');
const doors=()=>p.evaluate(()=>[...document.querySelectorAll('#ly-main .ly-door')].filter(e=>e.offsetWidth>0).map(e=>e.querySelector('b').textContent));
ok((await doors()).join('|')==='Survei diary truk|Peta depo dan gardu induk'&&await p.evaluate(()=>getComputedStyle(document.getElementById('app')).display==='none'&&!document.getElementById('tng').offsetWidth),name+': Beranda langsung berisi 2 pilihan (Survei diary truk, Peta depo dan gardu induk); tampilan lama tersembunyi');
ok(await p.evaluate(()=>{const a=document.querySelector('#ly .ly-top a.ly-dlb');return !!a&&a.getAttribute('href')==='#unduh'&&a.offsetWidth>0&&a.getBoundingClientRect().left>innerWidth/2}),name+': tombol Unduh laporan di kanan atas');
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#analisa');await p.waitForTimeout(800);ok(await p.evaluate(()=>layar.rute()==='beranda'),name+': tautan lama #analisa dibuka sebagai Beranda');
await p.click('#ly-main .ly-door >> text=Peta depo');await p.waitForTimeout(2500);
const s=await p.evaluate(()=>{const r=document.getElementById('ly-map').getBoundingClientRect(),L=svLaporan();return{w:r.width,h:r.height,sz:layar.peta().getSize(),gi:document.querySelectorAll('#ly-map .ly-gi').length,giD:D.GI.filter(g=>g.lat!=null&&g.lon!=null).length,dp:document.querySelectorAll('#ly-map .ly-dp').length,dpD:D.DP.filter(d=>!svPoolOf(d.id)).length,pl:document.querySelectorAll('#ly-map .ly-pl').length,P:L.P.length,hs:document.documentElement.scrollWidth>innerWidth}});
ok(s.w>300&&s.h>300&&Math.abs(s.sz.x-s.w)<2&&Math.abs(s.sz.y-s.h)<2,name+`: peta memenuhi layar (${Math.round(s.w)}×${Math.round(s.h)})`);
ok(s.gi===s.giD&&s.gi>900&&s.dp===s.dpD&&s.dp>=100&&s.pl===s.P&&s.P>=1,name+`: ${s.gi} gardu induk, ${s.dp} depo belum disurvei (titik berwarna), ${s.pl} logo pool`);ok(!s.hs,name+': tanpa gulir mendatar');
await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id);layar.peta().setView([d.lat,d.lon],12)});await p.waitForTimeout(600);
await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id);layar.peta().eachLayer(l=>{if(l.getLatLng&&l.options.icon&&/^ly-dp/.test(l.options.icon.options.className)&&l.getLatLng().lat===d.lat&&l.getLatLng().lng===d.lon)l.openPopup()})});await p.waitForTimeout(400);
const pop=await p.evaluate(()=>{const e=document.querySelector('.ly-pop');return e?e.innerText:''});
const gar=await p.evaluate(()=>document.querySelectorAll('#ly-map .ly-jarak').length);
const dI=await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id);return{id:d.id,nama:String(d.nama).replace(/\s+/g,' ').trim(),tipe:d.tipe_fasilitas}}),popR=pop.replace(/\s+/g,' ');
ok(popR.includes(dI.id)&&popR.includes(dI.tipe)&&(/pertamina/i.test(dI.nama)||popR.includes(dI.nama))&&!/belum disurvei|[Pp]ertamina/.test(pop)&&/Sumber: /.test(pop)&&(await p.evaluate(()=>{const e=document.querySelector('.ly-pop');return !!e.querySelector('.pf-ik svg')&&!!e.querySelector('.pf-sk u')&&e.querySelectorAll('.pf-r').length>=2&&!e.querySelector('.pf-c')})),name+`: kartu depo ${dI.id} adalah profil: nama tempat, jenis fasilitas, bidang usaha; tanpa label belum disurvei; tanpa chip pola dan sektor perkiraan`);
{const gm=await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id),a=document.querySelector('.ly-pop a.pf-gm');return{href:a&&a.href,tgt:a&&a.target,rel:a&&a.rel,want:`https://www.google.com/maps/dir/?api=1&destination=${(+d.lat).toFixed(6)},${(+d.lon).toFixed(6)}`}});
ok(gm.href===gm.want&&gm.tgt==='_blank'&&/noopener/.test(gm.rel),name+': kartu depo punya tombol "Petunjuk arah di Google Maps" ke koordinat depo itu, dibuka di tab baru ('+gm.href+')')}
ok(/Gardu induk terdekat/.test(pop)&&/Jarak/.test(pop)&&!/truk listrik|perkiraan|Quasi-shuttle|long haul|Sektor/.test(pop)&&/Detail depo/.test(pop)&&gar===1,name+': klik depo → kartu berisi gardu induk terdekat dan jarak, tanpa perkiraan (kebutuhan daya bila 50 truk listrik, pola, sektor); garis depo→GI berlabel jarak tergambar');
await p.click('.ly-pop a[href^="#gi/"]');await p.waitForTimeout(500);ok(/#gi\/GI-/.test(p.url())&&/Gardu induk/.test(await p.innerText('#ly-main h1')),name+': tautan gardu di kartu depo → layar Gardu induk');
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#peta');await p.reload();await p.waitForTimeout(2500);await p.click('#ly-map .ly-pl >> nth=0');await p.waitForTimeout(500);
ok(/#pool\//.test(p.url())&&/^Pool /.test(await p.innerText('#ly-main h1')),name+': klik logo pool di peta → layar Pool');
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#peta');await p.reload();await p.waitForTimeout(2500);
await p.evaluate(()=>{const g=D.GI.find(g=>g.lat!=null);layar.peta().setView([g.lat,g.lon],14)});await p.waitForTimeout(600);
const gid=await p.evaluate(()=>D.GI.find(g=>g.lat!=null).id);await p.evaluate(()=>{const g=D.GI.find(g=>g.lat!=null);layar.peta().eachLayer(l=>{if(l.getLatLng&&l.options.icon&&/ly-gi/.test(l.options.icon.options.className)&&l.getLatLng().lat===g.lat&&l.getLatLng().lng===g.lon)l.fire('click')})});await p.waitForTimeout(500);
const gp=await p.evaluate(gid=>({t:(document.querySelector('.ly-pop')||{}).innerText||'',garis:document.querySelectorAll('#ly-map path[stroke-dasharray="4 5"]').length,n:D.DP.filter(d=>d.gi_id===gid&&d.lat!=null).length}),gid);
ok(/Gardu induk/.test(gp.t)&&/Detail gardu/.test(gp.t)&&gp.garis===gp.n,name+`: klik gardu induk → kartu beban & kuota, ${gp.garis} garis putus ke depo yang bertumpu padanya`);
await p.click('.ly-pop a[href^="#gi/"]');await p.waitForTimeout(500);ok(p.url().endsWith('#gi/'+gid),name+': "Detail gardu" → layar Gardu induk');
/* ringkasan tampilan + lompat wilayah + daftar gardu tumpuan */
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#peta');await p.reload();await p.waitForTimeout(2500);
const ring=async kotak=>p.evaluate(k=>{const b=layar.peta().getBounds();return{t:document.getElementById('ly-ring').innerText,n:D.DP.filter(d=>d.lat!=null&&!svPoolOf(d.id)&&b.contains([d.lat,d.lon])&&(!k||d.lat>=k[0]&&d.lat<=k[2]&&d.lon>=k[1]&&d.lon<=k[3])).length,dp:document.querySelectorAll('#ly-map .ly-dp').length}},kotak);
await p.evaluate(()=>{const d=document.querySelector('#ly-ring details');if(d)d.open=true});const r1=await ring();
await p.selectOption('#ly-saring select[data-wilayah]','Jabodetabek');await p.waitForTimeout(1800);const r2=await ring([-6.7,105.9,-5.9,107.65]);
ok(r1.t.includes('Di tampilan ini: '+r1.n+' depo')&&/Median .* ke gardu induk terdekat/.test(r1.t)&&r2.t.includes('Di tampilan ini: '+r2.n+' depo')&&/Wilayah: Jabodetabek/.test(r2.t)&&r2.n<r1.n&&r2.n>0&&r2.dp===r2.n,name+`: saringan wilayah menyaring peta dan insight (${r1.n} depo → Jabodetabek ${r2.n} depo, hanya itu yang tampil)`);
await p.selectOption('#ly-saring select[data-wilayah]','');await p.waitForTimeout(1500);
await p.click('#ly-ring a[href="#gardu"]');await p.waitForTimeout(600);
const gl=await p.evaluate(()=>{const N=new Set(D.DP.map(d=>d.gi_id).filter(Boolean));const R=[...document.querySelectorAll('#ly-main .ly-row')];return{n:R.length,N:N.size,first:R[0]&&R[0].getAttribute('href')}});
ok(p.url().endsWith('#gardu')&&gl.n===gl.N&&gl.n>10,name+`: "Gardu tumpuan depo" → ${gl.n} gardu induk, urut dari depo terbanyak`);
await p.click('#ly-main .ly-row >> nth=0');await p.waitForTimeout(500);
const gd=await p.evaluate(()=>{const id=layar.rute().split('/')[1];return{n:document.querySelectorAll('#ly-main a.ly-row[href^="#depo/"]').length,N:D.DP.filter(d=>d.gi_id===id).length,j:layar.jejak().join('>')}});
ok(gd.n===gd.N&&gd.n>1&&gd.j==='beranda>peta>gardu',name+`: Gardu induk → daftar ${gd.n} depo yang bertumpu (jejak ${gd.j})`);
await p.click('#ly-main a.ly-row[href^="#depo/"] >> nth=0');await p.waitForTimeout(500);
const dd=await p.evaluate(()=>{const id=layar.rute().split('/')[1],d=D.DP.find(x=>x.id===id),c=calc(SCN.n,kmOf(d),SCN.h),nf=(v,k=0)=>Number(v).toLocaleString('id-ID',{minimumFractionDigits:k,maximumFractionDigits:k}),t=document.getElementById('ly-main').innerText;
 return{id,ok:t.includes(nf(c.mva,1)+' MVA')&&t.includes(nf(c.e/1000,1)+' MWh')&&t.includes(d.gi_n)&&!!document.querySelector('#ly-main .ly-verdict')===(a0(d).lv!==3)&&/Profil/.test(t)&&/Bidang usaha/.test(t)&&!/Pola operasi|Sektor muatan|Dinilai setelah/.test(t)&&(svPoolOf(id)?!/Google Maps/.test(t):/Petunjuk arah di Google Maps/.test(t))&&!/belum disurvei|[Pp]ertamina/.test(t)&&(!svPoolOf(id)||(!t.includes(d.nama)&&!(d.perusahaan&&t.includes(d.perusahaan)))),j:layar.jejak().join('>')}});
ok(dd.ok&&/>gi\//.test(dd.j),name+`: Detail depo ${dd.id}: kesimpulan (hanya bila bisa dinilai), kebutuhan daya & energi bila 50 truk listrik, gardu induk; profil (bidang usaha, petunjuk arah Google Maps) tanpa pola dan sektor perkiraan dan tanpa label belum disurvei; pool tersurvei tetap tanpa nama`);
await p.click('#ly-main a[href^="#peta/DEPO"]');await p.waitForFunction(()=>layar.peta()&&layar.peta().getZoom()>=14&&/Detail depo/.test((document.querySelector('.ly-pop')||{}).innerText||''),null,{timeout:8000}).catch(()=>{});
ok(await p.evaluate(()=>layar.peta().getZoom()>=14&&/Detail depo/.test((document.querySelector('.ly-pop')||{}).innerText||'')),name+': "Lihat di peta" dari depo → peta diperbesar dan kartu depo terbuka');
await p.screenshot({path:'final-'+name+'.png'});
ok(errs.length===0,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
/* huruf dari Google Fonts tidak boleh menahan halaman: bila macet, halaman tetap tampil; bila terkirim, hurufnya terpasang */
{const c=await b.newContext(),p=auto(await c.newPage());let minta=0;await p.route(/fonts\.googleapis\.com/,()=>{minta++});p.goto(URL).catch(()=>{});
let siap=false;for(const t=Date.now();Date.now()-t<12000&&!siap;){await p.waitForTimeout(250);siap=await Promise.race([p.evaluate(()=>typeof layar==='object'&&document.querySelectorAll('#ly-main .ly-door').length===2).catch(()=>false),new Promise(r=>setTimeout(()=>r(false),800))])}
ok(siap&&minta>0,'berkas huruf Google Fonts macet → halaman tetap tampil lengkap');await c.close();
const c2=await b.newContext(),q=auto(await c2.newPage());await q.route(/fonts\.googleapis\.com/,r=>r.fulfill({contentType:'text/css',body:'#ly{--uji-huruf:ya}'}));await q.goto(URL);await q.waitForTimeout(2500);
ok(await q.evaluate(()=>getComputedStyle(document.getElementById('ly')).getPropertyValue('--uji-huruf').trim()==='ya'),'berkas huruf terkirim → gaya hurufnya terpasang');await c2.close()}
await b.close();process.exit(fail?1:0)})();
