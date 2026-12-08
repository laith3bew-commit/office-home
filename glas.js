/* Home Office – Erscheinungsbild „Klassisch“ / „Glas“ (2.19.0). Nur Darstellung.
   Speichert die Wahl in localStorage (oh-look, oh-glasfx) und lässt Karten beim Seitenwechsel sanft erscheinen. */
(function () {
  const H = document.documentElement;
  const lies = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  window.ohLook = () => lies('oh-look', 'glas');
  window.ohGlasFx = () => lies('oh-glasfx', 'an');
  window.ohSetLook = v => { v = v === 'klassisch' ? 'klassisch' : 'glas'; schreib('oh-look', v); H.dataset.look = v; window.ohGlasRein(); };
  window.ohSetGlasFx = v => { v = v === 'aus' ? 'aus' : 'an'; schreib('oh-glasfx', v); H.dataset.glasfx = v; };
  let t = 0;
  window.ohGlasRein = () => { if (H.dataset.look !== 'glas' || H.dataset.glasfx === 'aus') return; H.classList.remove('glas-rein'); void H.offsetWidth; H.classList.add('glas-rein'); clearTimeout(t); t = setTimeout(() => H.classList.remove('glas-rein'), 900); };
  window.addEventListener('hashchange', () => setTimeout(window.ohGlasRein, 0));
  window.addEventListener('DOMContentLoaded', () => setTimeout(window.ohGlasRein, 60));
})();
