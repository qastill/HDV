"""Impor laporan GPS kendaraan ("Summary Travel Report", .xls) ke data yang tertanam di halaman (D.SV).

Sumber: satu blok per kendaraan, satu baris per mesin hidup → mesin mati (jam, alamat, geofence, km GPS). Jam dan jarak dipakai
apa adanya. Yang diolah:
- potongan perjalanan digabung bila truk hanya berhenti < 20 menit di luar pool; geser di tempat (< 1,5 km, tempat sama)
  masuk ke lama singgah. Jarak hari tetap sama dengan jumlah km GPS hari itu;
- hari kerja dihitung pukul 03.00–03.00, supaya perjalanan yang selesai lewat tengah malam ikut hari berangkatnya;
- perjalanan > 20 jam (mesin tidak pernah mati) dipotong tiap pukul 03.00, jaraknya dibagi menurut waktu, diberi catatan;
- hanya hari yang datanya penuh yang dimuat (--sampai=), dan hanya truk yang jalan minimal 3 hari;
- pola: Pelabuhan bila truk ke pelabuhan peti kemas di >= 2 hari; Quasi-shuttle bila >= 60% perjalanan antarkecamatan
  (> 5 km) hanya di antara satu pasang tempat; selain itu Regional. Truk yang sudah punya pola tidak diubah.

- --lengkapi=<tanggal sesudah --sampai>: hari yang laporannya terpotong dilengkapi sebagai PERKIRAAN (kualitas C). Perjalanan
  yang terekam dipakai apa adanya; truk yang jalan ditambah perjalanan pulang ke pool (jarak dan lama dari rute terpendek
  di antara semua perjalanan yang terekam di laporan yang sama), dan yang tidak jalan dicatat off. Bila pool tidak terkejar
  sebelum pukul 24.00, truk dicatat berhenti di jalan pulang pukul 22.00. Tempat malamnya masuk "kira", bukan "parkir",
  supaya porsi malam di pool tetap dari GPS. Hari ini tidak ikut menentukan truk yang dimuat dan polanya;
- km per liter dan komoditas (bila belum ada) diperkirakan menurut jenis truk (KML, KOMODITAS) dan ditandai di "kira".

Pelat, sopir, alamat, dan nama klien tidak dimuat: tempat ditulis sampai kecamatan. Padanannya di berkas JSON di luar repo
(--peta=…): {"lama": {"<pelat>": "BKS1-010"}, "pool": {"BKS1": ["<geofence pool>", …]}, "basis": {"BKS1": ["<geofence>", …]},
             "umum": {"<geofence>": "<nama umum>"}, "pelabuhan": ["<nama umum>"],
             "pecah": {"<geofence pool>": {"CDD Long": "BKS2", "": "BKS3"}}}   (pecah: satu pangkalan dengan beberapa pool)

Pakai:  python3 -I tools/impor_gps.py "CDD=a.xls" "CDD Long=b.xls" … --peta=gps.json --f1=BKS1:tools/f1_bekasi.json,MJK1:tools/f1_mojokerto.json \\
            --titik="MJK1:-7.47,112.45" --sampai=2026-12-22 --lengkapi=2026-12-23
        (Aman dijalankan ulang: truk bernomor di atas truk lama diganti.)

Sesudahnya jalankan tools/lengkapi_truk.py (tahun, JBB, km/L).
"""
import collections, datetime as dt, heapq, json, os, re, statistics, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import xlrd
from impor_rekap import HTML, hav

M = dt.timedelta(minutes=1)
H = dt.timedelta(hours=1)
# kelas, jenis, bodi, sumbu, merek, kapasitas menurut daftar truk perusahaan. Kolom model di laporan GPS kadang salah isi
# (trailer tertulis sebagai truk ringan), jadi yang dipakai pengelompokan berkas laporannya; huruf pelatnya cocok dengan itu.
TIPE = {'CDD': ('M', 'R', 'box', '4x2', 'Isuzu', '4,5 t'), 'CDD Long': ('M', 'R', 'box', '4x2', 'Isuzu', '5,5 t'),
        'Wingbox': ('H', 'R', 'wingbox', '6x2', 'Isuzu FVM 34', '16 t'), 'Big Mama': ('H', 'T', 'wingbox', '6x4', 'Hino FM8J', '35 t')}
# Perkiraan km per liter solar menurut jenis. Acuan: uji Isuzu Elf 5,4-6,7 km/L dan klaim 8,6 km/L pada berat total 5,4 t (truk
# ringan); 2-3 km/L untuk truk besar (klaim UD Quester 3, pesaingnya 2-2,5). Muatan penuh dan macet membuatnya di sisi bawah.
KML = {'CDD': 5.5, 'CDD Long': 5.0, 'Wingbox': 3.0, 'Big Mama': 2.5}
# truk box kota untuk distribusi barang konsumsi; wingbox dan trailer untuk kargo umum. Truk pelabuhan: kargo umum/kontainer
KOMODITAS = {'CDD': '9', 'CDD Long': '9', 'Wingbox': '3', 'Big Mama': '3'}
JALAN = re.compile(r'^(Jalan|Jl|Gang|Jorr|Tol|Kampung|Komplek|Perumahan|Ruko)\b|\bBlok\b|\bToll\b|Bypass', re.I)
CAT_MESIN = 'Mesin tidak dimatikan lebih dari 20 jam; jarak dibagi menurut waktu'
CAT_LAMBAT = 'Durasi GPS termasuk mesin hidup saat antre atau berhenti'
np = lambda s: re.sub(r'\W', '', str(s)).upper()
jam = lambda x: (dt.datetime(1899, 12, 30) + dt.timedelta(days=x)).replace(second=0, microsecond=0)


def baca(path, tipe):
    """Satu dict per kendaraan: pelat, tipe, jumlah km menurut baris Total, dan daftar perjalanan."""
    V, isi = [], False
    ws = xlrd.open_workbook(path).sheet_by_index(0)
    for r in range(ws.nrows):
        v = ws.row_values(r)
        if v[0] == 'Registration:':
            isi = True
        elif isi and v[0]:
            V.append(dict(pl=np(v[0]), tipe=tipe, T=[], tot=0))
            isi = False
        elif V and str(v[0]).startswith('Total'):
            V[-1]['tot'] = float(v[7] or 0)
        elif V and isinstance(v[1], float) and v[1] > 40000:
            V[-1]['T'].append(dict(a=jam(v[1]), b=jam(v[2]), da=(v[3], v[5]), ke=(v[4], v[6]), km=float(v[7] or 0)))
    return V


def pecah(alamat):
    """Alamat GPS → (kecamatan, kabupaten/kota atau None)."""
    q = [x.strip() for x in str(alamat).split(',')]
    q = [x for x in q if x and not re.search(r'\d', x) and not JALAN.search(x) and x not in ('Indonesia', 'Invalid location')]
    kab = next((x for x in q[1:] if re.search(r'(Kabupaten|Kota)$', x)), None)
    return (q[0] if q else None), (kab or (q[1] if len(q) > 1 else None))


def rapi_kab(k):
    m = re.match(r'(.+) (Kabupaten|Kota)$', k or '')
    return ('Kab. ' if m.group(2) == 'Kabupaten' else 'Kota ') + m.group(1) if m else k


simpul = lambda z: re.sub(r'^(Gudang pelanggan|Kawasan industri|Pool lain|Rest area|DC), ', '', z)


def jalur(R):
    """Jarak dan jam terpendek dari tiap tempat ke pool, dari median perjalanan terekam antara dua tempat."""
    E = collections.defaultdict(list)
    for a, b, km, j in R:
        if a != b and 'Di jalan' not in (a, b) and km >= 1 and j > 0 and 8 <= km / j <= 80:
            E[tuple(sorted((a, b)))].append((km, j))
    N = collections.defaultdict(list)
    for (a, b), x in E.items():
        w = statistics.median(k for k, _ in x), statistics.median(j for _, j in x)
        N[a].append((b, *w))
        N[b].append((a, *w))

    def ke(pool):
        D, Q = {}, [(0., 0., pool)]
        while Q:
            km, j, a = heapq.heappop(Q)
            if a in D:
                continue
            D[a] = km, j
            for b, k, t in N[a]:
                if b not in D:
                    heapq.heappush(Q, (km + k, j + t, b))
        return D
    return ke


def main(lap, peta, f1, titik, sampai, lengkapi=None):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    P = json.load(open(peta, encoding='utf-8'))
    lama = {np(k): v for k, v in P['lama'].items()}
    F1 = {}
    for pid, p in f1.items():
        F1[pid] = json.load(open(p, encoding='utf-8'))
        for k in ('perusahaan', 'nama_pool', 'alamat', 'lat', 'lon', 'narasumber', 'hp', 'depo_id'):
            if k in F1[pid]:
                sys.exit(f'Isian rahasia "{k}" tidak boleh ada di {p}.')
    SV, ts = D['SV'], int(dt.datetime.now().timestamp() * 1000)
    batas = {pid: max([int(v[-3:]) for v in lama.values() if v.startswith(pid + '-')] or [0]) for pid in F1}
    for k in [k for k, v in SV.items() if v['pool'] in F1 and v['k'] != 'f1' and int(v['id'].split(':')[0][-3:]) > batas[v['pool']]]:
        del SV[k]

    V = [v for t, p in lap for v in baca(p, t)]
    V = [v for v in V if v['T']]
    for v in V:
        if abs(sum(t['km'] for t in v['T']) - v['tot']) > .5:
            sys.exit('Jumlah km tidak sama dengan baris Total.')
    # kabupaten yang terpotong di sumber dilengkapi dari alamat lain di kecamatan yang sama
    kk = collections.defaultdict(collections.Counter)
    for v in V:
        for t in v['T']:
            for al, _ in (t['da'], t['ke']):
                kc, kb = pecah(al)
                if kb and re.search(r'(Kabupaten|Kota)$', kb):
                    kk[kc][kb] += 1

    def kec(al):
        kc, kb = pecah(al)
        if kc and not (kb and re.search(r'(Kabupaten|Kota)$', kb)) and kk[kc]:
            kb = kk[kc].most_common(1)[0][0]
        if not kc:
            return 'Tempat tidak terbaca'
        return kc if not kb or kb == kc else f'{kc}, {rapi_kab(kb)}'

    def tempat(x, pid):
        al, g = x
        if g in P['pool'][pid]:
            return 'Pool'
        if any(g in daftar for daftar in P['pool'].values()):
            return 'Pool lain, ' + kec(al)
        if g in P['umum']:
            u = P['umum'][g]
            return u if u.startswith('Pelabuhan') else f'{u}, {kec(al)}'
        return ('Gudang pelanggan, ' if g else '') + kec(al)

    st, kira = collections.Counter(), {}
    urut = collections.defaultdict(list)
    for v in V:
        c = collections.Counter(q for t in v['T'] for _, g in (t['da'], t['ke']) for q, b in P['basis'].items() if g in b)
        v['pid'] = lama[v['pl']].split('-')[0] if v['pl'] in lama else c.most_common(1)[0][0] if c else None
        if not v['pid']:
            st['tanpa pangkalan'] += 1
            continue
        if v['pl'] not in lama:  # satu pangkalan, beberapa pool: ikut geofence pool yang paling lama ditempati, lalu jenis truknya
            sg = collections.Counter()
            for t, n in zip(v['T'], v['T'][1:]):
                if t['ke'][1] in P['basis'][v['pid']] and any(t['ke'][1] in b for b in P['pool'].values()):
                    sg[t['ke'][1]] += (n['a'] - t['b']) / H
            r = P.get('pecah', {}).get(sg.most_common(1)[0][0]) if sg else None
            if r:
                v['pid'] = r.get(v['tipe']) or r['']
        urut[v['pid']].append(v)
    awal = dt.datetime.combine(min(t['a'] for v in V for t in v['T']).date(), dt.time())
    hari = [awal + dt.timedelta(k) for k in range((sampai - awal.date()).days + 1)]
    if lengkapi:
        if lengkapi != sampai + dt.timedelta(1):
            sys.exit('--lengkapi harus tepat sehari sesudah --sampai.')
        hari.append(dt.datetime.combine(lengkapi, dt.time()))
        ujung = max(t['b'] for v in V for t in v['T'])
        rute = jalur([(*(pid if z == 'Pool' else simpul(z) for z in (tempat(t['da'], pid), tempat(t['ke'], pid))), t['km'], (t['b'] - t['a']) / H)
                      for pid, X in urut.items() for v in X for t in v['T']])
    for pid, X in urut.items():
        no = batas[pid]
        pulang = rute(pid) if lengkapi else {}
        for v in X:
            # hari kerja ke-k: [03.00 hari k, 03.00 hari k+1); perjalanan sebelum 03.00 di hari pertama milik hari sebelumnya, tidak dimuat
            hk = lambda a: (a - awal - 3 * H).days
            T = []
            for t in v['T']:
                a, b, sisa = t['a'], max(t['b'], t['a'] + M), t['km']
                if b - a > 20 * H:
                    st['dipotong > 20 jam'] += 1
                    L, asal = (b - a) / M, t['da']
                    while a < b:
                        e = min(b, awal + dt.timedelta(hk(a) + 1) + 3 * H)
                        T.append([a, e, tempat(asal, pid) if a == t['a'] else 'Di jalan', tempat(t['ke'], pid) if e == b else 'Di jalan',
                                  sisa * ((e - a) / M) / L, CAT_MESIN])
                        a = e
                else:
                    T.append([a, b, tempat(t['da'], pid), tempat(t['ke'], pid), t['km'], None])
            G = []
            for t in T:
                g = G[-1] if G else None
                if g and t[0] - g[1] < 20 * M and g[3] != 'Pool' and hk(g[0]) == hk(t[0]) and not (g[5] or t[5]) and t[1] - g[0] <= 20 * H:
                    g[1], g[3], g[4] = t[1], t[3], g[4] + t[4]
                else:
                    G.append(list(t))
            per = collections.defaultdict(list)
            for g in G:
                per[hk(g[0])].append(g)
            km_h = [sum(g[4] for g in per[k]) for k in range(len(hari))]
            if sum(x >= 5 for x in km_h[:(sampai - awal.date()).days + 1]) < 3:
                st['kurang dari 3 hari jalan'] += 1
                continue
            if v['pl'] in lama:
                tid = lama[v['pl']]
            else:
                no += 1
                tid = f'{pid}-{no:03d}'
            for k in [k for k in SV if k.startswith(f'f3:{tid}:')]:
                del SV[k]
            odo, pos, kunj, pas, plb, malam = 0., None, collections.Counter(), collections.Counter(), set(), collections.Counter()
            for h, hr in enumerate(hari, 1):
                if hk(G[0][0]) > h - 1:  # belum ada catatan GPS: tidak diketahui, bukan tidak jalan
                    st['sebelum catatan pertama'] += 1
                    continue
                besok = min((g[0] for g in G if hk(g[0]) >= h), default=None)
                tgl, o0, TR, kr = hr.date(), round(odo, 1), [], hr.date() == lengkapi
                f = lambda t: t.strftime('%H.%M') + ('+1' if t.date() > tgl else '')
                for g in per[h - 1]:
                    odo += g[4]
                    if g[4] < 1.5 and g[2] == g[3]:
                        continue
                    TR.append((g, round(odo, 1)))
                if kr and km_h[h - 1] >= 5 and TR and TR[-1][0][3] != 'Pool':
                    z = TR[-1][0]
                    brk = max(ujung, z[1]) + 15 * M
                    if simpul(z[3]) not in pulang:
                        sys.exit(f'Tidak ada rute terekam dari {z[3]} ke pool.')
                    km, j = pulang[simpul(z[3])]
                    if brk + j * H <= hr + 24 * H:
                        g = [brk, brk + j * H, z[3], 'Pool', km, None]
                    else:
                        jj = max(0, (hr + 22 * H - brk) / H)
                        g = [brk, brk + jj * H, z[3], 'Di jalan', km * jj / j, None]
                    g[1] = g[1].replace(second=0, microsecond=0)
                    odo += g[4]
                    TR.append((g, round(odo, 1)))
                    st['pulang: sampai pool' if g[3] == 'Pool' else 'pulang: masih di jalan'] += 1
                if km_h[h - 1] < 5 or not TR:
                    if per[h - 1]:
                        pos = per[h - 1][-1][3]
                    elif h == 1:
                        pos = per[-1][-1][3]
                    odo = o0
                    d = dict(tgl=tgl.isoformat(), status='T', alasan='lain', odo_awal=o0, odo_akhir=o0)
                    akhir = None
                else:
                    R = []
                    for i, (g, od) in enumerate(TR):
                        nx = TR[i + 1][0] if i + 1 < len(TR) else None
                        dk = od - (TR[i - 1][1] if i else o0)
                        x = {'b': f(g[0]), 'dari': g[2], 'ke': g[3], 't': f(g[1]), 'odo': od, 'keg': '6' if g[3] == 'Pool' else None,
                             'lama': round((nx[0] - g[1]) / M) if nx else None, 'cat': g[5]}
                        if not x['cat'] and dk > 1 and dk / ((g[1] - g[0]) / H) < 5:
                            x['cat'] = CAT_LAMBAT
                        R.append({a: b for a, b in x.items() if b is not None})
                        if kr:
                            continue
                        kunj[g[3]] += dk > 10
                        if g[3].startswith(tuple(P['pelabuhan'])):
                            plb.add(h)
                        if dk > 5 and g[2] != g[3]:
                            pas[tuple(sorted(re.sub(r'^(Gudang pelanggan|Kawasan industri|Pool lain), ', '', z) for z in (g[2], g[3])))] += 1
                    pos, akhir = TR[-1][0][3], TR[-1][0][1]
                    d = dict(tgl=tgl.isoformat(), status='J', odo_awal=o0, mulai=R[0]['b'], odo_akhir=round(odo, 1), tiba_parkir=R[-1]['t'], trips=R)
                    st['trip'] += len(R)
                if akhir and (pos == 'Di jalan' or akhir > hr + 27 * H or besok and besok - akhir < H):
                    d['parkir'], d['lokasi_parkir'] = 'C', 'Di jalan'
                elif pos == 'Pool':
                    d['parkir'] = 'A'
                elif pos:
                    d['parkir'], d['lokasi_parkir'] = 'B' if re.match('Gudang|DC|Pelabuhan', pos) else 'C' if pos.startswith('Rest') else 'E', pos
                d['kualitas'] = 'C' if kr else 'A'
                if kr:
                    d['kira'] = d.pop('parkir', None) or 'E'
                    st[f"hari perkiraan {pid} {d['status']} {d['kira']}"] += 1
                else:
                    malam[d.get('parkir')] += 1
                    st['malam ' + pid + ' ' + str(d.get('parkir'))] += 1
                st['jalan' if d['status'] == 'J' else 'diam'] += 1
                SV[f'f3:{tid}:{h}'] = {'k': 'f3', 'pool': pid, 'id': f'{tid}:{h}', 'ts': ts, 'data': d}
            kl, jn, bd, sb, mk, kp = TIPE[v['tipe']]
            q = pas.most_common(1)[0][1] / sum(pas.values()) if pas else 0
            F = dict(SV['f2:' + tid]['data']) if v['pl'] in lama else {}
            tuj = next((z for z, _ in kunj.most_common() if z not in ('Pool', 'Di jalan') and F1[pid]['kawasan'] not in z), None)
            baru = dict(kode_asal=F.get('kode_asal') or f"{F1[pid]['kode_asal']}-{no:03d}", kelas=kl, status='U', jenis=jn, bodi=bd, sumbu=sb, bbm='S', merek=mk, kap=kp,
                        pola=F.get('pola') or ('P' if len(plb) >= 2 else 'Q' if q >= .6 else 'R'), komoditas=F.get('komoditas'), kml=KML[v['tipe']], kira=['kml'],
                        rute_asal=F.get('rute_asal') or F1[pid]['kawasan'] + ', ' + F1[pid]['kab'].replace('Kabupaten', 'Kab.'),
                        rute_tujuan=F.get('rute_tujuan') or tuj, parkir=malam.most_common(1)[0][0], sumber='gps')
            if not baru['komoditas']:
                baru.update(komoditas='3' if baru['pola'] == 'P' else KOMODITAS[v['tipe']], kira=['kml', 'komoditas'])
            SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': {a: b for a, b in baru.items() if b not in (None, '')}}
            st[pid + ' ' + baru['pola'] + ' ' + kl] += 1
            kira[tid] = [round(x) for x in km_h]
    # truk lama tanpa diary GPS: tipe dan merek mengikuti daftar truk perusahaan
    tipe = {v['pl']: v['tipe'] for v in V}
    for pl, tid in lama.items():
        if tid not in kira and pl in tipe:
            kl, jn, bd, sb, mk, kp = TIPE[tipe[pl]]
            SV['f2:' + tid]['data'].update(kelas=kl, jenis=jn, bodi=bd, sumbu=sb, merek=mk, kap=kp, kml=KML[tipe[pl]], kira=['kml'])
    for pid, F in F1.items():
        T2 = [v['data'] for v in SV.values() if v['k'] == 'f2' and v['pool'] == pid]
        for x in T2:
            if x.get('sumber') != 'gps':
                x['sumber'] = 'kirim'
                x['merek'] = F['_merek'] if x['kelas'] == 'M' else x['merek']
                if not x.get('kml'):  # tidak ada di laporan GPS: tipe dari kapasitasnya
                    x['kml'], x['kira'] = KML['CDD Long' if x.get('kap') == '5,5 t' else 'CDD' if x['kelas'] == 'M' else 'Big Mama' if x['jenis'] == 'T' else 'Wingbox'], ['kml']
        old = SV.get('f1:' + pid, {}).get('data', {})
        gi = {k: old[k] for k in ('gi_n', 'gi_km', 'gi_mva', 'gi_ld') if k in old}
        if pid in titik:
            lat, lon = titik[pid]
            g = min((g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')), key=lambda g: hav(lat, lon, g['lat'], g['lon']))
            gi = dict(gi_n=re.sub(r'^GI\s+', '', g['n']), gi_km=round(hav(lat, lon, g['lat'], g['lon']), 1), gi_mva=g.get('cap') or g.get('mva'), gi_ld=g.get('ld'))
        d = dict(F, mdv_rigid=sum(x['kelas'] == 'M' for x in T2), hdv_rigid=sum(x['kelas'] == 'H' and x['jenis'] == 'R' for x in T2),
                 hdv_tt=sum(x['jenis'] == 'T' for x in T2), jarak_est='gps', rute_jauh=None if P.get('pecah') else old.get('rute_jauh'), **gi)
        SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts, 'data': {k: v for k, v in d.items() if not k.startswith('_') and v not in (None, '', [])}}
        print(pid, {k: v for k, v in SV['f1:' + pid]['data'].items()})
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(len(kira), 'truk dengan diary GPS;', dict(st))
    return kira


if __name__ == '__main__':
    lap = [a.split('=', 1) for a in sys.argv[1:] if not a.startswith('--')]
    op = {a.split('=', 1)[0][2:]: a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--') and '=' in a}
    if not lap or not {'f1', 'peta', 'sampai'} <= set(op) or any(t not in TIPE for t, _ in lap):
        sys.exit(__doc__)
    pas_ = lambda k: dict(x.split(':', 1) for x in op.get(k, '').split(',') if ':' in x)
    ttk = {}
    for x in filter(None, op.get('titik', '').split(';')):
        a, b = x.split(':')
        ttk[a] = tuple(float(z) for z in b.split(','))
    main(lap, op['peta'], pas_('f1'), ttk, dt.date.fromisoformat(op['sampai']),
         dt.date.fromisoformat(op['lengkapi']) if 'lengkapi' in op else None)
