"""Impor rekap survei lapangan (Excel F1–F3, format "Rekap Survei HDV IESR 2026 (F1–F3) - Regional …")
ke data yang tertanam di halaman (D.SV), supaya langsung dihitung di menu Hasil Survei.

- Lembar "F1 Pool", "F2 Truk", "F3 Harian", "F3 Singgah" diubah ke format entri web (f1/f2/f3).
- Kode pool di rekap (P01 … P10) diberi kode web yang sah untuk server survei: 3 huruf kota/kabupaten +
  nomor pool (mis. Pontianak P01 → PTK1). Kode asal disimpan di isian `kode_asal`.
- Identitas rahasia F1 (perusahaan, nama pool, alamat, koordinat, narasumber, HP) TIDAK ikut dimuat;
  koordinat hanya dipakai untuk menghitung gardu induk 20 kV terdekat. Nama perusahaan yang terbawa ke
  diary (kolom Dari/Ke, lokasi parkir, rute utama) diganti "Pool". Plat nomor tidak dimuat.
- Profil truk F2 ikut dimuat (merek & tipe, kapasitas, sumbu, JBB, rute utama, GPS) untuk menu Detail Truk;
  data sopir, enumerator, dan catatan tidak diambil.
- Kode pola R di lembar F2 diuji terhadap diary (lihat `tetapkan_pola`): truk yang pulang ke pool tiap malam dan
  hanya membongkar di satu tujuan tetap adalah quasi-shuttle menurut definisi RFP, berapa pun jaraknya.
  Kode asal disimpan di `pola_asal`.
- Aman dijalankan ulang: entri dari wilayah yang sama diganti.
- Kolom tol di "F3 Singgah" (judul diawali "Lewat tol" → Y/T, dan "Ruas" → ruas/gerbang) ikut dimuat bila ada;
  rekap tanpa kolom itu tetap bisa diimpor (tol = belum dicatat).

- Rekap susulan yang kode pool-nya mulai lagi dari P01 padahal pool-nya lain: pakai --geser=N. Kode pool
  digeser N urutan (--geser=1: P01 → PTK2, P02 → PTK3) dan hanya pool di berkas itu yang diganti;
  pool lain di wilayah yang sama tidak disentuh.
- --kawasan="Ambawang, ruas Siantan–Tayan": kawasan (setingkat kecamatan/ruas jalan, bukan alamat) untuk semua pool
  di berkas itu; bagian sebelum koma ditambahkan ke nama pool di layar, mis. "Pool Pontianak (Ambawang)".
- Urutan kolom bebas (dibaca menurut judul). Judul yang berubah antarversi rekap dicocokkan dari awalannya
  ("Lama bongkar/muat…", "Muatan…").

Pakai:  python3 -I tools/impor_rekap.py "Rekap Survei … Regional Kalimantan.xlsx" PTK [--op-besar=P01,P02] [--geser=N] [--kawasan="…"]
        (argumen kedua = 3 huruf kota/kabupaten; bawaan PTK = Pontianak.
         --op-besar = kode pool di rekap yang milik operator logistik/forwarder besar; rekap belum punya
         kolomnya. Bila lembar F1 punya kolom "Operator besar" (Ya/Tidak), kolom itu yang dipakai.)
"""
import datetime, json, math, re, sys, warnings
import openpyxl

HTML = 'pantau_hdv_depo_gardu.html'
def kode_pool(wil, kp, geser=0):
    """Kode web pool: 3 huruf kota/kabupaten + nomor pool di sana (P02 di PTK → PTK2)."""
    return f"{wil}{int(re.sub(r'\D', '', str(kp)) or 1) + geser}"



def hm(v):
    if v is None or v == '':
        return None
    if isinstance(v, datetime.time):
        return f'{v.hour:02d}.{v.minute:02d}'
    if isinstance(v, datetime.datetime):
        return f'{v.hour:02d}.{v.minute:02d}'
    m = re.match(r'^(\d{1,2})[:.](\d{2})', str(v).strip())
    return f'{int(m.group(1)):02d}.{m.group(2)}' if m else None


def tgl(v):
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.strftime('%Y-%m-%d')
    return str(v)[:10] if v else None


def num(v):
    if v is None or v == '' or isinstance(v, bool):
        return None
    try:
        return float(str(v).replace(',', '.')) if not isinstance(v, (int, float)) else v
    except ValueError:
        return None


def kode(v):
    """'8 Energi & tambang (BBM)' → '8'"""
    m = re.match(r'^\s*(\d+)', str(v or ''))
    return m.group(1) if m else None


def hav(a, b, c, d):
    r = math.pi / 180
    x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def baris(ws):
    it = ws.iter_rows(values_only=True)
    h = [str(x or '').strip() for x in next(it)]
    for r in it:
        if r and r[0]:
            yield dict(zip(h, r))


POLA = {'pelabuhan': 'P', 'quasi-shuttle': 'Q', 'regional': 'R', 'regional/jarak jauh': 'R', 'lainnya': 'L', 'p': 'P', 'q': 'Q', 'r': 'R', 'l': 'L'}
USAHA = {'pemilik barang': 'pemilik', 'angkutan/3pl': '3pl', 'forwarder': 'forwarder', 'lainnya': 'lain'}
YA = lambda v: 'Y' if str(v or '').strip().lower() in ('ya', 'sudah', 'y') else ('T' if v else None)


def kol(r, awal):
    """Nilai kolom yang judulnya diawali `awal` (huruf besar/kecil diabaikan), mis. 'Lewat tol (Y/T)'."""
    return next((v for k, v in r.items() if k.lower().startswith(awal) and v not in (None, '')), None)


def penyamar(F1):
    """Nama perusahaan (rahasia F1) yang terbawa ke diary, mis. "Pool PT Anu Jaya, Kota", diganti "Pool"."""
    kunci = set()
    for f in F1:
        for k, v in f.items():
            if k.lower().startswith('perusahaan') and v:
                v = re.sub(r'^\s*(pt|cv|ud|pd)\.?\s+', '', str(v), flags=re.I).strip().lower()
                if len(v) >= 5:
                    kunci.add(v)
    return lambda t: 'Pool' if isinstance(t, str) and any(k in t.lower() for k in kunci) else t


def pola(v):
    v = str(v or '').strip().lower()
    return POLA.get(v) or POLA.get(v.split('/')[0]) or (POLA.get(v[:1]) if v else None)


def tetapkan_pola(SV, awal):
    """Uji kode pola R (regional) di lembar F2 terhadap diary F3, memakai definisi RFP.

    RFP membedakan quasi-shuttle (ulang-alik rute tetap dari satu pangkalan) dari
    "regional multi-destination operation" (banyak tujuan, lintas wilayah). Jarak saja bukan pembeda.
    Truk berkode R ditetapkan sebagai Q bila diary-nya menunjukkan SEMUA hal berikut:
      1. tiap malam tercatat parkir di pool (A), tidak pernah bermalam di luar;
      2. sepanjang minggu hanya membongkar di satu tujuan tetap.
    Truk berkode R tanpa diary mengikuti truk ber-diary dengan tujuan rute utama (F2) yang sama.
    Kode asal dari rekap disimpan di isian `pola_asal` supaya perubahan bisa ditelusuri.
    """
    hari = {}
    for v in SV.values():
        if v['k'] == 'f3' and v['pool'].startswith(awal):
            hari.setdefault(v['id'].split(':')[0], []).append(v['data'])
    f2 = [v for v in SV.values() if v['k'] == 'f2' and v['pool'].startswith(awal) and v['data'].get('pola') == 'R']
    hasil = {}
    for v in f2:
        H = [h for h in hari.get(v['id'], []) if h.get('status') == 'J']
        if not H:
            continue
        pulang = all(h.get('parkir') == 'A' for h in hari[v['id']])
        tujuan = {t.get('ke') for h in H for t in h.get('trips', []) if t.get('keg') == '2' and t.get('ke')}
        hasil[v['id']] = pulang and len(tujuan) <= 1
    rute = {}
    for v in f2:
        if v['id'] in hasil:
            rute.setdefault((v['pool'], v['data'].get('rute_tujuan')), []).append(hasil[v['id']])
    n = 0
    for v in f2:
        r = rute.get((v['pool'], v['data'].get('rute_tujuan')))
        if hasil.get(v['id'], bool(r) and all(r)):
            v['data']['pola'], v['data']['pola_asal'] = 'Q', 'R'
            n += 1
    return n


def main(xlsx, wil='PTK', op_besar=(), geser=0, kawasan=None):
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    D = json.loads(m.group(2))
    GI20 = [g for g in D['GI'] if re.search(r'/20$', g.get('v') or '')]
    warnings.simplefilter('ignore')
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    ts = int(datetime.datetime.now().timestamp() * 1000)
    F1 = [f for f in baris(wb['F1 Pool']) if f.get('Nama pool') or f.get('Truk terdaftar (F2)')]
    peta = {f['Kode pool']: kode_pool(wil, f['Kode pool'], geser) for f in F1}
    # tanpa --geser: seluruh entri wilayah diganti; dengan --geser: hanya pool yang ada di berkas ini
    SV = {k: v for k, v in (D.get('SV') or {}).items() if (v['pool'] not in peta.values() if geser else not v['pool'].startswith(wil))}
    samar = penyamar(F1)
    for f in F1:
        pid = peta[f['Kode pool']]
        lat, lon = num(f.get('Lat')), num(f.get('Lon'))
        d = {'kode_asal': f['Kode pool'], 'kab': f.get('Kab/Kota'), 'kawasan': kawasan, 'prov': f.get('Provinsi'),
             'jenis_usaha': USAHA.get(str(f.get('Jenis usaha') or '').strip().lower()), 'pola': pola(f.get('Pola dominan')),
             'komoditas': [k for k in [kode(x) for x in str(f.get('Komoditas (kode)') or '').split(',')] if k],
             'parkir_unit': num(f.get('Truk parkir malam')), 'jam_operasi': f.get('Jam operasi pool'),
             'pln_va': num(f.get('Daya PLN (VA)')), 'jarak_gardu_m': num(f.get('Jarak ke tiang/gardu PLN (m)')),
             'ruang_charger': YA(f.get('Ruang untuk charger?')), 'rencana_ev': 'Y' if str(f.get('Rencana truk listrik?') or '').lower().startswith('ya') else 'B',
             'setuju': YA(f.get('Persetujuan ditandatangani')),
             'op_besar': YA(f.get('Operator besar')) or ('Y' if f['Kode pool'] in op_besar else None), 'tgl': tgl(f.get('Tanggal survei')), 'enum': f.get('Enumerator')}
        if lat is not None and lon is not None:
            g = min(GI20, key=lambda g: hav(lat, lon, g['lat'], g['lon']))
            d.update(gi_n=re.sub(r'^GI\s+', '', g['n']).title(), gi_km=round(hav(lat, lon, g['lat'], g['lon']), 2), gi_mva=g.get('cap') or g.get('mva'), gi_ld=g.get('ld'))
        d['_rigid'], d['_tt'] = num(f.get('Armada rigid')), num(f.get('Armada tractor+trailer'))
        SV['f1:' + pid] = {'k': 'f1', 'pool': pid, 'id': pid, 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '', [])}}
    truk, kelas = {}, {}
    for t in baris(wb['F2 Truk']):
        pid = peta.get(t.get('Kode pool'))
        if not pid:
            continue
        tid = pid + '-' + str(t['Kode truk']).split('-')[-1].zfill(3)
        truk[t['Kode truk']] = tid
        gvw = num(t.get('GVW (ton)'))
        mt = str(t.get('Merek & tahun') or '').strip()
        th = re.search(r'(19|20)\d{2}', mt)
        kap = re.search(r'\(([^()]*\d[^()]*)\)\s*$', mt)
        merek = re.sub(r'\s+', ' ', (mt[:th.start()] if th else re.sub(r'\([^()]*\)\s*$', '', mt))).strip() or None
        rute = [str(samar(t.get(k)) or '').strip() for k in ('Asal (rute utama)', 'Tujuan (rute utama)')]
        d = {'kode_asal': t['Kode truk'], 'kelas': 'H' if gvw and gvw > 12 else 'M' if gvw and gvw > 3.5 else None,
             'status': 'C' if str(t.get('Status') or '').lower().startswith('cad') else 'U', 'jenis': (t.get('Jenis (R/T)') or '')[:1] or None,
             'bodi': t.get('Bodi'), 'merek': merek, 'kap': kap.group(1).strip() if kap else None, 'sumbu': t.get('Sumbu'), 'jbb': gvw,
             'rute_asal': rute[0] or None, 'rute_tujuan': rute[1] or None, 'gps': YA(t.get('GPS (Y/T)')),
             'tahun': int(th.group(0)) if th else None, 'bbm': t.get('BBM'), 'kml': num(t.get('Konsumsi (km/L)')),
             'pola': pola(t.get('Pola')), 'komoditas': kode(t.get('Komoditas')), 'odo0': num(t.get('Odometer awal (km)')), 'parkir': t.get('Parkir malam')}
        SV['f2:' + tid] = {'k': 'f2', 'pool': pid, 'id': tid, 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '')}}
    # armada F1: rigid dibagi MDV/HDV menurut kelas truk sampel di F2 (JBB >12 t = HDV); tractor+trailer = HDV
    for k, v in SV.items():
        if v['k'] != 'f1' or v['pool'] not in peta.values():
            continue
        d, pid = v['data'], v['pool']
        rg = [x['data'] for x in SV.values() if x['k'] == 'f2' and x['pool'] == pid and x['data'].get('jenis') == 'R']
        sm = sum(1 for x in rg if x.get('kelas') == 'M') / len(rg) if rg else 0
        rigid, tt = d.pop('_rigid', None), d.pop('_tt', None)
        if rigid is not None:
            d['mdv_rigid'], d['hdv_rigid'] = round(rigid * sm), rigid - round(rigid * sm)
        if tt is not None:
            d['hdv_tt'] = tt
    trip = {}
    for r in baris(wb['F3 Singgah']):
        tid = truk.get(r['Kode truk'])
        if not tid:
            continue
        d = {'b': hm(r.get('Jam berangkat')), 'dari': samar(r.get('Dari')), 'ke': samar(r.get('Ke (tempat/kawasan/kota)')), 't': hm(r.get('Jam tiba')),
             'odo': num(r.get('Odometer saat tiba (km)')), 'keg': kode(r.get('Kegiatan (kode)')), 'lama': num(kol(r, 'lama bongkar')),
             'bbm': num(r.get('Isi BBM (liter)')), 'muat': kol(r, 'muatan'),
             # kolom tol (ditambahkan sejak 100 truk berikutnya; rekap lama belum punya → kosong = belum dicatat)
             'tol': YA(kol(r, 'lewat tol')), 'ruas': kol(r, 'ruas')}
        trip.setdefault((tid, int(r['Hari ke'])), []).append((int(r.get('No') or 0), {k: v for k, v in d.items() if v not in (None, '')}))
    nh = 0
    for h in baris(wb['F3 Harian']):
        tid = truk.get(h['Kode truk'])
        if not tid:
            continue
        hr = int(h['Hari ke (1–7)'])
        jalan = str(h.get('Truk jalan?') or '').lower().startswith('ya')
        d = {'tgl': tgl(h.get('Tanggal')), 'status': 'J' if jalan else 'T', 'alasan': None if jalan else {'libur': 'libur', 'servis': 'servis', 'tak ada order': 'order'}.get(str(h.get('Alasan tidak jalan') or '').strip().lower(), 'lain'),
             'odo_awal': num(h.get('Odometer awal hari (km)')), 'mulai': hm(h.get('Jam mulai kerja')), 'odo_akhir': num(h.get('Odometer akhir hari (km)')),
             'tiba_parkir': hm(h.get('Jam tiba parkir malam')), 'parkir': h.get('Parkir malam (A/B/C/D)'), 'lokasi_parkir': None if h.get('Parkir malam (A/B/C/D)') == 'A' else samar(h.get('Lokasi parkir malam')),
             'kualitas': h.get('Kualitas (A/B/C)'), 'trips': [x[1] for x in sorted(trip.get((tid, hr), []), key=lambda x: x[0])]}
        SV[f'f3:{tid}:{hr}'] = {'k': 'f3', 'pool': tid.split('-')[0], 'id': f'{tid}:{hr}', 'ts': ts, 'data': {k: v for k, v in d.items() if v not in (None, '', [])}}
        nh += 1
    npola = tetapkan_pola(SV, wil)
    D['SV'] = SV
    s = s[:m.start(2)] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(HTML, 'w', encoding='utf-8').write(s)
    print(f'{len(peta)} pool, {len(truk)} truk, {nh} hari diary, {sum(len(v) for v in trip.values())} singgah dimuat ({peta}).' + (f' {npola} truk berkode R ditetapkan quasi-shuttle (pulang ke pool tiap malam, satu tujuan bongkar tetap).' if npola else ''))


if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    gs = [int(a.split('=', 1)[1]) for a in sys.argv[1:] if a.startswith('--geser=')]
    kw = [a.split('=', 1)[1].strip() for a in sys.argv[1:] if a.startswith('--kawasan=')]
    ob = [x.strip() for a in sys.argv[1:] if a.startswith('--op-besar=') for x in a.split('=', 1)[1].split(',') if x.strip()]
    if len(arg) not in (1, 2):
        sys.exit(__doc__)
    main(arg[0], *(arg[1:2] or ['PTK']), op_besar=ob, geser=gs[0] if gs else 0, kawasan=kw[0] if kw else None)
