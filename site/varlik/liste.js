// İlçe listesi: veri/ilceler.csv dosyasını (araclar/12_liste.py) sıralanan ve süzülen bir tabloya döker. Harita kodundan bağımsızdır.
const $ = i => document.getElementById(i), sayi = v => v.toLocaleString('tr-TR');
const sade = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const METIN = new Set(['il', 'ilce']), h = new URLSearchParams(location.hash.slice(1));
let L = [], sirala = 'sira', yon = 1;

function yaz() {
  const q = sade($('ara').value.trim()).split(/\s+/).filter(Boolean), il = $('il').value;
  const l = L.filter(x => (!il || x.il === il) && q.every(k => x.metin.includes(k)));
  l.sort((a, b) => {
    const x = a[sirala], y = b[sirala]; if (x === null || y === null) return (x === null) - (y === null) || a.no - b.no;   // skorsuz ilçe iki yönde de sonda
    return (METIN.has(sirala) ? x.localeCompare(y, 'tr') : x - y) * yon || a.no - b.no;
  });
  $('govde').innerHTML = l.map(x => `<tr><td>${x.sira ?? ''}</td><th scope="row"><a href="./#il=${encodeURIComponent(x.il)}&ilce=${encodeURIComponent(x.ilce)}">${x.ad}</a><small>${x.il}</small></th><td class="genis">${x.il}</td><td class="s">${x.skor === null ? '<span class="yok">yok</span>' : Math.round(x.skor)}</td><td class="s">${x.orman_cali_yuzde === null ? '' : '%' + x.orman_cali_yuzde}</td><td class="s yol">${x.riskli_orman_yola_1km_uzak_yuzde === null ? '' : '%' + Math.round(x.riskli_orman_yola_1km_uzak_yuzde)}</td><td class="s">${sayi(x.nokta_toplam)}</td></tr>`).join('');
  $('say').textContent = l.length ? `${sayi(l.length)} ilçe` : 'Bu adla bir il ya da ilçe yok';
  for (const t of document.querySelectorAll('th[data-a]')) if (t.dataset.a === sirala) t.setAttribute('aria-sort', yon > 0 ? 'ascending' : 'descending'); else t.removeAttribute('aria-sort');
}

document.querySelector('thead').onclick = e => {
  const a = e.target.closest('th')?.dataset.a; if (!a || !L.length) return;
  if (a === sirala) yon = -yon; else { sirala = a; yon = a === 'sira' || METIN.has(a) ? 1 : -1; } yaz();
};
$('suz').onsubmit = e => e.preventDefault(); $('ara').oninput = yaz; $('il').onchange = yaz;

try {
  const c = await fetch('veri/ilceler.csv'); if (!c.ok) throw new Error(c.status);
  const [bas, ...s] = (await c.text()).replace(/^\ufeff/, '').trim().split('\n').map(x => x.split(','));   // alanlarda virgül ve tırnak yoktur
  L = s.map((d, no) => { const x = { no }; bas.forEach((b, i) => { x[b] = METIN.has(b) ? d[i] : d[i] === '' ? null : +d[i]; }); x.ad = x.ilce === 'Merkez' ? `${x.il} Merkez` : x.ilce; x.metin = sade(`${x.il} ${x.ilce}`); return x; });
  $('il').insertAdjacentHTML('beforeend', [...new Set(L.map(x => x.il))].sort((a, b) => a.localeCompare(b, 'tr')).map(i => `<option>${i}</option>`).join(''));
  if (h.has('il')) $('il').value = h.get('il'); if ($('il').selectedIndex < 0) $('il').value = ''; yaz();
} catch (e) { console.error(e); $('say').textContent = 'Liste yüklenemedi. Bağlantını denetleyip sayfayı yenile.'; }
