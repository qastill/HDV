"""Impor data survei yang direkonstruksi dari log ritase perusahaan (format "Data Survei HDV - Pool … P01.xlsx")
ke data yang tertanam di halaman (D.SV).

Format ini berbeda dari rekap F1–F3 biasa (lihat impor_rekap.py):
- lembar "Ringkasan" (bukan "F1 Pool"): koordinat, daya PLN, armada;
- lembar "F2 Truk Sampel": satu baris per truk;
- lembar "F3 Travel Diary": satu baris per perjalanan, tanpa odometer. Jarak berupa "Km kumulatif (est.)"
  per hari, dihitung dari log ritase + asumsi jarak/waktu tempuh. Kegiatan bisa ganda ("5 → 1" = antre lalu
  muat); yang dipakai kegiatan terakhir, dan lama antre ikut di kolom lama bongkar/muat;
- lembar "Kunci Nopol (RAHASIA)" TIDAK dibaca.

Isian F1 yang tidak ada di Excel (kabupaten, jam operasi, ruang charger, …) diambil dari formulir F1 yang
ditandatangani, diberikan lewat berkas JSON kecil (--f1=berkas.json). Identitas rahasia F1 (perusahaan, nama pool,
alamat, narasumber, HP) tidak boleh ada di berkas itu; koordinat dari lembar Ringkasan hanya dipakai untuk menghitung
gardu induk 20 kV terdekat lalu dibuang.

Hari diary: formulir F3 memakai 7 hari kerja berturut-turut. --hari=2026-12-03,2026-12-04,… menetapkan tanggal
hari ke-1 … ke-7. Perjalanan di luar tanggal itu tidak dimuat. Truk yang tidak muncul di log pada salah satu
tanggal itu dicatat "tidak jalan" (alasan: lainnya, tidak tercatat di log proyek).

Odometer tidak tercatat: odometer diisi dari jarak perkiraan yang dijumlahkan sejak 0 di hari ke-1 (bersambung
antarhari), dan isian F1 `jarak_est` = 'log' supaya layar menandai jaraknya sebagai perkiraan.

--samar="Teks asli=>Pengganti;…": nama di kolom Dari/Ke yang diganti (mis. nama perusahaan di nama pool, nama klien).

Pakai:  python3 -I tools/impor_log_ritase.py "Data Survei HDV - Pool … P01.xlsx" JBR --f1=f1.json \
            --hari=2026-12-03,2026-12-04,2026-12-07,2026-12-08,2026-12-09,2026-12-10,2026-12-11 \
            --samar="Pool PT Contoh=>Pool;Proyek Klien X=>Proyek pabrik semen" [--geser=N]
        (argumen kedua = 3 huruf wilayah tanpa I/O. Aman dijalankan ulang: pool yang sama diganti.)
"""
import datetime, json, os, re, sys, warnings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import openpyxl
from impor_rekap import HTML, HURUF, hm, num, kode, hav, baris, pola, YA


def kegiatan(v):
    """'5 → 1' → '1' (kegiatan terakhir), '2' → '2'."""
    k = re.findall(r'\d+', str(v or ''))
    return k[-1] if k else None


def main(xlsx, wil, f1json, hari, samar, geser=0):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    GI20 = [g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')]
    warnings.simplefilter('ignore')
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    ts = int(datetime.datetime.now().timestamp() * 1000)
    RK = {str(r[0]).strip(): r[1] for r in wb['Ringkasan'].iter_rows(values_only=True) if r and r[0]}
    F1 = json.load(open(f1json, encoding='utf-8'))
    for k in ('perusahaan', 'nama_pool', 'alamat', 'lat', 'lon', 'narasumber', 'hp', 'depo_id'):
        if k in F1:
            sys.exit(f'Isian rahasia "{k}" tidak boleh ada di {f1json}.')
    kp = F1.get('kode_asal', 'P01')
    pid = 'N' + wil + HURUF[int(re.sub(r'\D', '', kp) or 1) - 1 + geser]
    SV = {k: v for k, v in (D.get('SV') or {}).items() if v['pool'] != pid}
    ganti = lambda t: samar.get(str(t).strip(), t) if isinstance(t, str) else t

    # F1: dari JSON formulir + koordinat (hanya untuk gardu induk terdekat) + armada
    d = dict(F1)
    ko = re.findall(r'-?\d+(?:\.\d+)?', str(RK.get('Koordinat') or ''))
    if len(ko) == 2:
        lat, lon = float(ko[0]), float(ko[1])
        g = min(GI20, key=lambda g: hav(lat, lon, g['lat'], g['lon']))
        d.update(gi_n=re.sub(r'^GI\s+', '', g['n']).title(), gi_km=round(hav(lat, lon, g['lat'], g['lon']), 2), gi_mva=g.get('cap') or g.get('mva'), gi_ld=g.get('ld'))
    d['jarak_est'] = 'log'
    SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '', [])}}

    # F2
    truk = {}
    for t in baris(wb['F2 Truk Sampel']):
        tid = pid + '-' + str(t['Kode truk']).split('-')[-1].zfill(3)
        truk[t['Kode truk']] = tid
        gvw = num(t.get('GVW (t)*'))
        rute = [x.strip() for x in str(t.get('Rute utama') or '').split('→')]
        sm = str(t.get('Sumbu') or '').replace('×', 'x')
        dd = {'kode_asal': t['Kode truk'], 'kelas': 'H' if gvw and gvw > 12 else 'M' if gvw and gvw > 3.5 else None, 'status': 'U',
              'jenis': (t.get('Jenis') or '')[:1] or None, 'bodi': str(t.get('Bodi') or '').lower() or None, 'merek': t.get('Merek'),
              'kap': F1.get('_kap'), 'sumbu': sm or None, 'jbb': gvw, 'rute_asal': ganti(rute[0]) if rute else None,
              'rute_tujuan': ganti(rute[-1]) if len(rute) > 1 else None, 'tahun': num(t.get('Tahun*')), 'bbm': t.get('BBM'),
              'kml': num(next((v for k, v in t.items() if k.lower().startswith('konsumsi')), None)), 'pola': pola(t.get('Pola')),
              'komoditas': kode(t.get('Komoditas')), 'parkir': t.get('Parkir malam')}
        SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': {k: v for k, v in dd.items() if v not in (None, '')}}
    SV['f1:' + pid]['data'].pop('_kap', None)

    # F3: kelompokkan perjalanan per (truk, tanggal)
    jalan = {}
    for r in baris(wb['F3 Travel Diary']):
        tid = truk.get(r['Kode truk'])
        tg = str(r.get('Tanggal'))[:10]
        if tid and tg in hari:
            jalan.setdefault((tid, tg), []).append(r)
    nh = ns = 0
    for kt, tid in truk.items():
        odo = 0
        for h, tg in enumerate(hari, 1):
            R = sorted(jalan.get((tid, tg), []), key=lambda r: int(r.get('No') or 0))
            if not R:
                dd = {'tgl': tg, 'status': 'T', 'alasan': 'lain', 'odo_awal': odo, 'odo_akhir': odo, 'parkir': 'A', 'kualitas': 'C'}
            else:
                o0, trips = odo, []
                for r in R:
                    km = num(r.get('Km kumulatif (est.)'))
                    tr = {'b': hm(r.get('Jam berangkat')), 'dari': ganti(r.get('Dari')), 'ke': ganti(r.get('Ke')), 't': hm(r.get('Jam tiba')),
                          'odo': o0 + km if km is not None else None, 'keg': kegiatan(r.get('Kegiatan')),
                          'lama': num(next((v for k, v in r.items() if k.lower().startswith('lama bongkar')), None)), 'muat': r.get('Muatan')}
                    trips.append({k: v for k, v in tr.items() if v not in (None, '')})
                    ns += 1
                odo = max([o0] + [x['odo'] for x in trips if 'odo' in x])
                kual = sorted({str(r.get('Kualitas') or '') for r in R} - {''})
                dd = {'tgl': tg, 'status': 'J', 'odo_awal': o0, 'mulai': trips[0].get('b'), 'odo_akhir': odo, 'tiba_parkir': trips[-1].get('t'),
                      'parkir': 'A', 'kualitas': kual[-1] if kual else None, 'trips': trips}
            SV[f'f3:{tid}:{h}'] = {'k': 'f3', 'pool': pid, 'id': f'{tid}:{h}', 'ts': ts, 'data': {k: v for k, v in dd.items() if v not in (None, '', [])}}
            nh += 1
    D['SV'] = SV
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f'Pool {pid}: {len(truk)} truk, {nh} lembar diary ({sum(1 for k in jalan)} hari jalan), {ns} perjalanan dimuat.')


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    op = {a.split('=', 1)[0][2:]: a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--') and '=' in a}
    if len(arg) != 2 or 'f1' not in op or 'hari' not in op:
        sys.exit(__doc__)
    hari = [x.strip() for x in op['hari'].split(',') if x.strip()]
    if len(hari) != 7:
        sys.exit('--hari harus berisi tepat 7 tanggal (hari ke-1 … ke-7).')
    samar = dict(x.split('=>', 1) for x in op.get('samar', '').split(';') if '=>' in x)
    main(arg[0], arg[1], op['f1'], hari, {k.strip(): v.strip() for k, v in samar.items()}, int(op.get('geser', 0)))
