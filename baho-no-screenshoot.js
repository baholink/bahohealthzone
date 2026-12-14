/* baho-no-screenshoot.js (SITE ROOT): kugora screenshot, copy na print.
   <script type="module" src="/baho-no-screenshoot.js"></script> */
const who = (localStorage.getItem('userEmail') || 'Baho HealthZone').replace(/[<>&"']/g, '');
const editable = e => e.target.closest?.('input,textarea,select,[contenteditable="true"]');

const css = document.createElement('style');
css.textContent = `
body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
input,textarea,[contenteditable="true"]{-webkit-user-select:text;user-select:text}
img{-webkit-user-drag:none}
#bahoMark,#bahoCover{position:fixed;inset:0;z-index:2147483000}
#bahoMark{pointer-events:none}
#bahoCover{display:none;background:#0f172a;color:#fff;align-items:center;justify-content:center;text-align:center;padding:24px;font:800 16px system-ui,sans-serif}
@media print{body{display:none!important}}`;
document.head.appendChild(css);

/* Watermark: email y'umuntu igaragara muri screenshot yose */
function mark(){
  let m = document.getElementById('bahoMark');
  if (!m) { m = document.createElement('div'); m.id = 'bahoMark'; document.body.appendChild(m); }
  const text = `${who} · ${new Date().toLocaleDateString('en-GB')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="170"><text x="10" y="120" transform="rotate(-24 140 85)" fill="#808080" fill-opacity="0.16" font-family="sans-serif" font-size="13" font-weight="700">${text}</text></svg>`;
  m.style.cssText = `display:block;visibility:visible;opacity:1;background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* Gupfuka paji iyo umuntu avuye kuri window */
const cover = document.createElement('div');
cover.id = 'bahoCover';
cover.textContent = '🔒 Baho HealthZone · Kanda hano ukomeze';
document.body.appendChild(cover);
const hide = () => cover.style.display = 'flex';
const reveal = () => cover.style.display = 'none';
cover.onclick = reveal;
addEventListener('focus', reveal);
addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement?.tagName !== 'IFRAME') hide();   // Baho AI iri muri iframe
}, 0));
document.addEventListener('visibilitychange', () => document.hidden ? hide() : reveal());

['contextmenu','copy','cut','dragstart'].forEach(n =>
  document.addEventListener(n, e => { if (!editable(e)) e.preventDefault(); }, true));

function shot(e){
  const k = (e.key || '').toLowerCase();
  if (k === 'printscreen' || (e.metaKey && e.shiftKey) || ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's'))) {
    e.preventDefault(); hide();
    navigator.clipboard?.writeText('').catch(() => {});
  }
}
addEventListener('keydown', shot, true);
addEventListener('keyup', shot, true);

mark();
setInterval(mark, 2000);
