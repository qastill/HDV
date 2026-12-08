"""Pulihkan data analisa grid tambahan ke data tertanam (d-core).

Data ini dulu dikeluarkan saat web disederhanakan (commit 864336e). Sekarang dipakai lagi untuk tab
"⚡ Analisa grid" di menu Depo & Gardu:

    PY   penyulang 20 kV (beban siang/malam per penyulang)
    TD   beban harian per trafo GI (puncak siang/malam per hari)
    GDA  gardu distribusi per GI (jumlah, kVA, beban, 10 gardu terberat)
    AMR  rekaman meter 15 menit trafo GI
    GK   kota/UP3 tiap GI
    GI.hs/hm/sm/h80  beban harian, malam, siang, dan jumlah hari >80% tiap GI

Data diambil dari versi halaman sebelum penyederhanaan, lalu digabung ke data GI sekarang menurut id.

    python3 -I tools/pulihkan_grid.py            # sumber bawaan: git show 864336e^:pantau_hdv_depo_gardu.html
    python3 -I tools/pulihkan_grid.py lama.html  # atau berkas halaman lama
"""
import json, re, subprocess, sys

HTML = 'pantau_hdv_depo_gardu.html'
REV = '864336e^'
KEYS = ('PY', 'TD', 'GDA', 'AMR', 'GK')
GI_KEYS = ('hs', 'hm', 'sm', 'h80')
RX = re.compile(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', re.S)


def main(src=None):
    old = open(src, encoding='utf-8').read() if src else subprocess.run(
        ['git', 'show', f'{REV}:{HTML}'], capture_output=True, text=True, check=True).stdout
    O = json.loads(RX.search(old).group(2))
    s = open(HTML, encoding='utf-8').read()
    m = RX.search(s)
    D = json.loads(m.group(2))
    for k in KEYS:
        D[k] = O[k]
    og = {g['id']: g for g in O['GI']}
    n = 0
    for g in D['GI']:
        o = og.get(g['id'])
        if o and 'hs' in o:
            for k in GI_KEYS:
                if k in o:
                    g[k] = o[k]
            n += 1
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f"Dipulihkan: {len(D['PY'])} penyulang, {len(D['TD'])} trafo harian, {len(D['GDA'])} GI dengan gardu distribusi, "
          f"{len(D['AMR'].get('m', []))} rekaman 15 menit, beban harian {n} GI")


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
