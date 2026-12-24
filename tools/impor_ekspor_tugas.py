"""Impor ekspor tugas pengiriman (satu baris per toko) milik satu perusahaan angkutan ke data tertanam (D.SV):
satu pool per gudang asal, satu truk MDV (CDD dan CDE) per pelat, diary 7 hari per truk.

Arti kolom menurut lembar "readme" berkas sumbernya:
- TOUR ID = satu kali jalan satu truk, bisa banyak toko; DISPATCH DATE = tanggal berangkat;
- SLOT START = jadwal muat, dipakai sebagai jam mulai muat; CURRENT ETA = jam tiba di toko; COMPLETED AT = selesai bongkar;
- PLANNED DISTANCE = jarak antartitik, dijumlahkan per tur dari berangkat sampai toko terakhir;
- kembali ke pool = jarak total × 1,5 atau × 2. Di sini × 2 bila tujuannya satu toko, × 1,5 bila beberapa toko;
- RIDER ID = jenis truk + pelat; TEAM NAME = gudang asal; VOLUME = batang (1,2 gram per batang).

Pembersihan jarak: ruas di atas 300 km dibuang; tur dipakai bila 0,5–500 km dan rata-ratanya paling banyak 45 km/jam.
Jarak rencana dipakai bila wajar, kalau tidak jarak tempuh (TRAVELLED); bila keduanya tidak wajar, harinya tidak dipakai.
Jam berangkat tiap ruas dihitung mundur dari jam tiba dengan 30 km/jam; jam tiba di pool dihitung maju dengan 30 km/jam
(45 km/jam di atas 60 km). Toko yang ditandai selesai bersamaan digeser agar kecepatannya paling tinggi 60 km/jam.

Diary: 7 tanggal berturut-turut dengan hari jalan terbanyak (minimal 4), tanpa hari yang jaraknya tidak wajar. Tanggal
tanpa tur → tidak jalan (Minggu = libur, karena tidak ada keberangkatan hari Minggu; hari lain = tidak diketahui sebabnya).

Nama perusahaan, gudang, toko, alamat toko, sopir, dan pelat tidak dimuat: toko ditulis "Toko 1, Kab. X". Daftar gudang
disimpan di luar repo, JSON: [{"tim","wil","kab","kawasan","prov","titik":[lat,lon],"alamat","pln_va","luas_m2"}]. "alamat" (tanpa nama
perusahaan) dimuat sebagai alamat_maps karena pengelola data mengizinkannya terbuka; "alamat_ket" menandai alamat perkiraan. Titik hanya untuk
menghitung gardu induk terdekat, tidak disimpan. Kode pool = wil + nomor berikutnya di wilayah itu.

Daftar armada (pilihan, --armada=armada.xlsx, satu baris per kendaraan) melengkapi truk yang pelatnya sama: merek, tahun produksi,
jenis (CDD/CDE, menggantikan jenis di ekspor), dan ada tidaknya GPS. Jumlah armada pool = CDD dan CDE yang terdaftar di gudang itu
dan beroperasi. Kendaraan di bawah 3,5 ton (L300 dan sejenisnya) hanya dihitung per jenis (kendaraan_kecil) sebagai keterangan di laporan. Pelat yang tidak ada di daftar dicocokkan lagi bila salah satu pelat hanya kurang huruf (angka, jenis, dan gudangnya
sama); selain itu merek dan tahunnya dikosongkan, bukan ditebak.

Pakai:  python3 tools/impor_ekspor_tugas.py ekspor.xlsx gudang.json [--armada=armada.xlsx] [--mulai=2026-11-01]
        (Aman diulang: pool bersumber ekspor tugas diganti seluruhnya, nomornya tetap.)

Sesudahnya jalankan tools/lengkapi_truk.py (tahun, JBB, km/L, daya PLN) dan tools/beban_gardu_pool.py (beban gardu PLN).
"""
import collections, datetime as dt, json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import openpyxl
from impor_rekap import HTML, hav

M, H = dt.timedelta(minutes=1), 60
TIPE = {'CDD': dict(kap='19,2 m³', kml=5.3, muat=1344000), 'CDE': dict(kap='9 m³', kml=6.5, muat=912000)}
# di bawah 3,5 ton: di luar objek survei, hanya dihitung per pool sebagai keterangan (F1 kendaraan_kecil)
KECIL = {'L300': 'L300', 'GMAX': 'Gran Max', 'BLINDVAN EV': 'Blind van listrik', 'TRITON': 'Triton'}
KOLOM = {'loc': 'LOCATION ID', 'mulai': 'SLOT START', 'eta': 'CURRENT ETA', 'sel': 'COMPLETED AT', 'vol': 'VOLUME', 'tur': 'TOUR ID', 'tim': 'TEAM NAME',
         'rid': 'RIDER ID', 'tgl': 'DISPATCH DATE', 'tr': 'TRAVELLED DISTANCE (KMS)', 'pl': 'PLANNED DISTANCE (KMS)', 'kota': 'CITY'}


def waktu(v):
    if isinstance(v, dt.datetime):
        return v
    for f in ('%d/%m/%Y %I:%M %p', '%d/%m/%Y'):
        try:
            return dt.datetime.strptime(str(v).strip(), f)
        except ValueError:
            pass


def angka(v):
    try:
        return max(0.0, float(v))
    except (TypeError, ValueError):
        return 0.0


def baca(path):
    """{pelat: (jenis, {tur: [baris]})} untuk CDD dan CDE yang pelatnya terbaca."""
    ws = next(w for w in openpyxl.load_workbook(path, data_only=True, read_only=True) if w.title.strip().lower() == 'task details')
    it = ws.iter_rows(values_only=True)
    h = [str(x or '').replace('\ufeff', '').strip() for x in next(it)]
    ix = {k: h.index(v) for k, v in KOLOM.items()}
    P = collections.defaultdict(lambda: (collections.Counter(), collections.defaultdict(list)))
    for r in it:
        b = {k: r[i] for k, i in ix.items()}
        u = str(b['rid'] or '').upper()
        u = re.sub(r'[^A-Z0-9]+', '-', u)
        j = re.search(r'CDD|CDE', u)
        pel = re.search(r'(?<![A-Z])([A-Z]{1,2})-?(\d{4})-?([A-Z]{1,3})(?![A-Z])', re.sub(r'CDD|CDE', '-', u))
        if not j or not pel:
            continue
        for k in ('mulai', 'eta', 'sel', 'tgl'):
            b[k] = waktu(b[k])
        if not b['sel'] or not b['tgl']:
            continue
        for k in ('tr', 'pl', 'vol'):
            b[k] = angka(b[k])
        jn, T = P[''.join(pel.groups())]
        jn[j.group()] += 1
        T[b['tur']].append(b)
    return {p: (c.most_common(1)[0][0], T) for p, (c, T) in P.items()}


def tur(B, nama_kota):
    """Satu tur → daftar perhentian berurutan dan jaraknya; None bila jaraknya tidak wajar."""
    G = collections.OrderedDict()
    for b in sorted(B, key=lambda b: b['sel']):
        g = G.setdefault(b['loc'] or 'x', dict(pl=0, tr=0, vol=0, eta=None, sel=None, kota='', mak=0))
        g['pl'] += b['pl'] if b['pl'] <= 300 else 0
        g['tr'] += b['tr'] if b['tr'] <= 300 else 0
        g['mak'] = max(g['mak'], b['pl'])
        g['vol'] += b['vol']
        g['eta'] = min(filter(None, (g['eta'], b['eta'])), default=None)
        g['sel'] = max(filter(None, (g['sel'], b['sel'])))
        g['kota'] = g['kota'] or nama_kota(b['kota'])
    S = sorted(G.values(), key=lambda g: g['sel'])
    mulai = min(b['mulai'] or b['sel'] for b in B)
    jam = (S[-1]['sel'] - mulai).total_seconds() / 3600
    for k in ('pl', 'tr'):
        t = sum(g[k] for g in S)
        if .5 < t <= 500 and .3 <= jam <= 24 and t / max(jam, 1) <= 45 and (k == 'tr' or max(g['mak'] for g in S) <= 300):
            for g in S:
                g['km'] = g[k]
            return dict(S=S, mulai=mulai, km=t, tim=B[0]['tim'])


def hari(T, jenis, hr):
    """Tur satu tanggal → perjalanan [(b, dari, ke, t, km, lama, muat)], None bila tidak bisa dirangkai."""
    T = sorted(T, key=lambda t: t['S'][0]['sel'])
    X = []
    for t in T:
        # dua tur yang jam tokonya bertumpuk dijalankan sekali jalan
        if X and t['S'][0]['sel'] < X[-1]['S'][-1]['sel']:
            a = X[-1]
            a['S'], a['km'], a['mulai'] = sorted(a['S'] + t['S'], key=lambda g: g['sel']), a['km'] + t['km'], min(a['mulai'], t['mulai'])
        else:
            X.append(dict(t))
    L, bebas, no = [], None, 0
    muat0 = max(TIPE[jenis]['muat'], 1)
    for t in X:
        awal = max(filter(None, (t['mulai'], bebas)))
        pos, sisa, siap = 'Pool', sum(g['vol'] for g in t['S']), awal
        for g in t['S']:
            no += 1
            nm = f'Toko {no}' + (f", {g['kota']}" if g['kota'] else '')
            cepat, wajar = max(1, math.ceil(g['km'] / 60 * H)) * M, max(1, round(g['km'] / 30 * H)) * M
            tiba = g['eta'] if g['eta'] and siap + cepat <= g['eta'] <= g['sel'] and g['sel'] - g['eta'] <= 240 * M else max(g['sel'], siap + cepat)
            L.append((max(siap, tiba - wajar), pos, nm, tiba, g['km'], max(0, round((g['sel'] - tiba) / M)), 'P' if sisa >= .8 * muat0 else 'S' if sisa > 0 else 'K'))
            pos, sisa, siap = nm, sisa - g['vol'], max(tiba, g['sel'])
        km = t['km'] * (1 if len(t['S']) == 1 else .5)
        bebas = siap + max(1, round(km / (30 if km <= 60 else 45) * H)) * M
        L.append((siap, pos, 'Pool', bebas, km, 0, 'K'))
    awal = X[0]['mulai'] if X[0]['mulai'].hour >= 4 else L[0][0]  # jadwal muat 00.00–03.59 = jam tidak diisi
    return dict(L=L, mulai=min(awal, L[0][0]), tiba=bebas) if bebas < hr + dt.timedelta(1, 4 * 3600) and L[0][0] >= hr else None


def daftar_armada(path):
    """{pelat: {jenis, merek, tahun, gps, sub, jalan}} dari lembar pertama daftar armada."""
    it = openpyxl.load_workbook(path, data_only=True, read_only=True).worksheets[0].iter_rows(values_only=True)
    h = [str(x or '').strip() for x in next(it)]
    U = {}
    for r in it:
        b = {k: '' if v is None else str(v).strip() for k, v in zip(h, r)}
        pel = re.sub(r'[^A-Z0-9]', '', b['Fleet Id'].upper())
        if pel:
            gps = b['GPS'].lower()
            U[pel] = dict(jenis=b['Fleet Type Code'], merek=b['Merk Kendaraan'].title(), tahun=int(b['Tahun Produksi Kendaraan'] or 0), sub=b['Sub Division'],
                          gps='T' if gps == 'non gps' else '' if not gps or gps.startswith('tidak ada') else 'Y', jalan=b['Check Utilisasi Kendaraan'] == 'Operation')
    return U


def cocokkan(isi, U):
    """{pelat ekspor: baris armada}, {gudang: jumlah CDD dan CDE terdaftar yang beroperasi}, {gudang: kendaraan kecil yang beroperasi per jenis}."""
    A, sub = {}, {}
    for tim, L in isi.items():
        c = collections.Counter(U[p]['sub'] for p, *_ in L if p in U)
        if c:
            sub[tim] = c.most_common(1)[0][0]
        for p, *_ in L:
            if p in U:
                A[p] = U[p]
    urut = lambda a, b: all(x in i for i in [iter(b)] for x in a)
    pisah = lambda p: re.match(r'([A-Z]+)(\d+)([A-Z]*)', p).groups()
    for tim, L in isi.items():
        for p, jn, *_ in L:
            if p not in A:
                a, n, z = pisah(p)
                k = [q for q, u in U.items() if q not in A and u['sub'] == sub.get(tim) and u['jenis'] == jn and pisah(q)[:2] == (a, n) and (urut(z, pisah(q)[2]) or urut(pisah(q)[2], z))]
                if len(k) == 1:
                    A[p] = U[k[0]]
    N = collections.Counter(u['sub'] for u in U.values() if u['jenis'] in TIPE and u['jalan'])
    K = collections.defaultdict(collections.Counter)
    for u in U.values():
        if u['jenis'] in KECIL and u['jalan']:
            K[u['sub']][KECIL[u['jenis']]] += 1
    return A, {t: max(N[s], len(isi[t])) for t, s in sub.items()}, {t: dict(K[s]) for t, s in sub.items()}


def main(path, gudang, mulai, armada=None):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    G = json.load(open(gudang, encoding='utf-8'))
    dasar = lambda n: re.sub(r'[^A-Z]', '', re.sub(r'^\s*(KOTA|KABUPATEN|KAB\.?)\s+', '', n.upper()).replace('ADM.', ''))
    KB = collections.defaultdict(list)
    for k in D['KAB']:
        KB[dasar(k)].append(k)

    def nama_kota(v):
        v = str(v or '').strip()
        c = KB.get(dasar(v), []) if v else []
        kota = v.upper().startswith('KOTA')
        c = [k for k in c if len(c) == 1 or k.startswith('Kota') == kota]
        return c[0] if len(c) == 1 else ''
    lama = {k for k, v in D['SV'].items() if k[:3] == 'f1:' and v['data'].get('jarak_est') == 'tugas'}
    buang = {k[3:] for k in lama}
    SV = {k: v for k, v in D['SV'].items() if v['pool'] not in buang}
    ts = int(dt.datetime.now().timestamp() * 1000)
    P = baca(path)
    U = daftar_armada(armada) if armada else {}
    P = {p: (U[p]['jenis'] if p in U and U[p]['jenis'] in TIPE else jn, T) for p, (jn, T) in P.items()}
    st, isi = collections.Counter(), collections.defaultdict(list)
    for pel, (jn, T) in sorted(P.items()):
        st['pelat'] += 1
        per = collections.defaultdict(list)
        for B in T.values():
            per[B[0]['tgl']].append((B[0]['tim'], tur(B, nama_kota)))
        tim = collections.Counter(t for v in per.values() for t, _ in v).most_common(1)[0][0]
        X = {h: hari([t for _, t in v], jn, h) if all(t and a == tim for a, t in v) else None for h, v in per.items()}
        best = None
        for k in range(24):
            W = [mulai + dt.timedelta(k + i) for i in range(7)]
            J = [h for h in W if h in X]
            if any(X[h] is None for h in J) or any(X[a]['tiba'] > X[b]['L'][0][0] for a, b in zip(J, J[1:])):
                continue
            if best is None or len(J) > best[0]:
                best = (len(J), W)
        if best and best[0] >= 4:
            isi[tim].append((pel, jn, X, best[1]))
        else:
            st['tidak cukup hari bersih'] += 1
    nomor = collections.Counter()
    for k in SV:
        if k[:3] == 'f1:' and re.match(r'[A-Z]{3}\d+$', k[3:]):
            nomor[k[3:6]] = max(nomor[k[3:6]], int(k[6:]))
    if set(isi) - {g['tim'] for g in G}:
        sys.exit(f"Gudang tidak ada di {gudang}: {sorted(set(isi) - {g['tim'] for g in G})}")
    A, N, K = cocokkan(isi, U)
    st['cocok daftar armada'] = len(A)
    GI = [g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')]
    for g in G:
        if g['tim'] not in isi:
            continue
        nomor[g['wil']] += 1
        pid = f"{g['wil']}{nomor[g['wil']]}"
        pola = collections.Counter()
        for i, (pel, jn, X, W) in enumerate(isi[g['tim']], 1):
            tid, odo, kota, satu = f'{pid}-{i:03d}', 0.0, collections.Counter(), collections.Counter()
            for h, hr in enumerate(W, 1):
                o0 = round(odo, 1)
                if hr not in X:
                    d = dict(tgl=hr.date().isoformat(), status='T', alasan='libur' if hr.weekday() == 6 else 'lain', odo_awal=o0, odo_akhir=o0, parkir='A', kualitas='B')
                    st['diam'] += 1
                else:
                    x = X[hr]
                    f = lambda t: t.strftime('%H.%M') + ('+1' if t.date() > hr.date() else '')
                    TR = []
                    for b, dari, ke, t, km, lama_, mu in x['L']:
                        odo += km
                        r = dict(b=f(b), dari=dari, ke=ke, t=f(t), odo=round(odo, 1), keg='6' if ke == 'Pool' else '2', lama=lama_ or None, muat=mu)
                        TR.append({a: b for a, b in r.items() if b is not None})
                        if ', ' in ke:
                            kota[ke.split(', ', 1)[1]] += 1
                    # lama singgah = dari tiba sampai berangkat lagi (bongkar, menunggu, istirahat)
                    for r, z, y in zip(TR, x['L'], x['L'][1:]):
                        r.pop('lama', None)
                        if y[0] > z[3]:
                            r['lama'] = round((y[0] - z[3]) / M)
                    satu[len(x['L']) == 2] += 1
                    d = dict(tgl=hr.date().isoformat(), status='J', odo_awal=o0, mulai=f(x['mulai']), odo_akhir=round(odo, 1), tiba_parkir=TR[-1]['t'], trips=TR, parkir='A', kualitas='B')
                    st['jalan'] += 1
                    st['trip'] += len(TR)
                SV[f'f3:{tid}:{h}'] = {'k': 'f3', 'pool': pid, 'id': f'{tid}:{h}', 'ts': ts, 'data': d}
            t = TIPE[jn]
            pola['R'] += 1
            st[jn] += 1
            st['satu toko tiap hari'] += not satu[False]
            d = dict(kelas='M', status='U', jenis='R', bodi='box', sumbu='4x2', bbm='S', kap=t['kap'], pola='R', komoditas='9', kml=t['kml'], kira=['kml'], **{k: A[pel][k] for k in ('merek', 'tahun', 'gps') if A.get(pel, {}).get(k)},
                     rute_asal=f"{g['kawasan']}, {g['kab'].replace('Kabupaten', 'Kab.')}", rute_tujuan=kota.most_common(1)[0][0] if kota else 'Toko', parkir='A', sumber='tugas')
            SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': d}
        lat, lon = g['titik']
        gi = min(GI, key=lambda q: hav(lat, lon, q['lat'], q['lon']))
        d = dict(kab=g['kab'], kawasan=g['kawasan'], prov=g['prov'], jenis_usaha='3pl', pola='R', komoditas=['9'], pln_va=g.get('pln_va'), luas_m2=g.get('luas_m2'),
                 mdv_rigid=N.get(g['tim'], len(isi[g['tim']])), hdv_rigid=0, hdv_tt=0, kendaraan_kecil=K.get(g['tim']), jarak_est='tugas', alamat_maps=g.get('alamat'), alamat_ket=g.get('alamat_ket'), gi_n=re.sub(r'^GI\s+', '', gi['n']),
                 gi_km=round(hav(lat, lon, gi['lat'], gi['lon']), 1), gi_mva=gi.get('cap') or gi.get('mva'), gi_ld=gi.get('ld'))
        # rekap gardu distribusi PLN pada sel ±2,8 km tempat pool berada (hanya ada untuk Jawa Barat dan sekitarnya)
        sel = next((q for q in D.get('GD', []) if q[3] and abs(q[0] - lon) <= .0125 and abs(q[1] - lat) <= .0125), None)
        if sel:
            d.update(gd_n=sel[2], gd_kva=round(sel[3] / sel[2]), gd_beban=sel[4])
        SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '', [])}}
        print(pid, g['kab'], len(isi[g['tim']]), 'truk; GI', d['gi_n'], d['gi_km'], 'km')
    D['SV'] = SV
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(len(isi), 'pool;', dict(st))


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    op = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
    if len(arg) != 2:
        sys.exit(__doc__)
    main(*arg, dt.datetime.fromisoformat(op.get('mulai', '2026-11-01')), op.get('armada'))
