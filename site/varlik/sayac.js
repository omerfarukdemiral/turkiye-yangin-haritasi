/* Ziyaret sayacı. Yalnız yangin.ofd.works'te çalışır, kopyalarda ve yerelde hiçbir şey göndermez.
   Gönderilen: sayfa, ziyaretin geldiği adres, sekmenin açık kaldığı süre. Çerez yok; il, ilçe ve arama gönderilmez.
   Bir tarayıcıyı saydırmamak için ?sayma=0, geri açmak için ?sayma=1. */
const depo = (d, k, v) => { try { return v === undefined ? d().getItem(k) : v === null ? d().removeItem(k) : d().setItem(k, v); } catch { return null; } };
const sorgu = new URLSearchParams(location.search), sayma = sorgu.get('sayma'), kalici = () => localStorage, oturum = () => sessionStorage;
if (sayma === '0') depo(kalici, 'sayma', '0'); else if (sayma === '1') depo(kalici, 'sayma', null);
if (location.hostname === 'yangin.ofd.works' && depo(kalici, 'sayma') !== '0') {
  const p = location.pathname.replace(/\/(index\.html)?$/, '').replace(/\.html$/, '') || '/', ilk = !depo(oturum, 'sayac');
  const yolla = o => { try { navigator.sendBeacon('https://ofd.works/v', new Blob([JSON.stringify(o)], { type: 'text/plain' })); } catch { /* sayılmaz */ } };
  depo(oturum, 'sayac', '1');
  yolla({ t: 'v', p, n: ilk ? 1 : 0, r: ilk ? document.referrer : '', u: ilk ? sorgu.get('utm_source') ?? '' : '' });
  let toplam = 0, acildi = document.visibilityState === 'visible' ? performance.now() : 0, bitti = false;
  const kapat = () => { if (acildi) toplam += performance.now() - acildi; acildi = 0; if (bitti || toplam < 1000) return; bitti = true; yolla({ t: 'e', p, s: Math.round(toplam / 1000), d: 0 }); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') kapat(); else if (!bitti) acildi = performance.now(); });
  addEventListener('pagehide', kapat);
}
