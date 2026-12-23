"""Impor dua laporan pengiriman milik satu perusahaan angkutan (truk MDV) ke data yang tertanam di halaman (D.SV).

Dua berkas sumber, satu pool:
- "Rekap Delivery Export Import": satu baris per order, dengan jam masuk/keluar di tempat muat (shipper) dan di gudang
  tujuan. Tahun yang salah ketik di berkas bisa dibetulkan dengan --tahun=.
- "Report On Time Delivery Shuttle": lembar OTL (jam muat), OTD (jam berangkat), OTA (jam tiba di DC), satu baris per
  truk per rute, satu kolom per tanggal.

Jam yang tercatat dipakai apa adanya. Yang TIDAK tercatat diperkirakan dan diberi catatan di baris perjalanannya:
- jarak: jarak lurus antartitik perkiraan (tools/tempat_jawa.json) × 1,3; odometer dijumlahkan sejak 0 di hari ke-1;
- perjalanan pool ↔ tempat muat/bongkar: jamnya dihitung mundur/maju dari jam yang tercatat, dengan 30 km/jam untuk
  jarak sampai 60 km dan 45 km/jam di atasnya;
- lama bongkar di DC shuttle: 60 menit;
- tempat bermalam (jawaban pengelola: mayoritas pulang ke pool, sebagian parkir di luar). Order dalam kota yang melewati
  tengah malam dan waktunya longgar minimal 4 jam dibanding waktu tempuh dibagi dua: tempat muat → pool (bermalam) →
  gudang. Order luar kota (tempat muat atau gudang lebih dari 100 km dari pool) yang melewati tengah malam selalu dicatat
  bermalam di luar pool, begitu juga truk yang saat tengah malam masih di gudang atau tempat muat.

Hari diary: 7 tanggal berturut-turut per truk dengan hari jalan terbanyak, menghindari order yang tempatnya tidak
diketahui atau yang waktunya bertabrakan dengan order lain. Tanggal tanpa order → tidak jalan (tak ada order), kualitas C.

Nama perusahaan, klien, sopir, dan pelat tidak dimuat. Pemetaan nama klien → nama tempat umum diberikan lewat berkas
JSON (--peta=…) yang disimpan di luar repo:
  {"shuttle_asal": "Pabrik makanan, Cibitung", "shuttle": {"<channel>": "<tempat>"}, "impor_asal": "Pelabuhan …",
   "asal": {"<shipper>": "<tempat>"}, "tujuan": {"<gudang>": "<tempat>"}, "ekspor": ["<gudang>", …]}

Pakai:  python3 -I tools/impor_laporan_kirim.py ekspor_impor.xlsx shuttle.xlsm JBR --f1=tools/f1_….json \\
            --peta=peta.json --titik=lat,lon [--tahun=2026] [--geser=N]
        --titik = koordinat pool; hanya untuk menghitung jarak dan gardu induk terdekat, tidak disimpan.
        --tahun = tahun laporan ekspor-impor bila tahun di berkasnya salah ketik.
        (Aman dijalankan ulang: pool yang sama diganti.)
"""
import collections, datetime as dt, json, os, re, sys, warnings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import openpyxl
from impor_rekap import HTML, HURUF, hav
from impor_rantai import FAKTOR_JALAN, TEMPAT, rapikan

M = dt.timedelta(minutes=1)
LUAR_KOTA = 100  # km dari pool
CAT_POOL = 'Jam perkiraan: perjalanan dari/ke pool tidak tercatat di laporan'
CAT_BAGI = 'Jam di pool perkiraan: laporan hanya mencatat jam keluar tempat muat dan jam tiba di gudang'


def waktu(v, tahun=None):
    m = re.match(r'^\s*(\d{1,2})/(\d{1,2})/(\d{2})\s*(\d{1,2})\s*[:.;]+\s*(\d{1,2})', str(v or ''))
    if not m:
        return None
    d, b, y, h, n = map(int, m.groups())
    return dt.datetime(tahun or 2000 + y, b, d, h, n)


def baca_ekspor(path, P, tahun=None):
    """Order: truk, bodi, asal, tujuan, masuk/keluar tempat muat, masuk/keluar gudang, ok."""
    ws = openpyxl.load_workbook(path, data_only=True).worksheets[0]
    O = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r[1]:
            continue
        s, w = str(r[1]).strip().upper(), str(r[2]).strip().upper()
        t = [waktu(x, tahun) for x in r[7:15]]
        a, b, c, d = t[0], t[3], t[4], max(x for x in t[4:] if x)
        if None in (a, b, c):
            sys.exit(f'Jam tidak terbaca: {r[7:15]}')
        ek = w in P['ekspor']
        asal = P['asal'].get(s) if ek else P['impor_asal']
        tj = P['tujuan'].get(w)
        O.append(dict(truk=str(r[6]).strip(), bodi='wingbox' if 'WING' in str(r[3]).upper() else 'box', asal=asal, tujuan=tj,
                      a=a, b=b, c=c, d=d, ok=bool(asal and tj), ek=ek))
    O.sort(key=lambda o: (o['truk'], o['a']))
    for x, y in zip(O, O[1:]):
        if x['truk'] == y['truk'] and y['a'] < x['d']:
            x['ok'] = y['ok'] = False
    return O


def baca_shuttle(path, P):
    wb = openpyxl.load_workbook(path, data_only=True)
    J, semua = collections.defaultdict(dict), set()
    for ws in wb.worksheets:
        th = ws.cell(4, 5).value
        for r in range(8, ws.max_row + 1):
            pl, ch = ws.cell(r, 4).value, ws.cell(r, 6).value
            if pl and str(pl).strip() not in ('', 'No Polisi'):
                semua.add(str(pl).strip())
            if not pl or not isinstance(ch, str):
                continue
            for c in range(8, 38):
                v = ws.cell(r, c).value
                if isinstance(v, dt.time):
                    J[(str(pl).strip(), ch.strip().upper(), dt.datetime(th.year, th.month, c - 7))][ws.title.strip()] = v.replace(microsecond=0)
    O = []
    for (pl, ch, tg), v in J.items():
        if len(v) == 3:
            w = [dt.datetime.combine(tg, v[k]).replace(second=0) for k in ('OTL', 'OTD', 'OTA')]
            O.append(dict(truk=pl, bodi='box', asal=P['shuttle_asal'], tujuan=P['shuttle'][ch], a=w[0], b=w[1], c=w[2], d=w[2] + 60 * M,
                          ok=True, ek=None, kira=True))
    O.sort(key=lambda o: (o['truk'], o['a']))
    return O, semua


def rute_jauh(O, tempuh, km):
    """Order yang tempat muatnya > LUAR_KOTA dari pool: jumlah, truk yang dipakai, dan truk paling sedikit yang cukup menurut jadwalnya."""
    J = [o for o in O if o['asal'] and o['tujuan'] and km(o['asal'], 'Pool') > LUAR_KOTA]
    iv = sorted(((o['a'] - tempuh('Pool', o['asal']), o['d'] + tempuh(o['tujuan'], 'Pool')) for o in J), key=lambda x: x[1])

    def layan(n):
        bebas, ok = [dt.datetime.min] * n, 0
        for a, b in iv:
            k = [i for i in range(n) if bebas[i] <= a]
            if k:
                bebas[max(k, key=lambda i: bebas[i])] = b
                ok += 1
        return ok
    n = next((n for n in range(1, len(J) + 1) if layan(n) == len(J)), 0)
    return dict(order=len(J), dipakai=len({o['truk'] for o in J}), truk=n, kurang=layan(n - 1) if n > 1 else 0) if J else None


def main(fe, fs, wil, f1json, peta, titik, geser=0, tahun=None):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    warnings.simplefilter('ignore')
    P = json.load(open(peta, encoding='utf-8'))
    TT = {k: v for k, v in json.load(open(TEMPAT, encoding='utf-8')).items() if not k.startswith('_')}
    TT['Pool'] = list(titik)
    F1 = json.load(open(f1json, encoding='utf-8'))
    for k in ('perusahaan', 'nama_pool', 'alamat', 'lat', 'lon', 'narasumber', 'hp', 'depo_id'):
        if k in F1:
            sys.exit(f'Isian rahasia "{k}" tidak boleh ada di {f1json}.')
    pid = 'N' + wil + HURUF[int(re.sub(r'\D', '', F1['kode_asal'])) - 1 + geser]
    SV = {k: v for k, v in D['SV'].items() if v['pool'] != pid}
    ts = int(dt.datetime.now().timestamp() * 1000)
    km = lambda a, b: round(hav(*TT[a], *TT[b]) * FAKTOR_JALAN)
    tempuh = lambda a, b: round(km(a, b) / (30 if km(a, b) <= 60 else 45) * 60) * M

    shuttle, pelat = baca_shuttle(fs, P)
    ekspor = baca_ekspor(fe, P, tahun)
    hilang = {o[k] for o in shuttle + ekspor if o['ok'] for k in ('asal', 'tujuan')} - set(TT)
    if hilang:
        sys.exit('Nama tempat tanpa titik di tempat_jawa.json: ' + '; '.join(sorted(hilang)))
    G = collections.OrderedDict()
    for o in shuttle + ekspor:
        G.setdefault(o['truk'], []).append(o)
    st = collections.Counter()
    for i, (pl, O) in enumerate(G.items(), 1):
        tid = f'{pid}-{i:03d}'
        # rangkai perjalanan: pool → tempat muat → (pool) → gudang → pool, atau gudang → tempat muat berikutnya
        L, buruk = [], set()
        for j, o in enumerate(O):
            if not o['ok']:
                x = o['a'].date()
                while x <= o['d'].date():
                    buruk.add(x)
                    x += dt.timedelta(1)
                buruk.add(o['a'].date() - dt.timedelta(1))
                continue
            sb = O[j - 1] if j and O[j - 1]['ok'] else None
            nx = O[j + 1] if j + 1 < len(O) and O[j + 1]['ok'] else None
            lgs = lambda x, y: y['a'] - x['d'] < tempuh(x['tujuan'], 'Pool') + tempuh('Pool', y['asal']) + 30 * M
            if sb and lgs(sb, o):
                L.append((max(sb['d'], o['a'] - tempuh(sb['tujuan'], o['asal'])), o['a'], sb['tujuan'], o['asal'], '1', 'K', CAT_POOL.replace('dari/ke pool', 'ke tempat muat berikutnya')))
            else:
                L.append((o['a'] - tempuh('Pool', o['asal']), o['a'], 'Pool', o['asal'], '1', 'K', CAT_POOL))
            longgar = (o['c'] - o['b']) - tempuh(o['asal'], 'Pool') - tempuh('Pool', o['tujuan'])
            luar = max(km(o['asal'], 'Pool'), km('Pool', o['tujuan'])) > LUAR_KOTA
            if o['b'].date() < o['c'].date() and longgar >= 240 * M and not luar:
                L.append((o['b'], o['b'] + tempuh(o['asal'], 'Pool'), o['asal'], 'Pool', '6', 'P', CAT_BAGI))
                L.append((o['c'] - tempuh('Pool', o['tujuan']), o['c'], 'Pool', o['tujuan'], '2', 'P', CAT_BAGI))
                st['singgah pool'] += 1
            else:
                L.append((o['b'], o['c'], o['asal'], o['tujuan'], '2', 'P', None))
            if not (nx and lgs(o, nx)):
                L.append((o['d'], o['d'] + tempuh(o['tujuan'], 'Pool'), o['tujuan'], 'Pool', '6', 'K',
                          'Lama bongkar (60 menit) dan jam pulang perkiraan: tidak tercatat di laporan' if o.get('kira') else CAT_POOL))
        L.sort(key=lambda x: x[0])
        for x, y in zip(L, L[1:]):
            if y[0] < x[1] or y[2] != x[3]:
                st['rantai putus'] += 1
                buruk.update({x[0].date(), y[0].date()})
        # jendela 7 hari terbaik di dalam rentang laporan
        bln = O[0]['a'].replace(day=1).date()
        akhir = (bln + dt.timedelta(31)).replace(day=1) - dt.timedelta(1)
        jl = {x[0].date() for x in L}
        calon = [bln + dt.timedelta(k) for k in range((akhir - bln).days - 5)]
        jendela = lambda a: [a + dt.timedelta(k) for k in range(7)]
        # hari sebelum jendela tidak boleh menyisakan perjalanan yang belum selesai
        mulai = max(calon, key=lambda a: (-sum(h in buruk for h in jendela(a)), not any(x[0].date() < a <= x[1].date() for x in L), sum(h in jl for h in jendela(a)), -a.toordinal()))
        odo, pos, pk = 0, ('A', None), []
        for h, hr in enumerate(jendela(mulai), 1):
            X = [x for x in L if x[0].date() == hr]
            fj = lambda t: t.strftime('%H.%M') + ('+1' if t.date() > hr else '')
            if not X:
                d = {'tgl': hr.isoformat(), 'status': 'T', 'alasan': 'order', 'odo_awal': odo, 'odo_akhir': odo, 'parkir': pos[0], 'lokasi_parkir': pos[1], 'kualitas': 'C'}
            else:
                o0, T = odo, []
                for x in X:
                    odo += km(x[2], x[3])
                    nxt = next((y for y in L if y[0] >= x[1] and y is not x), None)
                    T.append({k: v for k, v in {'b': fj(x[0]), 'dari': x[2], 'ke': x[3], 't': fj(x[1]), 'odo': odo, 'keg': x[4], 'muat': x[5], 'cat': x[6],
                                                'lama': round((nxt[0] - x[1]) / M) if nxt and x[3] != 'Pool' else None}.items() if v not in (None, '')})
                    st['trip'] += 1
                rapikan(T, o0)
                z = X[-1]
                pos = ('A', None) if z[3] == 'Pool' else ('C', 'Di jalan menuju ' + z[3]) if z[1].date() > hr else ('B', z[3])
                d = {'tgl': hr.isoformat(), 'status': 'J', 'odo_awal': o0, 'mulai': T[0]['b'], 'odo_akhir': odo, 'tiba_parkir': T[-1]['t'],
                     'parkir': pos[0], 'lokasi_parkir': pos[1], 'kualitas': 'B', 'trips': T}
                st['jalan'] += 1
            pk.append(d['parkir'])
            st['malam ' + d['parkir']] += 1
            SV[f'f3:{tid}:{h}'] = {'k': 'f3', 'pool': pid, 'id': f'{tid}:{h}', 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '', [])}}
        rt = collections.Counter((o['asal'], o['tujuan']) for o in O if o['ok']).most_common(1)[0][0]
        d = {'kode_asal': f"{F1['kode_asal']}-{i:03d}", 'kelas': 'M', 'status': 'U', 'jenis': 'R', 'bodi': O[0]['bodi'], 'sumbu': '4x2', 'bbm': 'S',
             'merek': F1.get('_merek'), 'rute_asal': rt[0], 'rute_tujuan': rt[1], 'pola': 'Q' if O[0].get('kira') else 'P',
             'komoditas': '1' if O[0].get('kira') else '3', 'parkir': 'A'}
        SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '')}}
        print(tid, SV['f2:' + tid]['data']['pola'], mulai, 'jalan', sum(h in jl for h in jendela(mulai)), 'km', odo, ''.join(pk), 'bermasalah', sum(h in buruk for h in jendela(mulai)))
    lat, lon = titik
    g = min((g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')), key=lambda g: hav(lat, lon, g['lat'], g['lon']))
    d = dict(F1, rute_jauh=rute_jauh(ekspor, tempuh, km), mdv_rigid=len(pelat | set(G)), hdv_rigid=0, hdv_tt=0, jarak_est='kirim', gi_n=re.sub(r'^GI\s+', '', g['n']),
             gi_km=round(hav(lat, lon, g['lat'], g['lon']), 2), gi_mva=g.get('cap') or g.get('mva'), gi_ld=g.get('ld'))
    SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts, 'data': {k: v for k, v in d.items() if not k.startswith('_') and v not in (None, '', [])}}
    D['SV'] = SV
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print('Rute jauh:', d['rute_jauh'])
    print(f'Pool {pid}: {len(G)} truk, {7 * len(G)} lembar diary; {dict(st)}; GI {d["gi_n"]} {d["gi_km"]} km; armada {d["mdv_rigid"]}')


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    op = {a.split('=', 1)[0][2:]: a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--') and '=' in a}
    if len(arg) != 3 or not {'f1', 'peta', 'titik'} <= set(op):
        sys.exit(__doc__)
    main(*arg, op['f1'], op['peta'], tuple(float(x) for x in op['titik'].split(',')), int(op.get('geser', 0)), int(op['tahun']) if op.get('tahun') else None)
