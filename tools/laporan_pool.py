"""Buat dokumen Word "Analisa akhir pool" dari JSON hasil tools/ekspor_analisa.js.

    python3 -I tools/laporan_pool.py analisa.json "Analisa akhir NKLBA.docx"

Isi dan angkanya sama dengan tab 📑 Analisa akhir di Hasil Survei, ditulis dengan bahasa sehari-hari:
pertanyaan → jawaban singkat → saran → rincian, tiap bagian ditutup "Artinya". Nama perusahaan tidak
dicantumkan. Butuh python-docx dan matplotlib.
"""
import datetime as dt
import io
import json
import math
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
from docx import Document  # noqa: E402
from docx.enum.table import WD_TABLE_ALIGNMENT  # noqa: E402
from docx.enum.text import WD_ALIGN_PARAGRAPH  # noqa: E402
from docx.oxml import OxmlElement  # noqa: E402
from docx.oxml.ns import qn  # noqa: E402
from docx.shared import Cm, Pt, RGBColor  # noqa: E402

HIJAU = RGBColor(0x0F, 0x6E, 0x6E)
ABU = RGBColor(0x5C, 0x6B, 0x7A)
BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
WARNA = {'ok': 'DCFCE7', 'warn': 'FEF3C7', 'bad': 'FEE2E2', 'n': 'EEF2F6'}
FIT = {'ok': 'Cocok', 'mepet': 'Baterai mepet', 'warn': 'Tidak selalu di pool', 'bad': 'Melebihi baterai'}


def f(v, d=0):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return '–'
    return f'{v:,.{d}f}'.replace(',', '#').replace('.', ',').replace('#', '.')


def bulat(v, k=10):
    return f(round(v / k) * k)


def jam(m):
    if m is None:
        return '–'
    m = round(m)
    return f'{(m // 60) % 24:02d}.{m % 60:02d}'


def tgl(s, tahun=True):
    d = dt.date.fromisoformat(s)
    return f'{d.day} {BULAN[d.month - 1]}' + (f' {d.year}' if tahun else '')


def jarak(km):
    return f'{f(km * 1000)} m' if km < 1 else f'{f(km, 1)} km'


def shade(cell, hex_):
    sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear')
    sh.set(qn('w:color'), 'auto')
    sh.set(qn('w:fill'), hex_)
    cell._tc.get_or_add_tcPr().append(sh)


def tabel(doc, head, rows, lebar=None, kanan=()):
    t = doc.add_table(rows=1, cols=len(head))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(head):
        c = t.rows[0].cells[i]
        c.text = ''
        r = c.paragraphs[0].add_run(h)
        r.bold = True
        r.font.size = Pt(9)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        shade(c, '0F6E6E')
    for row in rows:
        cs = t.add_row().cells
        for i, v in enumerate(row):
            cs[i].text = ''
            p = cs[i].paragraphs[0]
            p.add_run(str(v)).font.size = Pt(9)
            if i in kanan:
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    if lebar:
        t.autofit = False
        for i, w in enumerate(lebar):
            t.columns[i].width = Cm(w)
        for row in t.rows:
            for i, w in enumerate(lebar):
                row.cells[i].width = Cm(w)
    doc.add_paragraph()
    return t


def kotak(doc, judul, isi, warna='EEF2F6', label=None):
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.rows[0].cells[0]
    shade(c, warna)
    c.text = ''
    p = c.paragraphs[0]
    if label:
        r = p.add_run(label + '\n')
        r.font.size = Pt(9)
        r.font.color.rgb = ABU
    r = p.add_run(judul)
    r.bold = True
    r.font.size = Pt(13)
    if isi:
        c.add_paragraph().add_run(isi).font.size = Pt(10.5)
    doc.add_paragraph()


def artinya(doc, teks):
    p = doc.add_paragraph()
    r = p.add_run('Artinya: ')
    r.bold = True
    r.font.color.rgb = HIJAU
    p.add_run(teks)


def gambar(doc, fig, lebar=15, ket=None):
    b = io.BytesIO()
    fig.savefig(b, format='png', dpi=200, bbox_inches='tight')
    plt.close(fig)
    b.seek(0)
    doc.add_picture(b, width=Cm(lebar))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    if ket:
        p = doc.add_paragraph()
        r = p.add_run(ket)
        r.italic = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = ABU
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER


def gaya(ax):
    for s in ('top', 'right'):
        ax.spines[s].set_visible(False)
    ax.tick_params(labelsize=8)
    ax.grid(axis='y', color='#e3e8ed', lw=.8)
    ax.set_axisbelow(True)


def butir(doc, no, judul, isi):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.7)
    p.paragraph_format.first_line_indent = Cm(-0.7)
    p.add_run(f'{no}.\t')
    p.add_run(judul + '. ').bold = True
    p.add_run(isi)


def titik(doc, teks):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.7)
    p.paragraph_format.first_line_indent = Cm(-0.7)
    p.add_run('•\t' + teks)


def main(src, out):
    o = json.load(open(src, encoding='utf-8'))
    a, tx = o['a'], o['teks']
    T, sy, V = a['truk'], a.get('sys'), tx['v']
    dep, win = jam(a['depM']), a['win']
    doc = Document()
    st = doc.styles['Normal']
    st.font.name = 'Calibri'
    st.font.size = Pt(10.5)
    for s in doc.sections:
        s.left_margin = s.right_margin = Cm(2.2)
        s.top_margin = s.bottom_margin = Cm(2)

    # ---------- halaman muka: pertanyaan dan jawaban ----------
    r = doc.add_paragraph().add_run('Survei perilaku operasional truk dan pemetaan depo–gardu · Analisa akhir pool')
    r.font.size = Pt(9.5)
    r.font.color.rgb = ABU
    h = doc.add_heading(f"Bisakah truk di pool {a['pool']} diganti truk listrik?", 0)
    h.runs[0].font.color.rgb = HIJAU
    h.runs[0].font.size = Pt(22)
    p = doc.add_paragraph()
    p.add_run(f"{a['lab']}, {a['prov']}").bold = True
    d0, d1 = dt.date.fromisoformat(a['tgl'][0]), dt.date.fromisoformat(a['tgl'][1])
    rentang = f"{d0.day}–{tgl(a['tgl'][1])}" if (d0.year, d0.month) == (d1.year, d1.month) else f"{tgl(a['tgl'][0], False)} – {tgl(a['tgl'][1])}"
    p.add_run(f" · {a['nT']} truk {a['bodi'][0][0] if a['bodi'] else ''} · catatan perjalanan (diary) {rentang}"
              f" · disusun {tgl(dt.date.today().isoformat())}")
    kotak(doc, V['judul'], V['isi'], WARNA.get(V['k'], 'EEF2F6'), 'Jawaban singkat')

    tabel(doc, ['Angka penting', 'Nilai', 'Maksudnya'], [
        ['Jarak sehari', f"{f(a['kmMed'])} km", f"Separuh hari kerja di bawah angka ini. Paling jauh {f(a['kmMax'])} km."],
        ['Bermalam di pool', f"{f(100 * a['pA'])}%", f"Truk parkir sekitar {f(a['dw'], 1)} jam, dari sore sampai subuh."],
        ['Listrik per malam', f"{f(a['E'] / 1000, 1)} MWh", f"Untuk mengisi semua {a['nT']} truk. Malam tersibuk {f(a['Emx'] / 1000, 1)} MWh."],
        ['Daya yang perlu disiapkan', f"{bulat(a['kvaMx'])} kVA", f"Bila truk dicas bergantian pukul 22.00–{dep}."],
        ['Truk yang cocok', f"{a['fit']['ok']} dari {len(T)}", f"Dengan baterai {f(a['bat'])} kWh. {a['fit']['mepet']} truk lain bisa, tapi baterainya mepet."],
    ], lebar=[4.2, 3, 9.4])

    # ---------- 1. saran ----------
    doc.add_heading('1. Yang kami sarankan', 1)
    for i, r in enumerate(tx['rek'], 1):
        butir(doc, i, r[1], r[2])

    # ---------- 2. truk ----------
    doc.add_heading('2. Truknya seperti apa?', 1)
    doc.add_paragraph(
        f"Pool ini punya {a['nT']} truk: " + ' dan '.join(f"{v} {k.lower()}" for k, v in a['jenis'])
        + (f", semuanya truk {a['bodi'][0][0]}" if a['bodi'] else '') + f". Umurnya rata-rata {f(a['umur'])} tahun "
        f"(buatan {a['thMin']}–{a['thMax']}). Pool beroperasi {a['jamOp']}, "
        + ('sudah punya tempat untuk charger' if a['ruang'] else 'belum punya tempat untuk charger')
        + (', dan sudah berencana memakai truk listrik.' if a['rencana'] else ', tetapi belum punya rencana memakai truk listrik.'))
    tabel(doc, ['Hal', 'Keterangan'], [
        ['Merek terbanyak', ' · '.join(f'{k} {v}' for k, v in a['merek'])],
        ['Ukuran tangki', ', '.join(f'{k} ({v} truk)' for k, v in a['kap'])],
        ['Pemakaian solar sekarang', f"{f(a['kml'], 1)} km per liter"],
        ['Truk yang parkir malam di pool', f"{a['parkir']} unit menurut pengelola"],
    ], lebar=[5.5, 11.1])

    # ---------- 3. jarak ----------
    doc.add_heading('3. Seberapa jauh truk jalan sehari?', 1)
    jauh = [t for t in T if t['kwh'] > 300]
    tr = sorted(set((t.get('tujuan') or '').replace('SPBU ', '').replace('Kota ', '').split(',')[0] for t in jauh if t.get('jenis') == 'T') - {''})
    doc.add_paragraph(
        f"Tidak jauh. Truk jalan pada {f(100 * a['jalan'])}% hari, rata-rata {f(a['trip'])} kali perjalanan sehari. "
        f"Separuh hari kerja jaraknya di bawah {f(a['kmMed'])} km, dan 9 dari 10 hari di bawah {f(a['kmP90'])} km. "
        f"Hari terjauh {f(a['kmMax'])} km." + (f" Yang jalan jauh hanya tractor tangki besar ke {', '.join(tr)}." if tr else ''))
    fig, ax = plt.subplots(figsize=(7, 2.5))
    val = [b[1] for b in a['bins']]
    ax.bar([b[0] for b in a['bins']], val, color='#0f6e6e')
    for i, v in enumerate(val):
        ax.text(i, v + 2, str(v), ha='center', fontsize=8)
    ax.set_ylabel('jumlah hari-truk', fontsize=8)
    gaya(ax)
    gambar(doc, fig, ket='Gambar 1. Jarak tempuh sehari. Satu hari-truk = satu truk pada satu hari.')
    artinya(doc, f"baterai {f(a['bat'])} kWh (cukup untuk sekitar {f(a['bat'] / a['kwhKm'])} km) menutup semua hari kerja. "
                 f"{a['b300']} dari {len(T)} truk bahkan cukup dengan baterai 300 kWh.")

    # ---------- 4. waktu ----------
    doc.add_heading('4. Kapan truk bisa dicas?', 1)
    doc.add_paragraph(
        f"Truk umumnya tiba di pool sekitar pukul {jam(a['arrM'])} dan baru berangkat lagi sekitar pukul {dep}. "
        f"Jadi ada sekitar {f(a['dw'], 1)} jam truk diam di pool. Tetapi pukul 17.00–22.00 adalah jam listrik paling padat, "
        f"saat rumah dan toko menyalakan lampu dan AC. Kalau truk ikut dicas pada jam itu, beban listrik makin berat.")
    fig, ax = plt.subplots(figsize=(7, 2.5))
    ax.bar(range(24), a['hh'], color=['#ea8a2e' if 17 <= i < 22 else '#9aa8b6' for i in range(24)])
    ax.axvspan(21.5, 23.5, color='#22a06b', alpha=.15)
    ax.axvspan(-.5, a['depM'] / 60 - .5, color='#22a06b', alpha=.15)
    ax.set_xticks(range(0, 24, 2))
    ax.set_xlabel('jam', fontsize=8)
    ax.set_ylabel('truk tiba di pool', fontsize=8)
    gaya(ax)
    gambar(doc, fig, ket=f'Gambar 2. Jam truk tiba di pool. Jingga: jam listrik paling padat. Latar hijau: waktu ngecas yang aman (22.00–{dep}).')
    artinya(doc, f"truk sebaiknya mulai dicas pukul 22.00. Sampai berangkat masih ada {f(win, 1)} jam, cukup untuk mengisi penuh. "
                 f"Hanya {f(100 * a['arrPk'])}% truk yang tiba pada jam padat, jadi menunggu sampai pukul 22.00 tidak mengganggu operasi.")

    # ---------- 5. listrik ----------
    doc.add_heading('5. Berapa listrik yang dibutuhkan?', 1)
    doc.add_paragraph(
        f"Satu truk butuh sekitar {f(a['kwhD'])} kWh sehari; pada hari berat sampai {f(a['kwhP90'])} kWh. Untuk semua {a['nT']} truk, "
        f"pool butuh {f(a['E'] / 1000, 1)} MWh per malam, dan {f(a['Emx'] / 1000, 1)} MWh pada malam tersibuk. "
        f"Besar sambungan PLN yang diperlukan tergantung cara ngecasnya:")
    tabel(doc, ['Cara ngecas', 'Daya yang dibutuhkan', 'Catatan'], [
        ['Semua charger menyala bersamaan', f"{bulat(a['kvaS'])} kVA", 'Paling boros sambungan. Terjadi kalau tidak ada pengatur jadwal.'],
        [f'Bergantian pukul 22.00–{dep}, malam tersibuk', f"{bulat(a['kvaMx'])} kVA", 'Ini yang kami sarankan untuk diajukan ke PLN.'],
        [f'Bergantian pukul 22.00–{dep}, malam biasa', f"{bulat(a['kvaJ'])} kVA", 'Kebutuhan sehari-hari.'],
    ], lebar=[6.6, 3.6, 6.4], kanan=(1,))
    doc.add_paragraph(
        f"Sambungan PLN pool sekarang {f(a['pln'])} kVA, tetapi itu sudah dipakai untuk kegiatan pool. Ukuran charger dihitung dari hari "
        f"terjauh tiap truk: " + ', '.join(f"{n} truk cukup {c} kW" for c, n in a['mix']) + '.')
    artinya(doc, f"dengan mengatur giliran ngecas, sambungan yang dibutuhkan turun dari {bulat(a['kvaS'])} menjadi {bulat(a['kvaMx'])} kVA, "
                 f"kurang dari separuhnya. Pengatur jadwal ngecas jauh lebih murah daripada sambungan listrik yang dua kali lebih besar.")

    # ---------- 6. jaringan ----------
    doc.add_heading('6. Sanggupkah jaringan listriknya?', 1)
    doc.add_paragraph(
        f"Gardu induk terdekat, {a['gi']}, hanya {jarak(a['giKm'])} dari pool dan kapasitasnya {f(a['giMva'])} MVA. "
        f"Kebutuhan pool sekitar {f(a['kvaMx'] / 1000, 1)} MVA, atau kira-kira {f(100 * a['kvaMx'] / 1000 / a['giMva'])}% dari kapasitas itu. "
        f"Tiang PLN terdekat {f(a['jarakTiang'])} m dari pool. Dari sisi gardu, tidak ada masalah yang terlihat.")
    if sy:
        rb = sy.get('rb')
        doc.add_paragraph(
            f"Yang perlu diperhatikan adalah pasokan listrik {sy['prov']} secara keseluruhan (sistem {sy['sistem']}). "
            f"Pada {tgl(sy['tgl'])}, saat jam terpadat malam, listrik yang tersedia {f(sy['malam']['dmp'])} MW dan yang dipakai "
            f"{f(sy['malam']['bp'])} MW. Sisanya hanya {f(sy['malam']['cad'])} MW. PLN menyebut kondisi ini {sy['malam']['status']}."
            + (f" Untuk {tgl(rb['tgl'], False)}, PLN memperkirakan listrik kurang {f(-rb['malam']['cad'])} MW pada malam hari "
               f"({rb['malam']['status']}), yang berarti ada risiko pemadaman bergilir." if rb and rb['malam']['cad'] < 0 else ''))
        rows = [(f"{tgl(sy['tgl'], False)}, siang", sy['siang']), (f"{tgl(sy['tgl'], False)}, malam", sy['malam'])]
        if rb:
            rows += [(f"{tgl(rb['tgl'], False)}, siang (perkiraan)", rb['siang']), (f"{tgl(rb['tgl'], False)}, malam (perkiraan)", rb['malam'])]
        tabel(doc, ['Waktu', 'Dipakai (MW)', 'Tersedia (MW)', 'Sisa (MW)', 'Status PLN'],
              [[n, f(x['bp']), f(x['dmp']), f(x['cad']), x['status']] for n, x in rows], lebar=[5.6, 2.7, 2.7, 2.6, 3], kanan=(1, 2, 3))
        fig, ax = plt.subplots(figsize=(7, 2.2))
        bp = [x['bp'] for _, x in rows]
        dm = [x['dmp'] for _, x in rows]
        ax.barh(range(len(rows)), bp, color=['#dc2626' if b > d else '#f59e0b' for b, d in zip(bp, dm)], label='listrik yang dipakai')
        ax.scatter(dm, range(len(rows)), marker='|', s=420, color='#0f172a', label='listrik yang tersedia', zorder=3)
        ax.set_yticks(range(len(rows)))
        ax.set_yticklabels([n for n, _ in rows], fontsize=7.5)
        ax.invert_yaxis()
        ax.set_xlim(min(bp + dm) * .85, max(bp + dm) * 1.04)
        ax.set_xlabel('MW', fontsize=8)
        ax.legend(fontsize=7, loc='lower right')
        gaya(ax)
        gambar(doc, fig, ket=f"Gambar 3. Listrik yang dipakai dibanding yang tersedia. Merah: pemakaian melebihi yang tersedia. Sumber: {sy['sumber']}.")
        doc.add_paragraph(
            (f"Penyebabnya: {sy['catatan']} " if sy.get('catatan') else '')
            + f"Pembangkit yang sedang tidak bisa dipakai seluruhnya {f(sy['tidak_siap']['total'], 1)} MW.")
        artinya(doc, f"tambahan dari pool ini kecil (sekitar {f(a['kwJ'] / 1000, 1)} MW), tetapi waktunya menentukan. Kalau truk dicas begitu tiba, "
                     f"sekitar {f(a['kwPk'] / 1000, 1)} MW jatuh di jam terpadat dan memakan {f(100 * a['kwPk'] / 1000 / sy['malam']['cad'])}% dari sisa listrik "
                     f"yang sudah tipis. Kalau dicas setelah pukul 22.00, beban itu pindah ke jam yang lebih longgar.")
    else:
        artinya(doc, 'dari jarak dan kapasitas gardu, pool ini bisa disambung. Data pemakaian gardu masih diperlukan untuk memastikan.')

    # ---------- 7. per truk ----------
    doc.add_heading('7. Truk mana yang paling berat?', 1)
    doc.add_paragraph(
        f"Dari {len(T)} truk yang punya diary, {a['fit']['ok']} cocok dengan baterai {f(a['bat'])} kWh"
        + (f", {a['fit']['mepet']} bisa tetapi memakai lebih dari 80% baterai pada hari terjauhnya" if a['fit']['mepet'] else '')
        + (f", {a['fit']['warn']} tidak selalu bermalam di pool" if a['fit']['warn'] else '')
        + (f", dan {a['fit']['bad']} punya hari yang jaraknya melebihi baterai" if a['fit']['bad'] else '')
        + '. Berikut sepuluh truk dengan hari terjauh:')
    tabel(doc, ['Truk', 'Jenis', 'Tujuan utama', 'Terjauh (km)', 'Butuh (kWh)', 'Charger', 'Baterai'],
          [[t['id'], ('Tractor' if t.get('jenis') == 'T' else 'Rigid') + (' ' + t['kap'] if t.get('kap') else ''), (t.get('tujuan') or '–').replace('SPBU ', ''),
            f(t['mx']), f(t['kwh']), f"{t['cls']} kW", FIT[t['fit']]] for t in T[:10]], lebar=[2.2, 2.6, 4.3, 1.8, 1.8, 1.6, 2.4], kanan=(3, 4))
    if a['fit']['mepet']:
        artinya(doc, f"{a['fit']['mepet']} truk rute terjauh perlu perhatian khusus: baterai lebih besar, atau tempat ngecas di tujuan. "
                     f"Truk lain tidak punya masalah jarak.")

    # ---------- 8. belum diketahui ----------
    doc.add_heading('8. Yang belum kami ketahui', 1)
    doc.add_paragraph('Kesimpulan di atas berlaku dengan catatan berikut. Makin banyak yang terjawab, makin pasti hasilnya.')
    for b in tx['belum']:
        titik(doc, b)

    # ---------- 9. langkah ----------
    doc.add_heading('9. Langkah berikutnya', 1)
    L = [('Minta data ke PLN', f"pemakaian tiap trafo di gardu induk {a['gi']} pada siang dan malam, dan sisa daya dari sambungan pool yang sekarang."),
         ('Cek catatan isi solar', 'pengelola pool memeriksa ulang catatan pengisian BBM, karena angkanya lebih boros dari biasanya.')]
    if a['nPendek'] >= 3:
        L.append(('Pilih truk uji coba', f"mulai dari {a['nPendek']} truk yang tidak pernah jalan lebih dari 150 km sehari."))
    L.append(('Siapkan pengatur jadwal ngecas', f"supaya semua truk dicas bergantian pukul 22.00–{dep}, bukan bersamaan."))
    for i, (j, k) in enumerate(L, 1):
        butir(doc, i, j, k[:1].upper() + k[1:])

    # ---------- lampiran ----------
    doc.add_heading('Lampiran A. Cara hitung', 1)
    doc.add_paragraph(
        f"Data berasal dari tiga formulir survei: profil pool (F1), daftar {a['nF2']} truk (F2), dan diary 7 hari (F3, {a['lembar']} lembar; "
        f"{a['qA']} di antaranya lengkap tanpa koreksi). Truk listrik dianggap memakai {f(a['kwhKm'], 1)} kWh per km, dan 10% listrik hilang "
        f"saat mengisi. Kebutuhan semalam adalah rata-rata jumlah listrik semua truk per malam selama diary, disesuaikan ke {a['nT']} truk. "
        f"Daya adalah kebutuhan semalam dibagi lama waktu ngecas (pukul 22.00 sampai truk berangkat), dengan faktor daya 0,95. "
        f"Ukuran charger tiap truk dihitung dari hari terjauhnya.")
    doc.add_heading(f"Lampiran B. Gardu induk di {a['prov']}", 1)
    tabel(doc, ['Gardu induk', 'Tegangan (kV)', 'Kapasitas (MVA)', 'Jumlah trafo'],
          [[g['n'], g['v'], f(g['mva']), f(g['ntr'])] for g in sorted(o['gi'], key=lambda g: -(g['mva'] or 0))], lebar=[6, 3, 3, 2.5], kanan=(2, 3))
    doc.save(out)
    print(f'Tersimpan: {out}')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
