"""Lengkapi isian truk (F2) dan pool (F1) yang tidak ada di sumbernya, dengan satu aturan untuk semua. Aman diulang.
Nilai yang tercatat tidak pernah diganti; isian yang dilengkapi ditandai di "kira" (F2) dan "pln_ket" (F1).

- JBB (ton): JBB pabrikan menurut golongan dan merek. Truk box 9 m³ (CDE): Isuzu 5,1, merek lain 5,2. Truk box lain
  (CDD): Isuzu 8,0, merek lain 8,25. Tronton 26; trailer 40, sama dengan truk sejenis yang JBB-nya tercatat.
  Cocok dengan tonasenya: Elf 8,0 t - sasis 2,4 t - boks +-1,1 t = 4,5 t muatan.
- Konsumsi BBM (km/L): liter per km = a + b x JBB. a dan b dari regresi enam titik: rata-rata truk yang konsumsinya
  tercatat pada JBB 15, 24, 26, dan 40 t, serta standar perusahaan untuk CDE (6,5) dan CDD (5,3). Truk dump tambang
  tidak ikut karena bermuatan jauh di atas JBB dan berjalan di luar jalan raya.
- Tahun pembuatan yang tidak tercatat: 2020, atas ketetapan pemilik proyek.
- Daya PLN pool log tracker: 1.300 VA (sampai 3 truk), 2.200 VA (4-6 truk), 5.500 VA (7 truk atau lebih).

Pakai:  python3 tools/lengkapi_truk.py
"""
import collections, json, os, re
import numpy as np

HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pantau_hdv_depo_gardu.html')
STANDAR = {'CDE': 6.5, 'CDD': 5.3}
TAHUN = 2020
PLN_KET = 'Estimasi menurut jumlah truk'


def jbb(d):
    if d['jenis'] == 'T':
        return 40
    if d['kelas'] == 'H':
        return 26
    isuzu = (d.get('merek') or '').startswith('Isuzu')
    return (5.1 if isuzu else 5.2) if d.get('kap') == '9 m³' else 8 if isuzu else 8.25


def daya(n):
    return 1300 if n <= 3 else 2200 if n <= 6 else 5500


def main():
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    F1 = {k[3:]: v['data'] for k, v in D['SV'].items() if k.startswith('f1:')}
    F2 = {k[3:]: v['data'] for k, v in D['SV'].items() if k.startswith('f2:')}
    st = collections.Counter()

    def tandai(d, k):
        d['kira'] = [x for x in d.get('kira', []) if x != k] + [k]
        st[k] += 1

    for d in F2.values():
        if not d.get('jbb') or 'jbb' in d.get('kira', []):
            d['jbb'] = jbb(d)
            tandai(d, 'jbb')
        if not d.get('tahun') or 'tahun' in d.get('kira', []):
            d['tahun'] = TAHUN
            tandai(d, 'tahun')

    catat, gol = collections.defaultdict(list), collections.defaultdict(list)
    for d in F2.values():
        if d.get('kml') and 'kml' not in d.get('kira', []) and d['bodi'] != 'dump':
            catat[d['jbb']].append(float(d['kml']))
        if d.get('sumber') == 'tugas':
            gol['CDE' if d['kap'] == '9 m³' else 'CDD'].append(d['jbb'])
    titik = [(j, np.mean(v)) for j, v in sorted(catat.items())] + [(np.mean(gol[g]), v) for g, v in STANDAR.items()]
    b, a = np.polyfit([x for x, _ in titik], [1 / y for _, y in titik], 1)
    r2 = np.corrcoef([x for x, _ in titik], [1 / y for _, y in titik])[0, 1] ** 2
    print(f'liter per km = {a:.4f} + {b:.5f} x JBB (R2 {r2:.3f}); titik:', [(round(x, 2), round(y, 2)) for x, y in titik])
    for d in F2.values():
        if not d.get('kml') or 'kml' in d.get('kira', []):
            d['kml'] = round(1 / (a + b * d['jbb']), 1)
            tandai(d, 'kml')
            st[f"km/L JBB {d['jbb']}: {d['kml']}"] += 1

    for d in F1.values():
        if d.get('jarak_est') == 'tugas':
            d['pln_va'], d['pln_ket'] = daya(d['mdv_rigid']), PLN_KET
            st[f"PLN {d['pln_va']}"] += 1
    D['KML'] = {'a': round(a, 4), 'b': round(b, 5), 'r2': round(r2, 2), 'titik': [[round(float(x), 2), round(float(y), 2)] for x, y in sorted(titik)]}
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(dict(st))


if __name__ == '__main__':
    main()
