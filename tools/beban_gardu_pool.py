"""Beban gardu distribusi dan penyulang 20 kV PLN di sekitar pool tersurvei di Jawa Barat dan sekitarnya. Aman diulang.

Sumber: "Gardu_Beban_Lokasi_JABAR.xlsx" lembar DATA_GARDU (kapasitas, beban siang dan malam hasil ukur, koordinat) dan
D.PY (beban penyulang per gardu induk) yang sudah ada di halaman. Gardu di wilayah kerja PLN Jakarta tidak ada di berkas,
sehingga pool di DKI Jakarta tidak dinilai dengan berkas ini.

Pembersihan: koordinat lapangan dipakai bila paling jauh 25 km dari gardu induk pemasoknya (atau masih di dalam wilayah
UP3-nya bila gardu induknya tidak dikenal), kalau tidak koordinat aset; bila keduanya tidak wajar, gardunya dibuang. Gardu tanpa
kapasitas wajar (10-5.000 kVA) atau tanpa beban malam juga dibuang.

Sisa daya gardu = kapasitas x (80% - beban malam); sisa penyulang = akar 3 x 20 kV x (80% kemampuan hantar - arus malam).
Beban malam dipakai karena truk mengisi daya setelah pukul 22.00.

Yang disimpan di F1 hanya rekap radius 3 km dari titik wilayah pool, tanpa nama atau koordinat gardu:
gd_n, gd_kva (rata-rata), gd_beban (median malam), gd_sisa (sebelas nilai: terkecil, persentil 10, ..., terbesar, kVA), gd_ket;
py_gi, py_n, py_sisa (sebelas nilai yang sama untuk penyulang, kVA).
D.GU = rekap per UP3: [UP3, gardu, rata-rata kVA, median beban siang, median beban malam, gardu >= 80%, gardu >= 100%,
median sisa kVA, gardu bersisa >= 100 kVA].

titik.json (di luar repo) = {"KODE": [lat, lon]}: pusat kelurahan atau kecamatan pool.
Pakai:  python3 -I tools/beban_gardu_pool.py Gardu_Beban_Lokasi_JABAR.xlsx titik.json
"""
import collections, json, math, os, re, statistics as st, sys
import openpyxl

HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pantau_hdv_depo_gardu.html')
RADIUS, MIN_GARDU, AMAN = 3, 20, .8


def km(a, b, x, y):
    return math.hypot((a - x) * 110.57, (b - y) * 111.32 * math.cos(math.radians(a)))


def num(v):
    try:
        return float(str(v).replace(',', '.'))
    except ValueError:
        return None


def sebelas(v):
    v = sorted(v)
    q = [v[0]] + (st.quantiles(v, n=10, method='inclusive') if len(v) > 1 else [v[0]] * 9) + [v[-1]]
    return [round(x) for x in q]


def gardu(xlsx, GL):
    it = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)['DATA_GARDU'].iter_rows(values_only=True)
    ix = {k: i for i, k in enumerate(next(it))}
    wajar = lambda p: None not in p and -8.2 < p[0] < -5.8 and 105.8 < p[1] < 109
    R, U = [], collections.defaultdict(list)
    for r in it:
        n = lambda k: num(r[ix[k]])
        g, up, lap = GL.get(str(r[ix['GI_KODE']])), str(r[ix['UP3']]).replace('UP3 ', '').title(), (n('LATITUDE'), n('LONGITUDE'))
        R.append((up, g, lap, (n('LAT_SSOT'), n('LONG_SSOT')), n('KAPASITAS_KVA'), n('PERSEN_BEBAN_SIANG'), n('PERSEN_BEBAN_MALAM')))
        if g and wajar(lap) and km(*lap, g['lat'], g['lon']) <= 15:
            U[up].append(lap)
    pusat = {u: (st.median(x[0] for x in v), st.median(x[1] for x in v)) for u, v in U.items() if len(v) > 30}
    luas = {u: st.quantiles([km(*x, *pusat[u]) for x in U[u]], n=50)[-1] for u in pusat}
    G, c = [], collections.Counter()
    for up, g, lap, aset, kva, siang, malam in R:
        ok = lambda p: wajar(p) and (km(*p, g['lat'], g['lon']) <= 25 if g else up in pusat and km(*p, *pusat[up]) <= luas[up])
        p = lap if ok(lap) else aset if ok(aset) else None
        k = 'koordinat tidak wajar' if not p else 'tanpa kapasitas' if not kva or not 10 <= kva <= 5000 else 'tanpa beban malam' if not malam or malam > 300 else 'dipakai'
        c[k] += 1
        if k == 'dipakai':
            G.append((*p, kva, siang if siang and siang <= 300 else None, malam, up, max(0, kva * (AMAN - malam / 100))))
    print(dict(c))
    return G


def main(xlsx, titik):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    GI = {g['id']: g for g in D['GI']}
    GL = {g[0]: GI.get(g[8]) for g in D['GL']}
    G = gardu(xlsx, GL)
    PY = collections.defaultdict(list)
    for p in D['PY']:
        g = GL.get(p[0])
        if g and p[5] and p[8] is not None:
            PY[g['id']].append(max(0, math.sqrt(3) * 20 * (AMAN * p[5] - p[8])))
    for pid, (la, lo) in json.load(open(titik)).items():
        d = D['SV']['f1:' + pid]['data']
        for k in ('gd_n', 'gd_kva', 'gd_beban', 'gd_sisa', 'gd_ket', 'py_gi', 'py_n', 'py_sisa'):
            d.pop(k, None)
        X = [g for g in G if km(la, lo, g[0], g[1]) <= RADIUS]
        # Pool di DKI Jakarta dilayani PLN Jakarta, yang gardunya tidak ada di berkas: dinilai dengan acuan kapasitas saja.
        if len(X) >= MIN_GARDU and d['prov'] != 'DKI Jakarta':
            d.update(gd_n=len(X), gd_kva=round(st.mean(g[2] for g in X)), gd_beban=round(st.median(g[4] for g in X)), gd_sisa=sebelas([g[6] for g in X]))
        dekat = min((km(la, lo, GI[i]['lat'], GI[i]['lon']), i) for i in PY)
        sendiri = next((i for i in PY if re.sub(r'^GI\s+', '', GI[i]['n']) == d.get('gi_n')), None)
        i = sendiri or (dekat[1] if dekat[0] <= d.get('gi_km', 0) + 8 and d['prov'] != 'DKI Jakarta' else None)
        if i:
            d.update(py_gi=re.sub(r'^GI\s+', '', GI[i]['n']), py_n=len(PY[i]), py_sisa=sebelas(PY[i]))
        print(pid, {k: d.get(k) for k in ('gi_n', 'gd_n', 'gd_kva', 'gd_beban', 'gd_sisa', 'gd_ket', 'py_gi', 'py_n', 'py_sisa')})
    U = collections.defaultdict(list)
    for g in G:
        U[g[5]].append(g)
    D['GU'] = [[u, len(v), round(st.mean(g[2] for g in v)), round(st.median(g[3] for g in v if g[3] is not None)), round(st.median(g[4] for g in v)), sum(g[4] >= 80 for g in v),
                sum(g[4] >= 100 for g in v), round(st.median(g[6] for g in v)), sum(g[6] >= 100 for g in v)] for u, v in sorted(U.items()) if len(v) >= 100]
    print(*D['GU'], sep='\n')
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
