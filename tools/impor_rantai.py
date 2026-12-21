"""Impor basis data survei berformat "rantai perjalanan" (Excel "HDV_P02_database_upload.xlsx") ke data yang
tertanam di halaman (D.SV).

Format ini berbeda dari rekap F1–F3 (impor_rekap.py) dan log ritase (impor_log_ritase.py):
- lembar "pool": satu baris, identitas pool (RAHASIA: nama, alamat, koordinat, narasumber) + daya PLN, jam operasi;
- lembar "truk": seluruh armada yang tercatat (buku parkir + diary); kolom ada_diary = Ya/Tidak;
- lembar "rantai_perjalanan": satu baris per perpindahan tempat (atau hari OFF) dari travel diary sopir, lintas
  hari, tanpa odometer dan tanpa km;
- lembar "buku_parkir" dan "kamus_data": TIDAK dimuat.

Yang dimuat hanya truk yang punya travel diary (ada_diary = Ya).

Isian F1 yang tidak ada di Excel diberikan lewat JSON kecil (--f1=berkas.json), tanpa identitas rahasia. Koordinat
pool hanya dipakai untuk menghitung gardu induk 20 kV terdekat dan jarak perjalanan dari/ke pool, lalu dibuang.

Hari diary: formulir F3 memakai 7 hari berturut-turut per truk. Untuk tiap truk dipilih 7 tanggal berturut-turut,
di dalam rentang tanggal data seluruh pool (tidak melewati tanggal survei), yang paling banyak tercakup diary-nya (tanggal berangkat s.d. tiba, termasuk hari OFF; bila sama, yang paling banyak
perjalanannya). Perjalanan masuk ke lembar
tanggal berangkatnya; tiba lewat tengah malam ditulis "+1". Hari OFF → tidak jalan (libur). Hari tanpa perjalanan
berangkat (truk menunggu di jalan) → tidak jalan (lainnya), parkir di tempat tiba terakhir. Hari di luar rentang
diary → tidak jalan (lainnya), kualitas C, tempat parkir kosong.

Lama singgah tidak tercatat: diisi dari jam berangkat perjalanan berikutnya dikurangi jam tiba (rapikan()).
Perjalanan di bawah 5 km/jam diberi catatan (durasi sopir mencakup singgah yang tidak dirinci).

Jarak tidak tercatat: tiap perpindahan ditaksir dari titik perkiraan nama tempat (tools/tempat_jawa.json) ×
faktor jalan 1,3; penyeberangan Merak–Bakauheni = 0 km darat. Odometer diisi dari jarak itu, dijumlahkan sejak 0
di hari ke-1, dan isian F1 `jarak_est` = 'diary' supaya layar menandai jaraknya sebagai perkiraan dari travel diary.

--samar="Teks asli=>Pengganti;…": nama tempat yang diganti (nama pool yang disurvei → "Pool", nama klien → jenis
tempatnya). Daftar ini diberikan saat impor dan tidak disimpan di repo. Nama hasil samaran harus ada di
tempat_jawa.json; pengimpor berhenti bila ada nama tempat tanpa titik.

Pakai:  python3 -I tools/impor_rantai.py HDV_P02_database_upload.xlsx JBR --f1=f1.json --samar="…" [--geser=N]
        (argumen kedua = 3 huruf wilayah tanpa I/O. Aman dijalankan ulang: pool yang sama diganti.)
"""
import collections, datetime as dt, json, os, re, sys, warnings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import openpyxl
from impor_rekap import HTML, HURUF, hav

FAKTOR_JALAN = 1.3
FERI = {'Pelabuhan Merak', 'Pelabuhan Bakauheni, Lampung'}
TEMPAT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tempat_jawa.json')


def menit(v):
    """'03.07+1' → 1627 menit sejak 00.00 hari lembar."""
    if not v:
        return None
    m = re.match(r'^(\d{1,2})\.(\d{2})(\+1)?$', v)
    return int(m.group(1)) * 60 + int(m.group(2)) + (1440 if m.group(3) else 0) if m else None


def rapikan(trips, odo0):
    """Bersihkan satu lembar hari (sumber tidak punya kolom lama singgah):
    - lama singgah di tujuan = jam berangkat perjalanan berikutnya - jam tiba (dua-duanya tercatat di sumber);
    - perjalanan yang kecepatan rata-ratanya di bawah 5 km/jam diberi catatan: durasi dari wawancara sopir
      mencakup singgah/berhenti di jalan yang tidak dirinci (jaraknya perkiraan)."""
    lo = odo0
    for i, tr in enumerate(trips):
        b, t = menit(tr.get('b')), menit(tr.get('t'))
        if b is not None and t is not None and t < b:
            t += 1440
        nb = menit(trips[i + 1].get('b')) if i + 1 < len(trips) else None
        if nb is not None and t is not None:
            if nb < t % 1440 and nb < t:
                nb += 1440
            if nb - t > 0 and not tr.get('lama'):
                tr['lama'] = nb - t
        od = tr.get('odo')
        if od is not None and lo is not None and b is not None and t is not None and t > b:
            v = (od - lo) / ((t - b) / 60)
            if od - lo > 1 and v < 5 and not tr.get('cat'):
                tr['cat'] = f'Durasi dari sopir ({(t - b) / 60:.0f} jam) termasuk singgah/berhenti yang tidak dirinci'
        if od is not None:
            lo = od
    return trips


def lembar(wb, n):
    it = wb[n].iter_rows(values_only=True)
    h = next(it)
    return [dict(zip(h, r)) for r in it if any(v not in (None, '') for v in r)]


def tgl(v):
    return dt.date.fromisoformat(str(v)[:10]) if v else None


def jam(v, hari):
    """'2026-12-09 03:07' pada lembar 2026-12-08 → '03.07+1'."""
    if not v:
        return None
    w = dt.datetime.fromisoformat(str(v)[:16])
    s = w.strftime('%H.%M')
    return s + '+1' if w.date() > hari else s


def parkir(nama, keg):
    """Kode parkir malam F3 dari tempat tiba terakhir: A pool, B lokasi pelanggan, C rest area/jalan, E lainnya."""
    if nama == 'Pool':
        return 'A', None
    if nama.startswith('Pool '):
        return 'E', 'Pool lain perusahaan (' + nama[5:].split(',')[0] + ')'
    if keg in ('1', '2'):
        return 'B', nama
    return 'C', nama


def main(xlsx, wil, f1json, samar, geser=0):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    GI20 = [g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')]
    TT = {k: v for k, v in json.load(open(TEMPAT, encoding='utf-8')).items() if not k.startswith('_')}
    warnings.simplefilter('ignore')
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    ts = int(dt.datetime.now().timestamp() * 1000)
    F1 = json.load(open(f1json, encoding='utf-8'))
    for k in ('perusahaan', 'nama_pool', 'alamat', 'lat', 'lon', 'narasumber', 'hp', 'depo_id'):
        if k in F1:
            sys.exit(f'Isian rahasia "{k}" tidak boleh ada di {f1json}.')
    kp = F1.get('kode_asal', 'P01')
    pid = 'N' + wil + HURUF[int(re.sub(r'\D', '', kp) or 1) - 1 + geser]
    SV = {k: v for k, v in (D.get('SV') or {}).items() if v['pool'] != pid}
    ganti = lambda t: samar.get(str(t).strip(), str(t).strip()) if t else None

    # koordinat pool: hanya untuk gardu induk terdekat dan jarak dari/ke pool
    P = lembar(wb, 'pool')[0]
    plat, plon = float(P['latitude']), float(P['longitude'])
    TT['Pool'] = [plat, plon]
    hilang = set()

    def km(a, b):
        if a in FERI and b in FERI:
            return 0
        if a not in TT or b not in TT:
            hilang.update(x for x in (a, b) if x not in TT)
            return None
        return round(hav(*TT[a], *TT[b]) * FAKTOR_JALAN)

    # F1
    d = dict(F1)
    g = min(GI20, key=lambda g: hav(plat, plon, g['lat'], g['lon']))
    d.update(gi_n=re.sub(r'^GI\s+', '', g['n']).title(), gi_km=round(hav(plat, plon, g['lat'], g['lon']), 2),
             gi_mva=g.get('cap') or g.get('mva'), gi_ld=g.get('ld'), jarak_est='diary')

    # truk ber-diary dan perjalanannya
    truk = [t for t in lembar(wb, 'truk') if str(t.get('ada_diary') or '').strip().lower() == 'ya']
    R = collections.defaultdict(list)
    for r in lembar(wb, 'rantai_perjalanan'):
        R[r['truck_id']].append(r)
    # rentang data seluruh pool: jendela 7 hari tiap truk tidak boleh keluar dari sini (mis. melewati tanggal survei)
    semua = [tgl(v) for rr in R.values() for r in rr for v in (r.get('waktu_berangkat'), r.get('waktu_tiba'), r.get('tgl_berangkat')) if v]
    gmin, gmax = min(semua), max(semua)
    nh = nj = ns = 0
    for i, t in enumerate(sorted(truk, key=lambda t: t['truck_id']), 1):
        tid = f'{pid}-{i:03d}'
        rr = sorted(R.get(t['truck_id'], []), key=lambda r: int(r.get('no') or 0))
        legs = [dict(r, dari=ganti(r['dari']), ke=ganti(r['ke'])) for r in rr if r.get('dari') and r.get('waktu_berangkat')]
        off = {tgl(r['tgl_berangkat']) for r in rr if not r.get('dari') and r.get('tgl_berangkat')}
        # tanggal yang tercakup diary → pilih 7 hari berturut-turut terbanyak
        cak = set(off)
        for r in legs:
            a, b = tgl(r['waktu_berangkat']), tgl(r.get('waktu_tiba') or r['waktu_berangkat'])
            while a <= b:
                cak.add(a)
                a += dt.timedelta(1)
        lo, hi = min(cak), max(cak)
        if (hi - lo).days >= 6:   # diary ≥ 7 hari: jendela terbaik di dalam rentang diary
            mulai = max((lo + dt.timedelta(k) for k in range((hi - lo).days - 5)),
                        key=lambda s0: (sum(1 for x in cak if s0 <= x < s0 + dt.timedelta(7)),
                                        sum(1 for r in legs if s0 <= tgl(r['waktu_berangkat']) < s0 + dt.timedelta(7)), -s0.toordinal()))
        else:                     # diary < 7 hari: mulai di hari pertama diary, digeser mundur bila melewati data terakhir
            mulai = max(gmin, min(lo, gmax - dt.timedelta(6)))
        hari = [mulai + dt.timedelta(k) for k in range(7)]
        odo, pk = 0, []
        for h, hr in enumerate(hari, 1):
            L = [r for r in legs if tgl(r['waktu_berangkat']) == hr]
            if not L:
                sebelum = [r for r in legs if tgl(r['waktu_berangkat']) < hr]
                pos = sebelum[-1] if sebelum else None
                kd, lok = parkir(pos['ke'], str(pos.get('kode_kegiatan') or '')) if pos and hr in cak else (None, None)
                dd = {'tgl': hr.isoformat(), 'status': 'T', 'alasan': 'libur' if hr in off else 'lain', 'odo_awal': odo,
                      'odo_akhir': odo, 'parkir': kd, 'lokasi_parkir': lok, 'kualitas': 'B' if hr in cak else 'C'}
            else:
                o0, trips = odo, []
                for r in L:
                    k = km(r['dari'], r['ke'])
                    if k is not None:
                        odo += k
                    keg = str(r.get('kode_kegiatan') or '') or None
                    tr = {'b': jam(r['waktu_berangkat'], hr), 'dari': r['dari'], 'ke': r['ke'], 't': jam(r.get('waktu_tiba'), hr),
                          'odo': odo if k is not None else None, 'keg': keg, 'muat': r.get('muatan_kosp')}
                    trips.append({k2: v for k2, v in tr.items() if v not in (None, '')})
                    ns += 1
                rapikan(trips, o0)
                kd, lok = parkir(L[-1]['ke'], str(L[-1].get('kode_kegiatan') or ''))
                pk.append(kd)
                dd = {'tgl': hr.isoformat(), 'status': 'J', 'odo_awal': o0, 'mulai': trips[0].get('b'), 'odo_akhir': odo,
                      'tiba_parkir': trips[-1].get('t'), 'parkir': kd, 'lokasi_parkir': lok, 'kualitas': 'B', 'trips': trips}
                nj += 1
            SV[f'f3:{tid}:{h}'] = {'k': 'f3', 'pool': pid, 'id': f'{tid}:{h}', 'ts': ts,
                                   'data': {k2: v for k2, v in dd.items() if v not in (None, '', [])}}
            nh += 1
        kom = t.get('kode_komoditas')
        dd = {'kode_asal': t['truck_id'], 'kelas': 'H', 'status': 'U', 'jenis': str(t.get('jenis') or '')[:1] or None,
              'bodi': str(t.get('bodi') or '').lower() or None, 'merek': F1.get('_merek'), 'sumbu': str(t.get('sumbu') or '').replace('×', 'x') or None,
              'bbm': F1.get('_bbm'), 'pola': F1.get('pola'),
              'komoditas': str(int(kom)) if kom else F1.get('_kom', {}).get(str(t.get('komoditas') or '').strip()),
              'parkir': collections.Counter(pk).most_common(1)[0][0] if pk else None}
        SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': {k: v for k, v in dd.items() if v not in (None, '')}}
    if hilang:
        sys.exit('Nama tempat tanpa titik di tempat_jawa.json (tambahkan atau samarkan): ' + '; '.join(sorted(hilang)))
    SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts,
                       'data': {k: v for k, v in d.items() if not k.startswith('_') and v not in (None, '', [])}}
    D['SV'] = SV
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f'Pool {pid}: {len(truk)} truk ber-diary, {nh} lembar diary ({nj} hari jalan), {ns} perjalanan dimuat.')


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    op = {a.split('=', 1)[0][2:]: a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--') and '=' in a}
    if len(arg) != 2 or 'f1' not in op:
        sys.exit(__doc__)
    samar = dict(x.split('=>', 1) for x in op.get('samar', '').split(';') if '=>' in x)
    main(arg[0], arg[1], op['f1'], {k.strip(): v.strip() for k, v in samar.items()}, int(op.get('geser', 0)))
