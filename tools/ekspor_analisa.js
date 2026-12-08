// Ambil angka "📑 Analisa akhir" satu pool dari halaman (angka yang sama dengan di web) ke JSON,
// lalu buat dokumen Word dengan tools/laporan_pool.py.
//   node tests/server.js &            (atau URL=https://… untuk situs yang sudah terbit)
//   node tools/ekspor_analisa.js NKLBA analisa.json
//   python3 -I tools/laporan_pool.py analisa.json "Analisa akhir NKLBA.docx"
const auto = require('../tests/auto.js'); const { chromium } = require('playwright'); const fs = require('fs');
const [pool, out] = process.argv.slice(2); const URL = process.env.URL || 'http://localhost:8765/';
if (!pool || !out) { console.error('pakai: node tools/ekspor_analisa.js <KODE_POOL> <keluaran.json>'); process.exit(1) }
(async () => {
  const b = await chromium.launch(); const p = auto(await (await b.newContext()).newPage());
  await p.goto(URL); await p.waitForTimeout(3500);
  const o = await p.evaluate(pool => {
    const a = svAnalisa(pool); if (!a) return null;
    return { a, teks: svAnalisaTeks(pool), gi: D.GI.filter(g => g.pr === a.prov).map(g => ({ n: g.n, v: g.v, mva: g.mva, ntr: g.ntr || g.tr })) }
  }, pool);
  if (!o) { console.error('Pool ' + pool + ' belum punya diary'); process.exit(1) }
  fs.writeFileSync(out, JSON.stringify(o)); console.log(`${pool}: ${o.a.nT} truk, ${o.a.lembar} lembar → ${out}`); await b.close()
})();
