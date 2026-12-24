/* Pantau HDV — layar alur: Beranda → Unduh | Analisa → Survei | Peta → Pool → Truk | Gardu induk.
   Tiap pertanyaan RFP dijawab di satu layar saja:
   ① operasi truk → Truk tersurvei (per pola) dan Detail truk · ② depo & jarak ke gardu → Peta, Gardu tumpuan depo, Detail depo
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
/* kuota GI bila tiap depo memakai SCN.n truk listrik; d.q dan g.q dihitung halaman induk (prep) */
const QK={a:['h','Kuota GI cukup','Cukup'],b:['k','Cukup tapi mepet','Mepet'],c:['m','Kuota GI tidak cukup','Kurang'],n:['a','Beban GI belum ada','Menyusul']};
const QG={a:['h','Kuota longgar'],b:['k','Mulai terbatas'],c:['m','Hampir penuh'],n:['a','Beban belum ada']};
const qd=d=>d.q&&QK[d.q.k]?d.q.k:'n',qg=g=>g.q&&QG[g.q.k]?g.q.k:'n';
const skn=()=>typeof SCN!=='undefined'?SCN:{n:50,h:8};
const butuhDP=d=>{try{return calc(skn().n,kmOf(d),skn().h)}catch(e){return null}},tambahGI=id=>{try{return cluster(id,skn().n,skn().h)}catch(e){return null}};
const kab=d=>d.kab||String(d.lokasi||'').split(',').pop().trim(),disurvei=d=>ada('svPoolOf')&&window.svPoolOf(d.id);
const GIST={h:['hijau','Beban di bawah 80%'],m:['merah','Beban 80% atau lebih'],a:['abu','Beban belum diketahui']};
const FIT={ok:['h','Cocok','Hari terjauhnya muat di baterai {b} kWh dengan cadangan lebih dari 20%, dan truk selalu bermalam di pool.'],
 mepet:['k','Terbatas','Hari terjauhnya memakai lebih dari 80% baterai {b} kWh. Pilih baterai lebih besar atau sediakan tempat mengecas di tujuan.'],
 warn:['k','Terbatas','Truk tidak selalu bermalam di pool, jadi tidak selalu bisa dicas malam hari.'],
 bad:['m','Belum cocok','Hari terjauhnya melebihi kapasitas baterai {b} kWh.']};
const kva=a=>Math.round((a.kvaMx||a.kvaJ||0)/10)*10,porsi=a=>a.giMva&&kva(a)?100*kva(a)/1000/a.giMva:null;
const poolSt=p=>{try{const t=window.svAnalisaTeks(p);return t&&t.v?(t.v.k==='ok'?'h':t.v.k==='bad'?'m':'k'):'a'}catch(e){return 'a'}};
let TRK=null,TRKsig='';
const truk=()=>{const s=sig();if(!TRK||TRKsig!==s){try{TRK=ada('svTrukSemua')?window.svTrukSemua():[]}catch(e){console.error(e);TRK=[]}TRKsig=s}return TRK};
const trukSt=t=>{const f=t.ak&&(FIT[t.ak.fit]||FIT.ok);return f?[f[0],f[1],f[2].replace('{b}',nf(t.ak.bat))]:null};
function sig(){const L=lap();return L?[L.cap.truk,L.cap.hari,L.P.length,L.P.map(a=>a.E).join()].join('|'):''}

/* ---------- rute ---------- */
const KODE_LAMA={NKLBA:'PTK1',NKLBB:'PTK2',NKLBC:'PTK3',NJBRA:'IDM1',NJBRB:'CRB1',NJBRC:'BKS1',NJTMA:'MJK1'};
const LAMA={hasil:'survei',rek:'survei',detail:'survei',simpul:'survei',mon:'peta',grid:'peta',dash:'peta',rfp:'peta',info:'peta','detail-s':'peta'};
function rute(){let h=decodeURIComponent(location.hash.replace(/^#\/?/,''));if(LAMA[h])h=LAMA[h];/* tautan dengan kode pool lama; nomor truk di pool Bekasi sudah berubah, jadi diarahkan ke poolnya */h=h.replace(/^truk\/NJBRC-\d+.*/,'pool/BKS1').replace(/\b(NKLB[ABC]|NJBR[ABC]|NJTMA)\b/g,k=>KODE_LAMA[k]);if(/^pola(\/|$)/.test(h)&&!/^pola\/[PQR](\/[a-z-]+)?$/.test(h))h='truk';if(/^komoditas\/(?!\d+$)/.test(h))h='komoditas';h=h.replace(/^(pool\/[^/]+)\/truk$/,'$1');if(h==='analisa')h='beranda';return h||'beranda'}
const LABEL=r=>{const [a,b,c]=r.split('/');if(a==='beranda')return 'Beranda';if(a==='unduh')return 'Unduh';if(a==='survei')return 'Survei';
 if(a==='peta')return 'Peta';if(a==='pool')return namaPool(b);if(a==='truk')return b||'Truk tersurvei';if(a==='pola')return c?provN(c):POLA4N(b);if(a==='komoditas')return b?komN(b):'Kelompok komoditas';if(a==='gardu')return 'Gardu tumpuan depo';if(a==='daftar')return 'Daftar depo dan gardu';if(a==='jaringan')return b==='provinsi'?'Rekap per provinsi':b==='jarak'?'Jarak depo ke gardu':b==='beban'?'Kapasitas dan beban gardu':b==='fasilitas'||b==='pola'?'Jenis fasilitas depo':b==='asdeki'?'Depo anggota ASDEKI':'Depo dan gardu nasional';if(a==='depo')return 'Depo '+b;if(a==='gi'){const g=D.GI.find(x=>x.id===b);return g?'GI '+g.n:'Gardu induk'}return r};
function jejakAsal(r){const [a,b,c]=r.split('/');
 if(a==='beranda')return [];if(a==='unduh'||a==='survei'||a==='peta')return ['beranda'];
 if(a==='pool')return ['beranda','survei','truk'];
 if(a==='pola')return ['beranda','survei','truk',...(c?['pola/'+b]:[])];if(a==='komoditas')return b?['beranda','survei','komoditas']:['beranda','survei'];
 if(a==='truk'){if(!b)return ['beranda','survei'];const t=truk().find(x=>x.id===b);return t?[...jejakAsal('pool/'+t.pool),'pool/'+t.pool]:['beranda','survei','truk']}
 if(a==='jaringan')return b?['beranda','peta','jaringan']:['beranda','peta'];
 if(a==='gi'||a==='gardu'||a==='depo'||a==='daftar')return ['beranda','peta'];return ['beranda']}
/* induk lain yang sah: pool dari peta, gardu dari pool/daftar gardu/depo, depo dari gardu, peta dari gardu/depo */
const INDUK=(r,p)=>{const [a,b]=r.split('/'),[pa,pb,pc]=p.split('/');return a==='pool'&&!r.split('/')[2]&&(pa==='peta'||pa==='pola'||pa==='komoditas'&&!!pb)||a==='komoditas'&&!!b&&pa==='pola'||a==='gi'&&(pa==='pool'&&!pc||pa==='gardu'||pa==='depo'||pa==='daftar'||pa==='jaringan'&&!!pb)||a==='depo'&&(pa==='gi'||pa==='daftar'||pa==='jaringan'&&!!pb)||(a==='gardu'||a==='daftar')&&pa==='jaringan'||a==='peta'&&b&&(pa==='gi'||pa==='depo'||pa==='daftar')};
let JEJAK=[],SEKARANG='';
function hitungJejak(r){if(r===SEKARANG)return JEJAK;const i=JEJAK.indexOf(r);if(i>=0)return JEJAK.slice(0,i);if(SEKARANG&&(INDUK(r,SEKARANG)||jejakAsal(r).slice(-1)[0]===SEKARANG))return [...JEJAK,SEKARANG];return jejakAsal(r)}

/* ---------- kerangka ---------- */
function kerangka(){if($('ly'))return;const d=document.createElement('div');d.id='ly';d.className='ly';
 d.innerHTML=`<header class="ly-top"><a class="ly-brand" href="#" aria-label="Pantau HDV, ke beranda"><span class="ly-logo">HDV</span><b>Pantau HDV</b></a><nav class="ly-crumb" id="ly-crumb" aria-label="Posisi"></nav><a class="ly-dlb" href="#unduh" title="Unduh laporan akhir, database, presentasi, dan peta">${ic('unduh')}<span>Unduh laporan</span></a><a class="ly-out" href="/keluar" title="Keluar dan kunci lagi halaman ini">Keluar</a></header>
 <div class="ly-bar" id="ly-bar"><a class="ly-back" id="ly-back" href="#">← Kembali</a></div>
 <main class="ly-main" id="ly-main" tabindex="-1"></main><div class="ly-peta" id="ly-peta" hidden><div class="ly-saring" id="ly-saring"></div><div class="ly-kanvas"><div id="ly-map"></div><div class="ly-dasar" id="ly-dasar" role="group" aria-label="Peta dasar"><button type="button" data-dasar="peta">Peta</button><button type="button" data-dasar="sat">Satelit</button></div><div class="ly-ring" id="ly-ring"></div><div class="ly-leg" id="ly-leg"></div></div></div>`;
 document.body.appendChild(d)}
/* ---------- simbol (semua berada di dalam tautan/tombol/ringkasan yang bisa diklik) ---------- */
const IC={unduh:'<path d="M12 3v12m0 0-5-5m5 5 5-5M4 17v3h16v-3"/>',analisa:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M7.5 13v-2m3 2V8m3 5v-3"/>',
 survei:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 12.5l2.5 2.5 4.5-5"/>',peta:'<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
 pool:'<path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M7 20v-6h10v6M7 17h10"/>',depo:'<rect x="3" y="8" width="18" height="11" rx="1"/><path d="M7.5 11v5M12 11v5M16.5 11v5M3 8l3-4h12l3 4"/>',truk:'<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="17.5" r="2" class="rd"/><circle cx="17" cy="17.5" r="2" class="rd"/>',
 gi:'<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',laporan:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8M9 9h3"/>',database:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
 presentasi:'<path d="M3 4h18M4 4v11h16V4M12 15v3M8 21l4-3 4 3"/><path d="m7.5 11.5 3-3 2 2 3.5-3.5"/>',pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 malam:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',baterai:'<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10.5v3M6 10v4M10 10v4M14 10v4"/>',
 colokan:'<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>',ukur:'<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/>',jalan:'<path d="M8 3 4 21M16 3l4 18M12 5v2m0 4v2m0 4v2"/>',
 trafo:'<path d="M12 2v5M7 7h10v10H7zM9.5 7v10M14.5 7v10M5 21h14M12 17v4"/>',
 bendera:'<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
 kg1:'<path d="M3 11h18v9H3zM12 2v8m-3.5-3.5L12 10l3.5-3.5"/>',kg2:'<path d="M3 11h18v9H3zM12 14V3m-3.5 3.5L12 3l3.5 3.5"/>',
 kg3:'<path d="M4 21V4h9v17M3 21h11M6.5 8h4M13 9h3l2 2v7a1.5 1.5 0 0 0 3 0V8l-3-3"/>',kg4:'<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2 2 0 0 1 0 4H17M8 3v3M12.5 3v3"/>',
 kg5:'<path d="M6 3h12M6 21h12M7.5 3v3a4.5 4.5 0 0 0 9 0V3M7.5 21v-3a4.5 4.5 0 0 1 9 0v3"/>',kg7:'<path d="M21 6.5a5 5 0 0 1-6.6 4.7L6.2 19.4a2 2 0 0 1-2.8-2.8l8.2-8.2A5 5 0 0 1 17.5 3l-3 3 .8 2.7 2.7.8z"/>',
 kg8:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M14 20a3.5 3.5 0 0 1 7 0"/>',kg9:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 tol:'<path d="M3 21h8M5 21V7h4v14M9 10h12v3.5H9zM13 10v3.5M17 10v3.5"/>',kom:'<path d="M12 3 3 7.5l9 4.5 9-4.5zM3 7.5v9L12 21l9-4.5v-9M12 12v9"/>',
 km1:'<path d="M4 11h16a8 8 0 0 1-16 0zM8 11c0-3 1.5-5 4-6M12 11c0-2.5 1-4 3-5M3 21h18"/>',km2:'<path d="M5 20c0-8 5-14 15-15-1 10-7 15-15 15zM5 20l9-9"/>',
 km3:'<rect x="2" y="7" width="20" height="12" rx="1"/><path d="M6 7v12M10 7v12M14 7v12M18 7v12M2 4h20"/>',km4:'<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10"/>',
 km5:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',km6:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
 km7:'<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0z"/>',km8:'<path d="M12 2c3 4 6 7 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4.5 3-6 0 2 1 3.5 2.5 3.5C11.5 8 11 5 12 2z"/>',tiang:'<path d="M12 2v20M5 6h14M7 10h10M8 22h8M5 6l2 4M19 6l-2 4"/>',kalender:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 gedung:'<path d="M4 21V4h10v17M14 9h6v12M2 21h20M7.5 8h3M7.5 12h3M7.5 16h3M17 13v.01M17 17v.01"/>',tas:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>',
 P:'<circle cx="12" cy="5" r="2"/><path d="M12 7v14M4 13H3a9 9 0 0 0 18 0h-1M8 11h8"/>',Q:'<path d="M4 8h15l-3-3M20 16H5l3 3"/>',R:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>'};
const ic=(k,c)=>`<svg class="ly-ic ic-${k}${c?' '+c:''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]||''}</svg>`;
const pintu=(href,judul,ket,st,k)=>`<a class="ly-door${st?' st-'+st:''}" href="#${href}">${k?`<span class="ly-di">${ic(k)}</span>`:''}<span class="ly-dt"><b>${esc(judul)}</b>${ket?`<small>${esc(ket)}</small>`:''}</span><span class="ly-go" aria-hidden="true">›</span></a>`;
/* angka: ketuk untuk melihat cara hitungnya */
const angka=(k,v,l,ket,cara)=>`<details class="ly-num"><summary>${ic(k)}<b>${v}</b><span>${esc(l)}</span>${ket?`<small>${esc(ket)}</small>`:''}</summary><p>${esc(cara)}</p></details>`;
const memuat=()=>`<p class="ly-note">Data survei sedang dimuat…</p>`;
const ILUS=`<a class="ly-ill" href="#peta" aria-label="Buka peta depo dan gardu induk"><svg viewBox="0 0 360 120" aria-hidden="true">
 <path class="il-road" d="M0 104h360"/><path class="il-dash" d="M0 112h360"/>
 <g class="il-gi"><path d="M300 104V44l18-14 18 14v60" /><path d="M300 60h36M304 76h28M308 92h20"/><path class="il-bolt" d="M322 6l-10 16h8l-5 13 13-18h-8z"/></g>
 <path class="il-kabel" d="M300 52C260 52 250 70 214 70"/>
 <g class="il-depo"><path d="M150 104V66l36-22 36 22v38"/><path d="M164 104V82h44v22"/><rect class="il-cas" x="198" y="70" width="12" height="20" rx="2"/></g>
 <g class="il-truk"><rect x="0" y="68" width="62" height="28" rx="3"/><path d="M62 76h18l12 12v8H62z"/><circle cx="16" cy="98" r="7"/><circle cx="76" cy="98" r="7"/><rect class="il-bat" x="8" y="76" width="44" height="12" rx="2"/><rect class="il-isi" x="10" y="78" width="40" height="8" rx="1"/></g>
</svg></a>`;

/* ---------- layar ---------- */
function beranda(){const L=lap(),tg=L&&L.tgl;
 return `<section class="ly-hero"><h1>Survei operasi truk dan kesiapan gardu induk</h1><p>Bagaimana truk barang beroperasi, di mana depo dan gardu induknya, dan berapa daya yang diperlukan bila seluruh truk menjadi listrik.</p>${ILUS}</section>
 <div class="ly-two">${pintu('survei','Survei diary truk','Bagaimana truk beroperasi, kapan mengecas, dan berapa dayanya',null,'survei')}${pintu('peta','Peta depo dan gardu induk','Di mana depo, seberapa dekat dan seberapa kuat gardu induknya',null,'peta')}</div>${tg?`<p class="ly-note">Data per ${esc(tglP(tg))} ${esc(String(tg).slice(0,4))}.</p>`:''}`}
function unduh(){const k=(ikon,j,isi,bt)=>`<section class="ly-card ly-dl1"><button type="button" class="ly-cic" data-unduh="${bt[0][0]}" aria-label="Unduh ${j.toLowerCase()} (${bt[0][1]})">${ic(ikon)}</button><div><h2>${j}</h2><p>${isi}</p><div class="ly-btns">${bt.map(([u,l,p])=>`<button type="button" class="ly-btn${p?' pri':''}" data-unduh="${u}">${ic('unduh')}${l}</button>`).join('')}</div></div></section>`;
 return `<h1 class="ly-h">Unduh</h1>
 ${k('laporan','Laporan akhir','Seluruh hasil survei, pemetaan depo–gardu, rekomendasi, rincian per truk, dan lampiran formulir F1–F3.',[['laporan','Word (.docx)',1],['laporanpdf','PDF']])}
 ${k('database','Database','Semua tabel survei (profil pool, truk, catatan perjalanan harian) dan data depo–gardu dalam satu berkas.',[['xlsx','Excel (.xlsx)',1]])}
 ${k('presentasi','Presentasi','Ringkasan untuk rapat: empat pertanyaan survei, capaian, pola operasi, kebutuhan daya, dan rekomendasi.',[['presentasi','PowerPoint (.pptx)',1]])}
 ${k('pin','Peta','Lapisan depo, gardu induk, gardu distribusi, dan jaringan transmisi untuk GIS.',[['shp','Shapefile + GeoJSON (.zip)',1]])}
 <p class="ly-note">Semua berkas dibuat dari data terbaru saat tombol ditekan.</p>`}
/* Survei: capaian terhadap sasaran, tiap baris bersimbol dan berwarna; komoditas bisa dibuka (sudah dan belum) */
const KMI=['km1','km2','km3','km4','km5','km6','km7','km8'];
function survei(){const L=lap();if(!L)return memuat();const C=L.cap,T=L.target,TT=truk();
 const jalur=(v,t)=>{const p=Math.min(100,t?100*v/t:0);return `<span class="ly-cpt"><span style="width:${Math.max(p,1.5).toFixed(1)}%"></span></span><em>${nf(p)}%</em>`};
 const nk=C.kom.filter(k=>k[1]>0).length,kd=C.kom.map(([n,c])=>`<span class="${c?'ok':''}" title="${esc(n)}"></span>`).join('');
 /* provinsi pool tersurvei dan kelas truk: dihitung dari F1 (provinsi) dan F2 (kelas); nama provinsi = data lokasi (data-lok) */
 const PV={};L.P.forEach(a=>{const o=PV[a.prov||'Belum diisi']=PV[a.prov||'Belum diisi']||{n:0,M:0,H:0,p:0};o.p++;TT.filter(t=>t.pool===a.pool).forEach(t=>{o.n++;if(klsT(t))o[klsT(t)]++})});
 const pv=Object.entries(PV).sort((a,b)=>b[1].n-a[1].n),nP=pv.filter(x=>x[0]!=='Belum diisi').length,nM=TT.filter(t=>klsT(t)==='M').length,nH=TT.filter(t=>klsT(t)==='H').length,nMH=nM+nH||1,
  seg=x=>`<span class="ly-capb" aria-hidden="true">${x.map((v,i)=>`<span style="flex:${v};--o:${(1-.72*i/Math.max(1,x.length-1)).toFixed(2)}"></span>`).join('')}</span>`;
 return `<h1 class="ly-h">Survei</h1><p class="ly-sub">Capaian terhadap sasaran survei.</p>
 <section class="ly-card ly-cap">
 <a class="ly-capr c1" href="#truk"><span class="ly-capi">${ic('truk')}</span><span class="ly-capx"><b>Truk tersurvei</b><span class="ly-capv"><strong>${nf(C.truk)}</strong> dari ${nf(T.truk)} truk</span>${jalur(C.truk,T.truk)}</span><span class="ly-go" aria-hidden="true">›</span></a>
 <a class="ly-capr c2" href="#komoditas"><span class="ly-capi">${ic('kom')}</span><span class="ly-capx"><b>Kelompok komoditas</b><span class="ly-capv"><strong>${nf(nk)}</strong> dari ${nf(T.kom)} kelompok</span><span class="ig-kmbar kecil">${kd}</span><em>${nf(100*nk/T.kom)}%</em></span><span class="ly-go" aria-hidden="true">›</span></a>
 ${pv.length?`<div class="ly-capr c3"><a class="ly-capi" href="#truk" aria-label="Truk tersurvei">${ic('pin')}</a><span class="ly-capx"><b>Provinsi tersurvei</b><span class="ly-capv"><strong>${nf(nP)}</strong> provinsi</span>${seg(pv.map(x=>x[1].n))}
 <span class="ly-capl">${pv.map(([n,o])=>`<span><b data-lok>${esc(n)}</b><span><strong>${nf(o.n)}</strong> truk · ${nf(o.p)} pool</span><small>MDV ${nf(o.M)} · HDV ${nf(o.H)}</small></span>`).join('')}</span></span></div>
 <div class="ly-capr c4"><a class="ly-capi" href="#truk" aria-label="Truk tersurvei">${ic('ukur')}</a><span class="ly-capx"><b>Kelas truk</b><span class="ly-capv"><strong>${nf(nM+nH)}</strong> truk</span>${seg([nM,nH])}
 <span class="ly-capl dua"><span><b>MDV</b><span><strong>${nf(nM)}</strong> truk · ${nf(100*nM/nMH)}%</span><small>Truk sedang, JBB 3,5–12 ton</small></span><span><b>HDV</b><span><strong>${nf(nH)}</strong> truk · ${nf(100*nH/nMH)}%</span><small>Truk besar, JBB di atas 12 ton</small></span></span></span></div>`:''}
 </section>`}
/* profil pool: kesimpulan, profil dari formulir F1 dan data truk F2, kelistrikan, temuan kunci hasil survei, saran, dan yang belum diketahui */
const USAHA={pemilik:'Pemilik barang','3pl':'Angkutan/3PL',forwarder:'Forwarder',lain:'Lainnya'},SHIFT={'1':'1 sopir per truk','2':'2 shift','K':'Sopir + kenek bergantian'};
const REKI={'🚚':'truk','🌙':'malam','🔌':'colokan','🏭':'tiang','🔋':'baterai','⚡':'gi','🚦':'bendera','📍':'pin','⏱️':'colokan'};
const ya=v=>v===true||v==='Y'?'Ya':v===false||v==='T'?'Tidak':'belum diisi',isiA=v=>v==null||v===''?'<span class="ly-kosong">belum diisi</span>':v;
function pool(id){const L=lap();if(!L)return memuat();const a=L.P.find(x=>x.pool===id);if(!a)return `<h1 class="ly-h">Pool ${esc(id)}</h1><p class="ly-note">Pool ini belum memiliki catatan perjalanan.</p>`;
 let T=null;try{T=window.svAnalisaTeks(id)}catch(e){}const v=T&&T.v,st=v?(v.k==='ok'?'h':v.k==='bad'?'m':'k'):'a',g=giDari(a.gi,a.prov),f=a.fit,ter=f.mepet+f.warn+f.bad,p=porsi(a),as={kwh:a.kwhKm},baris=(l,x)=>`<dt>${l}</dt><dd>${x}</dd>`;
 const tgl=a.tglT?a.tglT:a.tgl?`${tglP(a.tgl[0]).replace(/^\S+ /,'')} – ${tglP(a.tgl[1]).replace(/^\S+ /,'')}`:'';
 /* armada: komposisi dari F1, rinci dari F2 */
 const AR=[['hdvR','HDV rigid','ar1'],['hdvT','HDV tractor + trailer','ar2'],['mdvR','MDV rigid','ar3']].filter(x=>a[x[0]]>0),nAr=AR.reduce((s,x)=>s+a[x[0]],0);
 const armada=nAr?`<div class="ly-stack" role="img" aria-label="${esc(AR.map(x=>a[x[0]]+' '+x[1]).join(', '))}">${AR.map(x=>`<span class="${x[2]}" style="flex:${a[x[0]]}"><b>${nf(a[x[0]])}</b></span>`).join('')}</div><div class="ly-kl">${AR.map(x=>`<span><span class="ly-sw ${x[2]}"></span>${x[1]} · ${nf(a[x[0]])}</span>`).join('')}</div>`:'';
 const cnt=x=>x.map(y=>`${esc(y[0])} (${nf(y[1])})`).join(' · ');
 /* kelistrikan: sambungan sekarang dibanding kebutuhan mengecas */
 const kv=x=>x<100?nf(Math.round(x*10)/10,Math.round(x*10)%10?1:0):nf(Math.round(x/10)*10),mxE=Math.max(a.pln||0,a.kvaMx||0,a.bebanKw||0)||1,bar=(l,x,c,u,r)=>x==null?'':`<div class="ly-cmp"><span>${l}</span><span class="ly-cmpb"><span class="${c}" style="width:${(100*x/mxE).toFixed(1)}%"></span></span><b>${r||x<100?kv(x):nf(x)} ${u}</b></div>`;
 const rasio=a.pln&&a.kvaMx?a.kvaMx/a.pln:null;
 /* temuan kunci */
 const tem=[a.pA!=null?angka('pool',nf(100*a.pA)+'%','Malam di pool',a.dw?'parkir ± '+nf(a.dw,1)+' jam':'','Porsi malam yang dihabiskan truk di pool dari semua malam yang tempat parkirnya tercatat. Makin tinggi, makin bisa mengandalkan pengisian di pool.'):'',
  a.kmMed!=null?angka('jalan',nf(a.kmMed)+' km','Jarak sehari (nilai tengah)','9 dari 10 hari ≤ '+nf(a.kmP90)+' km','Separuh hari kerja truk pool ini di bawah angka ini. Angka 9 dari 10 hari menentukan ukuran baterai yang aman.'):'',
  a.jalan!=null?angka('kalender',nf(100*a.jalan)+'%','Hari truk jalan',a.trip!=null?nf(a.trip)+' perjalanan sehari':'','Porsi hari jalan dari semua lembar diary yang statusnya terisi.'):'',
  a.arrM!=null?angka('malam',jam(a.arrM),'Jam tiba umum',a.arrPk!=null?nf(100*a.arrPk)+'% tiba 17.00–22.00':'','Nilai tengah jam tiba di pool. Truk yang tiba pada jam beban puncak sebaiknya tidak langsung dicas.'):'',
  a.kosong!=null?angka('kg1',nf(100*a.kosong)+'%','Jarak tanpa muatan','','Porsi jarak tempuh dengan muatan kosong dari perjalanan yang muatannya tercatat.'):'',
  a.kmlK?angka('kg3',nf(a.kmlK,1)+' km/L','Konsumsi solar','rata-rata tiap truk',KMLK()):'',
  angka('baterai',`${nf(f.ok)} dari ${nf(a.truk.length)}`,'Truk cocok baterai '+nf(a.bat)+' kWh',ter?nf(f.mepet+f.warn)+' terbatas · '+nf(f.bad)+' belum cocok':'','Truk yang hari terjauhnya memakai paling banyak 80% baterai dan selalu bermalam di pool.')].filter(Boolean);
 const hh=a.hh||[],hm=Math.max(...hh,1),d0=Math.floor(a.depM/60);
 const tiba=hh.some(x=>x)?`<p class="ly-pk">Kapan truk tiba di pool</p><div class="ly-hh" role="img" aria-label="Jumlah truk tiba di pool per jam">${hh.map((x,i)=>`<span class="${i>=17&&i<22?'bph':i>=22||i<d0?'jcs':''}" style="--h:${(100*x/hm).toFixed(0)}%;--i:${i}" title="${String(i).padStart(2,'0')}.00: ${x} kedatangan"></span>`).join('')}</div><div class="ly-hx"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div><div class="ly-kl"><span><span class="ly-sw tb"></span>Truk tiba</span><span><span class="ly-sw bph"></span>Beban puncak 17.00–22.00</span><span><span class="ly-sw jcs"></span>Jendela mengecas 22.00–${jam10(a.depM)}</span></div>`:'';
 const R=T?T.rek:[],B=T?T.belum:[],TK=urutTruk(id),campur=(()=>{const o={};urutTruk(id).forEach(t=>(t.polas||[]).forEach(k=>o[k]=(o[k]||0)+1));return Object.entries(o).sort((x,y)=>y[1]-x[1])})(),pk=polaD({pola_operasi_iesr:a.pola}),nm=namaPool(id),rng=a.bat/a.kwhKm,bad=f.bad||0;
 const AR2=AR.map(x=>nf(a[x[0]])+' '+x[1]).join(', ');
 /* ① profil pool: poin formal bernomor, tiap poin bersimbol dan bisa diketuk untuk penjelasannya; identitas perusahaan tetap rahasia */
 const P1=`<div class="ds-hero"><span class="ds-av st-${st}" aria-hidden="true">${esc(inisial(nm))}</span><div class="ds-ht"><h1 class="ly-h">${esc(nm)}</h1><p class="ly-sub">${esc(a.kab||'')}${a.prov?`${a.kab?', ':''}<span data-lok>${esc(a.prov)}</span>`:''}</p></div></div>
 <p class="ds-ket">Ketuk tiap poin untuk penjelasannya.</p>
 ${daftarPoin([['A. Identitas',[['pool','Nama pool',esc(nm),'Nama pool disusun dari lokasi pool dan asal rute truk-truknya. Nama perusahaan dirahasiakan (formulir pool F1 bagian E).'],
   (k=>['laporan','Kode survei',esc(id)+(k.pendek?` <small>${esc(k.pendek)}</small>`:''),esc(k.teks)])(window.svKode(id)),
   ['pin','Lokasi',a.kw||a.kab||a.prov?`${esc([a.kw,a.kab].filter(Boolean).join(' · '))}${a.prov?`${a.kw||a.kab?', ':''}<span data-lok>${esc(a.prov)}</span>`:''}`:isiA(),'Kawasan, kabupaten/kota, dan provinsi pool, dari formulir pool (F1).'+(a.almt?'':' Alamat pool ini tidak ditampilkan.')],
   a.almt?['pin',a.almtK?'Alamat (perkiraan)':'Alamat',`<a class="pf-gml" href="${gmapsC(a)}" target="_blank" rel="noopener"><span data-lok>${esc(a.almt)}</span> <span class="ds-gm">Buka di Google Maps ›</span></a>`,(a.almtK?`Alamat ini perkiraan dari peta (${a.almtK.replace(/^Perkiraan, /,'')}).`:'Alamat pool dari daftar gudang pengelola data.')+' Ketuk alamatnya untuk membuka lokasinya di Google Maps. Google mencari dari teks alamat, jadi periksa titiknya sebelum berangkat.']:null,
   ['gedung','Bidang bisnis',esc(BISNIS[a.usaha]||USAHA[a.usaha]||a.usaha||'')||isiA(),'Jenis usaha pengelola pool menurut wawancara (F1): pemilik barang yang mengangkut muatannya sendiri, jasa angkutan (3PL), atau forwarder.'],
   ['kom','Komoditas',esc((a.kom||[]).join(', '))||isiA(),'Jenis barang yang paling sering diangkut truk pool ini (F1).'],
   ['bendera','Operator logistik besar',a.ob?'Ya':a.isiOb?'Tidak':'Belum dinilai','Penilaian surveyor di formulir pool (F1): apakah pengelola termasuk operator logistik besar.']]],
  ['B. Operasi',[[KP[pk]?pk:'jalan','Pola operasi',campur.length>1?`Campuran: ${campur.map(([k,n])=>`<a href="#pola/${k}">${esc(POLA4N(k).toLowerCase())} ${nf(n)} truk</a>`).join(' · ')}${a.pola?` <small>(menurut pengelola: ${esc(a.pola.toLowerCase())})</small>`:''}`:campur.length?`<a href="#pola/${campur[0][0]}">${esc(POLA4N(campur[0][0]))}</a> <small>(semua ${nf(campur[0][1])} truk${a.pola&&a.pola!==POLA4N(campur[0][0])?'; menurut pengelola: '+esc(a.pola.toLowerCase()):''})</small>`:a.pola?esc(a.pola):isiA(),'Pola ditetapkan per truk, bukan per pool: dari kode pola di formulir truk (F2), lalu diuji dengan diary 7 hari. Truk berkode regional yang tiap malam pulang ke pool dan hanya membongkar di satu tujuan tetap ditetapkan quasi-shuttle. Karena itu satu pool bisa punya dua pola. Pelabuhan: bolak-balik pelabuhan. Quasi-shuttle: rute tetap dan pulang ke pool tiap hari. Regional: antarkota, sering bermalam di luar pool.'],
   ['kalender','Jam operasi pool',esc(a.jamOp||'')||isiA(),'Jam pool buka menurut wawancara (F1).'],
   ['jalan','Shift sopir',esc(SHIFT[a.shift]||a.shift||'')||isiA(),'Cara sopir bergantian menurut wawancara (F1). Makin banyak shift, makin pendek waktu truk diam di pool.'],
   ['malam','Parkir malam di pool',a.parkir!=null?nf(a.parkir)+' truk':isiA(),'Jumlah truk yang biasanya parkir di pool pada malam hari (F1). Truk inilah yang bisa dicas di pool pada malam hari.']]],
  ['C. Armada',[['truk','Jumlah armada',nf(a.armadaF1||a.nT)+' truk','Jumlah truk menurut formulir pool (F1). Data truk (F2) terisi untuk '+nf(a.nT)+' truk.'],
   AR.length?['truk','Komposisi',esc(AR2),'Komposisi menurut kelas dan jenis truk (F1). HDV: truk besar (JBB lebih dari 12 ton); MDV: truk sedang.']:null,
   ['kg5','Bodi',cnt(a.bodi||[])||isiA(),'Jenis bodi dari data truk (F2), angka dalam kurung = jumlah truk.'],
   ['ukur','Kapasitas',cnt((a.kap||[]).slice(0,4))||isiA(),'Kapasitas muatan yang paling banyak dari data truk (F2).'],
   ['laporan','Merek terbanyak',cnt(a.merek||[])||isiA(),'Merek truk dari data truk (F2).'],
   ['kalender','Tahun buat',a.thMin?`<span data-thn>${a.thMin}–${a.thMax}</span> · umumnya ${nf(a.umur)} tahun`:isiA(),'Rentang tahun pembuatan dan umur truk yang paling umum (F2).']],armada],
  ['D. Survei',[['survei','Truk dengan diary',`${nf(a.nD)} dari ${nf(a.nT)} truk`,'Truk yang catatan perjalanan 7 harinya (F3) sudah masuk.'],
   ['laporan','Lembar diary',`${nf(a.lembar)} lembar${a.lembar?` · ${nf(100*a.qA/a.lembar)}% kualitas A`:''}`,'Satu lembar = satu truk satu hari. Kualitas A: odometer dan jam lengkap.'],
   ['kalender','Periode diary',tgl||isiA(),'Rentang tanggal catatan perjalanan.'],
   ...(a.est?[a.estSrc==='gps'?['laporan','Sumber diary','<span class="ly-pill st-h">GPS kendaraan</span> <small>jam, tempat, dan jarak</small>',`Diary disusun dari laporan GPS kendaraan: jam mesin hidup dan mati, tempat, dan jarak. Hanya truk yang jalan minimal 3 hari yang dimuat. Tempat ditulis sampai kecamatan. GPS tidak mencatat muatan, kegiatan, dan solar.${(k=>k?` ${nf(k)} truk tidak ada di laporan GPS; diarynya dari laporan pengiriman, jadi jaraknya perkiraan.`:'')(svTrukSemua().filter(t=>t.pool===a.pool&&t.x.sumber==='kirim').length)}`]:a.estSrc==='diary'?['laporan','Sumber diary','<span class="ly-pill st-k">Travel diary sopir</span> <small>jarak perkiraan</small>','Diary pool ini disalin dari travel diary sopir: tempat berangkat dan tiba, jam dari ingatan sopir (dicocokkan dengan buku parkir pool bila ada), kegiatan, dan muatan. Odometer dan km tidak tercatat: jarak tiap perpindahan diperkirakan dari jarak lurus antartempat × 1,3. Hari tanpa perjalanan dicatat tidak jalan.']:a.estSrc==='tugas'?['laporan','Sumber diary','<span class="ly-pill st-h">Log tracker perusahaan</span> <small>jam tiba dan jarak</small>','Diary disusun dari log data tracker perusahaan: jadwal muat, jam tiba dan selesai di tiap toko, jumlah barang, dan jarak antartitik. Yang dihitung: jam berangkat dari tiap toko (30 km/jam) dan perjalanan pulang ke pool (jarak pulang = jarak berangkat bila tujuannya satu toko, separuhnya bila beberapa toko, sesuai panduan perusahaan). Toko ditulis dengan nomor urut dan kota/kabupatennya. Jarak ke gardu induk dihitung dari pusat kelurahan atau kecamatan pool. Tanggal tanpa pengiriman dicatat tidak jalan.']:a.estSrc==='kirim'?['laporan','Sumber diary','<span class="ly-pill st-k">Laporan pengiriman</span> <small>jarak perkiraan</small>','Diary pool ini disusun dari dua laporan pengiriman perusahaan: shuttle harian (jam muat, berangkat, tiba) dan ekspor-impor (jam masuk dan keluar tempat muat dan gudang). Jam itu dicatat apa adanya. Yang diperkirakan: jarak (jarak lurus antartempat × 1,3), jam dari dan ke pool, dan lama bongkar shuttle (60 menit). Truk dianggap pulang ke pool tiap malam menurut pengelola, kecuali malam yang jam laporannya tidak memungkinkan. Tanggal tanpa order dicatat tidak jalan.']:['laporan','Sumber diary','<span class="ly-pill st-k">Rekonstruksi log ritase</span> <small>jarak dan jam perkiraan</small>','Diary pool ini disusun enumerator dari log ritase (surat jalan) perusahaan, bukan dicatat sopir. Odometer tidak tercatat: jarak tiap perjalanan dan jam tempuh diperkirakan dari jarak antartitik dan asumsi waktu antre, muat, dan bongkar. Hari yang truknya tidak muncul di log dicatat tidak jalan.']]:[]),
   ['kalender','Tanggal wawancara',a.tglW?esc(tglP(a.tglW)||a.tglW):isiA(),'Tanggal wawancara formulir pool (F1).'],
   ['bendera','Persetujuan perusahaan',a.setuju?ya(a.setuju):isiA(),'Persetujuan perusahaan untuk ikut survei dan memakai datanya.']]]])}
 ${(a.foto||[]).length?`<section class="ds-ft" aria-labelledby="ft-${esc(a.pool)}"><h3 class="ds-fth" id="ft-${esc(a.pool)}">E. Dokumentasi lapangan</h3><div class="ds-ftg">${a.foto.map((x,i)=>`<a class="ds-fti" href="${esc(x.f)}" target="_blank" rel="noopener" aria-label="Buka foto ${i+1} ukuran penuh: ${esc(x.k||'')}"><img src="${esc(x.f)}" alt="${esc(x.k||'Foto pool '+(i+1))}" loading="lazy" width="900" height="1200"><span>${esc(x.k||'')}</span></a>`).join('')}</div><p class="ly-note">Foto kunjungan survei${a.tglW?' '+esc(tglP(a.tglW)||a.tglW):''}. Pelat nomor, nomor pintu, dan nama perusahaan disamarkan. Ketuk foto untuk ukuran penuh.</p></section>`:''}
 ${g?`<div class="ly-doors">${pintu('gi/'+g.id,'Gardu induk '+g.n,jarak(a.giKm)+' dari pool',giSt(g),'gi')}</div>`:''}`;
 /* ② insight: kesimpulan beserta alasannya, arti status truk, temuan kunci, saran, kebutuhan mengecas, kelistrikan (panel ini digulir sendiri) */
 /* ② insight, poin per poin: ringkasan status, bisakah pool menjadi tempat mengecas (syarat, kapasitas, peta lokasi), arti status truk, temuan kunci, kelistrikan, saran */
 const gd=window.svGardu(a),kVA=kva(a),kE=v&&v.k||'n',lk=rasio==null?['a','Belum diketahui',a.pln?'Kebutuhan mengecas belum terhitung.':'Daya tersambung PLN belum diisi di formulir pool (F1 bagian C).']
  :rasio<=1?['h','Cukup',`Daya tersambung PLN ${kv(a.pln)} kVA sudah di atas kebutuhan mengecas malam tersibuk ${kv(a.kvaMx)} kVA (${nf(100*rasio)}%).`]
  :['k','Perlu tambah daya',`Kebutuhan mengecas malam tersibuk ${kv(a.kvaMx)} kVA = ${nf(rasio,1)} kali daya tersambung PLN sekarang (${kv(a.pln)} kVA).`];
 const gk=g?giSt(g):'a',gInfo=g?`${esc(g.n)} · ${jarak(a.giKm)} dari pool${g.ld!=null?' · beban '+nf(g.ld)+'%':''}`:isiA();
 const kendala=v&&v.isi?String(v.isi).split(/(?<=\.)\s+/).filter(s=>/ketat|kendala|dijaga|harus|perlu/i.test(s)):[];
 const pil=(k,t)=>`<span class="ly-pill st-${k}">${t}</span>`;
 const jw=kE==='ok'?(rasio!=null&&rasio>1?['k','Bisa, dengan syarat tambah daya']:['h',rasio==null?'Bisa, setelah daya PLN dipastikan':'Bisa, tanpa tambah daya']):kE==='warn'?['k','Sebagian truk bisa, dengan syarat']:kE==='bad'?['m','Belum bisa menjadi satu-satunya tempat mengecas']:['a','Belum dapat disimpulkan'];
 const syarat=[rasio!=null&&rasio>1?`<b>Tambah daya PLN</b> dari ${kv(a.pln)} kVA menjadi paling sedikit <b>${kv(kVA)} kVA</b> bila truk dicas bergiliran, atau ${kv(Math.round(a.kvaS/10)*10)} kVA bila semua dicas bersamaan.`:a.pln?`Daya tersambung ${kv(a.pln)} kVA cukup untuk ${kv(kVA)} kVA bila truk dicas bergiliran; pastikan sisa daya malam hari benar-benar tersedia.`:`<b>Pastikan daya PLN</b> pool: kebutuhan mengecas ${kv(kVA)} kVA bila bergiliran.`,
  gd&&gd.k==='k'?`<b>Tanyakan kapasitas gardu distribusi ke PLN</b>: ${gd.lok?`hanya ${nf(100*gd.lok.f)}% gardu di sekitar pool yang masih menampung ${kv(gd.v)} kVA`:`kebutuhan ${kv(gd.v)} kVA berada di rentang acuan ${gd.ref.join('–')} kVA`}.`:gd&&gd.k==='m'?`<b>Siapkan gardu distribusi baru</b> atau sambungan tegangan menengah: kebutuhan ${kv(gd.v)} kVA melebihi ${gd.lok?'sisa daya gardu di sekitar pool':`acuan ${gd.ref[1]} kVA`}.`:'',
  `<b>Mengecas di luar beban puncak</b>: mulai 22.00 sampai jam berangkat pagi ${jam10(a.depM)}; jangan mengecas pukul 17.00–22.00.`,
  a.mix&&a.mix.length?`<b>Pasang pengisi daya</b>: ${a.mix.map(([c,n])=>`${nf(n)} unit ${nf(c)} kW`).join(', ')}${a.nT>a.truk.length?`, untuk ${nf(a.truk.length)} truk yang punya diary; ${nf(a.nT-a.truk.length)} truk lain menyesuaikan`:''}.`:'',
  a.ruang?'Lahan untuk pengisi daya sudah ada (F1).':'<b>Sediakan lahan</b> untuk pengisi daya; formulir pool belum mencatat ruang khusus.',
  f.mepet+f.warn?`<b>${nf(f.mepet+f.warn)} truk berstatus terbatas</b> perlu baterai lebih besar, atau tempat mengecas di rute/tujuan.`:'',
  bad?`<b>${nf(bad)} truk belum cocok</b>: jarak harinya melebihi satu kali isi baterai.`:'',
  g&&p!=null?`<b>Ajukan tambahan beban ke PLN</b>: ${kv(kVA)} kVA ≈ ${nf(p,1)}% kapasitas gardu induk ${esc(g.n)}${gk==='m'?', yang bebannya sudah 80% atau lebih (perlu kajian PLN)':''}.`:'',
  ...kendala.map(s=>esc(s))].filter(Boolean);
 const P2=`${v?`<div class="ly-verdict st-${st}"><small class="ds-vk">Kesimpulan</small><b>${esc(v.judul)}</b></div>`:''}
 <section class="ly-card"><h2>Ringkasan status</h2><p class="ly-sub">Ketuk poin untuk penjelasan rinci.</p>
 ${daftarPoin([['',[['truk','Status elektrifikasi armada',v?pil(st,esc(String(v.judul).split('.')[0])):isiA(),`${v?esc(v.judul)+' ':''}Dinilai dari jarak harian truk dibanding baterai ${nf(a.bat)} kWh dan tempat truk bermalam.`],
  ['colokan','Status kelistrikan pool',pil(lk[0],lk[1])+(a.pln?` <small>PLN ${kv(a.pln)} kVA · butuh ${kv(a.kvaMx)} kVA</small>`:''),esc(lk[2])],
  gd?['trafo','Status gardu distribusi',pil(gd.k,gd.t)+` <small>${gd.lok?`beban PLN ${nf(gd.lok.n)} gardu sekitar`:`acuan ${gd.ref.join('–')} kVA`} · butuh ${kv(gd.v)} kVA</small>`,gd.lok?`${gd.x} Dihitung dari beban malam ${nf(gd.lok.n)} gardu PLN dalam radius 3 km (median ${nf(gd.lok.beban)}%), dengan batas aman 80%.${gd.lok.ket?` ${esc(gd.lok.ket)}.`:''} Gardu yang benar-benar melayani pool belum diketahui.`:`${gd.x} Acuan ${gd.ref.join('–')} kVA dipakai karena beban gardu di sekitar pool belum tersedia; ini bukan hasil ukur, dan beban pelanggan lain di gardu yang sama belum dikurangi.`]:null,
  ['gi','Status gardu induk terdekat',g?pil(gk,GIST[gk][1])+` <small>${gInfo}</small>`:isiA(),g?`Gardu induk ${esc(g.n)}, ${jarak(a.giKm)} dari pool, kapasitas ${nf(g.cap||g.mva)} MVA. ${GIST[gk][1]}.`:'Gardu induk terdekat belum terpetakan.'],
  a.pA!=null?['pool','Truk pulang ke pool',`${nf(100*a.pA)}% malam <small>parkir ± ${nf(a.dw,1)} jam</small>`,'Porsi malam yang dihabiskan truk di pool. Truk yang pulang ke pool bisa dicas di pool pada malam hari.']:null,
  a.kmMed!=null?['jalan','Jarak sehari',`${nf(a.kmMed)} km <small>nilai tengah · 9 dari 10 hari ≤ ${nf(a.kmP90)} km</small>`,`Dibanding jangkauan satu kali isi baterai ${nf(a.bat)} kWh ≈ ${nf(rng)} km.`]:null,
  ['baterai','Kecocokan truk',`${nf(f.ok)} cocok <small>${nf(f.mepet+f.warn)} terbatas · ${nf(bad)} belum cocok · dari ${nf(a.truk.length)} truk</small>`,'Arti tiap status ada di bagian Arti status truk di bawah.']]]])}</section>
 <section class="ly-card ds-cas"><h2>Bisakah pool ini menjadi tempat mengecas?</h2>
 <div class="ds-jw st-${jw[0]}"><small>Jawaban</small><b>${jw[1]}</b></div>
 <h3 class="ds-gh">Syarat</h3><ol class="ds-al">${syarat.map(x=>`<li>${x}</li>`).join('')}</ol>
 <h3 class="ds-gh">Bila semua truk menjadi listrik</h3><p class="ly-sub">Kapasitas yang dibutuhkan. Ketuk poin untuk cara hitungnya.</p>
 ${daftarPoin([['',[['malam','Jam mengecas efektif','22.00–'+jam10(a.depM)+' <small>(di luar beban puncak 17.00–22.00)</small>','Mulai pukul 22.00, setelah jam beban puncak listrik, sampai jam berangkat pagi yang umum bagi truk pool ini.'],
  ['baterai','Energi per malam',nf(a.E/1000,1)+' MWh <small>untuk '+nf(a.nT)+' truk</small>',`Jarak harian tiap truk dikali ${nf(as.kwh,1)} kWh/km (acuan truk listrik), lalu dijumlah untuk seluruh truk pool pada malam rata-rata.`],
  ['colokan','Daya bergilir',kv(kVA)+' kVA <small>serentak '+kv(Math.round(a.kvaS/10)*10)+' kVA</small>','Energi malam tersibuk dibagi lama jendela mengecas dan efisiensi 95%, bila truk dicas bergantian. Angka serentak berlaku bila semua pengisi daya menyala bersamaan.'],
  p==null?null:['ukur','Porsi kapasitas GI terdekat',nf(p,1)+'%','Daya bergilir dibandingkan dengan kapasitas gardu induk terdekat. Makin kecil, makin ringan tambahan beban bagi gardu.']]]])}
 ${gd&&a.nT&&gd.v?(()=>{const pt=a.kvaMx/a.nT,mu=u=>Math.min(a.nT,Math.floor(u*.8/pt+1e-9)),tr=window.svGarduTrafo(gd.v),br=(n,l,k)=>`<div class="ly-cmp"><span>${l}</span><span class="ly-cmpb"><span class="${k}" style="width:${(100*n/a.nT).toFixed(1)}%"></span></span><b>${nf(n)} truk</b></div>`;
  return `<h3 class="ds-gh">Kapasitas gardu distribusi</h3><p class="ly-sub">Berapa dari ${nf(a.nT)} truk listrik yang tertampung satu gardu khusus pool, dibebani paling banyak 80%, dengan pengisian bergilir (± ${nf(pt,1)} kVA per truk).</p><div class="ly-cmps">${br(mu(100),'Gardu 100 kVA','pln')}${br(mu(250),'Gardu 250 kVA','cas')}</div>
  ${daftarPoin([['',[['trafo','Gardu untuk 100% truk listrik',`${tr.n>1?nf(tr.n)+' × ':''}${nf(tr.u)} kVA`,`Kebutuhan ${kv(gd.v)} kVA dibagi batas aman 80%, lalu dibulatkan ke ukuran trafo yang umum. Kebutuhan di atas 200 kVA biasanya dilayani sambungan tegangan menengah 20 kV dengan gardu sendiri.`],
   gd.lok?['ukur','Beban gardu PLN di sekitar pool',`${nf(gd.lok.beban)}% malam hari <small>median ${nf(gd.lok.n)} gardu · rata-rata ${nf(gd.lok.kva)} kVA</small>`,`Beban terukur gardu PLN dalam radius 3 km dari titik wilayah pool.${gd.lok.ket?' '+esc(gd.lok.ket)+'.':''} Gardu yang benar-benar melayani pool belum diketahui, jadi angka ini menggambarkan kawasannya.`]:null,
   gd.lok?['gi','Gardu yang masih muat',`${nf(100*gd.lok.f)}% <small>median sisa ${nf(gd.lok.sisa)} kVA per gardu</small>`,`Porsi gardu di sekitar pool yang sisa daya malamnya, sampai batas aman 80%, menampung ${kv(gd.v)} kVA. Paling sedikit 50% dinilai cukup, 10–50% perlu dikonfirmasi, di bawah 10% tidak cukup.`]:null,
   gd.py?['tiang','Sisa daya penyulang 20 kV',`${nf(gd.py.sisa)} kVA <small>median ${nf(gd.py.n)} penyulang GI ${esc(gd.py.gi)}</small>`,`Sisa daya malam sampai 80% kemampuan hantar. ${gd.py.f>=.95?'Hampir semua':nf(100*gd.py.f)+'%'} penyulangnya masih menampung kebutuhan pool bila pool memakai gardu sendiri.`]:null]]])}`})():''}
 ${a.mix&&a.mix.length?`<p class="ly-pk">Pengisi daya yang cukup per truk</p><div class="ly-chg">${a.mix.map(([c,n])=>`<span style="flex:${n}"><b>${nf(n)}</b><small>${nf(c)} kW</small></span>`).join('')}</div>`:''}
 ${g&&g.lat!=null?`<h3 class="ds-gh">Lokasi</h3><div class="ds-peta" id="ds-peta" data-pool="${esc(id)}" role="img" aria-label="Peta lokasi pool dan gardu induk terdekat"></div><p class="ds-ket">Logo pool diletakkan di samping gardu induk ${esc(g.n)}, bukan di lokasi sebenarnya (koordinat pool dirahasiakan); jarak pool ke gardu ± ${jarak(a.giKm)}. Titik abu-abu: depo lain yang bertumpu ke gardu ini. Ketuk gardu atau depo untuk membuka profilnya.</p><div class="ly-doors">${pintu('peta/'+g.id,'Buka di peta besar','gardu induk '+g.n+' dan depo sekitarnya',null,'pin')}</div>`:''}</section>
 <section class="ly-card"><h2>Arti status truk</h2><p class="ly-sub">Setiap truk dinilai dari hari terjauhnya dalam 7 hari catatan dan tempat ia bermalam, dibanding baterai ${nf(a.bat)} kWh.</p>${artiStatus({h:f.ok,k:f.mepet+f.warn,m:bad,...(TK.length>a.truk.length?{a:TK.length-a.truk.length}:{})})}</section>
 <section class="ly-card"><h2>Temuan kunci hasil survei</h2><p class="ly-sub">Dari ${nf(a.lembar)} lembar diary ${nf(a.nD)} truk${tgl?', '+tgl:''}. Ketuk poin untuk penjelasannya.</p>
 ${daftarPoin([['',[a.jalan!=null?['kalender','Hari truk jalan',nf(100*a.jalan)+'%'+(a.trip!=null?' · '+nf(a.trip)+' perjalanan sehari':''),'Porsi hari jalan dari semua lembar diary yang statusnya terisi.']:null,
  a.arrM!=null?['malam','Jam tiba umum',jam(a.arrM)+(a.arrPk!=null?' · '+nf(100*a.arrPk)+'% tiba 17.00–22.00':''),'Nilai tengah jam tiba di pool. Truk yang tiba pada jam beban puncak sebaiknya tidak langsung dicas.']:null,
  a.kosong!=null?['kg1','Jarak tanpa muatan',nf(100*a.kosong)+'%','Porsi jarak tempuh dengan muatan kosong dari perjalanan yang muatannya tercatat.']:null,
  a.kmlK?['kg3','Konsumsi solar',nf(a.kmlK,1)+' km/L',KMLK()]:null]]])}${tiba}</section>
 <section class="ly-card"><h2>Kelistrikan pool</h2><p class="ly-sub">Dari formulir pool (F1, bagian C), dibanding kebutuhan mengecas.</p>
 ${a.pln||a.kvaMx?`<div class="ly-cmps">${bar('Daya tersambung PLN sekarang',a.pln,'pln','kVA')}${bar('Beban puncak eksisting',a.bebanKw,'eks','kW')}${bar('Kebutuhan mengecas, malam tersibuk',a.kvaMx,'cas','kVA',1)}</div>`:''}
 ${daftarPoin([['',[['colokan','Daya tersambung PLN',a.pln?kv(a.pln)+' kVA'+(a.plnK?' <small>estimasi</small>':''):isiA(),a.plnK?'Estimasi menurut jumlah truk: sampai 3 truk 1.300 VA, 4–6 truk 2.200 VA, 7 truk atau lebih 5.500 VA. Perlu dicocokkan dengan rekening PLN pool.':'Daya langganan PLN pool sekarang (F1 bagian C).'],['ukur','Beban puncak eksisting',a.bebanKw!=null?nf(a.bebanKw)+' kW':isiA(),'Beban listrik tertinggi pool sekarang (F1 bagian C).'],
  ['tiang','Jarak ke tiang/gardu PLN terdekat',a.jarakTiang!=null?nf(a.jarakTiang)+' m':isiA(),'Makin dekat, makin murah menyambung daya tambahan.'],
  a.luas?['gudang','Luas pool',nf(a.luas)+' m²'+(a.luasDgn?' (gabungan dengan '+esc(a.luasDgn)+')':'')+(a.nT?' · ± '+nf(a.luas/((a.armadaF1||a.nT)+(a.luasDgn?truk().filter(t=>t.pool===a.luasDgn).length:0)))+' m² per truk':''),'Luas lahan pool (F1), dibagi jumlah armada. Pengisi daya dan jalur keluar-masuk truk harus muat di lahan ini.']:null,
  ['baterai','Ruang untuk charger',a.ruang?'Ada':'Belum ada','Apakah pool punya lahan untuk memasang pengisi daya (F1).'],
  ['bendera','Rencana truk listrik',a.isiRen?a.rencana?'Sudah ada':'Belum':isiA(),'Apakah perusahaan sudah merencanakan truk listrik (F1).']]]])}</section>
 ${R.length?`<section class="ly-card"><h2>Yang kami sarankan</h2><div class="ly-sars">${R.map((r,i)=>`<details class="ly-sar" style="--i:${i}"${i?'':' open'}><summary><span class="ly-sari">${ic(REKI[r[0]]||'bendera')}</span><b>${nf(i+1)}. ${esc(r[1])}</b></summary><p>${esc(r[2])}</p></details>`).join('')}</div></section>`:''}
 ${B.length?`<details class="ly-card ly-belum"><summary><h2>Yang belum diketahui</h2><span class="ly-go" aria-hidden="true">›</span></summary><ol>${B.map(b=>`<li>${esc(b)}</li>`).join('')}</ol></details>`:''}`;
 return `<div class="ds ds-pool">${panel(1,'Profil pool','formulir pool (F1) dan data truk (F2)',P1)}${panel(2,'Insight','gulir untuk melihat semua',P2)}${panel(3,'Profil per truk',kepalaTruk(id,TK,f,ter),trukPanel(id))}</div>`}
/* ---------- dasbor pool dan truk: satu layar penuh dengan 3 panel. ① profil, ② insight (digulir sendiri), ③ profil per truk / diary truk ---------- */
const panel=(no,judul,ket,isi)=>`<section class="ds-p ds-${no}" id="ds-${no}" aria-labelledby="ds-h${no}"><header class="ds-hd"><h2 id="ds-h${no}">${judul}</h2>${ket?`<small>${ket}</small>`:''}</header><div class="ds-isi">${isi}</div></section>`;
/* poin formal "No · simbol · Label : Nilai"; ketuk untuk penjelasan. Nomor berlanjut antarkelompok */
const poin=(no,k,l,v,ket)=>`<li><details class="ds-pt"><summary><span class="ds-no">${no}</span>${ic(k)}<span class="ds-l">${esc(l)}</span><span class="ds-sep" aria-hidden="true"></span><span class="ds-v">${v}</span><span class="ly-go" aria-hidden="true">›</span></summary><p>${ket}</p></details></li>`;
/* isian yang belum ada datanya tidak ditampilkan; muncul sendiri begitu diisi */
const daftarPoin=G=>{let n=0;return G.map(([j,R,ex])=>{R=R.filter(r=>r&&r[2]!==isiA());return R.length?`${j?`<h3 class="ds-gh">${esc(j)}</h3>`:''}${ex||''}<ol class="ds-pts">${R.map(r=>poin(++n,...r)).join('')}</ol>`:''}).join('')};
/* arti status kecocokan truk, supaya kata "cocok" tidak muncul tanpa penjelasan */
const ARTI=[['h','Cocok','Bisa menjadi truk listrik tanpa syarat tambahan. Hari terjauh memakai paling banyak 80% baterai dan truk selalu bermalam di pool, jadi cukup dicas di pool pada malam hari.'],
 ['k','Terbatas','Bisa menjadi truk listrik dengan syarat. Hari terjauh memakai lebih dari 80% baterai (cadangan kurang dari 20%), atau truk kadang bermalam di luar pool. Perlu baterai lebih besar, mengecas di tujuan atau tempat bermalam, atau penugasan rute yang lebih pendek.'],
 ['m','Belum cocok','Belum bisa menjadi truk listrik bila hanya dicas di pool. Hari terjauh melebihi satu kali isi baterai; perlu baterai lebih besar, mengecas di jalan, atau rute terjauh dialihkan.'],
 ['a','Belum ada catatan','Catatan perjalanan 7 hari truk ini belum masuk.']];
const artiStatus=(n,on)=>`<ul class="ds-arti">${ARTI.filter(x=>n?n[x[0]]!=null:x[0]!=='a'||on==='a').map(([k,l,d])=>`<li class="st-${k}${on===k?' on':''}"><span class="ly-pill st-${k}">${l}</span>${n?`<b>${nf(n[k])} truk</b>`:''}<span>${d}</span></li>`).join('')}</ul>`;
const BISNIS={pemilik:'Pemilik barang, mengangkut muatannya sendiri','3pl':'Jasa angkutan (3PL), mengangkut barang pihak lain',forwarder:'Forwarder, mengurus pengiriman barang pihak lain',lain:'Lainnya'};
/* nama pool: nama dari daftar pool, atau lokasi asal rute utama truk-truknya; nama perusahaan tidak pernah ditampilkan */
const namaPool=id=>{const Lp=lap(),a=Lp&&Lp.P.find(x=>x.pool===id),n={};let tot=0;truk().forEach(t=>{if(t.pool!==id)return;const r=String((t.x||{}).rute_asal||'').trim();/* asal rute di tempat klien bukan nama pool */if(r&&!/^(pabrik|gudang|dc|pelabuhan)\b/i.test(r)){n[r]=(n[r]||0)+1;tot++}});
 const [r,c]=Object.entries(n).sort((x,y)=>y[1]-x[1])[0]||[],lab=a&&a.lab&&!/^Pool (di|baru)\b/i.test(a.lab)?a.lab:'';
 let s=String(lab||(r&&c*2>=tot?r:'')||(a&&a.kab?'di '+a.kab:id)).replace(NKL,' ').replace(/\s+/g,' ').trim();
 /* kawasan pool (bukan alamat) membedakan pool yang asal rutenya sama */const kw=a&&a.kw?String(a.kw).split(',')[0].trim():'';if(kw&&!s.toLowerCase().includes(kw.toLowerCase()))s+=` (${kw})`;/* beberapa pool di kecamatan yang sama */if(a&&a.lokasi)s+=` · lokasi ${a.lokasi}`;return /^pool\b/i.test(s)?s:'Pool '+s};
const inisial=s=>{const w=String(s).replace(/^Pool\s+/i,'').replace(/^di\s+/i,'').split(/[\s/(),–-]+/).filter(x=>/^[A-Za-z0-9]/.test(x));return ((w[0]||'P')[0]+((w[1]||'')[0]||'')).toUpperCase()};
const urutTruk=pid=>truk().filter(t=>t.pool===pid).sort((a,b)=>(b.kmMax??-1)-(a.kmMax??-1)||a.id.localeCompare(b.id,'id',{numeric:true}));
/* saringan klasifikasi truk di layar Pool dan Detail truk: mengikuti layar asal (pola/K atau komoditas/N di jejak), bisa diganti pengguna.
   Pola dan komoditas ditetapkan per truk, jadi satu pool bisa punya truk quasi-shuttle dan regional; daftar truk hanya menampilkan klasifikasi yang dipilih. */
let KLSP=null;
const klsBase=pid=>{const i=JEJAK.indexOf('pool/'+pid);return (i>=0?JEJAK.slice(0,i):JEJAK).join('>')};
const klsJejak=pid=>{const i=JEJAK.indexOf('pool/'+pid),J=i>=0?JEJAK.slice(0,i):JEJAK;for(let n=J.length-1;n>=0;n--){const m=J[n].match(/^(pola)\/([PQR])$/)||J[n].match(/^(komoditas)\/(\d+)$/);if(m)return [m[1],m[2]]}return null};
const klsNilai=(d,t)=>d==='pola'?String((t.polas||[])[0]||''):String((t.x||{}).komoditas||'');
const klsNama=(d,v)=>d==='pola'?POLA4N(v).toLowerCase():komN(v).toLowerCase();
function klsAktif(pid){const T=urutTruk(pid),b=klsBase(pid),jj=klsJejak(pid);let d='pola',v='';
 if(KLSP&&KLSP.pool===pid&&KLSP.base===b){d=KLSP.d;v=KLSP.v}else if(jj){[d,v]=jj}
 const n={};T.forEach(t=>{const x=klsNilai(d,t);if(x)n[x]=(n[x]||0)+1});if(v&&!n[v])v='';
 return {d,v,n,opsi:Object.entries(n).sort((x,y)=>y[1]-x[1]),semua:T.length}}
const trukKls=pid=>{const k=klsAktif(pid);return k.v?urutTruk(pid).filter(t=>klsNilai(k.d,t)===k.v):urutTruk(pid)};
const jangkau=k=>{const L=lap(),A=(L&&L.as)||{kwh:1.2,bat:450,kwhM:.6,batM:124},as=k==='M'?{kwh:A.kwhM,bat:A.batM}:A;return {as,rng:as.bat/as.kwh}},klsT=t=>(t.x||{}).kelas;
/* satu baris daftar truk: nomor, status, identitas F2, rute, grafik jarak 7 hari (garis putus = jangkauan satu kali isi baterai), angka km */
const KMLK=()=>`Rata-rata km per liter tiap truk, ditimbang jarak tempuhnya.${D.KML?` Bila tidak tercatat, dihitung dari berat kotornya (JBB): liter per km = ${nf(D.KML.a,2)} + ${nf(D.KML.b,4)} × JBB dalam ton.`:''}`;
const barisTruk=(t,i,mx)=>{const {rng}=jangkau(klsT(t)),s=trukSt(t),k=s?s[0]:'a',x=t.x||{},nP=t.dy.filter(d=>d.parkir==='A').length,nM=t.dy.filter(d=>d.parkir).length;
 const bt=t.dy.map(d=>{const j=d.status==='J',km=d.km||0;return `<span class="${j?(km>rng?'lw':''):'lb'}" style="--h:${j?Math.max(4,100*km/mx).toFixed(1):3}%"></span>`}).join('');
 return `<a class="ds-tk st-${k}" href="#truk/${encodeURIComponent(t.id)}" data-km="${t.kmMax??-1}" style="--i:${Math.min(i,24)}"><span class="ds-tn">${nf(i+1)}</span>
 <span class="ds-tid">${ic('truk')}<span><b>${esc(t.id)}</b><small>${esc([x.merek,JENIS[x.jenis],x.bodi,x.kap||(t.ak&&t.ak.kap)].filter(Boolean).join(' · '))||'Identitas truk belum diisi'}</small></span></span>
 <span class="ds-tkr">${x.rute_asal||x.rute_tujuan?`${ic('pin')}<span>${esc(x.rute_asal||'?')} → ${esc(x.rute_tujuan||'?')}</span>`:''}</span>
 <span class="ds-sp" style="--r:${(100*rng/mx).toFixed(1)}%" aria-hidden="true">${bt}</span>
 <span class="ds-tks"><span><b>${t.kmMed==null?'–':nf(t.kmMed)}</b> km median</span><span><b>${t.kmMax==null?'–':nf(t.kmMax)}</b> km terjauh</span><span><b>${nf(nP)}/${nf(nM||t.dy.length)}</b> malam di pool</span></span>
 <span class="ds-ts"><span class="ly-pill st-${k}">${s?s[1]:'Belum ada catatan'}</span><span class="ly-go" aria-hidden="true">›</span></span></a>`};
const kepalaTruk=(id,TK,f,ter)=>{const K=klsAktif(id);if(!K.v)return `${nf(TK.length)} truk · ${nf(f.ok)} cocok · ${nf(f.mepet+f.warn)} terbatas · ${nf(f.bad)} belum cocok`;const T=trukKls(id),n={h:0,k:0,m:0};T.forEach(t=>{const x=trukSt(t);if(x)n[x[0]]++});return `${nf(T.length)} truk ${esc(klsNama(K.d,K.v))} · ${nf(n.h)} cocok · ${nf(n.k)} terbatas · ${nf(n.m)} belum cocok`};
function trukPanel(pid){const K=klsAktif(pid),T=trukKls(pid);if(!T.length)return '<p class="ly-note">Belum ada truk dengan catatan perjalanan.</p>';
 const {as,rng}=jangkau(T.every(t=>klsT(t)==='M')?'M':'H'),mx=Math.max(rng,...T.flatMap(t=>t.dy.map(d=>d.km||0)))*1.08,n={h:0,k:0,m:0,a:0};T.forEach(t=>{const s=trukSt(t);n[s?s[0]:'a']++});
 const L=ARTI.filter(x=>n[x[0]]);if(FLT&&!n[FLT])FLT='';const V=T.filter(t=>{const s=trukSt(t);return !FLT||(s?s[0]:'a')===FLT});
 const kk=K.opsi.length>1||K.v?`<div class="ds-kls"><span class="ds-klsl">${K.d==='pola'?'Pola operasi':'Komoditas'}</span><div class="ly-chips" role="group" aria-label="Saring menurut ${K.d==='pola'?'pola operasi':'komoditas'}"><button type="button" class="ly-chip kls${K.v?'':' on'}" data-kls="${K.d}:" aria-pressed="${!K.v}">Semua · ${nf(K.semua)}</button>${K.opsi.map(([v,c])=>`<button type="button" class="ly-chip kls${K.v===v?' on':''}" data-kls="${K.d}:${esc(v)}" aria-pressed="${K.v===v}"${K.d==='pola'?` style="--c:${POLA_W[v]||'#9aa7b1'}"`:''}>${esc(K.d==='pola'?POLA4N(v):komN(v))} · ${nf(c)}</button>`).join('')}</div></div>
 ${K.v?`<p class="ds-klsk">Hanya truk ${esc(klsNama(K.d,K.v))}: <b>${nf(T.length)} dari ${nf(K.semua)} truk</b> pool ini. Kesimpulan dan kebutuhan listrik di panel Insight dihitung untuk seluruh pool.</p>`:''}`:'';
 return `${kk}<div class="ds-bar"><div class="ly-chips" role="group" aria-label="Saring menurut status truk">${L.map(([k,l,d])=>`<button type="button" class="ly-chip st-${k}${FLT===k?' on':''}" data-flt="${k}" aria-pressed="${FLT===k}" title="${esc(d)}"><i></i>${l} · ${n[k]}</button>`).join('')}</div>
 <p class="ds-ket">Urut dari hari terjauh. Batang: jarak tiap hari selama 7 hari; garis putus: satu kali isi baterai ${[...new Set(T.map(klsT))].length>1?(([h,m])=>`${nf(h.as.bat)} kWh ≈ ${nf(h.rng)} km (HDV) atau ${nf(m.as.bat)} kWh ≈ ${nf(m.rng)} km (MDV)`)([jangkau('H'),jangkau('M')]):`${nf(as.bat)} kWh ≈ ${nf(rng)} km`}. Ketuk baris untuk profil dan diary truknya.${(k=>k.pendek?` Nomor truk = kode pool + nomor urut; ${esc(pid)} = ${esc(k.pendek)}.`:'')(window.svKode(pid))}</p></div>
 <div class="ds-tkl" role="list"><div class="ds-th" aria-hidden="true"><span>No</span><span>Truk</span><span>Rute utama</span><span>Jarak 7 hari</span><span>Jarak dan malam di pool</span><span>Status</span></div>${V.map((t,i)=>barisTruk(t,i,mx)).join('')}</div>`}
/* ---------- Truk tersurvei → pola (layar sendiri, infografis) → pool; Survei → komoditas (layar sendiri) → komoditas → pool ---------- */
const POLA_DEF={P:'Bolak-balik pelabuhan, depo kontainer, dan gudang di sekitarnya.',Q:'Rute tetap dari satu pangkalan; pulang ke pool tiap malam.',R:'Banyak tujuan antarkota; sering bermalam di luar pool.'},POLA_W={P:'#2f6fb0',Q:'#0e6f73',R:'#d98e04'};
const polaS=()=>{try{return ada('svPola')?window.svPola():[]}catch(e){console.error(e);return []}};
const jamM=m=>{if(m==null)return '–';const r=Math.round(m);return String(Math.floor(r/60)%24).padStart(2,'0')+'.'+String(r%60).padStart(2,'0')};
const komN=i=>{let K=[];try{K=ada('svSkema')?window.svSkema().KOM||[]:[]}catch(e){}return K[+i-1]||'Belum diketahui'};
const komIc=i=>+i>=1&&+i<=8?KMI[+i-1]:'kom';
/* batang sebaran jarak harian: tinggi = porsi hari jalan */
const histo=(B,c)=>{const n=B.reduce((s,x)=>s+x[1],0)||1,mx=Math.max(1,...B.map(x=>x[1]));return `<span class="ig-h" style="--c:${c}">${B.map(([l,v])=>`<span class="ig-hb"><span class="ig-hv">${nf(100*v/n)}%</span><span class="ig-hk"><span style="height:${Math.max(v?4:0,100*v/mx).toFixed(1)}%"></span></span><span class="ig-hl">${l}</span></span>`).join('')}</span>`};
function trukPola(){const L=lap();if(!L)return memuat();const PO=polaS(),N=PO.reduce((s,p)=>s+p.truk,0);
 const bagi=PO.filter(p=>p.truk).map(p=>`<span style="flex:${p.truk};--c:${POLA_W[p.k]}" title="${esc(p.nama)}: ${nf(p.truk)} truk"><b>${nf(100*p.truk/(N||1))}%</b></span>`).join('');
 const kartu=p=>`<a class="ig-pk${p.hari?'':' kosong'}" href="#pola/${p.k}" style="--c:${POLA_W[p.k]}"><span class="ig-pki">${ic(p.k)}</span><span class="ig-pkx"><b>${esc(p.nama)}</b><small>${esc(POLA_DEF[p.k])}</small></span><span class="ig-pkn"><strong>${nf(p.truk)}</strong>truk</span>
  ${p.hari?`<span class="ig-pkm"><span><b>${nf(p.km.med)} km</b>median per hari</span><span><b>${nf(p.trip)}</b>perjalanan per hari</span><span><b>${nf(100*(p.diPool||0))}%</b>malam di pool</span></span>${histo(p.bins,POLA_W[p.k])}`:`<span class="ig-pkm"><span>Belum ada truk tersurvei dengan pola ini</span></span>`}<span class="ly-go" aria-hidden="true">›</span></a>`;
 return `<h1 class="ly-h">Truk tersurvei</h1><p class="ly-sub">${nf(L.cap.truk)} dari ${nf(L.target.truk)} truk. Pilih pola untuk melihat statistiknya dan pool yang menjalankannya.</p>
 <section class="ly-card"><h2>Bagaimana truk beroperasi, menurut pola</h2><p class="ly-sub">${nf(N)} truk punya diary${L.cap.truk>N?`; ${nf(L.cap.truk-N)} truk belum`:''}. Pola ditetapkan per truk, jadi satu pool bisa punya lebih dari satu pola.</p>
 ${N?`<div class="ig-bagi" aria-hidden="true">${bagi}</div>`:''}<div class="ig-pks">${PO.map(kartu).join('')}</div></section>`}
/* pool tersurvei berpola k, dikelompokkan per provinsi (F1): pola → pilih provinsi → pool */
const provS=n=>String(n||'Belum diisi').toLowerCase().replace(/[^a-z]+/g,'-'),provN=s=>{const a=(lap()||{P:[]}).P.find(x=>provS(x.prov)===s);return a&&a.prov||'Provinsi belum diisi'};
function polaProv(p){const o={},P=(lap()||{P:[]}).P;Object.entries(p.pool).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id',{numeric:true})).forEach(([id,n])=>{const s=provS((P.find(x=>x.pool===id)||{}).prov),v=o[s]=o[s]||{s,nama:provN(s),truk:0,pool:[]};v.truk+=n;v.pool.push([id,n])});return Object.values(o).sort((a,b)=>b.pool.length-a.pool.length||b.truk-a.truk)}
const pintuProv=(k,v)=>`<a class="ly-door ly-dprov" href="#pola/${k}/${v.s}"><span class="ly-di">${ic('pin')}</span><span class="ly-dt"><b data-lok>${esc(v.nama)}</b><small>${nf(v.truk)} truk berpola ${esc(POLA4N(k).toLowerCase())}</small></span><span class="ly-npl"><strong>${nf(v.pool.length)}</strong> pool</span><span class="ly-go" aria-hidden="true">›</span></a>`;
function polaProvinsi(k,s){if(!lap())return memuat();const p=polaS().find(x=>x.k===k),V=p?polaProv(p):[],v=V.find(x=>x.s===s);
 if(!v)return `<h1 class="ly-h">${esc(POLA4N(k))}</h1><p class="ly-note">Belum ada pool tersurvei berpola ini di provinsi tersebut.</p><div class="ly-doors">${V.map(x=>pintuProv(k,x)).join('')}</div>`;
 const T=truk(),tot=id=>T.filter(t=>t.pool===id).length,lain=V.filter(x=>x!==v);
 return `<h1 class="ly-h">Pool di <span data-lok>${esc(v.nama)}</span></h1><p class="ly-sub">${nf(v.pool.length)} pool · ${nf(v.truk)} truk berpola ${esc(p.nama.toLowerCase())}. Pilih pool untuk melihat rinciannya.</p>
 <section class="ly-card"><h2>Pool tersurvei dengan pola ini</h2><div class="ly-doors">${v.pool.map(([id,n])=>pintu('pool/'+id,namaPool(id),`${nf(n)} dari ${nf(tot(id))} truk pool ini berpola ${p.nama.toLowerCase()} · kode ${id}`,poolSt(id),'pool')).join('')}</div></section>
 ${lain.length?`<section class="ly-card"><h2>Provinsi lain</h2><div class="ly-doors">${lain.map(x=>pintuProv(k,x)).join('')}</div></section>`:''}`}
function polaLayar(k){const L=lap();if(!L)return memuat();const p=polaS().find(x=>x.k===k);if(!p)return `<p class="ly-note">Pola tidak dikenal.</p>`;
 const c=POLA_W[k],hd=`<h1 class="ly-h ig-ph" style="--c:${c}">${ic(k)}${esc(p.nama)}</h1><p class="ly-sub">${esc(POLA_DEF[k])} ${p.hari?`${nf(p.truk)} truk · ${nf(p.hari)} hari tercatat.`:''}</p>`;
 if(!p.hari)return hd+`<section class="ly-card"><p class="ly-note">Pola ini belum ada pada truk tersurvei. Pola ditetapkan dari diary truk, jadi akan muncul begitu truk dengan pola ini disurvei.</p></section>`;
 const PV=polaProv(p),nPl=PV.reduce((s,v)=>s+v.pool.length,0);
 const tile=(cls,ikon,l,v,isi,cara)=>`<details class="ig-t ${cls}" style="--c:${c}"><summary><span class="ig-tl">${ic(ikon)}${esc(l)}</span>${v?`<b class="ig-tv">${v}</b>`:''}${isi}</summary><p>${cara}</p></details>`;
 const kerja=p.kerja||0,jalan=Math.min(p.jalan||0,kerja),st=p.st,tp=p.tp;
 const hari24=st!=null&&tp!=null&&tp>st?`<span class="ig-24"><span class="ig-24k" style="left:${(100*st/1440).toFixed(2)}%;width:${(100*(tp-st)/1440).toFixed(2)}%"></span>${[0,6,12,18,24].map(h=>`<span class="ig-24t" style="left:${h/24*100}%">${String(h).padStart(2,'0')}</span>`).join('')}</span>
  <span class="ig-24x"><span>Berangkat <b>${jamM(st)}</b></span><span>Tiba <b>${jamM(tp)}</b></span></span>`:'';
 const tumpuk=`<span class="ig-st"><span class="j" style="flex:${jalan}"></span><span class="s" style="flex:${Math.max(0,kerja-jalan)}"></span><span class="p" style="flex:${Math.max(0,24-kerja)}"></span></span>
  <span class="ig-lg"><span class="j">Mengemudi ${nf(jalan,1)} jam</span><span class="s">Berhenti di rute ${nf(Math.max(0,kerja-jalan),1)} jam</span><span class="p">Di luar jam kerja ${nf(Math.max(0,24-kerja),1)} jam</span></span>`;
 const hj=p.hariJalan||0,minggu=`<span class="ig-wk">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map((h,i)=>`<span><span class="ig-wd" style="--f:${Math.max(0,Math.min(1,hj-i))*100}%"></span>${h}</span>`).join('')}</span>`;
 const nt=Math.round(p.trip||0),rute=`<span class="ig-rt">${Array.from({length:Math.min(nt,10)},(_,i)=>`<span class="ig-rn">${i+1}</span>`).join('<span class="ig-rl"></span>')}</span>`;
 const dp=p.diPool||0,cincin=`<span class="ig-ring" style="--p:${(100*dp).toFixed(1)}%"><span>${nf(100*dp)}%</span></span>`;
 const tol=p.tol?`<span class="ig-bar"><span style="width:${(100*p.tol.p).toFixed(1)}%"></span></span><span class="ig-cap">${nf(p.tol.n)} perjalanan berisi isian tol${p.tol.pk!=null?` · ${nf(100*p.tol.pk)}% jarak lewat tol`:''}</span>`:'';
 const kom=Object.entries(p.kom).sort((a,b)=>b[1]-a[1]),km=kom.reduce((s,x)=>s+x[1],0)||1;
 return hd+`<section class="ly-card"><h2>Statistik pola ini</h2><p class="ly-sub">Ketuk kotak untuk melihat cara hitungnya.</p><div class="ig-g">
 ${tile('lebar','ukur','Jarak per hari',`${nf(p.km.med)} km <small>median</small>`,`<span class="ig-cap">rata-rata ${nf(p.km.avg)} km · 9 dari 10 hari ≤ ${nf(p.km.p90)} km · terjauh ${nf(p.km.max)} km</span>${histo(p.bins,c)}<span class="ig-cap">Porsi hari jalan per kelompok jarak (km)</span>`,`Jarak tiap hari jalan dihitung dari odometer awal dan akhir di diary, dari ${nf(p.nJ)} hari jalan. Median: separuh hari lebih pendek, separuh lebih jauh. Simpangan baku ${nf(p.km.sd)} km menunjukkan seberapa jauh jarak harian menyebar dari rata-ratanya.`)}
 ${tile('lebar','kalender','Satu hari kerja',`${nf(kerja,1)} jam <small>kerja</small>`,`${hari24}${tumpuk}`,'Jam berangkat dan tiba adalah median dari semua hari jalan. Jam kerja: dari berangkat sampai tiba di tempat parkir. Mengemudi: jumlah lama perjalanan di antara singgah. Berhenti di rute: muat, bongkar, isi BBM, istirahat, dan antre.')}
 ${tile('','jalan','Perjalanan per hari',nf(p.trip),rute,'Satu perjalanan adalah satu ruas dari berangkat sampai singgah berikutnya. Angka ini median per hari jalan.')}
 ${tile('','kalender','Hari jalan per minggu',`${nf(hj,1)} <small>dari 7 hari</small>`,minggu,'Porsi hari berstatus jalan dari semua hari yang tercatat, dikalikan 7.')}
 ${tile('','malam','Malam di pool',`${nf(p.parkir,1)} jam <small>parkir</small>`,`${cincin}<span class="ig-cap">malam truk parkir di pool</span>`,'Persentase malam yang tercatat parkir di pool dari semua malam dengan isian tempat parkir. Lama parkir: median dari tiba di pool sampai berangkat lagi esok paginya.')}
 ${p.tol?tile('','tol','Lewat tol',`${nf(100*p.tol.p)}% <small>perjalanan</small>`,tol,'Porsi perjalanan yang diisi "lewat tol: ya" dari perjalanan yang isian tolnya terisi.'):''}
 </div></section>
 <section class="ly-card"><h2>Muatan truk pola ini</h2><div class="ig-km">${kom.map(([i,n])=>`<a href="#komoditas/${esc(i)}" class="ig-kmr"><span class="ly-kmi">${ic(komIc(i))}</span><span class="ig-kmx"><b>${esc(komN(i))}</b><span class="ig-bar"><span style="width:${(100*n/km).toFixed(1)}%;background:${c}"></span></span></span><span class="ig-kmn">${nf(n)} truk</span><span class="ly-go" aria-hidden="true">›</span></a>`).join('')}</div></section>
 <section class="ly-card"><h2>Pool tersurvei dengan pola ini</h2><p class="ly-sub">${nf(nPl)} pool di ${nf(PV.length)} provinsi. Pilih provinsi untuk melihat pool-nya.</p><div class="ly-doors">${PV.map(v=>pintuProv(k,v)).join('')}</div></section>`}
/* komoditas: 8 kelompok sasaran RFP + yang di luarnya; tiap kelompok bisa dibuka */
function komData(){const T=truk(),o={};T.forEach(t=>{const i=String((t.x||{}).komoditas||'');if(!i)return;(o[i]=o[i]||[]).push(t)});return o}
function komLayar(){const L=lap();if(!L)return memuat();const O=komData(),K=L.cap.kom,nk=K.filter(k=>k[1]>0).length,luar=Object.keys(O).filter(i=>+i>8);
 const kotak=(i,n,c)=>`<a class="ly-kmt ig-kt${c?' ok':''}" href="#komoditas/${i}" style="--i:${i}"><span class="ly-kmi">${ic(komIc(i))}</span><b>${esc(n).replace(/\//g,'/<wbr>')}</b><span class="ly-kms">${c?nf(c)+' truk':L.cap.komGab.includes(n)?'di lain-lain':'belum'}</span><span class="ly-go" aria-hidden="true">›</span></a>`;
 return `<h1 class="ly-h">Kelompok komoditas</h1><p class="ly-sub">${nf(nk)} dari ${nf(L.target.kom)} kelompok sasaran sudah terwakili. Komoditas dicatat per truk, jadi satu pool bisa mengangkut beberapa komoditas.</p>
 <section class="ly-card"><div class="ig-kmbar">${K.map(([n,c],i)=>`<span class="${c?'ok':''}" title="${esc(n)}"></span>`).join('')}</div><p class="ly-sub"><span class="ly-dotk ok"></span>${nf(nk)} sudah${(g=>[g?` · <span class="ly-dotk"></span>${nf(g)} di lain-lain`:'',L.target.kom-nk-g?` · <span class="ly-dotk"></span>${nf(L.target.kom-nk-g)} belum`:''].join(''))(L.cap.komGab.length)}. Ketuk komoditas untuk rinciannya.</p>
 <div class="ly-kmg">${K.map(([n,c],i)=>kotak(i+1,n,c)).join('')}</div>
 ${luar.length?`<h2 class="ig-h2">Di luar 8 kelompok sasaran</h2><div class="ly-kmg">${luar.map(i=>kotak(i,komN(i),O[i].length)).join('')}</div>`:''}</section>`}
function komDetail(i){const L=lap();if(!L)return memuat();const T=komData()[i]||[],n=komN(i),hd=`<h1 class="ly-h ig-ph">${ic(komIc(i))}${esc(n)}</h1>`;
 if(!T.length){const P=(()=>{try{return typeof POOLS!=='undefined'?POOLS:[]}catch(e){return []}})(),kw=String(n).split(/[ /&]/)[0].toLowerCase(),R=P.filter(x=>String(x[3]).toLowerCase().includes(kw));
  return hd+`<p class="ly-sub">Belum ada truk tersurvei yang mengangkut komoditas ini.</p><section class="ly-card"><h2>Yang perlu dilakukan</h2><p>Perlu pool yang melayani komoditas ini.${R.length?` Pool rencana yang menyasarnya: ${R.map(x=>`${esc(x[0])} ${esc(x[1])} (${esc(x[2])})`).join('; ')}.`:''}</p><div class="ly-doors">${pintu('peta','Cari kandidat di peta','Depo terpetakan, bisa disaring per wilayah dan dicek di citra satelit',null,'peta')}</div></section>`}
 const by=(f)=>{const o={};T.forEach(t=>{const k=f(t);if(k)o[k]=(o[k]||0)+1});return Object.entries(o).sort((a,b)=>b[1]-a[1])},PL=by(t=>t.pool),PO=by(t=>(t.polas||[])[0]),TJ=by(t=>(t.x||{}).rute_tujuan),N=T.length;
 const km=T.flatMap(t=>(t.dy||[]).filter(d=>d.status==='J'&&d.km>0).map(d=>d.km)).sort((a,b)=>a-b),md=km.length?km[Math.floor(km.length/2)]:null;
 return hd+`<p class="ly-sub">${nf(N)} truk dari ${nf(PL.length)} pool${+i>8?'. Kelompok ini di luar 8 kelompok sasaran RFP.':'.'}</p>
 <section class="ly-card"><div class="ly-nums">${angka('truk',nf(N),'truk tersurvei','dari '+nf(PL.length)+' pool','Jumlah truk yang di formulir F2 dicatat mengangkut komoditas ini sebagai muatan utamanya.')}${angka('ukur',md==null?'–':nf(md)+' km','jarak harian median',nf(km.length)+' hari jalan','Median jarak harian semua hari jalan truk-truk ini, dari odometer di diary.')}</div>
 <h2 class="ig-h2">Pola operasi</h2><div class="ig-bagi">${PO.map(([k,v])=>`<span style="flex:${v};--c:${POLA_W[k]||'#9aa7b1'}" title="${esc(POLA4N(k))}"><b>${nf(v)}</b></span>`).join('')}</div><div class="ig-lg2">${PO.map(([k,v])=>`<a href="#pola/${k}" style="--c:${POLA_W[k]||'#9aa7b1'}">${ic(k)}${esc(POLA4N(k))} · ${nf(v)} truk</a>`).join('')}</div>
 ${TJ.length?`<h2 class="ig-h2">Tujuan rute utama</h2><div class="ig-tj">${TJ.map(([k,v])=>`<span><b>${esc(k)}</b> ${nf(v)} truk</span>`).join('')}</div>`:''}</section>
 <section class="ly-card"><h2>Pool tersurvei yang mengangkutnya</h2><div class="ly-doors">${PL.map(([id,v])=>pintu('pool/'+id,namaPool(id),`${nf(v)} dari ${nf(truk().filter(t=>t.pool===id).length)} truk pool ini · kode ${id}`,poolSt(id),'pool')).join('')}</div></section>`}
const POLA4N=k=>({P:'Pelabuhan',Q:'Quasi-shuttle',R:'Regional multi-tujuan'})[k]||'Lainnya';
let FLT='';
const BBM={S:'Solar/biosolar',D:'Dex',C:'CNG/LNG',L:'Listrik'},JENIS={R:'Rigid',T:'Tractor-trailer'},KELAS={H:'HDV',M:'MDV'},PARKIR={A:'Pool',B:'Lokasi pelanggan/tujuan',C:'Rest area/SPBU',D:'Rumah sopir',E:'Lainnya'};
function detailTruk(id){const t=truk().find(x=>x.id===id);if(!t)return `<h1 class="ly-h">${esc(id)}</h1>${lap()?'<p class="ly-note">Truk tidak ditemukan.</p>':memuat()}`;
 const s=trukSt(t),k=s?s[0]:'a',ak=t.ak,K=klsAktif(t.pool),T0=trukKls(t.pool),kf=!!K.v&&T0.some(y=>y.id===t.id),T=kf?T0:urutTruk(t.pool),i=T.findIndex(y=>y.id===t.id),sb=T[i-1],sd=T[i+1],nm=namaPool(t.pool),{as,rng}=jangkau(klsT(t));
 const lk=y=>'#truk/'+encodeURIComponent(y.id),no=(String(t.id).match(/(\d+)\D*$/)||[])[1]||String(t.id).slice(-3),nP=t.dy.filter(d=>d.parkir==='A').length,nM=t.dy.filter(d=>d.parkir).length;
 /* ① profil truk: isian formulir F2 sebagai poin formal bernomor */
 const P1=`<div class="ds-hero"><span class="ds-av st-${k}" aria-hidden="true">${esc(no)}</span><div class="ds-ht"><h1 class="ly-h">${esc(t.id)}</h1><p class="ly-sub">${esc(nm)}</p></div></div>
 <nav class="ds-nav" aria-label="Truk lain di pool ini"><a href="#pool/${encodeURIComponent(t.pool)}">${kf?`Truk ${esc(klsNama(K.d,K.v))} ${esc(nm)}`:`Semua truk ${esc(nm)}`}</a>${sb?`<a href="${lk(sb)}" title="Truk sebelumnya">‹ ${esc(sb.id)}</a>`:''}${sd?`<a href="${lk(sd)}" title="Truk berikutnya">${esc(sd.id)} ›</a>`:''}<span>${nf(i+1)} dari ${nf(T.length)}${kf?` truk ${esc(klsNama(K.d,K.v))}`:''}, urut hari terjauh</span></nav>
 <p class="ds-ket">Isian formulir truk (F2). Ketuk tiap poin untuk penjelasannya.</p>${profilTruk(t,nm)}`;
 /* ② insight truk: kesimpulan beserta alasannya, arti status, angka kunci, dan yang terlihat dari diary */
 const P2=`${s?kesimpulanTruk(t,s,k):''}
 <section class="ly-card"><h2>Arti status truk</h2>${artiStatus(null,k)}</section>
 <section class="ly-card"><h2>Angka kunci</h2><p class="ly-sub">Ketuk poin untuk melihat cara hitungnya.</p>${daftarPoin([['',[['jalan','Jarak median per hari',nf(t.kmMed)+' km','Separuh hari jalan truk ini menempuh jarak di bawah angka ini.'],
  ['bendera','Hari terjauh',nf(t.kmMax)+' km','Jarak hari terpanjang dalam tujuh hari catatan perjalanan.'],
  ['baterai','Energi hari terjauh',ak?nf(ak.kwh)+' kWh':'–',`Jarak hari terjauh dikali konsumsi acuan truk listrik ${nf(as.kwh,1)} kWh per km.`],
  ['colokan','Pengisi daya cukup',ak?nf(ak.cls)+' kW':'–','Kelas pengisi daya terkecil yang mengisi kembali energi hari terjauh selama jendela mengecas malam.']]]])}</section>
 <section class="ly-card"><h2>Yang terlihat dari diary</h2>${insightTruk(t)}</section>${catatanTruk(t)}`;
 const [ketD,isiD]=diary(t);
 return `<div class="ds ds-truk">${panel(1,'Profil truk','formulir truk (F2)',P1)}${panel(2,'Insight','gulir untuk melihat semua',P2)}${panel(3,'Diary 7 hari',ketD,isiD)}</div>`}
/* kesimpulan detail truk: arti status untuk truk listrik, gauge baterai hari terjauh, 7 hari terhadap batas aman, malam di pool, dan syarat bila dijadikan truk listrik */
const TV_JUDUL={ok:'Bisa menjadi truk listrik tanpa syarat tambahan',mepet:'Bisa menjadi truk listrik, dengan syarat',warn:'Bisa menjadi truk listrik, dengan syarat',bad:'Belum bisa menjadi truk listrik bila hanya dicas di pool'};
const TV_ARTI={ok:b=>`Baterai ${b} kWh cukup untuk hari terjauhnya dengan cadangan lebih dari 20%, dan truk selalu pulang ke pool sehingga baterai bisa diisi penuh setiap malam.`,
 mepet:b=>`Baterai ${b} kWh masih cukup untuk hari terjauhnya, tetapi cadangannya kurang dari 20% (batas aman). Pada hari seperti itu truk berisiko kehabisan baterai sebelum pulang, misalnya bila jalan menanjak, macet, muatan penuh, AC menyala, atau baterai sudah menua. Perlu salah satu syarat di bawah.`,
 warn:b=>`Jarak hariannya muat di baterai ${b} kWh, tetapi truk tidak selalu bermalam di pool. Pada malam di luar pool baterai tidak terisi, sehingga hari berikutnya dimulai dengan sisa baterai kemarin. Perlu salah satu syarat di bawah.`,
 bad:b=>`Hari terjauhnya butuh energi lebih besar dari isi penuh baterai ${b} kWh. Truk ini baru bisa memakai listrik bila baterainya lebih besar, bila ia mengecas di jalan, atau bila rute terjauhnya dialihkan.`};
function kesimpulanTruk(t,s,k){const {as,rng}=jangkau(klsT(t)),ak=t.ak||{},bat=as.bat,kwhKm=as.kwh,aman=.8*rng,f=ak.fit||'ok',J=t.dy.filter(d=>d.status==='J'&&d.km>0);
 const kx=t.kmMax||0,ex=kx*kwhKm,pc=100*ex/bat,md=t.kmMed||0,pm=100*md*kwhKm/bat,lewatA=J.filter(d=>d.km>aman).length,lewatP=J.filter(d=>d.km>rng).length;
 const PK=t.dy.filter(d=>d.parkir),nP=PK.filter(d=>d.parkir==='A').length,luar={};PK.filter(d=>d.parkir!=='A').forEach(d=>{const l=PARKIR[d.parkir]||'lainnya';luar[l]=(luar[l]||0)+1});
 /* jarak terpanjang tanpa singgah mengecas di pool: hari-hari berturut yang malamnya di luar pool dijumlah sampai malam di pool */
 let run=0,runMx=0,runN=0,n=0;t.dy.forEach(d=>{run+=d.status==='J'?(d.km||0):0;n++;if(run>runMx){runMx=run;runN=n}if(!d.parkir||d.parkir==='A'){run=0;n=0}});
 const dJ=J.find(d=>d.km===kx),tuj=dJ?[...new Set(((dJ.x||{}).trips||[]).filter(r=>String(r.keg)==='2'&&r.ke).map(r=>String(r.ke)))]:[];
 const bulat50=v=>Math.ceil(v/50)*50,menit=kwh=>Math.max(5,Math.ceil(kwh/(120*.9)*60/5)*5);
 const gw=Math.min(pc,100),lbl=pc>100?`melebihi isi penuh (${nf(pc)}%)`:`${nf(pc)}% baterai`;
 const gauge=`<div class="tv-g" aria-hidden="true"><div class="tv-gt"><span style="left:80%">batas aman 80% · ${nf(aman)} km</span></div><div class="tv-gb"><span class="tv-gf" style="width:${gw.toFixed(1)}%;background:${pc>100?'#c0392b':pc>80?'#d98e04':'#2e8b57'}"></span>${md?`<span class="tv-gm" style="left:${Math.min(pm,100).toFixed(1)}%" title="hari biasa (median)"></span>`:''}<span class="tv-g80"></span></div>
  <div class="tv-gl"><span style="left:0">0 km</span><span style="left:100%">penuh ${nf(bat)} kWh · ${nf(rng)} km</span></div></div>
  <p class="tv-gk"><b>Hari terjauh ${nf(kx)} km ≈ ${nf(ex)} kWh = ${lbl}</b>${md?` · hari biasa (median) ${nf(md)} km = ${nf(pm)}%`:''}</p>`;
 const mx=Math.max(rng*1.25,...t.dy.map(d=>(d.km||0)*1.08)),hari=`<div class="tv-7" aria-hidden="true" style="--a:${(100*aman/mx).toFixed(1)}%;--r:${(100*rng/mx).toFixed(1)}%">${t.dy.map((d,i)=>{const j=d.status==='J'&&d.km>0,c=!j?'t':d.km>rng?'m':d.km>aman?'k':'h';
  return `<span class="tv-d"><span class="tv-db"><span class="tv-la"></span><span class="tv-lr"></span><span class="tv-dv ${c}" style="height:${j?Math.max(4,100*d.km/mx).toFixed(1):3}%"></span></span><b>${j?nf(d.km):'–'}</b><small>H${i+1}</small><em class="${!mlm(d)?'x':mlm(d)==='A'?'p':'l'}">${!mlm(d)?'?':mlm(d)==='A'?'pool':'luar'}</em></span>`}).join('')}</div>
  <p class="tv-lg"><span class="ga">garis putus: batas aman ${nf(aman)} km</span><span class="gr">garis merah: isi penuh ${nf(rng)} km</span><span class="h">≤ ${nf(aman)} km aman</span><span class="k">${nf(aman)}–${nf(rng)} km mepet</span><span class="m">&gt; ${nf(rng)} km melebihi baterai</span><span class="p">malam di pool</span><span class="l">malam di luar pool</span></p>`;
 const al=[];
 al.push(`<b>Hari terjauh ${nf(kx)} km</b>${tuj.length?` (bongkar di ${esc(tuj.slice(0,2).join(', '))})`:''} butuh ± ${nf(ex)} kWh, yaitu ${nf(pc)}% dari baterai ${nf(bat)} kWh. ${pc>100?`Kurang ± ${nf(ex-bat)} kWh dari isi penuh.`:`Sisa cadangan ${nf(100-pc)}% (± ${nf(rng-kx)} km).`} Batas aman memakai paling banyak 80% baterai, menyisakan 20% untuk tanjakan, macet, muatan penuh, AC, dan baterai yang menua.`);
 al.push(J.length?`<b>${nf(lewatA)} dari ${nf(J.length)} hari jalan</b> melewati batas aman ${nf(aman)} km${lewatP?`, ${nf(lewatP)} di antaranya melebihi isi penuh baterai (${nf(rng)} km)`:''}.${lewatA&&lewatA<J.length?` Hari lainnya aman.`:''}`:'');
 al.push(PK.length?(nP===PK.length?`<b>Bermalam di pool ${nf(nP)} dari ${nf(PK.length)} malam</b> tercatat, jadi baterai bisa diisi penuh di pool setiap malam.`:`<b>Bermalam di pool ${nf(nP)} dari ${nf(PK.length)} malam</b>; ${Object.entries(luar).map(([l,v])=>`${nf(v)} malam di ${l[0].toLowerCase()+l.slice(1)}`).join(', ')}. Tanpa mengecas di sana, jarak terpanjang sebelum kembali ke pool ${nf(runMx)} km${runN>1?` (${nf(runN)} hari berturut-turut)`:''} = ${nf(100*runMx*kwhKm/bat)}% baterai.`):'Tempat bermalam belum dicatat di diary.');
 const ec=ak.kwh!=null?`Di pool: pengisi daya <b>${nf(ak.cls)} kW</b> cukup untuk mengisi ulang ± ${nf(ak.kwh)} kWh dalam jendela mengecas malam.`:'';
 const op=[];
 if(f==='ok')op.push(['✓','Cukup dicas di pool setiap malam',`${ec} Tidak perlu mengecas di jalan.`]);
 const kc=ak.kec||300;if(f==='ok'&&bat>kc&&ex<=.8*kc)op.push(['↓','Baterai lebih kecil pun cukup',`Hari terjauh ${nf(kx)} km hanya butuh ± ${nf(ex)} kWh, jadi baterai ${nf(kc)} kWh pun masih menyisakan cadangan 20%. Truk dengan baterai lebih kecil biasanya lebih murah dan lebih ringan.`]);
 if(f==='mepet'||f==='bad'){const bt=bulat50(ex/.8),tambah=Math.max(0,ex-.8*bat);
  op.push(['A','Baterai lebih besar',`Baterai sekitar <b>${nf(bt)} kWh</b> membuat hari terjauh ${nf(kx)} km memakai paling banyak 80%.`]);
  op.push(['B',`Tetap ${nf(bat)} kWh, tambah isi di tujuan atau di rute`,`Pada hari jauh, isi tambahan ± <b>${nf(tambah)} kWh</b>, sekitar ${nf(menit(tambah))} menit di pengisi cepat 120 kW (misalnya selama bongkar muat).`]);
  op.push(['C','Atur penugasan',`Pakai truk listrik ini untuk rute sampai ${nf(aman)} km sehari; rute hari terjauh dilayani truk lain.`])}
 if(f==='warn'){const bt=bulat50(runMx*kwhKm/.8),cukup=runMx*kwhKm<=.8*bat;
  op.push(['A','Isi baterai di tempat bermalam',`Sediakan pengisian di ${Object.keys(luar).map(l=>l[0].toLowerCase()+l.slice(1)).join(' / ')||'tempat bermalam'}; pengisi daya ${nf(ak.cls||22)} kW semalam sudah cukup.`]);
  op.push(['B',cukup?'Tanpa mengecas di luar pool':'Baterai lebih besar',cukup?`Jarak terpanjang sebelum kembali ke pool (${nf(runMx)} km) masih di bawah 80% baterai ${nf(bat)} kWh, jadi truk tetap bisa jalan dengan syarat berangkat dari pool dengan baterai penuh.`:`Agar tidak perlu mengecas di luar pool, baterai sekitar <b>${nf(bt)} kWh</b> menutup ${nf(runMx)} km sebelum kembali ke pool.`]);
  op.push(['C','Atur jadwal',`Usahakan truk pulang ke pool tiap malam, atau gilir dengan truk lain pada rute yang bermalam.`])}
 if(f!=='ok'&&ec)op.push(['⚡','Pengisian di pool tetap dibutuhkan',ec]);
 return `<div class="ly-verdict st-${k} tv"><small class="ds-vk">Kesimpulan</small><b>Status: ${s[1]}</b><strong class="tv-j">${TV_JUDUL[f]||''}</strong>
 <p>Artinya: ${(TV_ARTI[f]||(()=>esc(s[2])))(nf(bat))}</p>
 <h3 class="tv-h">Pemakaian baterai di hari terjauh</h3>${gauge}
 <h3 class="tv-h">7 hari catatan: jarak dan tempat bermalam</h3>${hari}
 <h3 class="tv-h">Kenapa statusnya ${s[1].toLowerCase()}</h3><ol class="ds-al">${al.filter(Boolean).map(x=>`<li>${x}</li>`).join('')}</ol>
 <h3 class="tv-h">${f==='ok'?'Bila dijadikan truk listrik':'Bila mau dijadikan truk listrik, pilih salah satu'}</h3><ol class="tv-op">${op.map(([h,j,x])=>`<li><span class="tv-ob">${h}</span><span><b>${j}</b><span>${x}</span></span></li>`).join('')}</ol>
 <p class="tv-cat">Hitungan memakai konsumsi acuan ${nf(kwhKm,1)} kWh per km dan baterai ${nf(bat)} kWh (± ${nf(rng)} km sekali isi penuh).</p></div>`}
function insightTruk(t){const {as,rng}=jangkau(klsT(t)),J=t.dy.filter(d=>d.status==='J'),a=(lap()||{P:[]}).P.find(p=>p.pool===t.pool),lewat=J.filter(d=>(d.km||0)>rng).length,A=[];
 const tr=t.dy.flatMap(d=>d.trips),kmM=tr.filter(r=>r.muat&&r.km>0),kos=kmM.filter(r=>r.muat==='K').reduce((s,r)=>s+r.km,0),tot=kmM.reduce((s,r)=>s+r.km,0);
 A.push(lewat?`<b>${nf(lewat)} hari</b> melebihi jangkauan satu kali isi baterai; hari itu truk perlu mengecas di jalan.`:'Tidak ada hari yang melebihi jangkauan satu kali isi baterai.');
 if(a&&a.kmMed!=null&&t.kmMed!=null)A.push(`Jarak median ${nf(t.kmMed)} km, ${t.kmMed>a.kmMed?'di atas':t.kmMed<a.kmMed?'di bawah':'sama dengan'} median truk sepool (${nf(a.kmMed)} km).`);
 if(tot)A.push(`${nf(100*kos/tot)}% jarak ditempuh tanpa muatan.`);
 const nP=t.dy.filter(d=>d.parkir==='A').length,nM=t.dy.filter(d=>d.parkir).length;if(nM)A.push(nP===nM?'Selalu bermalam di pool, jadi bisa dicas di pool setiap malam.':`Bermalam di pool ${nf(nP)} dari ${nf(nM)} malam; malam lainnya perlu pengisian di luar pool.`);
 return `<ol class="ly-ins ds-ol">${A.map(x=>`<li>${x}</li>`).join('')}</ol>`}
/* isian formulir apa adanya, memakai label dan pilihan dari skema formulir (F2, F3) */
const SKM=()=>{try{return ada('svSkema')?window.svSkema():null}catch(e){return null}};
const nilaiF=(fd,v)=>{if(v==null||v===''||(Array.isArray(v)&&!v.length))return '';if(fd.o){const lab=w=>{const o=fd.o.find(o=>String(o[0])===String(w));return o?String(o[1]).replace(/^\S+ · /,''):String(w)};return Array.isArray(v)?v.map(lab).join(', '):lab(v)}
 if(fd.t==='num')return isNaN(+v)||fd.k==='tahun'?String(v):nf(+v,(+v)%1?(fd.k==='jbb'?2:1):0);if(fd.t==='date')return tglP(v)||String(v);return String(v)};
const F2X=[['kap','Kapasitas muatan'],['jbb','JBB (ton)','num'],['sumbu','Sumbu'],['rute_asal','Asal rute utama'],['rute_tujuan','Tujuan rute utama'],['gps','GPS terpasang','sel',[['Y','Ya'],['T','Tidak'],[true,'Ya'],[false,'Tidak']]],
 /* kode pola di rekap yang diubah setelah diuji terhadap diary (tools/impor_rekap.py: tetapkan_pola) */
 ['pola_asal','Dasar penetapan pola','sel',[['R','Di rekap berkode regional. Diary: pulang ke pool tiap malam dan satu tujuan bongkar tetap, jadi quasi-shuttle.']]]];
/* simbol dan penjelasan tiap isian formulir truk (F2) */
const F2I={kelas:['truk','HDV: truk besar dengan JBB lebih dari 12 ton. MDV: truk sedang, JBB 3,5–12 ton.'],status:['bendera','Utama: dipakai setiap hari. Cadangan: dipakai bila truk utama tidak jalan.'],jenis:['truk','Rigid: kepala dan bak menyatu. Tractor-trailer: kepala menarik trailer terpisah.'],
 bodi:['kg5','Bentuk bak atau wadah muatan.'],merek:['laporan','Merek dan tipe sesuai STNK atau plat tipe.'],tahun:['kalender','Tahun pembuatan truk.'],bbm:['kg3','Bahan bakar yang dipakai sekarang.'],kml:['kg3','Konsumsi bahan bakar dalam km per liter.'],km_hari:['ukur','Rata-rata jarak tempuh per hari menurut wawancara. Jarak sebenarnya ada di catatan perjalanan.'],hari_minggu:['kalender','Berapa hari dalam seminggu truk biasanya beroperasi, menurut wawancara.'],
 pola:['jalan','Pelabuhan: bolak-balik pelabuhan. Quasi-shuttle: rute tetap dan pulang ke pool tiap hari. Regional: antarkota, sering bermalam di luar pool.'],komoditas:['kom','Jenis barang yang paling sering diangkut.'],
 parkir:['malam','Tempat truk biasa parkir malam. Parkir di pool berarti truk bisa dicas di pool pada malam hari.'],kap:['ukur','Kapasitas muatan truk.'],jbb:['ukur','Jumlah berat yang diperbolehkan: berat truk ditambah muatan maksimum.'],
 sumbu:['truk','Konfigurasi sumbu roda.'],rute_asal:['pin','Titik berangkat rute utama.'],rute_tujuan:['pin','Titik tujuan rute utama.'],gps:['pin','Apakah truk dipasangi GPS pelacak.'],pola_asal:['laporan','Alasan pola truk ini ditetapkan.']};
const F2G=[['A. Identitas truk',['kelas','status','jenis','bodi','merek','tahun','kap','jbb','sumbu']],['B. Bahan bakar',['bbm','kml']],['C. Operasi dan rute',['pola','komoditas','rute_asal','rute_tujuan','parkir','gps','pola_asal']]];
function profilTruk(t,nm){const S=SKM();if(!S)return '';const x=t.x||{},lbl=l=>String(l).replace(/\s*\(mis\.[^)]*\)/,'');
 const R={};S.F2.forEach(fd=>{R[fd.k]=[lbl(fd.l),nilaiF(fd,x[fd.k]),1]});F2X.forEach(([k,l,tp,o])=>{const v=nilaiF({k,l,t:tp||'text',o},x[k]);if(v)R[k]=[l,v]});
 const th=+String((lap()||{}).tgl||new Date().getFullYear()).slice(0,4),umur=+x.tahun>1980&&+x.tahun<=th?` · umur ${th-x.tahun} tahun`:'';
 const row=k=>{const r=R[k];if(!r)return null;const [l,v]=r,ik=F2I[k]||['laporan',''];return [ik[0],l,v?(k==='tahun'?`<span data-thn>${esc(v)}</span>${umur}`:esc(v)):isiA(),ik[1]||'Isian formulir truk (F2).']};
 const lain=Object.keys(R).filter(k=>!F2G.some(g=>g[1].includes(k)));
 return daftarPoin([[F2G[0][0],[['truk','Nomor truk',esc(t.id),'Pengganti nomor polisi, yang dirahasiakan. '+esc(window.svKode(t.pool).teks)],['pool','Pool',esc(nm),'Pool tempat truk ini berbasis.'],...F2G[0][1].map(row)]],
  ...F2G.slice(1).map(([j,K],i)=>[j,K.concat(i===F2G.length-2?lain:[]).map(row)])])}
function catatanTruk(t){const J=t.dy.filter(d=>d.status==='J'),km=J.reduce((a,d)=>a+(d.km||0),0),lit=t.dy.reduce((a,d)=>a+(d.lit||0),0),nP=t.dy.filter(d=>d.parkir==='A').length,nM=t.dy.filter(d=>d.parkir).length;
 return `<section class="ly-card"><h2>Dari catatan perjalanan</h2>${daftarPoin([['',[['kalender','Hari jalan',`${nf(J.length)} dari ${nf(t.dy.length)} hari`,'Hari berstatus jalan dalam catatan 7 hari.'],['jalan','Jarak 7 hari',nf(km)+' km','Jumlah jarak semua hari jalan.'],
  ['kg3','BBM tercatat',lit?nf(lit)+' liter · '+nf(km/lit,1)+' km/L':isiA(),'Liter BBM yang diisi selama 7 hari. Jarak dibagi liter = konsumsi bahan bakar sekarang.'],['malam','Bermalam di pool',`${nf(nP)} dari ${nf(nM)} malam tercatat`,'Malam yang tempat parkirnya tercatat di pool.']]]])}</section>`}
function formHari(d){const S=SKM();if(!S||!d.x)return '';const x=d.x,baris=fd=>{const v=fd.k==='kualitas'&&d.kira?'':nilaiF(fd,fd.k==='parkir'?mlm(d):x[fd.k]);return v?`<dt>${esc(fd.l)}</dt><dd>${esc(v)}</dd>`:''};
 const H=[...S.F3H,...S.F3F].map(baris).join(''),TR=(x.trips||[]).filter(r=>r&&(r.b||r.t||r.ke||r.odo));
 const tb=TR.length?`<div class="ly-tw"><table class="ly-f3t"><thead><tr><th>No</th>${S.F3T.map(fd=>`<th>${esc(fd.l)}</th>`).join('')}</tr></thead><tbody>${TR.map((r,i)=>`<tr><td>${i+1}</td>${S.F3T.map(fd=>`<td>${esc(nilaiF(fd,r[fd.k]))||'–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return `<details class="ly-f3"><summary>${ic('survei')}<b>Isian lengkap formulir F3, hari ${d.hari}</b><span class="ly-go" aria-hidden="true">›</span></summary>${H?`<dl class="ly-dl">${H}</dl>`:''}${tb}</details>`}
/* catatan perjalanan 7 hari sebagai infografik: grafik jarak per hari (garis batas baterai), lalu tiap hari berupa garis waktu 24 jam dan langkah perjalanan bersimbol */
/* tempat malam: yang tercatat, atau (hari yang dilengkapi, lihat README) dari x.kira, yang tidak ikut statistik malam */
const mlm=d=>d.parkir||d.kira||'';
const MUAT={K:'kosong',S:'sebagian',P:'penuh'},KGI=['kg9','kg1','kg2','kg3','kg4','kg5','pool','kg7','kg8','kg9'],KGN=['','Muat','Bongkar','Isi BBM','Istirahat/makan','Antre/menunggu','Kembali ke pool','Perbaikan','Ganti sopir/shift','Lainnya'];
const domHari=d=>{const e=[d.tiba,d.mulai,...d.trips.flatMap(r=>[r.m0,r.m1!=null?r.m1+(r.lama||0):null])].filter(v=>v!=null);return Math.max(1440,Math.ceil(Math.max(0,...e)/360)*360)};
function garisHari(d,id){const E=domHari(d),c=v=>Math.max(0,Math.min(E,v)),p=v=>(100*c(v)/E).toFixed(2)+'%',w=(a,b)=>(100*Math.max(0,c(b)-c(a))/E).toFixed(2)+'%',S=[];
 if(d.mulai!=null&&d.mulai>0)S.push(`<span class="sg prk" style="left:0;width:${p(d.mulai)}"></span>`);
 d.trips.forEach((r,i)=>{if(r.m0!=null&&r.m1!=null&&r.m1>r.m0)S.push(`<span class="sg jl" data-s="${id}-${i}" style="left:${p(r.m0)};width:${w(r.m0,r.m1)}"></span>`);
  if(r.m1!=null&&r.lama>0)S.push(`<span class="sg k${r.k>=1&&r.k<=9?r.k:9}" data-s="${id}-${i}" style="left:${p(r.m1)};width:${w(r.m1,r.m1+r.lama)}"></span>`)});
 if(d.tiba!=null)S.push(`<span class="sg prk${mlm(d)==='A'?' prl':''}" data-s="${id}-p" style="left:${p(d.tiba)};width:${w(d.tiba,E)}"></span>`);
 const a=d.trips.find(r=>r.m0!=null),z=[...d.trips].reverse().find(r=>r.m1!=null),tk=[];
 for(let m=0;m<=E;m+=360){const h=m/60;tk.push(`<span style="left:${p(m)}">${h>24?'+'+String(h-24).padStart(2,'0'):String(h).padStart(2,'0')}</span>`)}
 return `<span class="ly-tl"${a&&z?` style="--a:${p(a.m0)};--b:${p(z.m1)}"`:''}><span class="ly-tlb">${S.join('')}</span>${a&&z?`<span class="ly-tlt">${ic('truk')}</span>`:''}<span class="ly-tlx">${tk.join('')}</span></span>`}
/* ilustrasi rute harian: pergi–pulang ke pool digambar sebagai putaran yang kembali ke pool, rute yang tidak pulang digambar satu arah */
const rtNama=x=>{const v=String(x||'?').split(',');return [v[0].trim(),v.slice(1).join(',').trim()]};
const rtPool=x=>/^pool\b/i.test(String(x||'').trim());
function ruteHari(d){const T=d.trips.filter(r=>r.ke||r.dari);if(!T.length)return '';
 const awalPool=rtPool(T[0].dari),last=T[T.length-1],pulangLeg=rtPool(last.ke)||last.k===6,akhirPool=mlm(d)==='A'||pulangLeg,loop=awalPool&&akhirPool;
 const S=(pulangLeg?T.slice(0,-1):T).map(r=>({n:rtNama(r.ke),k:r.k>=1&&r.k<=9?r.k:9,keg:KGN[r.k>=1&&r.k<=9?r.k:9]||'',km:r.km}));
 const km=v=>v!=null&&v>0?`${nf(v)} km`:'';
 const chip=(x,i)=>`<span class="rt-s k${x.k}"><b>${nf(i+1)}</b><span><strong>${esc(x.n[0])}</strong><small>${esc([x.n[1],x.keg.toLowerCase()].filter(Boolean).join(' · '))}</small></span></span>`;
 const ar=(v,kiri)=>`<span class="rt-a${kiri?' kiri':''}"><small>${km(v)}</small></span>`;
 const tot=d.km?nf(d.km)+' km':'',np=`${nf(T.length)} perjalanan`;
 const daf=`<ol class="rt-lg">${S.map((x,i)=>`<li class="k${x.k}"><b>${nf(i+1)}</b>${esc([x.n.filter(Boolean).join(', '),x.keg.toLowerCase()].filter(Boolean).join(' · '))}</li>`).join('')}</ol>`;
 if(loop){const h=Math.ceil(S.length/2),A=S.slice(0,h),B=S.slice(h),leg=i=>T[i]&&T[i].km;
  const atas=A.map((x,i)=>ar(leg(i))+chip(x,i)).join(''),bawah=B.map((x,j)=>({x,i:h+j})).reverse().map(({x,i})=>ar(leg(i+1),1)+chip(x,i)).join('');
  return `<div class="rt loop"><p class="rt-cap"><span class="rt-tag">Pergi–pulang ke pool</span>Berangkat dari pool dan kembali ke pool yang sama hari ini${tot?' · '+tot:''} · ${np}</p>
  <div class="rt-lp" role="img" aria-label="Rute hari ini berputar: pool, ${esc(S.map(x=>x.n[0]).join(', '))}, kembali ke pool"><span class="rt-l"><span class="rt-pool">POOL<small>berangkat &amp; pulang</small></span></span>
  <div class="rt-r1">${atas}<span class="rt-sp"></span></div><span class="rt-k"><small>${km(B.length?leg(h):(pulangLeg?last.km:null))}</small></span>
  <div class="rt-r2">${B.length?`${bawah}${ar(pulangLeg?last.km:null,1)}`:ar(null,1)}<span class="rt-sp"></span></div></div>${daf}</div>`}
 const awal=awalPool?`<span class="rt-pool kecil">POOL</span>`:`<span class="rt-s k9 awal"><span><strong>${esc(rtNama(T[0].dari)[0])}</strong><small>titik berangkat</small></span></span>`;
 const akhir=akhirPool?`${ar(last.km)}<span class="rt-pool kecil">POOL</span>`:`<span class="rt-end">bermalam di ${esc((PARKIR[mlm(d)]||'tempat lain').toLowerCase())}</span>`;
 return `<div class="rt satu"><p class="rt-cap"><span class="rt-tag">${akhirPool?'Satu arah, berakhir di pool':'Satu arah, tidak pulang ke pool'}</span>${akhirPool?'Hari ini berangkat dari luar pool dan berakhir di pool':`Hari ini tidak kembali ke pool${mlm(d)?'; truk bermalam di '+esc((PARKIR[mlm(d)]||'').toLowerCase()):''}`}${tot?' · '+tot:''} · ${np}</p>
 <div class="rt-ln" role="img" aria-label="Rute hari ini satu arah">${awal}${S.map((x,i)=>ar(x.km)+chip(x,i)).join('')}${akhir}</div>${daf}</div>`}
function langkahHari(d,id){const L=d.trips.map((r,i)=>{const K=r.k>=1&&r.k<=9?r.k:9,ket=[r.keg||'Kegiatan belum dicatat',r.lama>0?nf(r.lama)+' menit':'',r.km!=null&&r.km>0?nf(r.km)+' km':'',r.muat?'muatan '+(MUAT[r.muat]||r.muat):'',+r.bbm>0?'isi BBM '+nf(+r.bbm)+' L':'',r.tol==='Y'&&r.ruas?'tol '+r.ruas:'',r.cat||''].filter(Boolean).join(' · ');
  return `<li style="--i:${i}"><button type="button" class="ly-stp" data-sorot="${id}-${i}"><span class="ly-sti k${K}">${ic(KGI[K])}</span><span class="ly-stx"><b><span class="ly-tj">${esc(r.b||'–')}–${esc(r.t||'–')}</span> ${esc(r.dari||'?')} <span class="ly-ar" aria-hidden="true">→</span> ${esc(r.ke||'?')}</b><small>${esc(ket)}</small></span>${r.tol==='Y'?`<span class="ly-tol">${ic('tol')}Tol</span>`:r.tol==='T'?'<span class="ly-tol no">tanpa tol</span>':''}</button></li>`});
 if(mlm(d))L.push(`<li style="--i:${d.trips.length}"><button type="button" class="ly-stp" data-sorot="${id}-p"><span class="ly-sti ${mlm(d)==='A'?'prl':'prk'}">${ic(mlm(d)==='A'?'pool':'pin')}</span><span class="ly-stx"><b>${d.tiba!=null?`<span class="ly-tj">${jam(d.tiba)}</span> `:''}Parkir malam</b><small>${esc(PARKIR[mlm(d)]||mlm(d))}</small></span></button></li>`);
 return L.length?`<ol class="ly-step">${L.join('')}</ol>`:''}
function diary(t){const L=lap(),{as,rng}=jangkau(klsT(t)),J=t.dy.filter(d=>d.status==='J'),mx=Math.max(rng,...t.dy.map(d=>d.km||0))*1.1,
  tot=J.reduce((s,d)=>s+(d.km||0),0),nT=t.dy.reduce((s,d)=>s+d.trips.length,0),ks=[...new Set(t.dy.flatMap(d=>d.trips.filter(r=>r.lama>0).map(r=>r.k>=1&&r.k<=9?r.k:9)))].sort();
 const malam=d=>d.status!=='J'?['malam','tidak jalan']:mlm(d)==='A'?['pool','bermalam di pool']:mlm(d)?['pin','bermalam di '+(PARKIR[mlm(d)]||'').toLowerCase()]:['pin','tempat parkir malam belum dicatat'];
 const tg=d=>{const x=tglP(d.tgl);return x?[x.split(' ')[0],x.split(' ').slice(1).join(' ')]:['H'+d.hari,'']};
 const wk=`<div class="ly-wk" style="--r:${(100*rng/mx).toFixed(1)}%" role="group" aria-label="Jarak per hari">${t.dy.map((d,i)=>{const j=d.status==='J',[ik,kt]=malam(d),[h1,h2]=tg(d);
  return `<button type="button" class="ly-wkd${j?'':' libur'}${j&&d.km>rng?' lewat':''}" data-hari="${d.hari}" style="--h:${j?(100*(d.km||0)/mx).toFixed(1):0}%;--i:${i}" aria-label="Hari ${d.hari}${h2?', '+esc(h1+' '+h2):''}: ${j?nf(d.km)+' km':'tidak jalan'}, ${esc(kt)}" title="${esc(kt)}"><em>${j?nf(d.km):'–'}</em><span class="ly-wkb"><span></span></span>${ic(ik)}<b>${esc(h1)}</b><small>${esc(h2)}</small></button>`}).join('')}</div>`;
 const leg=`<div class="ly-kl"><span><span class="ly-sw jl"></span>Mengemudi</span>${ks.map(k=>`<span><span class="ly-sw k${k}"></span>${esc(KGN[k])}</span>`).join('')}<span><span class="ly-sw prk prl"></span>Parkir di pool</span><span><span class="ly-sw prk"></span>Parkir di tempat lain</span></div>`;
 const hari=t.dy.map((d,i)=>{const j=d.status==='J',id='h'+d.hari,[h1,h2]=tg(d);
  return `<details class="ly-day${j?'':' libur'}" id="ly-hari-${d.hari}" style="--i:${i}"><summary><span class="ly-dn"><small>Hari</small><b>${d.hari}</b></span><span class="ly-dd"><b>${esc((h1+' '+h2).trim())}</b><small>${j?`${nf(d.trips.length)} perjalanan${d.mulai!=null?' · '+jam(d.mulai)+'–'+(d.tiba!=null?jam(d.tiba):'…'):''}`:'tidak jalan'}</small></span><em>${j?nf(d.km)+' km':ic('malam')}</em>${j&&d.trips.length?garisHari(d,id):''}</summary>${j&&d.trips.length?ruteHari(d):''}${langkahHari(d,id)}${formHari(d)}</details>`}).join('');
 return [`${nf(J.length)} hari jalan · ${nf(tot)} km · ${nf(nT)} perjalanan`,`<div class="ly-diary ds-dy"><div class="ds-dyk"><p class="ly-sub">Catatan perjalanan ${nf(t.dy.length)} hari. Ketuk batang untuk membuka harinya.</p>${(e=>!e.est?'':t.x.sumber==='gps'?'<p class="ly-note ds-est">Diary truk ini disusun dari GPS kendaraan: jam, tempat, dan jarak; muatan dan kegiatan tidak tercatat. Odometer dihitung dari jarak sejak hari ke-1.</p>':e.estSrc==='diary'?'<p class="ly-note ds-est">Diary truk ini disalin dari travel diary sopir: jam dari ingatan sopir, dan jarak adalah perkiraan antartempat (odometer dihitung dari jarak perkiraan sejak hari ke-1).</p>':e.estSrc==='tugas'?'<p class="ly-note ds-est">Diary truk ini disusun dari log data tracker perusahaan: jam tiba di toko dan jarak antartitik tercatat; jam berangkat dan perjalanan pulang ke pool dihitung. Odometer dihitung dari jarak sejak hari ke-1.</p>':e.estSrc==='kirim'||t.x.sumber==='kirim'?'<p class="ly-note ds-est">Diary truk ini disusun dari laporan pengiriman: jam muat, berangkat, dan tiba tercatat; jarak, jam dari dan ke pool, dan lama bongkar shuttle adalah perkiraan (diberi catatan di tiap perjalanan).</p>':'<p class="ly-note ds-est">Diary truk ini disusun dari log ritase perusahaan: jarak dan jam adalah perkiraan, dan odometer dihitung dari jarak perkiraan sejak hari ke-1.</p>')(L&&L.P.find(a=>a.pool===t.pool)||{})}
 ${wk}<p class="ly-wkn"><span class="ly-sw gb"></span>Garis putus: batas satu kali isi baterai ${nf(as.bat)} kWh ≈ ${nf(rng)} km</p>
 ${leg}</div><div class="ly-days">${hari}</div></div>`]}
const barisDepo=(d,i)=>`<a class="ly-row st-${QK[qd(d)][0]}" href="#depo/${encodeURIComponent(d.id)}" style="--i:${Math.min(i,20)}">${ic('depo')}<b>${esc(d.id)}</b><span>${esc([d.tipe_fasilitas,kab(d)].filter(Boolean).join(' · '))}</span><em>${jarak(d.gi_km)}</em></a>`;
function gardu(id){const g=D.GI.find(x=>x.id===id);if(!g)return `<h1 class="ly-h">Gardu induk</h1><p class="ly-note">Gardu induk tidak ditemukan.</p>`;
 const st=giSt(g),bm=Math.max(g.ps??-1,g.pm??-1),cap=g.cap||g.mva,sisa=bm>=0&&cap?cap*(.8-bm/100):null,S=D.SYS&&D.SYS.sistem===g.sy?D.SYS:null,rb=S&&(S.rencana||[]).find(r=>r&&r.malam),DP=D.DP.filter(d=>d.gi_id===g.id),
  L=lap(),PL=L?L.P.filter(a=>{const x=giDari(a.gi,a.prov);return x&&x.id===g.id}):[];
 const baris=(l,v)=>`<dt>${l}</dt><dd>${v}</dd>`,stt=x=>x?`${esc(x.status.toLowerCase())}, ${x.cad<0?'kurang '+nf(-x.cad)+' MW':'cadangan '+nf(x.cad)+' MW'}`:'–',pb=bm>=0?Math.min(100,bm):null;
 return `<h1 class="ly-h">Gardu induk ${esc(g.n)}</h1><p class="ly-sub">${esc(g.sy?'Sistem '+g.sy:'')}</p>
 <div class="ly-verdict st-${st}">${st==='a'?'Beban gardu induk ini belum diketahui.':st==='m'?'Beban puncak sudah 80% atau lebih; ruang untuk tambahan daya sempit.':'Beban puncak di bawah 80%; masih ada ruang untuk tambahan daya.'}</div>
 ${pb!=null?`<div class="ly-gauge st-${st}" role="img" aria-label="Beban puncak ${nf(pb,1)}% dari kapasitas"><span style="width:${pb}%"></span><b style="left:80%"></b></div>`:''}
 <section class="ly-card"><dl class="ly-dl">${baris('Tegangan',g.v?esc(g.v)+' kV':'–')}${baris('Kapasitas',cap?nf(cap)+' MVA'+(g.ntr||g.tr?` · ${nf(g.ntr||g.tr)} trafo${Array.isArray(g.trf)&&g.trf.length?' ('+g.trf.map(v=>nf(v)).join(' + ')+' MVA)':''}`:''):'–')}
 ${baris('Beban puncak siang',g.ps!=null?nf(g.ps,1)+'%':'belum ada data')}${baris('Beban puncak malam',g.pm!=null?nf(g.pm,1)+'%':'belum ada data')}${baris('Sisa sampai 80%',sisa!=null?nf(Math.max(0,sisa),1)+' MVA':'belum ada data')}
 ${S?baris('Pasokan sistem '+esc(S.sistem),`malam ${stt(S.malam)}${rb?`; rencana berikutnya ${stt(rb.malam)}`:''}`):''}
 ${baris('Kuota bila depo memakai truk listrik',`<span class="ly-pill st-${QG[qg(g)][0]}">${QG[qg(g)][1]}</span>`)}</dl></section>
 <section class="ly-card"><h2>Depo yang bertumpu pada gardu ini</h2>${DP.length?`<p class="ly-sub">${nf(DP.length)} depo memakai gardu ini sebagai gardu induk terdekat. Bila tiap depo memakai ${nf(skn().n)} truk listrik, tambahan daya ±${nf(tambahGI(g.id),1)} MVA${sisa!=null?`, dibanding sisa ${nf(Math.max(0,sisa),1)} MVA sampai batas 80%`:''}.</p><div class="ly-list">${DP.sort((x,y)=>(x.gi_km??99)-(y.gi_km??99)).map(barisDepo).join('')}</div>`:'<p class="ly-sub">Tidak ada depo yang gardu induk terdekatnya gardu ini.</p>'}</section>
 <div class="ly-doors">${PL.map(a=>pintu('pool/'+a.pool,namaPool(a.pool),jarak(a.giKm)+' dari gardu ini',poolSt(a.pool),'pool')).join('')}${pintu('peta/'+g.id,'Lihat di peta','',null,'pin')}</div>`}

/* ---------- gardu tumpuan depo: GI yang menjadi gardu terdekat bagi depo ---------- */
let FLG='';
function daftarGardu(){const N={};D.DP.forEach(d=>{if(d.gi_id)N[d.gi_id]=(N[d.gi_id]||0)+1});
 const G=D.GI.filter(g=>N[g.id]).sort((a,b)=>N[b.id]-N[a.id]||(b.ld??-1)-(a.ld??-1)),n={a:0,b:0,c:0,n:0};G.forEach(g=>n[qg(g)]++);
 const V=G.filter(g=>!FLG||qg(g)===FLG);
 return `<h1 class="ly-h">Gardu tumpuan depo</h1><p class="ly-sub">${nf(G.length)} gardu induk menjadi gardu terdekat bagi ${nf(D.DP.length)} depo. Diurutkan dari depo terbanyak; warna menunjukkan kuota bila tiap depo memakai ${nf(skn().n)} truk listrik.</p>
 <div class="ly-chips" role="group" aria-label="Saring menurut kuota">${['a','b','c','n'].filter(k=>n[k]).map(k=>`<button type="button" class="ly-chip st-${QG[k][0]}${FLG===k?' on':''}" data-flg="${k}" aria-pressed="${FLG===k}"><i></i>${QG[k][1]} · ${n[k]}</button>`).join('')}</div>
 <div class="ly-list">${V.map((g,i)=>`<a class="ly-row st-${QG[qg(g)][0]}" href="#gi/${encodeURIComponent(g.id)}" style="--i:${Math.min(i,20)}">${ic('gi')}<b>${esc(g.n)}</b><span>${nf(N[g.id])} depo · ${g.ld!=null?'beban '+nf(g.ld)+'%':'beban belum ada'} · +${nf(tambahGI(g.id),1)} MVA</span><em>${QG[qg(g)][1]}</em></a>`).join('')}</div>`}
/* ---------- detail depo: profil (nama tempat, perusahaan, bidang usaha) lalu sambungan listriknya; pool tersurvei tetap tanpa nama ---------- */
const LV=[['h','Layak disambung dengan pekerjaan standar'],['k','Layak, dengan penguatan atau kajian tambahan'],['m','Perlu kajian khusus bersama PLN'],['a','Dinilai setelah data beban gardu induk masuk']];
function detailDepo(id){const d=D.DP.find(x=>x.id===id);if(!d)return `<h1 class="ly-h">Depo</h1><p class="ly-note">Depo tidak ditemukan.</p>`;
 const S=skn(),c=butuhDP(d),g=D.GI.find(x=>x.id===d.gi_id),k=qd(d),q=d.q||{},pl=disurvei(d);let a=null;try{a=a0(d)}catch(e){}const v=a?LV[a.lv]:null;let km=null;try{km=kmOf(d)}catch(e){}
 const baris=(l,x)=>`<dt>${l}</dt><dd>${x}</dd>`,gl=x=>`<a href="#gi/${encodeURIComponent(x.id)}">${esc(x.n)}</a>`;
 const u=usahaD(d),b=bidangD(d),p=kelasD(d),dipeta=d.lat!=null&&!pl;
 return `<h1 class="ly-h">${esc(namaD(d))}</h1><p class="ly-sub">${esc([pl?'':d.id,d.tipe_fasilitas,lokD(d)].filter(Boolean).join(' · '))}</p>
 <section class="ly-card pf"><h2>Profil</h2><div class="pf-pr">${dipeta?`<a class="pf-ik q-${p}" href="#peta/${encodeURIComponent(d.id)}" title="Lihat di peta">${ic(simbolD(d))}</a>`:''}<dl class="ly-dl">
 ${u?baris('Perusahaan',esc(u)):''}${baris('Bidang usaha',`${esc(b[0])}${b[1]?`<small>${esc(b[1])}</small>`:''}`)}${d.as&&!pl?baris('Anggota ASDEKI',asD(d.as)):''}
 ${baris('Lokasi',`${esc(lokD(d))}${d.provinsi?`, <span data-lok>${esc(d.provinsi)}</span>`:''}${dipeta?`<a class="pf-gml" href="${gmaps(d)}" target="_blank" rel="noopener">Petunjuk arah di Google Maps ›</a>`:''}`)}${pl?'':baris('Sumber data',esc(d.sumber||'peta publik'))}${dipeta?baris('Cek citra satelit',`${CS[d.cs]?`<span class="ly-pill st-${CS[d.cs][0]}">${esc(KC[citraD(d)][1])}</span><small>${esc(CS[d.cs][1])}${d.csc?'. Terlihat: '+esc(d.csc):''}</small>`:''}<a href="#peta/${encodeURIComponent(d.id)}/sat">Lihat lokasi ini di citra satelit ›</a>`):''}</dl></div>${grafikD(d)}</section>
 ${v&&a.lv!==3?`<div class="ly-verdict st-${v[0]}">${esc(v[1])}</div>${a.fl.length?`<p class="ly-sub">Alasannya: ${a.fl.map(esc).join('; ')}.</p>`:''}`:''}
 <section class="ly-card"><h2>Bila depo ini memakai ${nf(S.n)} truk listrik</h2><p class="ly-sub">Ketuk angka untuk melihat cara hitungnya.</p><div class="ly-nums">
 ${c?angka('colokan',nf(c.mva,1)+' MVA','Kebutuhan daya',`dicas dalam ${nf(S.h)} jam parkir`,`${nf(S.n)} truk × ${nf(km)} km per hari × 1,2 kWh/km ÷ efisiensi 0,9 memberi energi per hari. Energi itu dibagi ${nf(S.h)} jam parkir, dikali faktor serempak 0,8, lalu dibagi faktor daya 0,95.`):''}
 ${c?angka('baterai',nf(c.e/1000,1)+' MWh','Energi per hari','',`${nf(S.n)} truk × ${nf(km)} km × 1,2 kWh/km ÷ 0,9.`):''}
 ${angka('gi',q.s!=null?nf(q.s,1)+' MVA':'–','Sisa kuota GI sampai 80%',q.n>1&&q.t!=null?`dipakai bersama ${nf(q.n)} depo, gabungan ${nf(q.t,1)} MVA`:'',q.s!=null?'Kapasitas gardu induk terdekat dikali batas aman 80%, dikurangi beban puncaknya. Kuota ini dipakai bersama semua depo yang gardu terdekatnya sama.':'Beban gardu induk terdekat belum ada, jadi sisa kuotanya belum bisa dihitung.')}
 ${d.gi_jauh_km!=null?angka('ukur',jarak(d.gi_jauh_km),'Ke gardu induk terdata terdekat','di luar jangkauan','Gardu induk terdekat yang terdata berjarak lebih dari 50 km garis lurus. Depo ini dianggap dilayani sistem kelistrikan setempat yang gardunya belum terdata, jadi kuota gardu induk tidak dinilai.'):angka('ukur',jarak(d.gi_km),'Jarak ke gardu induk','garis lurus','Jarak garis lurus dari depo ke gardu induk terdekat. Panjang kabel sebenarnya mengikuti jalan dan biasanya lebih panjang.')}</div></section>
 <section class="ly-card"><h2>Sambungan listrik</h2><dl class="ly-dl">
 ${baris('Kuota',`<span class="ly-pill st-${QK[k][0]}">${QK[k][1]}</span>`)}
 ${baris('Gardu induk terdekat',g?`${gl(g)} · ${[g.v?esc(g.v)+' kV':'',(g.cap||g.mva)?nf(g.cap||g.mva)+' MVA':'',g.ld!=null?'beban puncak '+nf(g.ld)+'%':'beban belum ada'].filter(Boolean).join(' · ')}`:d.gi_jauh_km!=null?`${esc(d.gi_jauh_n||'–')} · ${jarak(d.gi_jauh_km)} · di luar jangkauan (lebih dari 50 km)`:esc(d.gi_n||'–'))}
 ${d.alt&&d.alt.g?baris('Gardu induk alternatif',`${gl(d.alt.g)} · ${jarak(d.alt.km)} · sisa ${nf(d.alt.s,1)} MVA sampai 80%`):''}
 ${d.gd_nama?baris('Gardu distribusi terdekat',esc([d.gd_nama,d.gd_jarak_m!=null?jarak(d.gd_jarak_m/1000):'',d.gd_kva?nf(d.gd_kva)+' kVA':'',d.gd_beban_pct!=null?'beban '+nf(d.gd_beban_pct)+'%':'',d.gd_src==='osm'?'titik OpenStreetMap, survei 2017':''].filter(Boolean).join(' · '))):''}
 ${(m=>m&&m.j==='gi'?baris('Titik 20 kV terdekat',`rel 20 kV ${m.g?gl(m.g):esc(m.n)} · ${jarak(m.km)}`):'')(t20(d))}
 ${(()=>{const x=window.svGarduAn&&(svGarduAn()||{dp:[]}).dp.find(q=>q.id===d.id);return x?baris('Sisa kapasitas gardu distribusi',`<span class="ly-pill st-${x.sisa<=0?'m':x.M<10?'k':'h'}">${x.sisa<=0?'Tidak ada sisa':nf(x.sisa)+' kVA'}</span> sampai batas aman 80%${x.sisa>0?` · cukup untuk ± ${nf(x.M)} truk sedang atau ${nf(x.H)} truk berat`:''}${x.n1?` · ${nf(x.n1)} gardu dalam 1 km menyisakan ${nf(x.s1)} kVA`:''}`):''})()}
 ${d.penyulang?baris('Penyulang 20 kV',esc(d.penyulang)):''}
 ${d.komoditas_indikatif?baris('Komoditas',esc(d.komoditas_indikatif)):''}</dl></section>
 <div class="ly-doors">${pl?pintu('pool/'+pl,'Pool '+pl,'pool ini sudah disurvei',poolSt(pl),'pool'):''}${g?pintu('gi/'+g.id,'Gardu induk '+g.n,jarak(d.gi_km)+' dari depo',QG[qg(g)][0],'gi'):''}${pintu('peta/'+d.id,'Lihat di peta','',null,'pin')}</div>`}

/* ---------- depo dan gardu nasional: rekap provinsi, jarak ke gardu, kapasitas dan beban gardu induk ----------
   Hanya data yang diminta RFP: lokasi depo, jarak ke gardu tegangan tinggi dan menengah terdekat, kapasitas (MVA) dan kondisi gardu.
   Nama provinsi adalah data lokasi (ditandai data-lok). Nama depo/perusahaan tidak ditampilkan, sama seperti layar Depo. */
const PRN=p=>p==='DIY'?'DI Yogyakarta':(p||'Belum diketahui');
const st7=a=>{a=a.filter(v=>v!=null&&!isNaN(v)).sort((x,y)=>x-y);const n=a.length;if(!n)return null;const q=p=>{const i=(n-1)*p,l=Math.floor(i),h=Math.ceil(i);return a[l]+(a[h]-a[l])*(i-l)},m=a.reduce((s,v)=>s+v,0)/n;return{n,min:a[0],q1:q(.25),med:q(.5),avg:m,q3:q(.75),max:a[n-1],sd:n>1?Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(n-1)):0}};
const t20=d=>typeof titik20==='function'?titik20(d):null,capG=g=>g.cap||g.mva||0;
const tabel7=R=>`<div class="ly-tw"><table class="ly-f3t"><thead><tr><th>Variabel</th><th>n</th><th>Min</th><th>Q1</th><th>Median</th><th>Rata-rata</th><th>Q3</th><th>Maks</th><th>Simp. baku</th></tr></thead><tbody>${R.filter(r=>r[1]).map(([l,s,d])=>`<tr><td>${esc(l)}</td><td>${nf(s.n)}</td>${[s.min,s.q1,s.med,s.avg,s.q3,s.max,s.sd].map(v=>`<td>${nf(v,d)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const giLk=g=>`<a class="ly-lk" href="#gi/${encodeURIComponent(g.id)}">${esc(g.n)}</a>`;
/* kelompok yang bisa dibuka: batang + jumlah, isinya daftar tautan */
const kelompok=(l,n,N,isi,cls)=>n?`<details class="ly-bin"><summary><b>${esc(l)}</b><span class="ly-pvb"><span class="${cls||'d'}" style="width:${Math.max(2,100*n/N).toFixed(1)}%"></span></span><em>${nf(n)} · ${nf(100*n/N)}%</em><span class="ly-go" aria-hidden="true">›</span></summary><div class="ly-lks">${isi}</div></details>`:`<div class="ly-bin kosong"><b>${esc(l)}</b><span class="ly-pvb"></span><em>0</em></div>`;
function jaringan(){const np=new Set(D.DP.map(d=>PRN(d.provinsi))).size,ng=new Set(D.GI.map(g=>PRN(g.pr))).size;
 return `<h1 class="ly-h">Depo dan gardu nasional</h1><p class="ly-sub">${nf(D.DP.length)} depo di ${nf(np)} provinsi dan ${nf(D.GI.length)} gardu induk di ${nf(ng)} provinsi. Pilih yang ingin dilihat.</p>
 <div class="ly-doors">${pintu('daftar','Daftar depo dan gardu','Semua depo dan gardu induk, bisa disaring per wilayah dan dilihat di peta',null,'database')}${pintu('jaringan/fasilitas','Jenis fasilitas depo','Depo terpetakan menurut jenis fasilitas, per pulau dan provinsi',null,'depo')}${(D.ASD||[]).length?pintu('jaringan/asdeki','Depo anggota ASDEKI',nf(D.ASD.length)+' depo kontainer anggota asosiasi, dengan dan tanpa titik di peta',null,'km3'):''}${pintu('jaringan/provinsi','Rekap per provinsi','Depo, gardu induk, kapasitas, dan beban tiap provinsi',null,'peta')}
 ${pintu('jaringan/jarak','Jarak depo ke gardu','Ke gardu induk dan ke titik 20 kV terdekat',null,'ukur')}
 ${pintu('jaringan/beban','Kapasitas dan beban gardu induk','Kapasitas tiap sistem, beban siang dan malam',null,'gi')}
 ${pintu('gardu','Gardu tumpuan depo','Kuota gardu bila depo memakai truk listrik',null,'colokan')}</div>`}
function rekapProvinsi(){const P={},get=p=>P[p]||(P[p]={p,gi:[],mva:0,ld:[],dp:[]});
 D.GI.forEach(g=>{const o=get(PRN(g.pr));o.gi.push(g);o.mva+=capG(g);if(g.ld!=null)o.ld.push(g.ld)});D.DP.forEach(d=>get(PRN(d.provinsi)).dp.push(d));
 const A=Object.values(P).sort((a,b)=>b.dp.length-a.dp.length||b.mva-a.mva),mx=Math.max(...A.map(o=>o.mva)),md=Math.max(...A.map(o=>o.dp.length));
 const baris=(o,i)=>{const km=st7(o.dp.map(d=>d.gi_km)),ld=st7(o.ld),gd=o.dp.filter(d=>(t20(d)||{}).j==='gd').length,top=o.gi.slice().sort((a,b)=>capG(b)-capG(a)).slice(0,3);
  return `<details class="ly-prv" style="--i:${Math.min(i,20)}"><summary><b data-lok>${esc(o.p)}</b><span class="ly-pvb"><span class="d" style="width:${md?(100*o.dp.length/md).toFixed(1):0}%"></span></span><em>${nf(o.dp.length)} depo</em><span class="ly-pvb"><span class="g" style="width:${mx?(100*o.mva/mx).toFixed(1):0}%"></span></span><em>${nf(o.gi.length)} GI · ${nf(o.mva)} MVA</em><span class="ly-go" aria-hidden="true">›</span></summary>
  <dl class="ly-dl">${o.gi.length?`<dt>Gardu induk</dt><dd>${nf(o.gi.length)} gardu, kapasitas ${nf(o.mva)} MVA</dd>
  <dt>Beban gardu induk</dt><dd>${ld?`${nf(ld.n)} gardu punya data beban: median beban puncak ${nf(ld.med)}%, tertinggi ${nf(ld.max)}%`:'baru kapasitasnya yang ada'}</dd>
  <dt>Gardu terbesar</dt><dd>${top.map(giLk).join(', ')}</dd>`:'<dt>Gardu induk</dt><dd>dilayani gardu induk provinsi tetangga</dd>'}
  ${km?`<dt>Jarak depo ke gardu induk</dt><dd>median ${jarak(km.med)}, terjauh ${jarak(km.max)}</dd><dt>Titik 20 kV terdekat</dt><dd>${[gd?`gardu distribusi untuk ${nf(gd)} depo`:'',gd<o.dp.length?`rel 20 kV gardu induk untuk ${nf(o.dp.length-gd)} depo`:''].filter(Boolean).join('; ')}</dd>`:''}</dl>
  ${o.dp.length?`<p class="ly-pk">Depo di provinsi ini, dari yang terdekat ke gardu induk</p><div class="ly-list">${o.dp.slice().sort((a,b)=>(a.gi_km??1e9)-(b.gi_km??1e9)).map(d=>`<a class="ly-row st-${QK[qd(d)][0]}" href="#depo/${encodeURIComponent(d.id)}">${ic('depo')}<b>${esc(d.id)}</b><span>${esc([d.lokasi,d.tipe_fasilitas].filter(Boolean).join(' · '))}</span><em>${jarak(d.gi_km)}</em></a>`).join('')}</div>`:''}</details>`};
 const nl=D.GI.filter(g=>g.ld!=null).length;
 return `<h1 class="ly-h">Rekap per provinsi</h1><p class="ly-sub">${nf(A.filter(o=>o.dp.length).length)} provinsi punya depo terpetakan, ${nf(A.filter(o=>o.gi.length).length)} provinsi punya gardu induk. Kapasitas gardu ada untuk semua provinsi; beban puncak ada untuk ${nf(nl)} gardu. Ketuk provinsi untuk rinciannya.</p>
 <p class="ly-kl"><span><span class="ly-sw pvd"></span>jumlah depo</span><span><span class="ly-sw pvg"></span>kapasitas gardu induk</span></p>
 <div class="ly-prvs">${A.map(baris).join('')}</div>`}
const BINKM=[[1,'Sampai 1 km'],[2,'1–2 km'],[5,'2–5 km'],[10,'5–10 km'],[Infinity,'Lebih dari 10 km']];
function jarakDepo(){const P=D.DP.filter(d=>d.gi_km!=null),T=D.DP.map(d=>[d,t20(d)]).filter(x=>x[1]),LJ=D.DP.filter(d=>d.gi_km==null),L2=D.DP.filter(d=>!t20(d)),binLuar=X=>X.length?kelompok('Lebih dari 50 km (di luar jangkauan)',X.length,D.DP.length,X.map(d=>`<a class="ly-lk" href="#depo/${encodeURIComponent(d.id)}">${esc(d.id)} · ${esc(kab(d))}</a>`).join(''),'a'):'',sg=st7(P.map(d=>d.gi_km)),s2=st7(T.map(x=>x[1].km)),Tg=T.filter(x=>x[1].j==='gd'),Tr=T.filter(x=>x[1].j==='gi');
 const bins=(X,f,cls)=>BINKM.map(([hi,l],i)=>{const lo=i?BINKM[i-1][0]:-1,B=X.filter(x=>{const v=f(x);return v>lo&&v<=hi}).sort((a,b)=>f(a)-f(b));
  return kelompok(l,B.length,X.length,B.map(x=>{const d=x[0]||x;return `<a class="ly-lk" href="#depo/${encodeURIComponent(d.id)}">${esc(d.id)} · ${jarak(f(x))}</a>`}).join(''),cls)}).join('');
 const d5=P.filter(d=>d.gi_km<=5).length;
 return `<h1 class="ly-h">Jarak depo ke gardu</h1><p class="ly-sub">Jarak garis lurus dari tiap depo ke gardu tegangan tinggi dan ke titik tegangan menengah terdekat. Panjang kabel sebenarnya mengikuti jalan dan biasanya lebih panjang.</p>
 <section class="ly-card"><h2>Ke gardu induk (tegangan tinggi)</h2><div class="ly-nums">
 ${angka('ukur',jarak(sg.med),'Median jarak','separuh depo lebih dekat dari ini','Nilai tengah jarak garis lurus dari '+nf(sg.n)+' depo ke gardu induk terdekatnya.')}
 ${angka('gi',nf(100*d5/D.DP.length)+'%','Depo dalam 5 km',nf(d5)+' dari '+nf(D.DP.length)+' depo','Jumlah depo yang gardu induk terdekatnya berjarak 5 km atau kurang, dibagi seluruh depo.')}</div>
 <p class="ly-pk">Ketuk kelompok jarak untuk melihat deponya</p><div class="ly-bins">${bins(P,d=>d.gi_km,'d')}${binLuar(LJ)}</div>${LJ.length?`<p class="ly-sub">${nf(LJ.length)} depo berjarak lebih dari 50 km dari gardu induk yang terdata (pulau kecil dan wilayah dengan sistem kelistrikan setempat). Depo itu tidak dihitung dalam median dan tidak dianggap bertumpu pada gardu induk mana pun.</p>`:''}</section>
 <section class="ly-card"><h2>Ke titik 20 kV (tegangan menengah)</h2>
 <p>Jaringan 20 kV berpangkal di gardu induk dan disalurkan lewat gardu distribusi. Untuk ${nf(Tg.length)} depo dipakai gardu distribusi terdekat yang lokasinya terdata${(n=>n?` (${nf(n)} di antaranya dari OpenStreetMap, hasil survei lapangan 2017)`:'')(D.DP.filter(d=>d.gd_src==='osm').length)}. Untuk ${nf(Tr.length)} depo lain dipakai rel 20 kV di gardu induk terdekat, yaitu titik 20 kV yang pasti ada.${L2.length?` ${nf(L2.length)} depo di luar jangkauan (lebih dari 50 km) tidak diberi titik 20 kV.`:''}</p><div class="ly-nums">
 ${Tg.length?angka('tiang',jarak(st7(Tg.map(x=>x[1].km)).med),'Median ke gardu distribusi',nf(Tg.length)+' depo','Nilai tengah jarak dari depo ke gardu distribusi 20 kV terdekat yang lokasinya terdata.'):''}
 ${Tr.length?angka('colokan',jarak(st7(Tr.map(x=>x[1].km)).med),'Median ke rel 20 kV gardu induk',nf(Tr.length)+' depo','Nilai tengah jarak dari depo ke gardu induk terdekat yang punya sisi 20 kV. Gardu distribusi yang lebih dekat mungkin ada, tetapi lokasinya belum terdata.'):''}</div>
 <p class="ly-pk">Ketuk kelompok jarak untuk melihat deponya</p><div class="ly-bins">${bins(T,x=>x[1].km,'g')}${binLuar(L2)}</div></section>
 <section class="ly-card"><h2>Statistik jarak</h2>${tabel7([['Ke gardu induk (km)',sg,1],['Ke titik 20 kV (km)',s2,1],['Ke gardu distribusi (km)',st7(Tg.map(x=>x[1].km)),2],['Ke rel 20 kV gardu induk (km)',st7(Tr.map(x=>x[1].km)),1]])}
 <p class="ly-sub">n = jumlah depo. Q1 dan Q3 = kuartil.</p></section>
 <div class="ly-doors">${pintu('jaringan/provinsi','Rekap per provinsi','daftar depo tiap provinsi',null,'peta')}</div>`}
function bebanGardu(){const G=D.GI,B=G.filter(g=>g.ld!=null),SM=B.filter(g=>g.ps!=null&&g.pm!=null),tot=G.reduce((s,g)=>s+capG(g),0),N={};D.DP.forEach(d=>{if(d.gi_id)N[d.gi_id]=(N[d.gi_id]||0)+1});
 const S={};G.forEach(g=>{const o=S[g.sy||'Lainnya']||(S[g.sy||'Lainnya']={n:0,mva:0,ld:0});o.n++;o.mva+=capG(g);if(g.ld!=null)o.ld++});const SY=Object.entries(S).sort((a,b)=>b[1].mva-a[1].mva),mx=SY[0][1].mva;
 const KB=[[0,40,'Di bawah 40%','d'],[40,60,'40–60%','d'],[60,80,'60–80%','g'],[80,1e9,'80% atau lebih','m']];
 const kond=KB.map(([lo,hi,l,c])=>{const X=B.filter(g=>g.ld>=lo&&g.ld<hi).sort((a,b)=>(N[b.id]||0)-(N[a.id]||0)||b.ld-a.ld);
  return kelompok(l,X.length,B.length,X.map(g=>`<a class="ly-lk" href="#gi/${encodeURIComponent(g.id)}">${esc(g.n)} · ${nf(g.ld)}%${N[g.id]?' · '+nf(N[g.id])+' depo':''}</a>`).join(''),c)}).join('');
 const longgar=SM.filter(g=>g.pm<g.ps).length,n80=G.reduce((s,g)=>s+(g.n80||0),0),ntr=B.reduce((s,g)=>s+(g.ntr||0),0);
 return `<h1 class="ly-h">Kapasitas dan beban gardu induk</h1><p class="ly-sub">Kapasitas trafo ada untuk ${nf(G.filter(g=>capG(g)).length)} dari ${nf(G.length)} gardu induk. Beban puncak ada untuk ${nf(B.length)} gardu.</p>
 <section class="ly-card"><h2>Kapasitas</h2><div class="ly-nums">
 ${angka('gi',nf(G.length),'Gardu induk','','Seluruh gardu induk dan gardu induk tegangan ekstra tinggi yang terpetakan.')}
 ${angka('baterai',nf(tot/1000,1)+' GVA','Kapasitas trafo','','Jumlah kapasitas trafo semua gardu induk, dalam ribuan MVA.')}</div>
 <p class="ly-pk">Menurut sistem kelistrikan</p><div class="ly-syss">${SY.map(([k,o])=>`<div class="ly-sys"><b>${esc(k)}</b><span class="ly-pvb"><span class="g" style="width:${Math.max(1.5,100*o.mva/mx).toFixed(1)}%"></span></span><em>${nf(o.n)} GI · ${nf(o.mva)} MVA</em></div>`).join('')}</div></section>
 <section class="ly-card"><h2>Kondisi beban</h2><p>Beban puncak dibanding kapasitas, untuk ${nf(B.length)} gardu yang datanya ada. Batas aman yang dipakai 80%.</p><div class="ly-nums">
 ${angka('bendera',nf(B.filter(g=>g.ld>=80).length),'Gardu berbeban 80% atau lebih','dari '+nf(B.length)+' gardu','Gardu yang beban puncaknya sudah mencapai batas aman 80% kapasitas trafonya.')}
 ${ntr?angka('tiang',nf(n80),'Trafo berbeban 80% atau lebih','dari '+nf(ntr)+' trafo','Satu gardu induk punya beberapa trafo. Trafo yang penuh bisa membatasi sambungan baru walau gardunya masih longgar.'):''}</div>
 <p class="ly-pk">Ketuk kelompok beban untuk melihat gardunya</p><div class="ly-bins">${kond}</div></section>
 ${SM.length?`<section class="ly-card"><h2>Siang dibanding malam</h2><div class="ly-nums">
 ${angka('malam',nf(longgar)+' dari '+nf(SM.length),'Gardu lebih longgar di malam hari','','Gardu yang beban puncak malamnya lebih rendah daripada beban puncak siangnya. Di gardu seperti ini mengecas malam memakai sisa kapasitas yang lebih besar.')}
 ${angka('kalender',nf(st7(SM.map(g=>g.ps)).med)+'% · '+nf(st7(SM.map(g=>g.pm)).med)+'%','Median beban siang · malam','','Nilai tengah beban puncak siang dan beban puncak malam, dalam persen kapasitas.')}</div></section>`:''}
 <section class="ly-card"><h2>Statistik gardu induk</h2>${tabel7([['Kapasitas (MVA)',st7(G.map(capG).filter(v=>v)),0],['Beban puncak (%)',st7(B.map(g=>g.ld)),1],['Beban puncak siang (%)',st7(SM.map(g=>g.ps)),1],['Beban puncak malam (%)',st7(SM.map(g=>g.pm)),1]])}
 <p class="ly-sub">n = jumlah gardu induk yang datanya ada.</p></section>
 <div class="ly-doors">${pintu('gardu','Gardu tumpuan depo','kuota bila depo memakai truk listrik',null,'colokan')}</div>`}

/* ---------- peta: dua lapisan (depo, jaringan kelistrikan), saringan wilayah, warna depo, insight ---------- */
let MAP=null,LG={},GARIS=null,MK={},PLM=[],LNS=[],LN_W=null,LAPIS={depo:1,grid:1},MATI={gd:1},WARNA='jarak',WILAYAH='',KOTA='',WIL_PETA='|';
/* jaringan kelistrikan memakai satu keluarga warna (biru) supaya tidak tertukar dengan warna status depo */
const KVW=kv=>kv>=500?'#1b2a6b':kv>=275?'#3450b4':kv>=150?'#5f86d8':'#9ab3e6';
const PULAU={'Sumatera':['Aceh','Sumatera Utara','Sumatera Barat','Riau','Kepulauan Riau','Jambi','Bengkulu','Sumatera Selatan','Kepulauan Bangka Belitung','Lampung'],
 'Jawa':['Banten','DKI Jakarta','Jawa Barat','Jawa Tengah','DI Yogyakarta','Jawa Timur'],
 'Kalimantan':['Kalimantan Barat','Kalimantan Tengah','Kalimantan Selatan','Kalimantan Timur','Kalimantan Utara'],
 'Sulawesi':['Sulawesi Utara','Gorontalo','Sulawesi Tengah','Sulawesi Barat','Sulawesi Selatan','Sulawesi Tenggara'],
 'Papua':['Papua Barat Daya','Papua Barat','Papua Tengah','Papua','Papua Pegunungan','Papua Selatan'],
 'Bali dan Nusa Tenggara':['Bali','Nusa Tenggara Barat','Nusa Tenggara Timur'],'Maluku':['Maluku','Maluku Utara']};
/* lima pulau besar; dua gugus kepulauan sisanya tetap dihitung supaya jumlahnya genap se-Indonesia */
const BESAR=['Sumatera','Jawa','Kalimantan','Sulawesi','Papua'],pulauDari=p=>Object.keys(PULAU).find(k=>PULAU[k].includes(p))||'Lainnya';
const KOTAK={'Jabodetabek':[[-6.7,105.9],[-5.9,107.65]]};
const prv=x=>PRN(x.pr||x.provinsi);
/* wilayah: kotak (Jabodetabek), pulau (kumpulan provinsi), atau satu provinsi */
const diW=(x,w)=>{if(!w)return true;if(KOTAK[w]){const [[s,b],[u,t]]=KOTAK[w];return x.lat>=s&&x.lat<=u&&x.lon>=b&&x.lon<=t}return PULAU[w]?PULAU[w].includes(prv(x)):prv(x)===w};
/* kota/kabupaten mempersempit wilayah: bila dipilih, hanya titik di kota/kabupaten itu yang lolos */
const diWil=(x,w=WILAYAH)=>KOTA&&w===WILAYAH?kab(x)===KOTA:diW(x,w),kunciW=()=>WILAYAH+'|'+KOTA;
const semua=()=>L.latLngBounds(D.GI.filter(g=>g.lat!=null).map(g=>[g.lat,g.lon]));
const batasWil=w=>{const k=KOTA&&w===WILAYAH;if(!w&&!k)return semua();if(KOTAK[w]&&!k)return L.latLngBounds(KOTAK[w]);const T=[...D.GI,...D.DP].filter(x=>x.lat!=null&&diWil(x,w)).map(x=>[x.lat,x.lon]);return T.length?L.latLngBounds(T).pad(k?.3:.08):semua()};
const opsiWil=()=>{const o=k=>`<option value="${esc(k)}"${WILAYAH===k?' selected':''}>${esc(k)}</option>`,PR=[...new Set([...D.GI,...D.DP].map(prv))].filter(p=>p!=='Belum diketahui').sort((a,b)=>a.localeCompare(b,'id'));
 return `<option value=""${WILAYAH?'':' selected'}>Seluruh Indonesia</option><optgroup label="Wilayah">${[...Object.keys(KOTAK),...Object.keys(PULAU)].map(o).join('')}</optgroup><optgroup label="Provinsi">${PR.map(o).join('')}</optgroup>`};
/* pilihan kota/kabupaten: hanya yang punya depo atau gardu induk di wilayah terpilih; D.KAB = kabupaten/kota -> provinsi (tools/kab_kota.py) */
const KABP=k=>(D.KAB||{})[k]||'',dasarK=k=>String(k).replace(/^(Kota|Kab\.) /,'');
const kotaWil=()=>{const w=WILAYAH,S=new Set();[...D.GI,...D.DP].forEach(x=>{const k=kab(x);if(k&&(KOTAK[w]?diW(x,w):!w||(PULAU[w]?PULAU[w].includes(KABP(k)):KABP(k)===w)))S.add(k)});return [...S].sort((a,b)=>dasarK(a).localeCompare(dasarK(b),'id')||a.localeCompare(b,'id'))};
const opsiKota=()=>{const K=kotaWil(),n={};D.DP.forEach(d=>{n[kab(d)]=(n[kab(d)]||0)+1});const o=k=>`<option value="${esc(k)}"${KOTA===k?' selected':''}>${esc(k)}${n[k]?' · '+nf(n[k])+' depo':''}</option>`,PR=[...new Set(K.map(KABP))].sort((a,b)=>a.localeCompare(b,'id'));
 return `<option value=""${KOTA?'':' selected'}>Semua kota/kabupaten</option>${PR.length>1?PR.map(p=>`<optgroup label="${esc(p||'Lainnya')}">${K.filter(k=>KABP(k)===p).map(o).join('')}</optgroup>`).join(''):K.map(o).join('')}`};
const pilihW=()=>`<label class="ly-sl"><span>Wilayah</span><select data-wilayah data-lok aria-label="Wilayah">${opsiWil()}</select></label><label class="ly-sl"><span>Kota</span><select data-kota data-lok aria-label="Kota atau kabupaten">${opsiKota()}</select></label>`;
/* warna depo: jarak ke gardu induk (ada untuk semua depo) atau kuota gardu (hanya bila beban gardu terdata) */
const KJ={a:['h','Sampai 2 km','dekat'],b:['k','2–5 km','sedang'],c:['m','5–50 km','jauh'],n:['a','Lebih dari 50 km','di luar jangkauan gardu induk yang terdata']};
const JAUH=50,luar=d=>d.gi_km==null,qdW=d=>luar(d)?'n':qd(d);
/* pola operasi hanya dari diary truk pool tersurvei. Pola dan sektor perkiraan untuk depo yang belum disurvei tidak ditampilkan */
const KP={P:['pP','Pelabuhan','bolak-balik pelabuhan ke depo atau pabrik'],Q:['pQ','Quasi-shuttle','rute tetap, pulang ke pool tiap hari'],R:['pR','Regional (long haul)','antarkota ke banyak tujuan'],L:['a','Pola belum diketahui','']};
const polaD=d=>{const p=String(d.pola_operasi_iesr||'');return /^Pelabuhan/i.test(p)?'P':/^Quasi/i.test(p)?'Q':/^Regional/i.test(p)?'R':'L'};
const kelasJ=d=>luar(d)?'n':d.gi_km<=2?'a':d.gi_km<=5?'b':'c',kelasD=d=>WARNA==='kuota'?qdW(d):WARNA==='citra'?citraD(d):kelasJ(d),KLS=()=>WARNA==='kuota'?QK:WARNA==='citra'?KC:KJ,KUNCI=()=>['a','b','c','n'];
/* cek citra satelit (tools/cek_citra.py): apa yang terlihat dalam radius 60 m dari titik depo. Nama tidak ikut dinilai */
const CS={A:['h','Lahan truk atau terminal terlihat di titik'],B:['k','Gudang atau pabrik berhalaman, truk tidak terlihat jelas'],C:['k','Titik meleset sedikit: lahan truk atau tangki terlihat di dekatnya'],D:['m','Tidak terlihat lahan truk: kantor, ruko, atau rumah'],E:['m','Titik jatuh di jalan, air, atau lahan kosong'],X:['a','Belum bisa dinilai: citra tertutup awan']};
const KC={a:['h','Lahan truk terlihat','fasilitas truk terlihat di titik'],b:['k','Gudang, atau lahan di dekat titik','perlu dicek'],c:['m','Tidak terlihat lahan truk','kantor, ruko, rumah, atau titik meleset'],n:['a','Belum bisa dinilai','citra tertutup awan atau belum dicek']};
const citraD=d=>({A:'a',B:'b',C:'b',D:'c',E:'c'})[d.cs]||'n';
const WRN=[['jarak','Jarak'],['kuota','Kuota'],['citra','Citra']],tbWarna=tb=>`<span class="ly-sgl">Warna depo menurut</span>${WRN.map(([k,l])=>tb('data-warna',k,WARNA===k,l)).join('')}`;
const depoPeta=()=>D.DP.filter(d=>d.lat!=null&&d.lon!=null&&!disurvei(d)),poolWil=w=>{const Lp=lap();return (Lp?Lp.P:[]).filter(a=>{const g=giDari(a.gi,a.prov);return g&&diWil(g,w)})};
const popGI=g=>{const k=qg(g),N=D.DP.filter(d=>d.gi_id===g.id),cap=g.cap||g.mva,sx=g.ld!=null&&cap?Math.max(0,cap*(.8-g.ld/100)):null;
 return `<div class="ly-pop"><b>Gardu induk ${esc(g.n)}</b><br>${esc([g.v?g.v+' kV':'',cap?nf(cap)+' MVA':''].filter(Boolean).join(' · '))}<br>${g.ld!=null?`Beban puncak ${nf(g.ld)}% · sisa ${nf(sx,1)} MVA sampai 80%`:'Beban puncak belum terdata'}<br><span class="ly-pill st-${QG[k][0]}">${QG[k][1]}</span>${N.length?`<br>${nf(N.length)} depo bertumpu di sini (garis putus).`:''}<br><a href="#gi/${encodeURIComponent(g.id)}">Detail gardu ›</a></div>`};
/* profil depo: nama tempat di peta publik, perusahaan bila tertulis, dan bidang usahanya (dari jenis fasilitas).
   Depo yang sudah menjadi pool tersurvei tetap tanpa nama (identitas responden dirahasiakan). */
const BIDANG={'Terminal BBM / tanker':['Distribusi bahan bakar minyak','truk tangki mengantar BBM dari terminal ke SPBU dan industri'],'Depo kontainer':['Depo peti kemas','penumpukan, perbaikan, dan angkutan kontainer ekspor-impor'],
 'Dry port / depo kontainer':['Pelabuhan darat (dry port)','bongkar muat dan penumpukan kontainer di luar pelabuhan'],'Pool trucking kontainer':['Angkutan peti kemas','truk trailer membawa kontainer antara pelabuhan, depo, dan pabrik'],
 'Pool trucking umum':['Angkutan barang umum','jasa truk untuk kargo umum antarkota'],'Pangkalan truk':['Pangkalan truk barang','tempat truk barang umum menunggu muatan dan beristirahat'],
 'Pool dump truck / curah':['Angkutan material curah','dump truck untuk pasir, batu, tanah, dan material konstruksi'],'Pool sewa truk & alat berat':['Sewa truk dan alat berat','penyewaan truk dan alat berat untuk proyek'],
 'Pool truk sampah (pemerintah)':['Angkutan sampah kota','armada truk sampah milik pemerintah daerah'],'Pool car carrier':['Angkutan kendaraan','truk car carrier mengantar kendaraan baru ke dealer'],'Logistik semen / curah':['Logistik semen dan curah','truk semen dan curah dari pabrik ke distributor']};
const NKL=/pertamina|patra\s*niaga/i,rapi=s=>String(s||'').replace(/\bTbbm\b/g,'TBBM').replace(/\bBbm\b/g,'BBM').replace(/\s+/g,' ').replace(/^[\s.,\-–]+|[\s,\-–]+$/g,'');
const namaD=d=>{if(disurvei(d))return 'Depo '+d.id;let s=String(d.nama||'');if(NKL.test(s))s=s.replace(/\bP\.?T\b\.?/ig,' ').replace(/\(\s*persero\s*\)|\bpersero\b/ig,' ').replace(/pertamina|patra\s*niaga/ig,' ');return rapi(s)||'Depo '+d.id};
const usahaD=d=>{if(disurvei(d))return '';const p=String(d.perusahaan||'').trim(),sm=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');let u='';
 if(p&&!/tidak teridentifikasi/i.test(p))u=NKL.test(p)?'':p;else{const m=String(d.nama||'').match(/\b(PT|CV|UD)\b\.?\s*(\S.*)$/i);if(m&&!NKL.test(m[2])&&!/^(emkl|pool|depo|depot|tbbm|terminal|garasi)\b/i.test(m[2])&&m[2].trim().split(/\s+/).length<=5)u=m[1].toUpperCase()+' '+rapi(m[2])}
 return u&&sm(u)!==sm(namaD(d))?u:''};
/* Google Maps: petunjuk arah langsung ke titik depo dari lokasi pengguna (hanya depo peta publik; koordinat pool tersurvei rahasia) */
/* pool survei yang alamatnya boleh terbuka: cari di Google Maps dari teks alamat, dilengkapi kota/kabupaten dan provinsi bila belum disebut */
const gmapsC=a=>{const t=a.almt.toLowerCase(),k=String(a.kab||'').replace(/^(Kabupaten|Kab\.|Kota)\s+/,'');return'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([a.almt,t.includes(k.toLowerCase())?'':a.kab,t.includes(String(a.prov||'').toLowerCase())?'':a.prov].filter(Boolean).join(', '))};
const gmaps=d=>`https://www.google.com/maps/dir/?api=1&destination=${(+d.lat).toFixed(6)},${(+d.lon).toFixed(6)}`,gmapsA=d=>d.lat!=null&&d.lon!=null&&!disurvei(d)?`<a class="pf-gm" href="${gmaps(d)}" target="_blank" rel="noopener">${ic('pin')}<span>Petunjuk arah di Google Maps</span><span class="ly-go" aria-hidden="true">›</span></a>`:'';
/* keanggotaan ASDEKI (tools/impor_asdeki.py): nama anggota, DPW, dan kapasitas/fasilitas hanya bila benar-benar diisi di sumber */
const asFas=a=>[a.f&&a.f.length?'Ada: '+a.f.join(', '):'',a.ft&&a.ft.length?'tidak ada: '+a.ft.join(', '):''].filter(Boolean).join('; '),
 asRing=a=>['DPW '+(a.w||'–'),a.kap?nf(a.kap)+' TEUs':''].filter(Boolean).join(' · '),
 asD=a=>`${esc((a.n||[]).join('; '))}<small>${esc(asRing(a))}${a.kap?' (kapasitas)':''}</small>${asFas(a)?`<small>${esc(asFas(a))}</small>`:''}${a.j?`<small>Kontainer: ${esc(a.j)}</small>`:''}`;
const bidangD=d=>BIDANG[d.tipe_fasilitas]||[d.tipe_fasilitas||'Fasilitas truk',''],lokD=d=>/,/.test(d.lokasi||'')?d.lokasi:kab(d)||d.lokasi||'';
const simbolD=d=>{const t=d.tipe_fasilitas||'';return /BBM/.test(t)?'kg3':/Depo kontainer|Dry port/i.test(t)?'km3':/semen/i.test(t)?'kom':'truk'};
/* grafik kecil: skala jarak (0–2, 2–5, 5–50 km masing-masing sepertiga lebar), beban gardu terhadap batas 80%, kebutuhan terhadap sisa kuota */
const posJ=km=>km<=2?km/2*33.3:km<=5?33.3+(km-2)/3*33.3:km<=JAUH?66.6+(km-5)/(JAUH-5)*33.4:100;
const balok=(pct,cls,tanda)=>`<div class="pf-bar"><span class="${cls}" style="width:${Math.max(2,Math.min(100,pct)).toFixed(1)}%"></span>${tanda!=null?`<u style="left:${tanda}%"></u>`:''}</div>`;
function grafikD(d){const g=D.GI.find(x=>x.id===d.gi_id),cap=g&&(g.cap||g.mva),km=d.gi_km??d.gi_jauh_km,jauh=d.gi_jauh_km!=null;
 return `${km!=null?`<div class="pf-g"><p><span>Jarak ke gardu induk</span><b>${jarak(km)}</b></p><div class="pf-sk"><span class="q-a"></span><span class="q-b"></span><span class="q-c"></span><u style="left:${posJ(km).toFixed(1)}%"></u></div><div class="pf-ax"><span>0</span><span>2 km</span><span>5 km</span><span>${JAUH} km</span></div>
 <p class="pf-k">${jauh?`Di luar jangkauan gardu induk yang terdata. Gardu terdata terdekat: ${esc(d.gi_jauh_n||'–')}`:`Gardu induk terdekat: ${g?`<a href="#gi/${encodeURIComponent(g.id)}">${esc(g.n)}</a>`:esc(d.gi_n||'–')}${g?esc([g.v?' · '+g.v+' kV':'',cap?' · '+nf(cap)+' MVA':''].join('')):''}`}</p></div>`:''}
 ${g&&g.ld!=null?`<div class="pf-g"><p><span>Beban puncak gardu induk</span><b>${nf(g.ld)}%</b></p>${balok(g.ld,g.ld>=80?'q-c':'q-a',80)}<p class="pf-k">Garis tegak: batas aman 80%</p></div>`:''}`}
const popDP=d=>{const u=usahaD(d),b=bidangD(d),p=kelasD(d),h='#depo/'+encodeURIComponent(d.id);
 return `<div class="ly-pop pf"><a class="pf-a" href="${h}"><span class="pf-h"><span class="pf-ik q-${p}">${ic(simbolD(d))}</span><span class="pf-t"><b>${esc(namaD(d))}</b><small>${esc([d.id,d.tipe_fasilitas].filter(Boolean).join(' · '))}</small></span></span>
 <span class="pf-r">${ic('pin')}<span>${esc(lokD(d))}${d.provinsi?`, <span data-lok>${esc(d.provinsi)}</span>`:''}</span></span>${u?`<span class="pf-r">${ic('gedung')}<span>${esc(u)}</span></span>`:''}
 <span class="pf-r">${ic('tas')}<span><b>${esc(b[0])}</b>${b[1]?': '+esc(b[1]):''}</span></span>${d.as?`<span class="pf-r">${ic('gedung')}<span><b>Anggota ASDEKI</b> · ${esc(asRing(d.as))}</span></span>`:''}</a>
 ${grafikD(d)}${gmapsA(d)}
 <p class="pf-f"><a href="${h}">Detail depo ›</a><a href="#peta/${encodeURIComponent(d.id)}/sat">Citra satelit ›</a></p><p class="pf-f"><span>Sumber: ${esc(d.sumber||'peta publik')}</span></p></div>`};
function laba(g){GARIS.clearLayers();D.DP.filter(d=>d.gi_id===g.id&&d.lat!=null).forEach(d=>L.polyline([[g.lat,g.lon],[d.lat,d.lon]],{color:'#13212e',weight:1.6,dashArray:'4 5',opacity:.8,interactive:false}).addTo(GARIS))}
function garisDP(d){GARIS.clearLayers();if(d.gi_lat!=null)L.polyline([[d.lat,d.lon],[d.gi_lat,d.gi_lon]],{color:'#0e6f73',weight:3,interactive:false}).bindTooltip(jarak(d.gi_km),{permanent:true,direction:'center',className:'ly-jarak'}).addTo(GARIS);
 if(d.gd_lat!=null)L.polyline([[d.lat,d.lon],[d.gd_lat,d.gd_lon]],{color:'#b8860b',weight:2,dashArray:'3 4',interactive:false}).addTo(GARIS)}
const ikonD=k=>L.divIcon({className:'ly-dp q-'+k,html:'',iconSize:[16,16]}),sak=(l,on)=>{if(on){if(!MAP.hasLayer(l))l.addTo(MAP)}else if(MAP.hasLayer(l))MAP.removeLayer(l)};
/* peta dasar: 'peta' (jalan) atau 'sat' (citra satelit) */
let DASAR='peta',TANDA=null;const UBIN={};
function dasar(k){if(k)DASAR=k;if(!MAP)return;Object.keys(UBIN).forEach(n=>sak(UBIN[n],n===DASAR));MAP.getContainer().classList.toggle('sat',DASAR==='sat');
 const c=$('ly-dasar');if(c)c.querySelectorAll('button').forEach(b=>{const on=b.dataset.dasar===DASAR;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
function petaBuat(){if(MAP||!window.L)return;MAP=L.map('ly-map',{zoomControl:true,minZoom:3,maxZoom:18,zoomSnap:.5,preferCanvas:false});MAP.attributionControl.setPrefix('');
 UBIN.peta=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'});
 /* citra satelit untuk memeriksa sendiri apakah sebuah titik memang lahan truk; nama tempat ditumpangkan agar tetap bisa dikenali */
 const esri='https://server.arcgisonline.com/ArcGIS/rest/services/';UBIN.sat=L.layerGroup([L.tileLayer(esri+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:19,attribution:'Citra &copy; Esri, Maxar, Earthstar Geographics'}),L.tileLayer(esri+'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:19,zIndex:2})]);
 TANDA=L.layerGroup().addTo(MAP);dasar();
 L.control.scale({imperial:false,position:'bottomright'}).addTo(MAP);const cv=L.canvas({padding:.3,tolerance:4});
 LG.ln=L.layerGroup();LG.gd=L.layerGroup();GARIS=L.layerGroup().addTo(MAP);
 (D.LN||[]).map(([kv,p])=>L.polyline(p.map(c=>[c[1],c[0]]),{renderer:cv,color:KVW(kv),weight:kv>=500?2.4:kv>=275?1.8:kv>=150?1.1:.9,opacity:.8,interactive:false})).forEach(pl=>LNS.push([pl,pl.getBounds()]));
 (D.GD||[]).forEach(([x,y,n,kv,ld,ws])=>L.circleMarker([y,x],{renderer:cv,radius:2+Math.min(7,Math.sqrt(n)),stroke:false,fillColor:ld==null?'#b9c2cb':ld>=80?'#dc2626':ld>=50?'#f59e0b':'#7fbf9a',fillOpacity:.6})
  .bindPopup(`<div class="ly-pop"><b>${nf(n)} gardu distribusi</b> dalam sel ±2,8 km<br>Kapasitas ${nf(kv)} kVA · median beban ${ld==null?'–':nf(ld)+'%'}<br>Berbeban 80% atau lebih: ${nf(ws)} gardu</div>`).addTo(LG.gd));
 /* gardu induk: kotak berbingkai biru; ukuran = kapasitas, isi = beban puncak (warna = kuota), kotak putih = beban belum ada */
 D.GI.forEach(g=>{if(g.lat==null||g.lon==null)return;const k=qg(g),z=Math.round(9+Math.min(9,Math.sqrt(capG(g))/2.2)),f=g.ld!=null?Math.max(12,Math.min(100,g.ld)):0;
  MK[g.id]=L.marker([g.lat,g.lon],{icon:L.divIcon({className:'ly-gi q-'+k+(g.ld==null?' kosong':''),html:`<span><b style="height:${f}%"></b></span>`,iconSize:[z,z]}),title:'Gardu induk '+g.n,keyboard:false})
   .bindPopup(()=>popGI(g),{maxWidth:300}).on('popupopen',()=>laba(g)).on('popupclose',()=>GARIS.clearLayers())});
 depoPeta().forEach(d=>{const k=kelasD(d);MK[d.id]=L.marker([d.lat,d.lon],{icon:ikonD(k),title:'Depo '+d.id,keyboard:false,zIndexOffset:500})
   .bindPopup(m=>{/* tinggi kartu mengikuti tinggi peta (ponsel): isinya bisa digulir, kepalanya tidak tertutup ringkasan */const o=m.getPopup().options,hp=matchMedia('(max-width:640px)').matches;o.maxHeight=Math.max(200,MAP.getSize().y-(hp?132:40));o.autoPanPaddingTopLeft=L.point(8,hp?58:8);return popDP(d)},{maxWidth:300,minWidth:250}).on('popupopen',()=>garisDP(d)).on('popupclose',()=>GARIS.clearLayers());MK[d.id]._k=k});
 petaPool();MAP.fitBounds(semua(),{padding:[10,10]});MAP.on('zoomend',tataPool);MAP.on('moveend',()=>{MAP.getContainer().classList.toggle('jauh',MAP.getZoom()<8);legenda();ringkas()})}
function petaPool(){if(!MAP)return;PLM.forEach(([m])=>MAP.removeLayer(m));PLM=[];const Lp=lap();(Lp?Lp.P:[]).forEach(a=>{const g=giDari(a.gi,a.prov);if(!g)return;
 /* koordinat pool tidak dimuat (rahasia): logo diletakkan di samping gardu induk terdekatnya */
 PLM.push([L.marker([g.lat+.012,g.lon+.012],{icon:L.divIcon({className:'ly-pl st-'+poolSt(a.pool),html:`<span>${ic('pool')}${esc(a.pool)}</span>`,iconSize:null,iconAnchor:[0,0]}),title:'Pool '+a.pool,zIndexOffset:1000}).on('click',()=>{location.hash='#pool/'+a.pool}),g])})}
/* label pool yang bertumpuk pada perbesaran sekarang disusun ke bawah, supaya tiap label terbaca dan bisa diketuk */
function tataPool(){if(!MAP)return;const S=[];PLM.filter(([m])=>MAP.hasLayer(m)).map(([m])=>({m,p:MAP.latLngToLayerPoint(m.getLatLng())})).sort((a,b)=>a.p.y-b.p.y||a.p.x-b.p.x).forEach(({m,p})=>{let y=p.y,t;while(t=S.find(o=>Math.abs(o.x-p.x)<84&&Math.abs(o.y-y)<30))y=t.y+30;S.push({x:p.x,y});
 m.options.icon.options.iconAnchor=[0,p.y-y];const e=m.getElement();if(e)e.style.marginTop=(y-p.y)+'px'})}
/* menyamakan isi peta dengan saringan: lapisan, kelas yang dimatikan di keterangan, wilayah, dan warna depo */
function segar(){if(!MAP)return;const T=new Set(WILAYAH||KOTA?D.DP.filter(d=>diWil(d)).map(d=>d.gi_id):[]);
 depoPeta().forEach(d=>{const m=MK[d.id];if(!m)return;const k=kelasD(d);if(m._k!==k){m._k=k;m.setIcon(ikonD(k))}sak(m,!!LAPIS.depo&&!MATI['d'+k]&&diWil(d))});
 /* gardu induk di luar wilayah tetap tampil bila menjadi tumpuan depo di wilayah itu */
 D.GI.forEach(g=>{const m=MK[g.id];if(m)sak(m,!!LAPIS.grid&&!MATI['g'+qg(g)]&&(diWil(g)||T.has(g.id)))});
 /* transmisi: hanya ruas yang menyentuh wilayah terpilih */
 if(LN_W!==kunciW()){LN_W=kunciW();const B=WILAYAH||KOTA?batasWil(WILAYAH):null;LG.ln.clearLayers();LNS.forEach(([pl,bb])=>{if(!B||B.intersects(bb))LG.ln.addLayer(pl)})}
 PLM.forEach(([m,g])=>sak(m,!!LAPIS.depo&&!MATI.p&&diWil(g)));tataPool();sak(LG.ln,!!LAPIS.grid&&!MATI.ln);sak(LG.gd,!!LAPIS.grid&&!MATI.gd);
 MAP.getContainer().classList.toggle('jauh',MAP.getZoom()<8);legenda();ringkas()}
const bukaAwal=el=>{const b=el.dataset.b?!!(el.querySelector('details')||{}).open:!matchMedia('(max-width:640px)').matches;el.dataset.b=1;return b};
function saring(){const el=$('ly-saring');if(!el)return;const tb=(attr,k,on,isi)=>`<button type="button" class="${on?'on':''}" ${attr}="${k}" aria-pressed="${!!on}">${isi}</button>`;
 el.innerHTML=`<div class="ly-sg lapis" role="group" aria-label="Lapisan peta">${tb('data-lapis','depo',LAPIS.depo,'<i class="lg-dp q-a"></i><span>Depo</span>')}${tb('data-lapis','grid',LAPIS.grid,'<i class="lg-gi q-n"></i><span>Jaringan kelistrikan</span>')}</div>
 ${pilihW()}
 <div class="ly-sg" role="group" aria-label="Warna depo menurut">${tbWarna(tb)}</div>
 <a class="ly-kd" href="#daftar">${ic('database')}<span>Lihat daftar</span></a>`}
function legenda(){const L0=$('ly-leg');if(!L0||!MAP)return;const b=MAP.getBounds(),nd={a:0,b:0,c:0,n:0,P:0,Q:0,R:0,L:0},ng={a:0,b:0,c:0,n:0},K=KLS();
 depoPeta().forEach(d=>{if(diWil(d)&&b.contains([d.lat,d.lon]))nd[kelasD(d)]++});D.GI.forEach(g=>{if(g.lat!=null&&diWil(g)&&b.contains([g.lat,g.lon]))ng[qg(g)]++});const np=PLM.filter(([m,g])=>diWil(g)&&b.contains(m.getLatLng())).length;
 const it=(k,cls,l)=>`<button type="button" class="ly-li${MATI[k]?'':' on'}" data-lap="${k}" aria-pressed="${!MATI[k]}"><i class="${cls}"></i>${l}</button>`,Q=['a','b','c','n'];
 L0.innerHTML=`<details${bukaAwal(L0)?' open':''}><summary>Keterangan peta</summary>
 ${LAPIS.depo?`<p class="ly-lj">Depo</p>${it('p','lg-pl','Pool tersurvei · '+np)}<p class="ly-lh">${WARNA==='kuota'?`Depo terpetakan, menurut kuota gardu bila tiap depo memakai ${nf(skn().n)} truk listrik`:WARNA==='citra'?'Depo terpetakan, menurut cek citra satelit: apa yang terlihat dalam 60 m dari titik':'Depo terpetakan, menurut jarak ke gardu induk terdekat'}</p>${KUNCI().filter(k=>WARNA==='kuota'||!/[nL]/.test(k)||nd[k]).map(k=>it('d'+k,'lg-dp q-'+k,K[k][1]+' · '+nd[k])).join('')}`:''}
 ${LAPIS.grid?`<p class="ly-lj">Jaringan kelistrikan</p><p class="ly-lh">Gardu induk: makin besar kotak makin besar kapasitasnya; isi kotak setinggi beban puncaknya</p>${Q.map(k=>it('g'+k,'lg-gi q-'+k+(k==='n'?' kosong':''),QG[k][1]+' · '+ng[k])).join('')}${it('ln','lg-ln','Transmisi 500 · 275 · 150 · 70 kV')}${it('gd','lg-gd','Gardu distribusi 20 kV')}`:''}
 <p class="ly-lh">Angka mengikuti yang tampak di peta. Ketuk baris untuk menyembunyikan.</p></details>`}
/* insight untuk sekumpulan depo (P), gardu induk (G), dan pool tersurvei (PL): dipakai peta dan layar Daftar */
/* ringkasan peta sebagai poin "Label : nilai"; tiap poin bisa diketuk langsung ke layar rinciannya */
const rp=(h,k,l,v,stk)=>`<a class="ly-rp" href="#${h}">${ic(k)}<span class="ly-rpt"><small>${esc(l)}</small>${stk||''}<b>${v}</b></span><span class="ly-go" aria-hidden="true">›</span></a>`;
const stk=(K,n,cls)=>`<span class="ly-stk" aria-hidden="true">${K.filter(k=>n[k]).map(k=>`<span class="${cls||'q-'}${k}" style="flex:${n[k]}">${n[k]}</span>`).join('')}</span>`;
function insight(P,G,PL){if(!P.length&&!G.length)return '<p>Tidak ada depo atau gardu induk di sini. Geser peta atau ganti wilayah.</p>';
 const kj={a:0,b:0,c:0,n:0},kq={a:0,b:0,c:0,n:0},T={};P.forEach(d=>{kj[kelasJ(d)]++;kq[qdW(d)]++;if(d.gi_id)T[d.gi_id]=(T[d.gi_id]||0)+1});
 const km=P.filter(d=>!luar(d)).sort((x,y)=>x.gi_km-y.gi_km),jauh=km[km.length-1];
 const cap=G.reduce((s,g)=>s+capG(g),0),GL=G.filter(g=>g.ld!=null),g80=GL.filter(g=>g.ld>=80).length,A=[];
 if(km.length)A.push(rp('jaringan/jarak','pin','Jarak depo ke gardu induk',`${nf(kj.a)} dalam 2 km${kj.b?` · ${nf(kj.b)} 2–5 km`:''}${kj.c?` · ${nf(kj.c)} 5–${JAUH} km`:''}${kj.n?` · ${nf(kj.n)} di luar jangkauan`:''}<small>Median ${jarak(km[Math.floor(km.length/2)].gi_km)} ke gardu induk terdekat${km.length>1?` · terjauh ${esc(jauh.id)} (${jarak(jauh.gi_km)})`:''}</small>`,stk(['a','b','c','n'],kj)));
 else if(P.length)A.push(rp('jaringan/jarak','pin','Jarak depo ke gardu induk',`${nf(P.length)} depo lebih dari ${JAUH} km<small>listrik umumnya dari sistem kelistrikan setempat</small>`));
 if(P.length){const nt={};P.forEach(d=>{const k=d.tipe_fasilitas||'Fasilitas truk';nt[k]=(nt[k]||0)+1});const S=Object.entries(nt).sort((x,y)=>y[1]-x[1]);
  A.push(rp('jaringan/fasilitas','depo','Jenis fasilitas terbanyak',S.slice(0,2).map(([k,v])=>`${esc(k)} (${nf(v)})`).join('<br>')))}
 else A.push('<p class="ly-note">Belum ada depo terpetakan di sini.</p>');
 if(G.length)A.push(rp('jaringan/beban','gi','Gardu induk',`${nf(G.length)} gardu induk, kapasitas ${nf(cap)} MVA<small>${GL.length?`beban terdata ${nf(GL.length)} gardu · ${g80?`${nf(g80)} berbeban 80% atau lebih`:'tidak ada yang berbeban 80% atau lebih'}`:'beban belum terdata; baru kapasitasnya'}</small>`));
 if(kq.a+kq.b+kq.c)A.push(rp('gardu','colokan',`Kuota gardu (${nf(skn().n)} truk listrik per depo)`,`cukup ${nf(kq.a)}${kq.b?` · mepet ${nf(kq.b)}`:''}${kq.c?` · kurang ${nf(kq.c)}`:''} depo${kq.n?`<small>${nf(kq.n)} depo belum bisa dinilai (beban gardu belum terdata atau gardunya terlalu jauh)</small>`:''}`,stk(['a','b','c','n'],kq)));
 return `<div class="ly-rps">${A.join('')}</div>`}
function ringkas(){const el=$('ly-ring');if(!el||!MAP)return;const b=MAP.getBounds(),dlm=x=>x.lat!=null&&b.contains([x.lat,x.lon]);
 const P=LAPIS.depo?depoPeta().filter(d=>!MATI['d'+kelasD(d)]&&diWil(d)&&dlm(d)):[],G=LAPIS.grid?D.GI.filter(g=>!MATI['g'+qg(g)]&&diWil(g)&&dlm(g)):[],PL=LAPIS.depo&&!MATI.p?poolWil().filter(a=>dlm(giDari(a.gi,a.prov))):[];
 el.innerHTML=`<details${bukaAwal(el)?' open':''}><summary>Di tampilan ini: ${nf(P.length)} depo</summary>${WILAYAH||KOTA?`<p class="ly-wl">Wilayah: <b data-lok>${esc([KOTA,WILAYAH].filter(Boolean).join(', '))}</b></p>`:''}${insight(P,G,PL)}
 <a class="ly-tbl" href="#jaringan">${ic('database')}<span>Depo dan gardu nasional</span><span class="ly-go" aria-hidden="true">›</span></a><a class="ly-tbl" href="#gardu">${ic('gi')}<span>Gardu tumpuan depo</span><span class="ly-go" aria-hidden="true">›</span></a></details>`}
function terapW(){document.querySelectorAll('#ly select[data-wilayah]').forEach(s=>{s.value=WILAYAH});document.querySelectorAll('#ly select[data-kota]').forEach(s=>{s.innerHTML=opsiKota()});
 if(rute().split('/')[0]==='peta'&&MAP){WIL_PETA=kunciW();MAP.closePopup();segar();MAP.flyToBounds(batasWil(WILAYAH),{duration:.8,maxZoom:13})}else tampil()}
function setWilayah(w){WILAYAH=w||'';KOTA='';terapW()}
function setKota(k){KOTA=k||'';terapW()}
function peta(fokus,mode){petaBuat();saring();if(!MAP)return;const sat=mode==='sat';if(sat)dasar('sat');setTimeout(()=>{MAP.invalidateSize();TANDA.clearLayers();const d=fokus&&D.DP.find(x=>x.id===fokus),g=d||!fokus?null:D.GI.find(x=>x.id===fokus),t=d||g;
 if(t&&t.lat!=null&&sat&&!(d&&disurvei(d))){if(!diWil(t)){WILAYAH='';KOTA='';WIL_PETA='|'}LAPIS[d?'depo':'grid']=1;delete MATI[d?'d'+kelasD(d):'g'+qg(g)];saring();segar();MAP.closePopup();MAP.setView([t.lat,t.lon],18);
  /* lingkaran 60 m: radius yang dinilai saat memeriksa citra */L.circle([t.lat,t.lon],{radius:60,color:'#fff',weight:3,fill:false,interactive:false}).addTo(TANDA);L.circle([t.lat,t.lon],{radius:60,color:'#dc2626',weight:1.5,dashArray:'6 5',fill:false,interactive:false}).addTo(TANDA);return}
 if(t&&t.lat!=null){/* yang dituju harus tampak: wilayah, lapisan, dan kelasnya dinyalakan */if(!diWil(t)){WILAYAH='';KOTA='';WIL_PETA='|'}LAPIS[d?'depo':'grid']=1;delete MATI[d?'d'+kelasD(d):'g'+qg(g)];saring();segar();MAP.setView([t.lat,t.lon],d?14:13);const m=MK[t.id];if(m&&MAP.hasLayer(m))setTimeout(()=>m.openPopup(),60);return}
 if(WIL_PETA!==kunciW()){WIL_PETA=kunciW();MAP.fitBounds(batasWil(WILAYAH),{padding:[10,10],maxZoom:13})}segar()},30)}

/* ---------- daftar: versi daftar dari peta, memakai saringan wilayah dan warna yang sama ---------- */
let TABD='depo',FLD='';
function daftar(){const K=KLS(),P=D.DP.filter(d=>diWil(d)),G=D.GI.filter(g=>diWil(g)),N={};D.DP.forEach(d=>{if(d.gi_id)N[d.gi_id]=(N[d.gi_id]||0)+1});
 const tb=(attr,k,on,isi)=>`<button type="button" class="${on?'on':''}" ${attr}="${k}" aria-pressed="${!!on}">${isi}</button>`,isD=TABD!=='gi',kl=x=>isD?kelasD(x):qg(x),KK=isD?K:QG,nk={a:0,b:0,c:0,n:0,P:0,Q:0,R:0,L:0};(isD?P:G).forEach(x=>nk[kl(x)]++);
 if(FLD&&!nk[FLD])FLD='';const V=(isD?P:G).filter(x=>!FLD||kl(x)===FLD),grup={};V.forEach(x=>(grup[prv(x)]=grup[prv(x)]||[]).push(x));
 const pin=x=>`<a class="ly-pin" href="#peta/${encodeURIComponent(x.id)}" title="Lihat ${isD?esc(x.id):'gardu induk '+esc(x.n)} di peta">${ic('pin')}</a>`;
 const rD=d=>`<div class="ly-row2"><a class="ly-row st-${K[kelasD(d)][0]}" href="#depo/${encodeURIComponent(d.id)}">${ic('depo')}<b>${esc(d.id)}</b><span>${esc([d.tipe_fasilitas,lokD(d),d.gi_n?'GI '+d.gi_n:''].filter(Boolean).join(' · '))}</span><em>${jarak(d.gi_km)}</em></a>${d.lat!=null&&!disurvei(d)?pin(d):''}</div>`;
 const rG=g=>`<div class="ly-row2"><a class="ly-row st-${QG[qg(g)][0]}" href="#gi/${encodeURIComponent(g.id)}">${ic('gi')}<b>${esc(g.n)}</b><span>${esc([g.v?g.v+' kV':'',g.ld!=null?'beban puncak '+nf(g.ld)+'%':'beban belum ada',N[g.id]?nf(N[g.id])+' depo':''].filter(Boolean).join(' · '))}</span><em>${capG(g)?nf(capG(g))+' MVA':'–'}</em></a>${g.lat!=null?pin(g):''}</div>`;
 const urut=isD?(a,b)=>(a.gi_km??1e9)-(b.gi_km??1e9):(a,b)=>(N[b.id]||0)-(N[a.id]||0)||capG(b)-capG(a);
 return `<h1 class="ly-h">Daftar depo dan gardu</h1><p class="ly-sub">${nf(P.length)} depo dan ${nf(G.length)} gardu induk ${KOTA?'di kota/kabupaten yang dipilih':WILAYAH?'di wilayah yang dipilih':'di seluruh Indonesia'}. Ketuk baris untuk rinciannya, atau tanda lokasi di kanan untuk melihat letaknya di peta.</p>
 <div class="ly-saring dft">${pilihW()}
 <div class="ly-sg" role="group" aria-label="Isi daftar">${tb('data-tabd','depo',isD,'Depo · '+nf(P.length))}${tb('data-tabd','gi',!isD,'Gardu induk · '+nf(G.length))}</div>
 <a class="ly-kd" href="#peta">${ic('peta')}<span>Lihat di peta</span></a></div>
 <section class="ly-card"><h2>Insight</h2>${insight(P,G,poolWil())}</section>
 ${isD?`<div class="ly-sg wrn" role="group" aria-label="Warna depo menurut">${tbWarna(tb)}</div>`:''}
 <div class="ly-chips" role="group" aria-label="Saring daftar">${(isD?KUNCI():['a','b','c','n']).filter(k=>nk[k]).map(k=>`<button type="button" class="ly-chip st-${KK[k][0]}${FLD===k?' on':''}" data-fld="${k}" aria-pressed="${FLD===k}"><i></i>${KK[k][1]} · ${nf(nk[k])}</button>`).join('')}</div>
 ${V.length?Object.entries(grup).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'id')).map(([pr,X])=>`<p class="ly-pk"><span data-lok>${esc(pr)}</span> · ${nf(X.length)} ${isD?'depo':'gardu induk'}</p><div class="ly-list">${X.sort(urut).map(isD?rD:rG).join('')}</div>`).join(''):`<p class="ly-note">${isD?'Belum ada depo terpetakan di wilayah ini.':'Tidak ada gardu induk di wilayah ini.'}</p>`}`}

/* ---------- depo anggota ASDEKI: yang punya titik menaut ke Detail depo; yang belum punya titik hanya dicatat ---------- */
function asdekiLayar(){const A=D.ASD||[],N=A.length,byId={};D.DP.forEach(d=>byId[d.id]=d);const P=A.filter(a=>a.dp&&byId[a.dp]),T=A.filter(a=>!a.dp||!byId[a.dp]);
 const sm=P.filter(a=>!/^ASDEKI/.test(byId[a.dp].sumber||'')).length,ov=P.filter(a=>/Overture/.test(byId[a.dp].sumber||'')&&/^ASDEKI/.test(byId[a.dp].sumber||'')).length,as=P.length-sm-ov,nk=new Set(A.map(a=>a.k)).size;
 const grup={};A.forEach(a=>(grup[a.w||'Lainnya']=grup[a.w||'Lainnya']||[]).push(a));
 const row=(a,i)=>{const d=a.dp&&byId[a.dp],ket=[a.k,a.kap?nf(a.kap)+' TEUs':''].filter(Boolean).join(' · ');
  return d?`<a class="ly-row ly-row-as st-h" href="#depo/${encodeURIComponent(d.id)}" style="--i:${Math.min(i,20)}">${ic('km3')}<b>${esc(a.n)}<small>${esc(ket)}</small></b><span></span><em>${esc(d.id)}</em></a>`:`<div class="ly-row ly-row-as ly-row-tt" style="--i:${Math.min(i,20)}"><span></span><b>${esc(a.n)}<small>${esc(ket)}</small></b><span></span><em>belum ada titik</em></div>`};
 return `<h1 class="ly-h">Depo anggota ASDEKI</h1><p class="ly-sub">${nf(N)} depo kontainer anggota Asosiasi Depo Kontainer Indonesia (ASDEKI) di ${nf(nk)} kota, menurut basis data anggota ASDEKI.</p>
 <section class="ly-card"><h2>Titik di peta</h2><div class="ly-nums">${angka('peta',nf(P.length),'Ada di peta',`dari ${nf(N)} depo`,`${nf(as)} memakai koordinat dari ASDEKI, ${nf(ov)} memakai titik tempat bernama sama di Overture Maps pada kota yang sama, dan ${nf(sm)} sudah ada di peta dari sumber lain (titiknya berjarak kurang dari 120 m, atau namanya sama).`)}${angka('pin',nf(T.length),'Belum ada titik','tidak tampil di peta','Basis data ASDEKI tidak memuat koordinat depo ini dan tidak ada tempat bernama sama di kota itu pada peta publik, atau titik yang ada gagal cek citra satelit (jatuh di jalan, permukiman, atau gedung kantor). Jaraknya ke gardu induk baru bisa dihitung setelah titiknya diketahui.')}</div>
 <p class="ly-sub">Kapasitas (TEUs) dan fasilitas hanya ditampilkan bila diisi di sumber. Kapasitas 2.500 TEUs dengan semua fasilitas "Ya" adalah isian bawaan formulir, jadi tidak ditampilkan. Kontak (telepon, email) tidak dimuat.</p></section>
 <section class="ly-card"><h2>Kaitan dengan pemetaan depo dan pool truk</h2><ul class="ly-ul">
 <li><b>Simpul tetap truk kontainer.</b> Truk trailer kontainer (HDV) mengambil kontainer kosong di depo sebelum memuat barang ekspor, dan mengembalikannya ke depo setelah bongkar barang impor. Jadi depo kontainer adalah tujuan tetap di rute truk ini, selain pelabuhan dan pabrik, dan muncul di diary sebagai tempat singgah.</li>
 <li><b>Tempat truk menunggu.</b> Truk antre di gerbang dan lahan depo saat bongkar-muat kontainer. Tempat seperti ini, bersama pool tempat truk parkir malam, adalah calon lokasi pengisian daya, sehingga tiap depo diberi jarak ke gardu induk terdekat seperti depo lain di peta.</li>
 <li><b>Daftar resmi menambah ketelitian peta.</b> Peta publik hanya memuat tempat yang kebetulan terdaftar di peta daring. Daftar anggota ASDEKI adalah daftar asosiasi, jadi depo yang belum ada di peta publik ikut tercatat. Tiap titik baru dibuktikan dengan cek citra satelit; titik yang jatuh di jalan, permukiman, atau gedung kantor tidak dipakai.</li>
 <li><b>Yang belum punya titik</b> menjadi daftar kerja lapangan: koordinatnya bisa diminta ke DPW ASDEKI atau diambil saat survei, lalu dimasukkan lewat <code>tools/impor_asdeki.py</code>.</li></ul></section>
 ${Object.entries(grup).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'id')).map(([w,X])=>`<p class="ly-pk">DPW ${esc(w)} · ${nf(X.length)} depo</p><div class="ly-list">${X.sort((a,b)=>(!a.dp-!b.dp)||a.k.localeCompare(b.k,'id')||a.n.localeCompare(b.n,'id')).map(row).join('')}</div>`).join('')}`}

/* ---------- jenis fasilitas dan sebaran depo terpetakan (nasional atau wilayah terpilih). Hanya data peta; pola pool dari diary ---------- */
function fasilitasDepo(){const P=D.DP.filter(d=>diWil(d)),N=P.length,PL=poolWil(),np=new Set(P.map(prv)).size,hit=f=>{const o={};P.forEach(d=>{const k=f(d);(o[k]=o[k]||[]).push(d)});return Object.entries(o).sort((a,b)=>b[1].length-a[1].length)};
 const lk=X=>X.slice().sort((a,b)=>a.id.localeCompare(b.id,'id',{numeric:true})).map(d=>`<a class="ly-lk" href="#depo/${encodeURIComponent(d.id)}">${esc(d.id)} · ${esc(kab(d))}</a>`).join(''),bins=(R,cls)=>`<div class="ly-bins">${R.map(([k,X])=>kelompok(k,X.length,N,lk(X),typeof cls==='function'?cls(k):cls)).join('')}</div>`;
 /* sebaran: seluruh Indonesia = lima pulau besar lalu gugus kepulauan, tiap pulau diikuti semua provinsinya (yang kosong ikut tampil); satu provinsi = per kabupaten/kota */
 const n0=v=>v?nf(v):'–',top=X=>{const o={};X.forEach(d=>{const k=d.tipe_fasilitas||'Belum diketahui';o[k]=(o[k]||0)+1});const t=Object.entries(o).sort((x,y)=>y[1]-x[1])[0];return t?`${esc(t[0])} (${nf(t[1])})`:'–'};
 const tr=(nama,X,cls)=>`<tr${cls?` class="${cls}"`:''}>${nama}<td>${n0(X.length)}</td><td>${top(X)}</td></tr>`,diP=p=>P.filter(d=>prv(d)===p);
 const satuProv=KOTA||(WILAYAH&&!PULAU[WILAYAH]&&!KOTAK[WILAYAH]),PLS=WILAYAH?(PULAU[WILAYAH]?[WILAYAH]:[]):[...BESAR,...Object.keys(PULAU).filter(k=>!BESAR.includes(k))];
 const kosong=PLS.flatMap(k=>PULAU[k]).filter(p=>!diP(p).length),tbProv=p=>{const X=diP(p);return tr(`<td class="prv" data-lok>${X.length?`<button type="button" class="ly-tb" data-kewil="${esc(p)}">${esc(p)}</button>`:esc(p)}</td>`,X,X.length?'':'nol')};
 const isiSB=satuProv?hit(kab).map(([k,X])=>tr(`<td class="prv" data-lok>${k&&!KOTA?`<button type="button" class="ly-tb" data-kekota="${esc(k)}">${esc(k)}</button>`:esc(k||'Belum diketahui')}</td>`,X)).join(''):PLS.length?PLS.map(k=>tr(`<td><b>${BESAR.includes(k)?'Pulau ':''}${esc(k)}</b></td>`,P.filter(d=>PULAU[k].includes(prv(d))),'plu')+PULAU[k].map(tbProv).join('')).join(''):hit(prv).map(([k])=>tbProv(k)).join('');
 const jdSB=satuProv?'Sebaran per kabupaten dan kota':'Sebaran per pulau dan provinsi',ringSB=!WILAYAH?`<p>Lima pulau besar: ${BESAR.map(k=>`${esc(k)} <b>${nf(P.filter(d=>PULAU[k].includes(prv(d))).length)}</b>`).join(', ')}; kepulauan lain <b>${nf(P.filter(d=>!BESAR.includes(pulauDari(prv(d)))).length)}</b>. ${kosong.length?`${nf(kosong.length)} dari ${nf(PLS.flatMap(k=>PULAU[k]).length)} provinsi belum punya depo terpetakan.`:'Semua provinsi punya depo terpetakan.'} Ketuk nama provinsi untuk melihat rinciannya.</p>`:satuProv?(KOTA?'':'<p>Ketuk nama kabupaten atau kota untuk melihat rinciannya.</p>'):'<p>Ketuk nama provinsi untuk melihat rinciannya.</p>';
 const Lp=lap(),polaPool=a=>{const T=truk().filter(t=>t.pool===a.pool),n={};T.forEach(t=>(t.polas||[]).forEach(k=>n[k]=(n[k]||0)+1));const k=Object.entries(n).sort((x,y)=>y[1]-x[1])[0];return k?(KP[k[0]]||[0,k[0]])[1]:'pola belum ada'};
 return `<h1 class="ly-h">Jenis fasilitas depo</h1><p class="ly-sub">${nf(N)} depo terpetakan di ${nf(np)} provinsi${WILAYAH||KOTA?' pada wilayah yang dipilih':''}. ${Lp&&Lp.P.length?nf(Lp.P.length)+' pool sudah disurvei.':''}</p>
 <div class="ly-saring dft">${pilihW()}<a class="ly-kd" href="#daftar">${ic('database')}<span>Lihat daftar</span></a><a class="ly-kd rapat" href="#peta">${ic('peta')}<span>Lihat di peta</span></a></div>
 ${N?`<section class="ly-card"><h2>Jenis fasilitas</h2>${bins(hit(d=>d.tipe_fasilitas||'Belum diketahui'),'g')}</section>
 <section class="ly-card"><h2>${jdSB}</h2>${ringSB}<div class="ly-tw"><table class="ly-f3t ly-sbr"><thead><tr><th>${satuProv?'Kabupaten/kota':'Pulau dan provinsi'}</th><th>Depo</th><th>Jenis terbanyak</th></tr></thead><tbody>${isiSB}<tr class="plu"><td><b>Jumlah</b></td><td><b>${nf(N)}</b></td><td>${top(P)}</td></tr></tbody></table></div></section>`:'<p class="ly-note">Belum ada depo terpetakan di wilayah ini.</p>'}
 ${PL.length?`<section class="ly-card"><h2>Pool tersurvei</h2><p>Pola operasi pool tersurvei berasal dari diary truknya.</p><div class="ly-doors">${PL.map(a=>pintu('pool/'+a.pool,namaPool(a.pool),polaPool(a)+' · '+nf(truk().filter(t=>t.pool===a.pool).length)+' truk',null,'pool')).join('')}</div></section>`:''}
 <p class="ly-sub">Sumber: depo terpetakan dari peta publik; jenis fasilitas mengikuti kategori tempat di peta.</p>`}

/* ---------- tampil ---------- */
/* peta kecil di Insight pool: fokus ke gardu induk terdekat dan posisi pool perkiraan (koordinat pool rahasia) */
let MINI=null;
function petaMini(){if(MINI){MINI.remove();MINI=null}const el=$('ds-peta');if(!el||!window.L)return;const id=el.dataset.pool,a=(lap()||{P:[]}).P.find(x=>x.pool===id),g=a&&giDari(a.gi,a.prov);if(!g||g.lat==null)return;
 try{MINI=L.map(el,{zoomControl:true,scrollWheelZoom:false});MINI.attributionControl.setPrefix('');
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(MINI);
 const pp=[g.lat+.012,g.lon+.012];
 D.DP.filter(d=>d.gi_id===g.id&&d.lat!=null&&!disurvei(d)).forEach(d=>L.circleMarker([d.lat,d.lon],{radius:5,color:'#fff',weight:1.5,fillColor:'#7d8b96',fillOpacity:.95}).bindTooltip(namaD(d)).on('click',()=>{location.hash='#depo/'+encodeURIComponent(d.id)}).addTo(MINI));
 L.polyline([pp,[g.lat,g.lon]],{color:'#0e6f73',weight:3,dashArray:'6 6',interactive:false}).addTo(MINI);
 L.circleMarker([g.lat,g.lon],{radius:9,color:'#fff',weight:2.5,fillColor:'#13212e',fillOpacity:1}).bindTooltip('Gardu induk '+g.n,{permanent:true,direction:'right',className:'ds-tt'}).on('click',()=>{location.hash='#gi/'+encodeURIComponent(g.id)}).addTo(MINI);
 L.marker(pp,{icon:L.divIcon({className:'ly-pl st-'+poolSt(id),html:`<span>${ic('pool')}${esc(namaPool(id))}</span>`,iconSize:null}),zIndexOffset:1000,keyboard:false,title:namaPool(id)}).addTo(MINI);
 MINI.fitBounds(L.latLngBounds([pp,[g.lat,g.lon]]).pad(1.5),{maxZoom:13});setTimeout(()=>{if(MINI)MINI.invalidateSize()},60)}catch(e){console.error(e)}}
function tampil(){if(ENTRI())return;kerangka();document.body.classList.add('ly-on');const r=rute(),[a,b,c]=r.split('/');
 JEJAK=hitungJejak(r);SEKARANG=r;
 const isPeta=a==='peta';let html='';
 try{html=a==='beranda'?beranda():a==='unduh'?unduh():a==='survei'?survei():a==='peta'?'':a==='pool'?pool(b):a==='truk'?(b?detailTruk(b):trukPola()):a==='pola'?(c?polaProvinsi(b,c):polaLayar(b)):a==='komoditas'?(b?komDetail(b):komLayar()):a==='gi'?gardu(b):a==='gardu'?daftarGardu():a==='daftar'?daftar():a==='jaringan'?(b==='provinsi'?rekapProvinsi():b==='jarak'?jarakDepo():b==='beban'?bebanGardu():b==='fasilitas'||b==='pola'?fasilitasDepo():b==='asdeki'?asdekiLayar():jaringan()):a==='depo'?detailDepo(b):beranda()}catch(e){console.error(e);html=`<p class="ly-note">Layar ini gagal dibuat: ${esc(e.message)}</p>`}
 $('ly-main').innerHTML=html;$('ly-main').hidden=isPeta;$('ly-peta').hidden=!isPeta;$('ly').classList.toggle('mode-peta',isPeta);$('ly').classList.toggle('mode-dasbor',/^<div class="ds /.test(html));petaMini();
 $('ly-crumb').innerHTML=JEJAK.map(j=>`<a href="#${j==='beranda'?'':j}">${esc(LABEL(j))}</a><span aria-hidden="true">›</span>`).join('')+`<b aria-current="page">${esc(LABEL(r))}</b>`;
 const up=JEJAK[JEJAK.length-1];$('ly-bar').hidden=!JEJAK.length;$('ly-back').href='#'+(up&&up!=='beranda'?up:'');
 document.title=(r==='beranda'?'':LABEL(r)+' · ')+'Pantau HDV';if(isPeta)peta(b,r.split('/')[2]);
 const m=$('ly-main');if(!isPeta)m.scrollTop=0;$('ly').scrollTop=0}
let lastSig='';
document.addEventListener('sv:data',()=>{if(ENTRI())return;const s=sig();if(s===lastSig)return;lastSig=s;TRK=null;if(MAP){petaPool();segar()}const a=rute().split('/')[0];if(a!=='peta')tampil()});
window.addEventListener('hashchange',tampil);
document.addEventListener('click',e=>{const kl=e.target.closest&&e.target.closest('#ly [data-kls]');if(kl){const [ra,rb]=rute().split('/');if(ra==='pool'){const [d,v]=kl.dataset.kls.split(':');KLSP={pool:rb,base:klsBase(rb),d,v};FLT='';const g=document.querySelector('#ds-3.ds-p .ds-isi'),y=g?g.scrollTop:0;tampil();const g2=document.querySelector('#ds-3.ds-p .ds-isi');if(g2)g2.scrollTop=y}return}
 const f=e.target.closest&&e.target.closest('#ly [data-flt]');if(f){FLT=FLT===f.dataset.flt?'':f.dataset.flt;const p3=document.querySelector('#ds-3.ds-p .ds-isi'),[ra,rb]=rute().split('/');if(p3&&ra==='pool')p3.innerHTML=trukPanel(rb);else tampil();return}
 const hb=e.target.closest&&e.target.closest('#ly [data-hari]');if(hb){const d=$('ly-hari-'+hb.dataset.hari);if(d){d.open=true;d.classList.remove('kilau');void d.offsetWidth;d.classList.add('kilau');d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'nearest'})}return}
 const so=e.target.closest&&e.target.closest('#ly [data-sorot]');if(so){const dd=so.closest('details'),k=so.dataset.sorot,on=!so.classList.contains('on');dd.querySelectorAll('.ly-stp.on,.sg.on').forEach(x=>x.classList.remove('on'));
  if(on){so.classList.add('on');dd.querySelectorAll(`.sg[data-s="${k}"]`).forEach(x=>x.classList.add('on'))}dd.querySelector('.ly-tlb')?.classList.toggle('sorot',on);return}
 const fg=e.target.closest&&e.target.closest('#ly [data-flg]');if(fg){FLG=FLG===fg.dataset.flg?'':fg.dataset.flg;tampil();return}
 const ds=e.target.closest&&e.target.closest('#ly [data-dasar]');if(ds){dasar(ds.dataset.dasar);return}
 const ls=e.target.closest&&e.target.closest('#ly [data-lapis]');if(ls&&MAP){const k=ls.dataset.lapis;LAPIS[k]=LAPIS[k]?0:1;MAP.closePopup();saring();segar();return}
 const wr=e.target.closest&&e.target.closest('#ly [data-warna]');if(wr){if(WARNA!==wr.dataset.warna){WARNA=wr.dataset.warna;FLD='';Object.keys(MATI).forEach(k=>{if(/^d[abcnPQRL]$/.test(k))delete MATI[k]})}if(rute().split('/')[0]==='peta'){saring();segar()}else tampil();return}
 const kw=e.target.closest&&e.target.closest('#ly [data-kewil]');if(kw){setWilayah(kw.dataset.kewil);scrollTo(0,0);return}
 const kk=e.target.closest&&e.target.closest('#ly [data-kekota]');if(kk){setKota(kk.dataset.kekota);scrollTo(0,0);return}
 const td=e.target.closest&&e.target.closest('#ly [data-tabd]');if(td){TABD=td.dataset.tabd;FLD='';tampil();return}
 const fd=e.target.closest&&e.target.closest('#ly [data-fld]');if(fd){FLD=FLD===fd.dataset.fld?'':fd.dataset.fld;tampil();return}
 const l=e.target.closest&&e.target.closest('#ly [data-lap]');if(l&&MAP){const k=l.dataset.lap;if(MATI[k])delete MATI[k];else MATI[k]=1;segar()}});
document.addEventListener('change',e=>{const w=e.target.closest&&e.target.closest('#ly select[data-wilayah]');if(w){setWilayah(w.value);return}const k=e.target.closest&&e.target.closest('#ly select[data-kota]');if(k)setKota(k.value)});
window.layar={tampil,rute,jejak:()=>JEJAK.slice(),peta:()=>MAP};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',tampil);else tampil();
})();
