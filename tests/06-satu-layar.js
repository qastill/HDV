// satu layar: 3 menu (Hasil Survei, Depo & Gardu, Unduh); Detail Truk dibuka dari angka "truk disurvei"; formulir Isi Survei hanya lewat tautan #isi, halaman tidak bergulir, satu menu tampil, peta pas ukurannya
const auto=require('./auto.js');const {chromium,devices}=require('playwright');const URL=process.env.URL||'http://localhost:8765/';
const M=[['hasil','hasil','simpul'],['peta','peta','peta'],['unduh','hasil','unduh']],HS=['simpul','akhir','kondisi','charging','proyeksi','daya','statistik','truk'];
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const [name,opt] of [['laptop 1366×768',{viewport:{width:1366,height:768}}],['layar 1920×1080',{viewport:{width:1920,height:1080}}],['ponsel',{...devices['iPhone 13']}]]){
const ctx=await b.newContext(opt);const p=auto(await ctx.newPage());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForTimeout(4000);
ok(await p.evaluate(()=>[...document.querySelectorAll('#tng [data-g]')].filter(b=>b.offsetWidth>0).map(b=>b.querySelector('span').textContent).join('|')==='Hasil Survei|Depo & Gardu|Unduh'&&document.querySelectorAll('.view.on').length===1),name+': satu baris menu berisi 3 tombol, satu tampilan aktif');
ok(await p.evaluate(()=>![...document.querySelectorAll('#tng [data-g="isi"],[data-mulai],[data-lanjut],.sbt button,[data-nav="hasil:entri"],#c-live')].some(e=>e.offsetWidth>0)),name+': tanpa tautan #isi tidak ada tombol formulir Isi Survei yang tampil');
let bad=[],inner=[];const cek=async(k,v,pn)=>{const m=await p.evaluate(([k,v,pn])=>{const el=document.getElementById(v),vb=el.querySelector('.vbody'),on=document.querySelectorAll('.view.on'),de=document.documentElement,pane=el.querySelector(`.pane[data-pane="${pn}"]`);
  return{y:de.scrollHeight>innerHeight+1||document.body.scrollHeight>innerHeight+1,x:de.scrollWidth>innerWidth,one:on.length===1&&on[0]===el,pane:PANE[v]===pn&&(!pane||pane.offsetHeight>0)&&document.querySelector(`#tng [data-g="${k}"]`).classList.contains('on'),inner:vb?vb.scrollHeight-vb.clientHeight:0}},[k,v,pn]);
 if(m.y||m.x||!m.one||!m.pane)bad.push(k+'/'+pn+JSON.stringify(m));if(m.inner>4)inner.push(k+'/'+pn+' '+m.inner+'px')};
for(const [k,v,pn] of M){await p.click(`#tng [data-g="${k}"]`);await p.waitForTimeout(400);await cek(k,v,pn)}
await p.click('#tng [data-g="hasil"]');for(const pn of HS){await p.evaluate(pn=>goView('hasil',pn),pn);await p.waitForTimeout(250);await cek('hasil','hasil',pn)}
ok(bad.length===0,name+': tiap menu dan tab hasil: halaman tidak bergulir, hanya satu menu tampil '+bad.join(' '));
console.log('   panel yang masih perlu gulir di dalam:',inner.length?inner.join(', '):'tidak ada');
ok(await p.evaluate(()=>!document.getElementById('sv-tab').offsetHeight&&!document.querySelector('#mon').offsetHeight&&!document.querySelector('#rek').offsetHeight),name+': menu lama (Grid, Rekomendasi, Tracker/Jadwal/Tugas/Lapor) tidak tampil');
await p.click('#tng [data-g="peta"]');await p.waitForTimeout(800);const mp=await p.evaluate(()=>{const r=document.getElementById('map').getBoundingClientRect(),c=document.querySelector('#map canvas').getBoundingClientRect();return{h:r.height,w:r.width,cw:c.width,sz:map.getSize()}});
ok(mp.h>300&&Math.abs(mp.sz.x-mp.w)<2&&Math.abs(mp.sz.y-mp.h)<2&&mp.cw>mp.w*.9,name+`: peta memenuhi ruang (${Math.round(mp.w)}×${Math.round(mp.h)}) dan ukurannya sinkron`);
await p.click('#tng [data-g="hasil"]');await p.reload();await p.waitForTimeout(4000);ok(await p.evaluate(()=>document.querySelector('#tng .on').dataset.g==='hasil'&&PANE.hasil==='simpul'),name+': muat ulang tetap di menu terakhir (Hasil Survei)');
for(const [h,k] of [['#mon','peta'],['#rek','hasil'],['#rfp','peta'],['#entri','isi']]){await p.goto(URL.replace(/\/$/,'')+'/pantau_hdv_depo_gardu.html'+h);await p.reload();await p.waitForTimeout(2500);const g=await p.evaluate(()=>document.querySelector('#tng .on').dataset.g);ok(g===k,name+`: tautan lama ${h} mendarat di menu ${k}`)}
ok(await p.evaluate(()=>{const h=document.getElementById('topbar').getBoundingClientRect();return h.top===0&&h.width>=innerWidth-1&&h.height<(innerWidth<700?190:140)}),name+': bilah atas selebar layar');
ok(errs.length===0,name+': tanpa galat JS '+errs.join('|'));await ctx.close()}
await b.close();process.exit(fail?1:0)})();
