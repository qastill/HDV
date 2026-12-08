"""Perbarui kapasitas trafo gardu induk 150/20 kV sekitar Pontianak (Kalimantan Barat) sesuai tabel PLN
yang dikirim tim (GI, trafo, kapasitas MVA, rasio tegangan, koordinat). GI yang belum ada di peta
(Senggiring/Mempawah) ditambahkan. Beban trafo belum ada di tabel, jadi beban GI tetap "data menyusul".

Pakai:  python3 -I tools/gi_pontianak.py
"""
import json, re

HTML = 'pantau_hdv_depo_gardu.html'
# nama di peta (atau baru), trafo MVA, koordinat tabel
TABEL = [('GI SEI RAYA', [60, 60, 60], -0.0700, 109.3750),
         ('GI SIANTAN', [60, 60], 0.0030, 109.3180),
         ('GI CENDANA', [30], -0.0400, 109.2700),
         ('GI KOTA BARU', [30, 30, 60], -0.0560, 109.3180),
         ('GI SENGGIRING (MEMPAWAH)', [30, 30, 60], 0.3400, 109.0150)]


def main():
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    ubah, baru = [], []
    for nama, tr, lat, lon in TABEL:
        g = next((x for x in D['GI'] if x['n'].upper() in (nama, nama[3:])), None)
        if g is None:
            g = {'id': 'GI-KLM-9001', 'n': nama, 'v': '150/20', 'pr': 'Kalimantan Barat', 'sy': 'Khatulistiwa', 'lat': lat, 'lon': lon}
            D['GI'] = [x for x in D['GI'] if x['id'] != g['id']] + [g]
            baru.append(nama)
        else:
            ubah.append(f"{nama} {g.get('mva')}→{sum(tr)} MVA")
        g.update(n=nama[3:].title(), mva=float(sum(tr)), cap=float(sum(tr)), tr=float(len(tr)), ntr=len(tr), trf=tr)
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print('Diperbarui:', '; '.join(ubah), '| Baru:', ', '.join(baru) or '–')


if __name__ == '__main__':
    main()
