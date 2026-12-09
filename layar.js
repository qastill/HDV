/* Pantau HDV — layar alur: Beranda → Unduh | Analisa → Survei | Peta → Pool → Truk | Gardu induk.
   Tiap pertanyaan RFP dijawab di satu layar saja:
   ① operasi truk → Survei (per pola) dan Detail truk · ② depo & jarak ke gardu → Peta
   ③ kapasitas gardu → Gardu induk · ④ jam & daya mengecas bila 100% listrik → Pool.
   Layar induk hanya memuat pintu (nama + warna status), tidak mengulang angka layar anak.
   Mode entri lapangan (#isi) tetap memakai tampilan lama. */
(function(){
'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nf=(v,d=0)=>v==null||isNaN(v)?'–':Number(v).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});
const jam=m=>m==null?'–':String(Math.floor(m/60)%24).padStart(2,'0')+'.'+String(Math.round(m)%60).padStart(2,'0');
const jam10=m=>m==null?'–':jam(Math.floor(m/10)*10),jarak=km=>km==null?'–':km<1?nf(km*1000)+' m':nf(km,1)+' km';
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'],HR=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
const tglP=s=>{if(!s)return '';const [y,m,d]=String(s).split('-');const t=new Date(+y,+m-1,+d);return `${HR[t.getDay()]} ${+d} ${BLN[+m-1]}`};
const ENTRI=()=>document.body.classList.contains('entri');
const ada=f=>typeof window[f]==='function';

/* ---------- data ---------- */
const lap=()=>{try{return ada('svLaporan')?window.svLaporan():null}catch(e){console.error(e);return null}};
const giDari=(n,pr)=>D.GI.find(g=>g.n===n&&g.pr===pr)||D.GI.find(g=>g.n===n);
const giSt=g=>g.ld==null?'a':g.ld>=80?'m':'h';
const GIST={h:['hijau','Beban di bawah 80%'],m:['merah','Beban 80% atau lebih'],a:['abu','Beban belum diketahui']};
const FIT={ok:['h','Cocok','Hari terjauhnya muat di baterai 450 kWh dengan cadangan lebih dari 20%, dan truk selalu bermalam di pool.'],
 mepet:['k','Terbatas','Hari terjauhnya memakai lebih dari 80% baterai 450 kWh. Pilih baterai lebih besar atau sediakan tempat mengecas di tujuan.'],
 warn:['k','Terbatas','Truk tidak selalu bermalam di pool, jadi tidak selalu bisa dicas malam hari.'],
 bad:['m','Belum cocok','Hari terjauhnya melebihi kapasitas baterai 450 kWh.']};
const kva=a=>Math.round((a.kvaMx||a.kvaJ||0)/10)*10,porsi=a=>a.giMva&&kva(a)?100*kva(a)/1000/a.giMva:null;
const poolSt=p=>{try{const t=window.svAnalisaTeks(p);return t&&t.v?(t.v.k==='ok'?'h':t.v.k==='bad'?'m':'k'):'a'}catch(e){return 'a'}};
let TRK=null,TRKsig='';
const truk=()=>{const s=sig();if(!TRK||TRKsig!==s){try{TRK=ada('svTrukSemua')?window.svTrukSemua():[]}catch(e){console.error(e);TRK=[]}TRKsig=s}return TRK};
const trukSt=t=>t.ak?FIT[t.ak.fit]||FIT.ok:null;
function sig(){const L=lap();return L?[L.cap.truk,L.cap.hari,L.P.length,L.P.map(a=>a.E).join()].join('|'):''}

/* ---------- rute ---------- */
const LAMA={hasil:'survei',rek:'survei',detail:'survei',simpul:'survei',mon:'peta',grid:'peta',dash:'peta',rfp:'peta',info:'peta','detail-s':'peta'};
function rute(){let h=decodeURIComponent(location.hash.replace(/^#\/?/,''));if(LAMA[h])h=LAMA[h];return h||'beranda'}
const LABEL=r=>{const [a,b,c]=r.split('/');if(a==='beranda')return 'Beranda';if(a==='unduh')return 'Unduh';if(a==='analisa')return 'Analisa';if(a==='survei')return 'Survei';
 if(a==='peta')return 'Peta';if(a==='pool')return c?'Truk':'Pool '+b;if(a==='truk')return b||'Semua truk';if(a==='gi'){const g=D.GI.find(x=>x.id===b);return g?'GI '+g.n:'Gardu induk'}return r};
function jejakAsal(r){const [a,b,c]=r.split('/');
 if(a==='beranda')return [];if(a==='unduh'||a==='analisa')return ['beranda'];if(a==='survei'||a==='peta')return ['beranda','analisa'];
 if(a==='pool')return c?[...jejakAsal('pool/'+b),'pool/'+b]:['beranda','analisa','survei'];
 if(a==='truk'){if(!b)return ['beranda','analisa','survei'];const t=truk().find(x=>x.id===b);return t?[...jejakAsal('pool/'+t.pool+'/truk'),'pool/'+t.pool+'/truk']:['beranda','analisa','survei','truk']}
 if(a==='gi')return ['beranda','analisa','peta'];return ['beranda']}
/* induk lain yang sah: pool dari peta, gardu dari pool, truk dari daftar semua truk */
const INDUK=(r,p)=>{const [a,b]=r.split('/'),[pa,pb,pc]=p.split('/');return a==='pool'&&!r.split('/')[2]&&pa==='peta'||a==='gi'&&pa==='pool'&&!pc||a==='truk'&&b&&pa==='truk'&&!pb||a==='peta'&&b&&pa==='gi'};
let JEJAK=[],SEKARANG='';
function hitungJejak(r){if(r===SEKARANG)return JEJAK;const i=JEJAK.indexOf(r);if(i>=0)return JEJAK.slice(0,i);if(SEKARANG&&(INDUK(r,SEKARANG)||jejakAsal(r).slice(-1)[0]===SEKARANG))return [...JEJAK,SEKARANG];return jejakAsal(r)}

/* ---------- kerangka ---------- */
function kerangka(){if($('ly'))return;const d=document.createElement('div');d.id='ly';d.className='ly';
 d.innerHTML=`<header class="ly-top"><a class="ly-brand" href="#" aria-label="Pantau HDV, ke beranda"><span class="ly-logo">HDV</span><b>Pantau HDV</b></a><nav class="ly-crumb" id="ly-crumb" aria-label="Posisi"></nav><a class="ly-out" href="/keluar" title="Keluar dan kunci lagi halaman ini">Keluar</a></header>
 <div class="ly-bar" id="ly-bar"><a class="ly-back" id="ly-back" href="#">← Kembali</a></div>
 <main class="ly-main" id="ly-main" tabindex="-1"></main><div class="ly-peta" id="ly-peta" hidden><div id="ly-map"></div><div class="ly-leg" id="ly-leg"></div></div>`;
 document.body.appendChild(d)}
/* ---------- simbol (semua berada di dalam tautan/tombol/ringkasan yang bisa diklik) ---------- */
const IC={unduh:'<path d="M12 3v12m0 0-5-5m5 5 5-5M4 17v3h16v-3"/>',analisa:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M7.5 13v-2m3 2V8m3 5v-3"/>',
 survei:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 12.5l2.5 2.5 4.5-5"/>',peta:'<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
 pool:'<path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M7 20v-6h10v6M7 17h10"/>',truk:'<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="17.5" r="2" class="rd"/><circle cx="17" cy="17.5" r="2" class="rd"/>',
 gi:'<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',laporan:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8M9 9h3"/>',database:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
 presentasi:'<path d="M3 4h18M4 4v11h16V4M12 15v3M8 21l4-3 4 3"/><path d="m7.5 11.5 3-3 2 2 3.5-3.5"/>',pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 malam:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',baterai:'<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10.5v3M6 10v4M10 10v4M14 10v4"/>',
 colokan:'<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>',ukur:'<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/>',jalan:'<path d="M8 3 4 21M16 3l4 18M12 5v2m0 4v2m0 4v2"/>',
 bendera:'<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',kalender:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 P:'<circle cx="12" cy="5" r="2"/><path d="M12 7v14M4 13H3a9 9 0 0 0 18 0h-1M8 11h8"/>',Q:'<path d="M4 8h15l-3-3M20 16H5l3 3"/>',R:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>'};
const ic=(k,c)=>`<svg class="ly-ic ic-${k}${c?' '+c:''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]||''}</svg>`;
const pintu=(href,judul,ket,st,k)=>`<a class="ly-door${st?' st-'+st:''}" href="#${href}">${k?`<span class="ly-di">${ic(k)}</span>`:''}<span class="ly-dt"><b>${esc(judul)}</b>${ket?`<small>${esc(ket)}</small>`:''}</span><span class="ly-go" aria-hidden="true">›</span></a>`;
/* angka: ketuk untuk melihat cara hitungnya */
const angka=(k,v,l,ket,cara)=>`<details class="ly-num"><summary>${ic(k)}<b>${v}</b><span>${esc(l)}</span>${ket?`<small>${esc(ket)}</small>`:''}</summary><p>${esc(cara)}</p></details>`;
const memuat=()=>`<p class="ly-note">Data survei sedang dimuat…</p>`;
const ILUS=`<a class="ly-ill" href="#analisa" aria-label="Buka analisa: truk, depo, dan gardu induk"><svg viewBox="0 0 360 120" aria-hidden="true">
 <path class="il-road" d="M0 104h360"/><path class="il-dash" d="M0 112h360"/>
 <g class="il-gi"><path d="M300 104V44l18-14 18 14v60" /><path d="M300 60h36M304 76h28M308 92h20"/><path class="il-bolt" d="M322 6l-10 16h8l-5 13 13-18h-8z"/></g>
 <path class="il-kabel" d="M300 52C260 52 250 70 214 70"/>
 <g class="il-depo"><path d="M150 104V66l36-22 36 22v38"/><path d="M164 104V82h44v22"/><rect class="il-cas" x="198" y="70" width="12" height="20" rx="2"/></g>
 <g class="il-truk"><rect x="0" y="68" width="62" height="28" rx="3"/><path d="M62 76h18l12 12v8H62z"/><circle cx="16" cy="98" r="7"/><circle cx="76" cy="98" r="7"/><rect class="il-bat" x="8" y="76" width="44" height="12" rx="2"/><rect class="il-isi" x="10" y="78" width="40" height="8" rx="1"/></g>
</svg></a>`;

/* ---------- layar ---------- */
function beranda(){const L=lap(),tg=L&&L.tgl;
 return `<section class="ly-hero"><h1>Survei operasi truk dan kesiapan gardu induk</h1><p>Bagaimana truk barang beroperasi, di mana depo dan gardu induknya, dan berapa daya yang diperlukan bila seluruh truk menjadi listrik.</p>${ILUS}</section>
 <div class="ly-two">${pintu('unduh','Unduh','Laporan akhir, database, presentasi, dan peta',null,'unduh')}${pintu('analisa','Analisa','Hasil survei truk dan peta depo–gardu',null,'analisa')}</div>${tg?`<p class="ly-note">Data per ${esc(tglP(tg))} ${esc(String(tg).slice(0,4))}.</p>`:''}`}
function unduh(){const k=(ikon,j,isi,bt)=>`<section class="ly-card ly-dl1"><button type="button" class="ly-cic" data-unduh="${bt[0][0]}" aria-label="Unduh ${j.toLowerCase()} (${bt[0][1]})">${ic(ikon)}</button><div><h2>${j}</h2><p>${isi}</p><div class="ly-btns">${bt.map(([u,l,p])=>`<button type="button" class="ly-btn${p?' pri':''}" data-unduh="${u}">${ic('unduh')}${l}</button>`).join('')}</div></div></section>`;
 return `<h1 class="ly-h">Unduh</h1>
 ${k('laporan','Laporan akhir','Seluruh hasil survei, pemetaan depo–gardu, rekomendasi, rincian per truk, dan lampiran formulir F1–F3.',[['laporan','Word (.docx)',1],['laporanpdf','PDF']])}
 ${k('database','Database','Semua tabel survei (profil pool, truk, catatan perjalanan harian) dan data depo–gardu dalam satu berkas.',[['xlsx','Excel (.xlsx)',1]])}
 ${k('presentasi','Presentasi','Ringkasan untuk rapat: empat pertanyaan survei, capaian, pola operasi, kebutuhan daya, dan rekomendasi.',[['presentasi','PowerPoint (.pptx)',1]])}
 ${k('pin','Peta','Lapisan depo, gardu induk, gardu distribusi, dan jaringan transmisi untuk GIS.',[['shp','Shapefile + GeoJSON (.zip)',1]])}
 <p class="ly-note">Semua berkas dibuat dari data terbaru saat tombol ditekan.</p>`}
function analisa(){return `<h1 class="ly-h">Analisa</h1><div class="ly-two">${pintu('survei','Survei','Bagaimana truk beroperasi, kapan mengecas, dan berapa dayanya',null,'survei')}${pintu('peta','Peta','Di mana depo, seberapa dekat dan seberapa kuat gardu induknya',null,'peta')}</div>`}
function survei(){const L=lap();if(!L)return memuat();const C=L.cap,T=L.target,PO=ada('svPola')?window.svPola():[];
 const bar=(l,v,t,href)=>{const p=Math.min(100,t?100*v/t:0),isi=`<span class="ly-bl">${href?ic('truk'):''}${esc(l)}</span><span class="ly-bv"><b>${nf(v)}</b> dari ${nf(t)}</span><span class="ly-bt"><span style="width:${p.toFixed(1)}%"></span></span>`;return href?`<a class="ly-bar1 lnk" href="#${href}">${isi}<span class="ly-go" aria-hidden="true">›</span></a>`:`<div class="ly-bar1">${isi}</div>`};
 const pola=p=>`<details class="ly-pola"${p.hari?' open':''}><summary>${ic(p.k)}<h3>${esc(p.nama)}</h3><span class="ly-sub">${p.hari?`${nf(p.truk)} truk · ${nf(p.hari)} hari tercatat`:'belum ada data'}</span></summary>${p.hari?`<dl>
  <dt>Jarak per hari</dt><dd>median ${nf(p.km.med)} km · rata-rata ${nf(p.km.avg)} km</dd><dt>Sebaran jarak</dt><dd>simpangan baku ${nf(p.km.sd)} km · 9 dari 10 hari ≤ ${nf(p.km.p90)} km</dd>
  <dt>Perjalanan per hari</dt><dd>${nf(p.trip)}</dd><dt>Jam kerja per hari</dt><dd>${p.kerja==null?'–':nf(p.kerja,1)+' jam'}${p.jalan!=null?` · mengemudi ${nf(p.jalan,1)} jam`:''}</dd>
  <dt>Hari jalan per minggu</dt><dd>${p.hariJalan==null?'–':nf(p.hariJalan,1)}</dd><dt>Parkir di pool per malam</dt><dd>${p.parkir==null?'–':nf(p.parkir,1)+' jam'}</dd></dl>`:'<p class="ly-sub">Pola ini belum masuk survei.</p>'}</details>`;
 const P=L.P;
 return `<h1 class="ly-h">Survei</h1>
 <section class="ly-card"><h2>Capaian terhadap sasaran</h2>${bar('Truk tersurvei',C.truk,T.truk,'truk')}${bar('Lembar catatan perjalanan',C.hari,T.hari)}${bar('Kelompok komoditas',C.kom.filter(k=>k[1]>0).length,T.kom)}${bar('Operator besar',C.op,T.op)}</section>
 <section class="ly-card"><h2>Bagaimana truk beroperasi, menurut pola</h2><div class="ly-polas">${PO.map(pola).join('')}</div></section>
 <section class="ly-card"><h2>Pool tersurvei</h2>${P.length?`<div class="ly-doors">${P.map(a=>pintu('pool/'+a.pool,'Pool '+a.pool,a.lab+(a.pola?' · '+a.pola:''),poolSt(a.pool),'pool')).join('')}</div>`:'<p class="ly-sub">Belum ada pool dengan catatan perjalanan.</p>'}</section>`}
function pool(id){const L=lap();if(!L)return memuat();const a=L.P.find(x=>x.pool===id);if(!a)return `<h1 class="ly-h">Pool ${esc(id)}</h1><p class="ly-note">Pool ini belum memiliki catatan perjalanan.</p>`;
 let v=null;try{v=window.svAnalisaTeks(id).v}catch(e){}const st=v?(v.k==='ok'?'h':v.k==='bad'?'m':'k'):'a',g=giDari(a.gi,a.prov),f=a.fit,ter=f.mepet+f.warn+f.bad,p=porsi(a),as=L.as||{kwh:1.2};
 return `<h1 class="ly-h">Pool ${esc(id)}</h1><p class="ly-sub">${esc(a.lab)}${a.pola?' · '+esc(a.pola):''}${a.kom&&a.kom.length?' · '+esc(a.kom.join(', ')):''}</p>
 ${v?`<div class="ly-verdict st-${st}">${esc(v.judul)}</div>`:''}
 <section class="ly-card"><h2>Bila semua truk menjadi listrik</h2><p class="ly-sub">Ketuk angka untuk melihat cara hitungnya.</p><div class="ly-nums">
 ${angka('malam','22.00–'+jam10(a.depM),'Jam mengecas efektif','di luar beban puncak 17.00–22.00','Mulai pukul 22.00, setelah jam beban puncak listrik, sampai jam berangkat pagi yang umum bagi truk pool ini.')}
 ${angka('baterai',nf(a.E/1000,1)+' MWh','Energi per malam','untuk '+nf(a.nT)+' truk',`Jarak harian tiap truk dikali ${nf(as.kwh,1)} kWh/km (acuan truk listrik), lalu dijumlah untuk seluruh truk pool pada malam rata-rata.`)}
 ${angka('colokan',nf(kva(a))+' kVA','Daya bergilir','serentak '+nf(Math.round(a.kvaS/10)*10)+' kVA','Energi malam tersibuk dibagi lama jendela mengecas dan efisiensi 95%, bila truk dicas bergantian. Angka serentak berlaku bila semua pengisi daya menyala bersamaan.')}
 ${p==null?'':angka('ukur',nf(p,1)+'%','Porsi kapasitas GI terdekat','','Daya bergilir dibandingkan dengan kapasitas gardu induk terdekat. Makin kecil, makin ringan tambahan beban bagi gardu.')}</div></section>
 <div class="ly-doors">${pintu('pool/'+id+'/truk','Truk',`${nf(f.ok)} cocok · ${nf(ter)} terbatas`,ter?'k':'h','truk')}${g?pintu('gi/'+g.id,'Gardu induk '+g.n,jarak(a.giKm)+' dari pool',giSt(g),'gi'):''}</div>`}
let FLT='';
function daftarTruk(pid){const T=truk().filter(t=>!pid||t.pool===pid).sort((a,b)=>(b.kmMax??-1)-(a.kmMax??-1)||a.id.localeCompare(b.id,'id',{numeric:true}));
 if(!T.length)return `<h1 class="ly-h">${pid?'Truk pool '+esc(pid):'Semua truk'}</h1>${lap()?'<p class="ly-note">Belum ada truk.</p>':memuat()}`;
 const n={h:0,k:0,m:0,a:0};T.forEach(t=>{const s=trukSt(t);n[s?s[0]:'a']++});const L=[['h','Cocok'],['k','Terbatas'],['m','Belum cocok'],['a','Belum ada catatan']].filter(x=>n[x[0]]);
 const V=T.filter(t=>{const s=trukSt(t);return !FLT||(s?s[0]:'a')===FLT});
 return `<h1 class="ly-h">${pid?'Truk pool '+esc(pid):'Semua truk'}</h1><p class="ly-sub">Diurutkan dari hari terjauh. Pilih warna untuk menyaring.</p>
 <div class="ly-chips" role="group" aria-label="Saring menurut kecocokan">${L.map(([k,l])=>`<button type="button" class="ly-chip st-${k}${FLT===k?' on':''}" data-flt="${k}" aria-pressed="${FLT===k}"><i></i>${l} · ${n[k]}</button>`).join('')}</div>
 <div class="ly-list">${V.map((t,i)=>{const s=trukSt(t),x=t.x||{};return `<a class="ly-row st-${s?s[0]:'a'}" href="#truk/${encodeURIComponent(t.id)}" style="--i:${Math.min(i,20)}">${ic('truk')}<b>${esc(t.id)}</b><span>${esc([x.merek,x.kap||(t.ak&&t.ak.kap)].filter(Boolean).join(' · '))}</span><em>${t.kmMax==null?'–':nf(t.kmMax)+' km'}</em></a>`}).join('')}</div>`}
const BBM={S:'Solar/biosolar',D:'Dex',C:'CNG/LNG',L:'Listrik'},JENIS={R:'Rigid',T:'Tractor-trailer'},KELAS={H:'HDV',M:'MDV'},PARKIR={A:'Pool',B:'Lokasi pelanggan/tujuan',C:'Rest area/SPBU',D:'Rumah sopir',E:'Lainnya'};
function detailTruk(id){const t=truk().find(x=>x.id===id);if(!t)return `<h1 class="ly-h">${esc(id)}</h1>${lap()?'<p class="ly-note">Truk tidak ditemukan.</p>':memuat()}`;
 const x=t.x||{},s=trukSt(t),ak=t.ak,L=lap(),th=+String((L&&L.tgl)||new Date().getFullYear()).slice(0,4),umur=+x.tahun>1980&&+x.tahun<=th?'umur '+(th-x.tahun)+' tahun':'',
  prof=[x.merek,umur,JENIS[x.jenis]||'',x.bodi,x.kap||(ak&&ak.kap),KELAS[x.kelas],BBM[x.bbm]].filter(Boolean);
 return `<h1 class="ly-h">${esc(t.id)}</h1><p class="ly-sub">${esc(prof.join(' · '))}</p>
 ${s?`<div class="ly-verdict st-${s[0]}"><b>${s[1]}.</b> ${esc(s[2])}</div>`:''}
 <section class="ly-card"><p class="ly-sub">Ketuk angka untuk melihat cara hitungnya.</p><div class="ly-nums">${angka('jalan',nf(t.kmMed)+' km','Jarak median per hari','','Separuh hari jalan truk ini menempuh jarak di bawah angka ini.')}${angka('bendera',nf(t.kmMax)+' km','Hari terjauh','','Jarak hari terpanjang dalam tujuh hari catatan perjalanan.')}
 ${angka('baterai',ak?nf(ak.kwh)+' kWh':'–','Energi hari terjauh','','Jarak hari terjauh dikali konsumsi acuan truk listrik (kWh per km).')}${angka('colokan',ak?nf(ak.cls)+' kW':'–','Pengisi daya cukup','','Kelas pengisi daya terkecil yang mengisi kembali energi hari terjauh selama jendela mengecas malam.')}</div></section>
 <section class="ly-card"><h2>Catatan perjalanan 7 hari</h2><div class="ly-days">${t.dy.map(d=>{const J=d.status==='J';return `<details class="ly-day${J?'':' libur'}"><summary>${ic('kalender')}<b>Hari ${d.hari}</b><span>${esc(tglP(d.tgl))}</span><em>${J?nf(d.km)+' km · '+d.trips.length+' perjalanan':'tidak jalan'}</em></summary>${d.trips.length?`<ol>${d.trips.map(r=>`<li><span class="ly-tj">${esc(r.b||'–')}–${esc(r.t||'–')}</span><span>${esc(r.dari||'?')} → ${esc(r.ke||'?')}</span><small>${esc(r.keg)}${r.km!=null&&r.km>0?' · '+nf(r.km)+' km':''}</small></li>`).join('')}</ol>`:''}${d.parkir?`<p class="ly-sub">Parkir malam: ${esc(PARKIR[d.parkir]||d.parkir)}</p>`:''}</details>`}).join('')}</div></section>`}
function gardu(id){const g=D.GI.find(x=>x.id===id);if(!g)return `<h1 class="ly-h">Gardu induk</h1><p class="ly-note">Gardu induk tidak ditemukan.</p>`;
 const st=giSt(g),bm=Math.max(g.ps??-1,g.pm??-1),cap=g.cap||g.mva,sisa=bm>=0&&cap?cap*(.8-bm/100):null,S=D.SYS&&D.SYS.sistem===g.sy?D.SYS:null,rb=S&&(S.rencana||[]).find(r=>r&&r.malam),DP=D.DP.filter(d=>d.gi_id===g.id),
  dk=DP.map(d=>d.gi_km).filter(v=>v!=null),L=lap(),PL=L?L.P.filter(a=>{const x=giDari(a.gi,a.prov);return x&&x.id===g.id}):[];
 const baris=(l,v)=>`<dt>${l}</dt><dd>${v}</dd>`,stt=x=>x?`${esc(x.status.toLowerCase())}, ${x.cad<0?'kurang '+nf(-x.cad)+' MW':'cadangan '+nf(x.cad)+' MW'}`:'–',pb=bm>=0?Math.min(100,bm):null;
 return `<h1 class="ly-h">Gardu induk ${esc(g.n)}</h1><p class="ly-sub">${esc(g.sy?'Sistem '+g.sy:'')}</p>
 <div class="ly-verdict st-${st}">${st==='a'?'Beban gardu induk ini belum diketahui.':st==='m'?'Beban puncak sudah 80% atau lebih; ruang untuk tambahan daya sempit.':'Beban puncak di bawah 80%; masih ada ruang untuk tambahan daya.'}</div>
 ${pb!=null?`<div class="ly-gauge st-${st}" role="img" aria-label="Beban puncak ${nf(pb,1)}% dari kapasitas"><span style="width:${pb}%"></span><i style="left:80%"></i></div>`:''}
 <section class="ly-card"><dl class="ly-dl">${baris('Tegangan',g.v?esc(g.v)+' kV':'–')}${baris('Kapasitas',cap?nf(cap)+' MVA'+(g.ntr||g.tr?` · ${nf(g.ntr||g.tr)} trafo${Array.isArray(g.trf)&&g.trf.length?' ('+g.trf.map(v=>nf(v)).join(' + ')+' MVA)':''}`:''):'–')}
 ${baris('Beban puncak siang',g.ps!=null?nf(g.ps,1)+'%':'belum ada data')}${baris('Beban puncak malam',g.pm!=null?nf(g.pm,1)+'%':'belum ada data')}${baris('Sisa sampai 80%',sisa!=null?nf(Math.max(0,sisa),1)+' MVA':'belum ada data')}
 ${S?baris('Pasokan sistem '+esc(S.sistem),`malam ${stt(S.malam)}${rb?`; rencana berikutnya ${stt(rb.malam)}`:''}`):''}
 ${baris('Depo terdekat',DP.length?`${nf(DP.length)} depo memakai gardu ini sebagai yang terdekat; paling dekat ${jarak(Math.min(...dk))}`:'tidak ada depo terpetakan')}</dl></section>
 <div class="ly-doors">${PL.map(a=>pintu('pool/'+a.pool,'Pool '+a.pool,jarak(a.giKm)+' dari gardu ini',poolSt(a.pool),'pool')).join('')}${pintu('peta/'+g.id,'Lihat di peta','',null,'pin')}</div>`}

/* ---------- peta ---------- */
let MAP=null,LG={},TAMPIL={h:1,m:1,a:1,d:1,p:1};
function petaBuat(){if(MAP||!window.L)return;MAP=L.map('ly-map',{zoomControl:true,minZoom:4,maxZoom:18,preferCanvas:false});MAP.attributionControl.setPrefix('');
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(MAP);
 ['h','m','a','d','p'].forEach(k=>LG[k]=L.layerGroup().addTo(MAP));
 D.GI.forEach(g=>{if(g.lat==null||g.lon==null)return;const s=giSt(g);L.marker([g.lat,g.lon],{icon:L.divIcon({className:'ly-gi st-'+s,html:'',iconSize:[11,11]}),title:'Gardu induk '+g.n,keyboard:false}).on('click',()=>{location.hash='#gi/'+g.id}).addTo(LG[s])});
 D.DP.forEach(d=>{if(d.lat==null||d.lon==null||(ada('svPoolOf')&&window.svPoolOf(d.id)))return;const gi=D.GI.find(x=>x.id===d.gi_id);
  L.marker([d.lat,d.lon],{icon:L.divIcon({className:'ly-dp',html:'',iconSize:[9,9]}),title:'Depo belum disurvei',keyboard:false}).bindPopup(`<div class="ly-pop"><b>Depo belum disurvei</b><br>Gardu induk terdekat: ${gi?`<a href="#gi/${gi.id}">${esc(gi.n)}</a>`:esc(d.gi_n||'–')}<br>Jarak: ${jarak(d.gi_km)}</div>`).addTo(LG.d)});
 petaPool();MAP.fitBounds(L.latLngBounds(D.GI.filter(g=>g.lat!=null).map(g=>[g.lat,g.lon])),{padding:[10,10]})}
function petaPool(){if(!MAP)return;LG.p.clearLayers();const Lp=lap();(Lp?Lp.P:[]).forEach(a=>{const g=giDari(a.gi,a.prov);if(!g)return;
 /* koordinat pool tidak dimuat (rahasia): logo diletakkan di samping gardu induk terdekatnya */
 L.marker([g.lat+.012,g.lon+.012],{icon:L.divIcon({className:'ly-pl st-'+poolSt(a.pool),html:`<span>${ic('pool')}${esc(a.pool)}</span>`,iconSize:null}),title:'Pool '+a.pool,zIndexOffset:1000}).on('click',()=>{location.hash='#pool/'+a.pool}).addTo(LG.p)})}
function legenda(){const n={h:0,m:0,a:0};D.GI.forEach(g=>n[giSt(g)]++);const Lp=lap(),nd=D.DP.filter(d=>!(ada('svPoolOf')&&window.svPoolOf(d.id))).length,np=Lp?Lp.P.length:0;
 const it=(k,cls,l)=>`<button type="button" class="ly-li${TAMPIL[k]?' on':''}" data-lap="${k}" aria-pressed="${!!TAMPIL[k]}"><i class="${cls}"></i>${l}</button>`;
 const L0=$('ly-leg'),buka=L0.dataset.b?L0.querySelector('details').open:!matchMedia('(max-width:640px)').matches;L0.dataset.b=1;
 L0.innerHTML=`<details${buka?' open':''}><summary>Keterangan peta</summary>${it('p','lg-pl','Pool tersurvei · '+np)}${it('h','lg-gi st-h','GI beban < 80% · '+n.h)}${it('m','lg-gi st-m','GI beban ≥ 80% · '+n.m)}${it('a','lg-gi st-a','GI beban belum diketahui · '+n.a)}${it('d','lg-dp','Depo belum disurvei · '+nd)}</details>`}
function peta(fokus){petaBuat();legenda();if(!MAP)return;setTimeout(()=>{MAP.invalidateSize();if(fokus){const g=D.GI.find(x=>x.id===fokus);if(g)MAP.setView([g.lat,g.lon],13)}},30)}

/* ---------- tampil ---------- */
function tampil(){if(ENTRI())return;kerangka();document.body.classList.add('ly-on');const r=rute(),[a,b,c]=r.split('/');
 JEJAK=hitungJejak(r);SEKARANG=r;
 const isPeta=a==='peta';let html='';
 try{html=a==='beranda'?beranda():a==='unduh'?unduh():a==='analisa'?analisa():a==='survei'?survei():a==='peta'?'':a==='pool'?(c==='truk'?daftarTruk(b):pool(b)):a==='truk'?(b?detailTruk(b):daftarTruk(null)):a==='gi'?gardu(b):beranda()}catch(e){console.error(e);html=`<p class="ly-note">Layar ini gagal dibuat: ${esc(e.message)}</p>`}
 $('ly-main').innerHTML=html;$('ly-main').hidden=isPeta;$('ly-peta').hidden=!isPeta;$('ly').classList.toggle('mode-peta',isPeta);
 $('ly-crumb').innerHTML=JEJAK.map(j=>`<a href="#${j==='beranda'?'':j}">${esc(LABEL(j))}</a><span aria-hidden="true">›</span>`).join('')+`<b aria-current="page">${esc(LABEL(r))}</b>`;
 const up=JEJAK[JEJAK.length-1];$('ly-bar').hidden=!JEJAK.length;$('ly-back').href='#'+(up&&up!=='beranda'?up:'');
 document.title=(r==='beranda'?'':LABEL(r)+' · ')+'Pantau HDV';if(isPeta)peta(b);
 const m=$('ly-main');if(!isPeta)m.scrollTop=0;$('ly').scrollTop=0}
let lastSig='';
document.addEventListener('sv:data',()=>{if(ENTRI())return;const s=sig();if(s===lastSig)return;lastSig=s;TRK=null;if(MAP){petaPool();legenda()}const a=rute().split('/')[0];if(a!=='peta')tampil()});
window.addEventListener('hashchange',tampil);
document.addEventListener('click',e=>{const f=e.target.closest&&e.target.closest('#ly [data-flt]');if(f){FLT=FLT===f.dataset.flt?'':f.dataset.flt;tampil();return}
 const l=e.target.closest&&e.target.closest('#ly [data-lap]');if(l&&MAP){const k=l.dataset.lap;TAMPIL[k]=!TAMPIL[k];if(TAMPIL[k])LG[k].addTo(MAP);else MAP.removeLayer(LG[k]);legenda()}});
window.layar={tampil,rute,jejak:()=>JEJAK.slice(),peta:()=>MAP};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',tampil);else tampil();
})();
