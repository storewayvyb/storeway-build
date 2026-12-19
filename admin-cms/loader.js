/* Storeway page loader: the logo, animated. Shows while a page loads or while navigating. */
(function () {
  if (window.swLoader || window.top !== window) return;
  var css = '#sw-ld{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:radial-gradient(70% 55% at 50% 45%,rgba(10,45,110,.93),rgba(3,10,30,.96));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;visibility:hidden;transition:opacity .28s,visibility 0s .28s}'
  + '#sw-ld.on{opacity:1;visibility:visible;transition:opacity .2s}'
  + '#sw-ld svg{width:148px;height:148px;filter:drop-shadow(0 16px 34px rgba(30,240,110,.28))}'
  + '#sw-ld .s{stroke-dasharray:100;animation:sw-draw 2s cubic-bezier(.6,0,.3,1) infinite}'
  + '#sw-ld .b{animation:sw-glow 2s ease-in-out infinite}'
  + '#sw-ld .l{animation:sw-speed .9s ease-in-out infinite}#sw-ld .l2{animation-delay:.15s}#sw-ld .l3{animation-delay:.3s}'
  + '#sw-ld .w{animation:sw-hop .9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}#sw-ld .w2{animation-delay:.18s}'
  + '#sw-ld .c{animation:sw-ride .9s ease-in-out infinite}'
  + '#sw-ld p{margin:0;color:#cfe9db;font:600 12px/1 system-ui,sans-serif;letter-spacing:.42em;text-indent:.42em;animation:sw-txt 2s ease-in-out infinite}'
  + '@keyframes sw-draw{0%{stroke-dashoffset:100}45%,78%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}'
  + '@keyframes sw-glow{0%,100%{opacity:.55}50%{opacity:1}}'
  + '@keyframes sw-speed{0%{transform:translateX(16px);opacity:0}45%{opacity:1}100%{transform:translateX(-14px);opacity:0}}'
  + '@keyframes sw-hop{50%{transform:translateY(-5px)}}@keyframes sw-ride{50%{transform:translateY(-3px)}}'
  + '@keyframes sw-txt{50%{opacity:.45}}'
  + '@media(prefers-reduced-motion:reduce){#sw-ld *{animation:none!important}}';
  var svg = '<svg viewBox="0 0 200 200" aria-hidden="true"><defs>'
  + '<linearGradient id="sw-g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0fbf8f"/><stop offset=".5" stop-color="#14ee64"/><stop offset="1" stop-color="#b6ff3c"/></linearGradient>'
  + '<linearGradient id="sw-n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06225c"/><stop offset="1" stop-color="#031238"/></linearGradient></defs>'
  + '<rect x="14" y="14" width="172" height="172" rx="44" fill="url(#sw-n)" stroke="url(#sw-g)" stroke-width="2.5"/>'
  + '<g class="c"><path class="b" d="M125 70h44a5 5 0 0 1 5 7l-20 52a10 10 0 0 1-10 7H78l7-9h49q10 0 12-10 8-31-21-47z" fill="url(#sw-g)"/>'
  + '<path class="s" pathLength="100" d="M153 57H88a23 23 0 0 0 0 46h31a18.5 18.5 0 0 1 0 37M119 103M84 111q-9 2-14 12L61 140" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>'
  + '<path class="s" pathLength="100" d="M82 111h39" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>'
  + '<circle class="w" cx="91" cy="153" r="10" fill="url(#sw-g)"/><circle class="w w2" cx="131" cy="153" r="10" fill="url(#sw-g)"/></g>'
  + '<g fill="url(#sw-g)"><rect class="l" x="37" y="91" width="33" height="7.5" rx="3.75"/><rect class="l l2" x="29" y="103" width="41" height="7.5" rx="3.75"/><rect class="l l3" x="36" y="115" width="29" height="7.5" rx="3.75"/></g></svg>';
  var el, t, shownAt = 0;
  function build() {
    if (el) return;
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    el = document.createElement('div'); el.id = 'sw-ld'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Loading');
    el.innerHTML = svg + '<p>STOREWAY</p>'; document.documentElement.appendChild(el);
  }
  function show() { build(); clearTimeout(t); shownAt = Date.now(); el.classList.add('on'); t = setTimeout(off, 15000); }
  function off() { if (el) el.classList.remove('on'); }
  function hide() { clearTimeout(t); t = setTimeout(off, Math.max(0, 450 - (Date.now() - shownAt))); }
  window.swLoader = { show: show, hide: hide };
  if (document.readyState !== 'complete') { show(); addEventListener('load', hide); }
  addEventListener('pageshow', function (e) { if (e.persisted) off(); });
  addEventListener('popstate', hide);
  ['pushState', 'replaceState'].forEach(function (k) {
    var f = history[k]; history[k] = function () { var r = f.apply(this, arguments); if (el && el.classList.contains('on')) hide(); return r; };
  });
  document.addEventListener('click', function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href); } catch (x) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    show();
  }, true);
})();
