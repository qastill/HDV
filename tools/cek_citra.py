#!/usr/bin/env python3
"""Cek citra satelit: apakah di titik tiap depo (D.DP) memang terlihat tempat truk, bukan kantor.

    python3 tools/cek_citra.py lembar DIR      # unduh citra, susun lembar buta (hanya ID) di DIR, 4 petak per lembar
    python3 tools/cek_citra.py gabung          # gabungkan tools/cek_citra_depo.csv ke data tertanam (field cs, csc)
    python3 tools/cek_citra.py hapus "Overture Maps"   # hapus dari D.DP depo bersumber itu yang hasilnya D atau E

Mengapa: nama dan kategori di peta publik tidak membuktikan ada lahan truk. Alamat "PT EMKL ..." sering hanya
kantor di ruko atau rumah, dan titik "Terminal BBM ..." kadang jatuh di kantor cabang kota lain.
Cara: tiap titik dilihat pada citra Esri World Imagery zoom 18 (petak +-300 m, lingkaran merah = titik, garis 50 m).
Penilai tidak diberi nama depo (lembar buta), hanya ID, agar tidak terbawa nama. Yang dinilai radius +-60 m dari titik:
    T terminal tangki      L lahan truk/kontainer     G gudang/pabrik berhalaman
    K kantor/ruko/rumah    J jalan/air/lahan kosong   X tertutup awan
`dekat` = 1 bila lahan truk atau tangki terlihat di petak yang sama tetapi lebih dari 60 m dari titik.
Hasil (kolom `hasil`, disimpan sebagai `cs`):
    A = T/L        fasilitas truk terlihat di titik
    B = G          gudang atau pabrik berhalaman (truk tidak terlihat jelas)
    C = K/J+dekat  titik meleset sedikit: fasilitasnya terlihat di dekat titik
    D = K          tidak ada lahan truk (kantor, ruko, rumah)
    E = J          titik tidak mengenai apa pun
    X              belum bisa dinilai
Yang ragu (yakin 1) ditinjau ulang satu per satu. Titik bernama terminal BBM yang hasilnya D/E dilihat lagi pada
petak 1,2 km (zoom 16): bila kompleks tangki terlihat dalam +-400 m, hasilnya C (fasilitas nyata, titik meleset).
`hapus` mencatat yang dihapus di tools/cek_citra_dihapus.csv (nama, koordinat, alasan) supaya bisa dimasukkan
lagi bila koordinat yang benar sudah didapat.
Citra hanya dipakai untuk dilihat; tidak disimpan di repo. DIR sebaiknya di luar repo. Aman diulang.
"""
import csv, json, math, os, re, ssl, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

HTML = 'pantau_hdv_depo_gardu.html'
CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cek_citra_depo.csv')
HAPUS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cek_citra_dihapus.csv')
UBIN = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
Z, N = 18, 512


def hasil(kelas, dekat):
    if kelas in 'TL': return 'A'
    if kelas == 'G': return 'B'
    if kelas in 'KJ' and dekat: return 'C'
    return {'K': 'D', 'J': 'E'}.get(kelas, 'X')


def data():
    s = open(HTML, encoding='utf-8').read()
    m = re.search(r'(<script type="application/json" id="d-core">)(.*?)(</script>)', s, re.S)
    return s, m, json.loads(m.group(2))


def lembar(dir_):
    from PIL import Image, ImageDraw
    os.makedirs(dir_ + '/ubin', exist_ok=True)
    ca = os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE')
    op = urllib.request.build_opener(urllib.request.ProxyHandler(), urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=ca)))

    def ubin(x, y):
        f = f'{dir_}/ubin/{Z}_{x}_{y}.jpg'
        if not os.path.exists(f):
            r = op.open(urllib.request.Request(UBIN.format(z=Z, x=x, y=y), headers={'User-Agent': 'cek-citra/1.0'}), timeout=30)
            open(f, 'wb').write(r.read())
        return Image.open(f).convert('RGB')

    def petak(d):
        s = 2 ** Z; la = math.radians(d['lat'])
        fx = (d['lon'] + 180) / 360 * s; fy = (1 - math.log(math.tan(la) + 1 / math.cos(la)) / math.pi) / 2 * s
        x0, y0 = int(fx) - 1, int(fy) - 1; im = Image.new('RGB', (768, 768))
        for i in range(3):
            for j in range(3): im.paste(ubin(x0 + i, y0 + j), (i * 256, j * 256))
        cx, cy = int((fx - x0) * 256 - N / 2), int((fy - y0) * 256 - N / 2); im = im.crop((cx, cy, cx + N, cy + N))
        g = ImageDraw.Draw(im); c = N // 2
        g.ellipse((c - 9, c - 9, c + 9, c + 9), outline=(255, 40, 40), width=2)
        g.rectangle((0, 0, N, 15), fill=(0, 0, 0)); g.text((3, 2), d['id'], fill=(255, 255, 0))      # hanya ID: penilaian buta
        w = int(50 / (156543.03 * math.cos(la) / s)); g.rectangle((8, N - 14, 8 + w, N - 10), fill=(255, 255, 255)); g.text((12 + w, N - 18), '50 m', fill=(255, 255, 255))
        return im

    def aman(d):
        for _ in range(3):
            try: return d['id'], petak(d)
            except Exception as e: err = e
        print('gagal', d['id'], err); return d['id'], None

    P = [d for d in data()[2]['DP'] if d.get('lat') is not None]
    with ThreadPoolExecutor(6) as ex: R = dict(ex.map(aman, P))
    for b in range(0, len(P), 4):
        sh = Image.new('RGB', (N * 2, N * 2))
        for i, d in enumerate(P[b:b + 4]):
            if R[d['id']]: sh.paste(R[d['id']], ((i % 2) * N, (i // 2) * N))
        sh.save(f'{dir_}/lembar-{b // 4 + 1:02d}.jpg', quality=82)
    print(len(P), 'depo,', (len(P) + 3) // 4, 'lembar di', dir_)


def gabung():
    s, m, D = data(); H = {r['id']: r for r in csv.DictReader(open(CSV, encoding='utf-8'))}; n = {}
    for d in D['DP']:
        r = H.get(d['id'])
        for k in ('cs', 'csc'): d.pop(k, None)
        if not r: continue
        h = hasil(r['kelas'], r['dekat'] == '1'); assert h == r['hasil'], (d['id'], h, r['hasil'])
        d['cs'] = h; d['csc'] = r['catatan']; n[h] = n.get(h, 0) + 1
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])
    print('cs terisi:', sum(n.values()), 'dari', len(D['DP']), dict(sorted(n.items())))


def hapus(sumber):
    s, m, D = data(); buang = [d for d in D['DP'] if d.get('sumber') == sumber and d.get('cs') in ('D', 'E')]
    if not buang: return print('tidak ada yang dihapus')
    lama = list(csv.DictReader(open(HAPUS, encoding='utf-8'))) if os.path.exists(HAPUS) else []
    kol = ['id', 'nama', 'tipe_fasilitas', 'kab', 'provinsi', 'lat', 'lon', 'sumber', 'source_id', 'hasil', 'catatan']
    baru = [{**{k: d.get(k, '') for k in kol[:9]}, 'hasil': d['cs'], 'catatan': d.get('csc', '')} for d in buang]
    w = csv.DictWriter(open(HAPUS, 'w', encoding='utf-8', newline=''), fieldnames=kol); w.writeheader(); w.writerows(lama + baru)
    D['DP'] = [d for d in D['DP'] if d not in buang]
    if 'KAB' in D:                                       # pilihan saringan kota: hanya yang masih punya depo atau gardu induk
        pakai = {d.get('kab') for d in D['DP']} | {g.get('kab') for g in D['GI']}
        D['KAB'] = {k: v for k, v in D['KAB'].items() if k in pakai}
    out = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(HTML, 'w', encoding='utf-8').write(s[:m.start(2)] + out + s[m.end(2):])
    print('dihapus:', len(buang), '| sisa depo:', len(D['DP']))


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'lembar': lembar(sys.argv[2])
    elif len(sys.argv) == 2 and sys.argv[1] == 'gabung': gabung()
    elif len(sys.argv) == 3 and sys.argv[1] == 'hapus': hapus(sys.argv[2])
    else: sys.exit(__doc__)
