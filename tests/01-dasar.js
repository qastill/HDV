// dasar: halaman dibuka di dashboard Hasil Survei, 4 menu, peta depo + gardu, kartu depo, tanpa galat
const auto=require('./auto.js');const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const [name,opt] of [['desktop',{viewport:{width:1400,height:1000}}],['mobile',{...devices['iPhone 13']}]]){
const ctx=await b.newContext({...opt,timezoneId:'Europe/London'});const p=auto(await ctx.newPage());const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts|status of 401/.test(m.text()))errs.push(m.text())});
await p.goto(process.env.URL||'http://localhost:8765/');await p.waitForTimeout(2500);
ok(p.url().includes('pantau_hdv_depo_gardu.html'),name+': root / mengarah ke dasbor');
ok(await p.evaluate(()=>document.querySelector('.view.on').id==='hasil'&&PANE.hasil==='simpul'&&document.querySelector('#tng .on').dataset.g==='hasil'&&!!document.querySelector('#hs .hsp')&&!document.querySelector('#hs .kos')),name+': dibuka di dashboard Hasil Survei (tanpa kartu "Belum ada entri")');
await p.click('#tng [data-g="peta"]');await p.waitForTimeout(1500);
const s=await p.evaluate(()=>({cw:document.querySelector('#map canvas').getBoundingClientRect().width,n:D.DP.length,gi:D.GI.length,open:document.getElementById('layers').open,hs:document.documentElement.scrollWidth>innerWidth}));
ok(s.cw>300,name+': canvas peta terlihat ('+s.cw+'px)');ok(s.n===114&&s.gi>900,name+`: ${s.n} depo dan ${s.gi} gardu induk tertanam`);ok(!s.hs,name+': tanpa scroll horizontal');
ok(s.open===(name==='desktop'),name+': panel Layer '+(s.open?'terbuka':'terlipat'));
await p.evaluate(()=>{smode='daftar';side(null)});await p.waitForTimeout(300);ok(await p.locator('#s-list .dli').count()>0,name+': daftar depo di panel samping');
await p.locator('#s-list .dli').first().click();await p.waitForTimeout(1200);const t=await p.innerText('#side');
ok(/GI terdekat/.test(t)&&/km/.test(t)&&/MVA/.test(t)&&/truk listrik/i.test(t),name+': kartu depo: GI terdekat, jarak, kapasitas, kebutuhan truk listrik');
ok(!/Detail depo/.test(t)&&await p.locator('#side [data-go="detail"]').count()===0,name+': tanpa tombol Detail depo');
await p.screenshot({path:'final-'+name+'.png'});
ok(errs.length===0,name+': tanpa galat JS '+errs.join(' | '));await ctx.close()}
await b.close();process.exit(fail?1:0)})();
