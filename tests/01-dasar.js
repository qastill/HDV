// dasar: halaman dibuka di Beranda (2 pilihan: Unduh | Analisa) → Analisa (Survei | Peta) → Peta berisi gardu induk, depo, dan logo pool yang semuanya bisa diklik; tanpa galat
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const [name,opt] of [['desktop',{viewport:{width:1400,height:1000}}],['mobile',{...devices['iPhone 13']}]]){
const ctx=await b.newContext({...opt,timezoneId:'Europe/London'});const p=auto(await ctx.newPage());const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts|status of 401|tile/.test(m.text()))errs.push(m.text())});
await p.goto(URL);await p.waitForTimeout(3000);
ok(p.url().includes('pantau_hdv_depo_gardu.html'),name+': root / mengarah ke dasbor');
const doors=()=>p.evaluate(()=>[...document.querySelectorAll('#ly-main .ly-door')].filter(e=>e.offsetWidth>0).map(e=>e.querySelector('b').textContent));
ok((await doors()).join('|')==='Unduh|Analisa'&&await p.evaluate(()=>getComputedStyle(document.getElementById('app')).display==='none'&&!document.getElementById('tng').offsetWidth),name+': Beranda hanya berisi 2 pilihan (Unduh, Analisa); tampilan lama tersembunyi');
await p.click('#ly-main .ly-door >> text=Analisa');await p.waitForTimeout(500);
ok(p.url().endsWith('#analisa')&&(await doors()).join('|')==='Survei|Peta',name+': Analisa berisi 2 pilihan (Survei, Peta)');
await p.click('#ly-main .ly-door >> text=Peta');await p.waitForTimeout(2500);
const s=await p.evaluate(()=>{const r=document.getElementById('ly-map').getBoundingClientRect(),L=svLaporan();return{w:r.width,h:r.height,sz:layar.peta().getSize(),gi:document.querySelectorAll('#ly-map .ly-gi').length,giD:D.GI.filter(g=>g.lat!=null&&g.lon!=null).length,dp:document.querySelectorAll('#ly-map .ly-dp').length,dpD:D.DP.filter(d=>!svPoolOf(d.id)).length,pl:document.querySelectorAll('#ly-map .ly-pl').length,P:L.P.length,hs:document.documentElement.scrollWidth>innerWidth}});
ok(s.w>300&&s.h>300&&Math.abs(s.sz.x-s.w)<2&&Math.abs(s.sz.y-s.h)<2,name+`: peta memenuhi layar (${Math.round(s.w)}×${Math.round(s.h)})`);
ok(s.gi===s.giD&&s.gi>900&&s.dp===s.dpD&&s.dp>=100&&s.pl===s.P&&s.P>=1,name+`: ${s.gi} gardu induk, ${s.dp} depo belum disurvei (titik abu), ${s.pl} logo pool`);ok(!s.hs,name+': tanpa gulir mendatar');
await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id);layar.peta().setView([d.lat,d.lon],12)});await p.waitForTimeout(600);
await p.evaluate(()=>{const d=D.DP.find(d=>!svPoolOf(d.id)&&d.gi_id);layar.peta().eachLayer(l=>{if(l.getLatLng&&l.options.icon&&l.options.icon.options.className==='ly-dp'&&l.getLatLng().lat===d.lat&&l.getLatLng().lng===d.lon)l.openPopup()})});await p.waitForTimeout(400);
const pop=await p.evaluate(()=>{const e=document.querySelector('.ly-pop');return e?e.innerText:''});
ok(/Depo belum disurvei/.test(pop)&&/Gardu induk terdekat/.test(pop)&&/Jarak/.test(pop),name+': klik depo abu → kartu kecil berisi gardu induk terdekat dan jaraknya');
await p.click('.ly-pop a');await p.waitForTimeout(500);ok(/#gi\/GI-/.test(p.url())&&/Gardu induk/.test(await p.innerText('#ly-main h1')),name+': tautan gardu di kartu depo → layar Gardu induk');
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#peta');await p.reload();await p.waitForTimeout(2500);await p.click('#ly-map .ly-pl >> nth=0');await p.waitForTimeout(500);
ok(/#pool\//.test(p.url())&&/^Pool /.test(await p.innerText('#ly-main h1')),name+': klik logo pool di peta → layar Pool');
await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html#peta');await p.reload();await p.waitForTimeout(2500);
await p.evaluate(()=>{const g=D.GI.find(g=>g.lat!=null);layar.peta().setView([g.lat,g.lon],14)});await p.waitForTimeout(600);
const gid=await p.evaluate(()=>D.GI.find(g=>g.lat!=null).id);await p.evaluate(()=>{const g=D.GI.find(g=>g.lat!=null);layar.peta().eachLayer(l=>{if(l.getLatLng&&l.options.icon&&/ly-gi/.test(l.options.icon.options.className)&&l.getLatLng().lat===g.lat&&l.getLatLng().lng===g.lon)l.fire('click')})});await p.waitForTimeout(500);
ok(p.url().endsWith('#gi/'+gid),name+': klik simbol gardu induk → layar Gardu induk');
await p.screenshot({path:'final-'+name+'.png'});
ok(errs.length===0,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
await b.close();process.exit(fail?1:0)})();
