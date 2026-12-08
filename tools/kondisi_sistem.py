"""Muat kondisi neraca daya sistem listrik (laporan harian UP2B) ke data tertanam (D.SYS).

Kartu "Kondisi listrik" di Hasil Survei (Kesimpulan, Depo vs gardu) dan Detail Truk memakainya untuk
menilai kapan truk listrik di pool provinsi itu boleh dicas. Perbarui angka di berkas JSON dari laporan
harian (beban puncak siang/malam, daya mampu pasok, cadangan, status, rencana 1–2 hari ke depan), lalu:

    python3 -I tools/kondisi_sistem.py tools/sistem_kalbar.json
"""
import json, re, sys

HTML = 'pantau_hdv_depo_gardu.html'


def main(path):
    S = json.load(open(path, encoding='utf-8'))
    for k in ('sistem', 'prov', 'tgl', 'siang', 'malam'):
        if k not in S:
            sys.exit(f'Isian "{k}" belum ada di {path}')
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    D['SYS'] = S
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    r = S.get('rencana') or []
    print(f"Sistem {S['sistem']} ({S['prov']}) {S['tgl']}: malam {S['malam']['bp']}/{S['malam']['dmp']} MW, cadangan {S['malam']['cad']} MW {S['malam']['status']}"
          + (f"; rencana {r[0]['tgl']} {r[0]['malam']['status']} {r[0]['malam']['cad']} MW" if r else ''))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
