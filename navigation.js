(() => {
  const nav = document.querySelector('nav');
  const selector = 'a:not(.nav-call)';
  const navLinks = [...nav.querySelectorAll(selector)];
  const currentLink = () => nav.querySelector('a[aria-current]');
  let pendingVisit;
  const pill = document.createElement('span');
  pill.className = 'nav-pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.querySelector('.wrap').prepend(pill);
  let drag = null;
  let destinationLink = null;

  function setPill(x, width) {
    pill.style.width = width + 'px';
    pill.style.translate = x + 'px';
  }
  // Include the free space between labels on narrow screens, keeping the
  // highlight centered on each label even when the links have unequal widths.
  function pillBounds(link) {
    const rail = pill.parentElement.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    const before = link.previousElementSibling;
    const after = link.nextElementSibling;
    const left = before === pill ? box.left - rail.left : box.left - before.getBoundingClientRect().right;
    const right = !after || !after.offsetWidth ? rail.right - box.right : after.getBoundingClientRect().left - box.right;
    const pad = Math.max(0, Math.min(5, left - 1, right - 1));
    return {x:box.left - rail.left - pad, width:box.width + pad * 2};
  }
  function alignPill() {
    const link = destinationLink || currentLink();
    if (!link || drag) return;
    const {x, width} = pillBounds(link);
    setPill(x, width);
  }
  // SiteYeti's draggable highlight, interpolated for different label widths.
  nav.addEventListener('dragstart', event => event.preventDefault());
  nav.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.target.closest('.nav-call')) return;
    drag = {id:event.pointerId, start:event.clientX};
    event.target.setPointerCapture(event.pointerId);
  });
  nav.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.link && Math.abs(event.clientX - drag.start) < 5) return;
    if (!drag.link) nav.setPointerCapture(event.pointerId);
    nav.classList.add('dragging');
    const x = event.clientX - pill.parentElement.getBoundingClientRect().left;
    const middle = link => link.offsetLeft + link.offsetWidth / 2;
    const right = navLinks.find(link => middle(link) >= x) || navLinks.at(-1);
    const left = navLinks[navLinks.indexOf(right) - 1] || right;
    const fraction = left === right ? 0 : Math.min(1, (x - middle(left)) / (middle(right) - middle(left)));
    drag.link = fraction < .5 ? left : right;
    const a = pillBounds(left), b = pillBounds(right);
    setPill(a.x + fraction * (b.x - a.x), a.width + fraction * (b.width - a.width));
  });
  function releaseNav(event) {
    if (event.pointerId !== drag?.id) return;
    const {link} = drag;
    drag = null;
    nav.classList.remove('dragging');
    if (link && event.type === 'pointerup') link.click();
    else alignPill();
  }
  nav.addEventListener('pointerup', releaseNav);
  nav.addEventListener('pointercancel', releaseNav);
  nav.addEventListener('lostpointercapture', event => {
    if (event.target === nav) releaseNav(event);
  });
  nav.addEventListener('click', event => {
    const link = event.target.closest(selector);
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    clearTimeout(pendingVisit);
    // Let the highlight reach a cross-page link before leaving the guide.
    if (link.pathname !== location.pathname && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      event.preventDefault();
      pendingVisit = setTimeout(() => location.assign(link.href), 220);
    }
    destinationLink = link === currentLink() ? null : link;
    alignPill();
  });
  function syncSelection() {
    destinationLink = null;
    alignPill();
  }
  document.addEventListener('scrollend', syncSelection);
  window.addEventListener('pageshow', syncSelection);
  window.addEventListener('pagehide', () => clearTimeout(pendingVisit));
  new MutationObserver(alignPill).observe(nav, {
    subtree:true, attributes:true, attributeFilter:['aria-current']
  });
  const navObserver = new ResizeObserver(alignPill);
  navObserver.observe(nav);
  navLinks.forEach(link => navObserver.observe(link));
  alignPill();
})();
