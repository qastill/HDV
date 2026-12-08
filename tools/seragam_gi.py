"""Seragamkan nama dan sistem gardu induk di data tertanam (d-core) supaya peta Jawa dan Kalimantan satu format.

- Awalan jenis dibuang dari nama karena peta sudah menulis "GI …": "GI SANGGAU" → "Sanggau".
- GIS/GITET jadi akhiran: "GIS ULIN" → "Ulin GIS", "GITET BENGKAYANG" → "Bengkayang GITET",
  "Gistet 500Kv Sukatani" → "Sukatani GITET".
- Nama berhuruf besar semua ditulis seperti nama Jawa ("PARIT BARU" → "Parit Baru"); singkatan
  PLTU/PLTA/PLTD/PLTG/PLTGU/PLTMG/kV tetap.
- Sistem kelistrikan yang ditulis ganda disatukan (Kalbar → Khatulistiwa).
- Nama dan kapasitas GI di data depo (gi_n, gi_mva) disamakan dengan data GI.

    python3 -I tools/seragam_gi.py
"""
import json, re

HTML = 'pantau_hdv_depo_gardu.html'
RX = re.compile(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', re.S)
SISTEM = {'Kalbar': 'Khatulistiwa'}
TETAP = {'PLTU', 'PLTA', 'PLTD', 'PLTG', 'PLTGU', 'PLTMG', 'PLTP', 'KIT', 'II', 'III', 'IV'}


def kata(w):
    if w.upper() in TETAP:
        return w.upper()
    if re.fullmatch(r'\d+kv', w, re.I):
        return w[:-2] + ' kV'
    if w.lower() == 'kv':
        return 'kV'
    return w[:1].upper() + w[1:].lower() if w.isupper() or w.islower() else w


def rapikan(n):
    n0 = n.strip()
    jenis = ''
    m = re.match(r'^(GISTET|GITET|GIS|GI)\s*(\d+\s*kv)?\s+(.*)$', n0, re.I)
    if m:
        p = m.group(1).upper()
        jenis = {'GISTET': ' GITET', 'GITET': ' GITET', 'GIS': ' GIS', 'GI': ''}[p]
        n0 = m.group(3)
    if n0.isupper() or m:
        n0 = ' '.join(kata(w) for w in n0.split())
    n0 = re.sub(r'([A-Za-z])(\d+)$', r'\1 \2', n0)  # "Kalbar1" → "Kalbar 1"
    return n0 + jenis


def main():
    s = open(HTML, encoding='utf-8').read()
    m = RX.search(s)
    D = json.loads(m.group(2))
    ganti = {}
    for g in D['GI']:
        baru = rapikan(g['n']) if re.match(r'^(GISTET|GITET|GIS|GI)\b', g['n'], re.I) or (g['n'].isupper() and len(g['n']) > 4 and not re.search(r'\d', g['n'])) else g['n']
        if baru != g['n']:
            ganti[g['id']] = (g['n'], baru)
            g['n'] = baru
        if g.get('sy') in SISTEM:
            g['sy'] = SISTEM[g['sy']]
    G = {g['id']: g for g in D['GI']}
    for d in D['DP']:
        g = G.get(d.get('gi_id'))
        if g:  # depo selalu memakai nama dan kapasitas GI yang sama dengan peta
            d['gi_n'], d['gi_mva'] = g['n'], g.get('mva', d.get('gi_mva'))
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f'{len(ganti)} nama GI diseragamkan, mis.: ' + '; '.join(f'{a} → {b}' for a, b in list(ganti.values())[:8]))


if __name__ == '__main__':
    main()
