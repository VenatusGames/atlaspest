(() => {
  const shield = document.querySelector('.hero .shield');
  function positionIntroShield() {
    // Offsets describe the final layout even while the shield is moving.
    const center = shield.offsetTop + shield.offsetHeight / 2;
    const width = Math.min(innerWidth * .56, innerHeight * .36, 360);
    shield.style.setProperty('--intro-y', (innerHeight / 2 - center) + 'px');
    shield.style.setProperty('--intro-scale', width / shield.offsetWidth);
  }
  positionIntroShield();
  window.addEventListener('resize', positionIntroShield);

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('reveal');
      reveal.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -4%'});
  document.querySelectorAll('.expert, .service-card, .steps li, .tiles button, .list details, #contact form')
    .forEach(item => reveal.observe(item));

  const tiles = [...document.querySelectorAll('.tiles button')];
  const filters = document.querySelectorAll('.filters button');
  const dialog = document.querySelector('#field-work dialog');
  const sections = [...document.querySelectorAll('main > section')];
  const nav = document.querySelector('nav');
  const navLinks = [...nav.querySelectorAll('a:not(.nav-call)')];
  const sectionLinks = sections.map(section =>
    navLinks.find(link => (link.dataset.section || link.hash.slice(1)) === (section.dataset.nav || section.id)));
  let active = -1;
  function updateNavigation() {
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight / 2);
    if (index < 0 || index === active) return;
    active = index;
    nav.classList.toggle('show', index !== 0);
    for (const link of navLinks) {
      if (link === sectionLinks[index]) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', updateNavigation, {passive:true});
  window.addEventListener('resize', updateNavigation);
  updateNavigation();

  let lastWheel = -Infinity;
  let lastDirection = 0;
  let wheelTarget = null;
  document.addEventListener('scrollend', () => { wheelTarget = null; });

  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || document.querySelector('dialog[open]') ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const direction = Math.sign(event.deltaY);
    const field = event.target.closest('textarea');
    if (field && (direction < 0 ? field.scrollTop > 0 :
        field.scrollTop + field.clientHeight < field.scrollHeight - 1)) return;

    const contact = sections.at(-1);
    const footer = document.querySelector('#site-footer');
    if (scrollY > contact.offsetTop + 2 && (direction > 0 || scrollY > footer.offsetTop + 2)) return;

    event.preventDefault();
    // Group the momentum events from a trackpad swipe into one step.
    const continuing = event.timeStamp - lastWheel < 160 && direction === lastDirection;
    lastWheel = event.timeStamp;
    lastDirection = direction;
    if (continuing) return;

    if (scrollY > contact.offsetTop + 2) {
      contact.scrollIntoView();
      return;
    }
    // A tall panel scrolls inside its own screen before advancing.
    const current = wheelTarget ?? active;
    const pane = sections[current].querySelector('.pane');
    if (pane) {
      const remaining = direction > 0 ? pane.scrollHeight - pane.scrollTop - pane.clientHeight : pane.scrollTop;
      if (remaining > 2) {
        pane.scrollBy({top: direction * Math.max(80, pane.clientHeight - 80),
          behavior: reduced.matches ? 'instant' : 'smooth'});
        return;
      }
    }
    const next = current + direction;
    if (!sections[next]) {
      if (direction > 0) footer.scrollIntoView({block:'start'});
      return;
    }
    if ('onscrollend' in document) wheelTarget = next;
    sections[next].scrollIntoView({block:'start'});
  }, {passive: false});

  // Eight reviews supplied as Google screenshots. The last three excerpts were verified here:
  // https://reviews.birdeye.com/atlas-pest-control-services-156230103072941
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reviews = document.querySelector('#reviews');
  const figures = [...reviews.querySelectorAll('figure')];
  const count = reviews.querySelector('.review-count');
  const [back, forward, pause] = reviews.querySelectorAll('.review-nav button');
  let selected = 1;
  let reviewing = false;
  let paused = reduced.matches;
  let timer;
  const fullReview = reviews.querySelector('#full-review');
  for (const button of reviews.querySelectorAll('.full-review')) {
    button.onclick = () => {
      const card = button.closest('figure');
      fullReview.querySelector('h3').textContent = card.querySelector('b').textContent;
      const excerpt = card.querySelector('blockquote').textContent.slice(0, -2);
      fullReview.querySelector('blockquote').textContent =
        excerpt + ' ' + card.querySelector('template').content.textContent + '”';
      fullReview.showModal();
      schedule();
    };
  }
  fullReview.querySelector('.close').onclick = () => fullReview.close();
  fullReview.addEventListener('close', schedule);
  const grid = reviews.querySelector('.review-grid');
  const mobileReviews = matchMedia('(max-width: 800px)');
  for (const card of figures) {
    const select = document.createElement('button');
    select.className = 'select-review';
    select.type = 'button';
    select.setAttribute('aria-label', 'Center review by ' + card.querySelector('b').textContent);
    select.onclick = () => {
      const direction = card.dataset.slot === 'left' ? -1 : 1;
      if (select.matches(':focus-visible')) (direction < 0 ? back : forward).focus({preventScroll:true});
      stepReview(direction);
    };
    card.append(select);
  }

  // Keep vertical panning and zoom native. Only a deliberate horizontal swipe changes cards.
  let swipe = null;
  grid.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !mobileReviews.matches) return;
    swipe = {id:event.pointerId, x:event.clientX, y:event.clientY};
    clearInterval(timer);
  });
  grid.addEventListener('pointermove', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.horizontal) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      swipe.horizontal = true;
      grid.setPointerCapture(event.pointerId);
      grid.classList.add('swiping');
    }
    const limit = grid.clientWidth * .85;
    grid.style.setProperty('--swipe', Math.max(-limit,Math.min(limit,dx)) + 'px');
  });
  function endSwipe(event) {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    if (event.type === 'pointerup' && swipe.horizontal && Math.abs(dx) >= 42) {
      rotate(dx < 0 ? 1 : -1);
    }
    swipe = null;
    grid.classList.remove('swiping');
    grid.style.removeProperty('--swipe');
    schedule();
  }
  grid.addEventListener('pointerup', endSwipe);
  grid.addEventListener('pointercancel', endSwipe);
  grid.addEventListener('lostpointercapture', event => {
    if (event.target === grid) endSwipe(event);
  });
  function schedule() {
    clearInterval(timer);
    pause.classList.toggle('stopped', paused);
    pause.setAttribute('aria-label', paused ? 'Resume rotation' : 'Pause rotation');
    if (reviewing && !paused && !swipe && !document.hidden && !fullReview.open && !grid.contains(document.activeElement)) {
      timer = setInterval(() => rotate(1), 8000);
    }
  }
  function rotate(direction) {
    selected = (selected + direction + figures.length) % figures.length;
    figures.forEach((figure, i) => {
      const position = (i - selected + figures.length) % figures.length;
      figure.dataset.slot = position === 0 ? 'center' : position === 1 ? 'right' :
        position === figures.length - 1 ? 'left' : 'away';
    });
    count.textContent = (selected + 1) + ' / ' + figures.length;
  }
  function stepReview(direction) {
    rotate(direction);
    schedule();
  }
  back.onclick = () => stepReview(-1);
  forward.onclick = () => stepReview(1);
  pause.onclick = () => { paused = !paused; schedule(); };
  reduced.addEventListener('change', () => { paused = reduced.matches; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  grid.addEventListener('focusin', schedule);
  grid.addEventListener('focusout', () => requestAnimationFrame(schedule));
  new IntersectionObserver(([entry]) => {
    reviewing = entry.intersectionRatio >= .55;
    schedule();
  }, {threshold:.55}).observe(reviews);

  const viewer = dialog.querySelector('.viewer');
  let visible = tiles;
  let index = 0;

  for (const filter of filters) {
    filter.addEventListener('click', () => {
      for (const btn of filters) btn.setAttribute('aria-pressed', btn === filter);
      const type = filter.dataset.type;
      for (const tile of tiles) tile.hidden = type !== 'all' && !tile.querySelector(type);
      visible = tiles.filter(tile => !tile.hidden);
    });
  }

  function showMedia(position) {
    index = (position + visible.length) % visible.length;
    const tile = visible[index];
    const media = tile.firstElementChild.cloneNode();
    media.setAttribute('aria-label', tile.getAttribute('aria-label'));
    viewer.replaceChildren(media);
    if (media instanceof HTMLVideoElement) {
      media.controls = true;
      media.muted = false;
      media.play().catch(() => {}); // Native controls remain available.
    }
    const controls = dialog.querySelector('.controls');
    controls.querySelector('span').textContent = (index + 1) + ' / ' + visible.length;
    controls.querySelectorAll('button').forEach(btn => btn.hidden = visible.length === 1);
  }

  for (const tile of tiles) {
    tile.addEventListener('click', () => {
      dialog.showModal();
      showMedia(visible.indexOf(tile));
    });
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => viewer.replaceChildren());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.target.tagName === 'VIDEO') return;
    if (event.key === 'ArrowLeft') showMedia(index - 1);
    if (event.key === 'ArrowRight') showMedia(index + 1);
  });
  const [previous, next] = dialog.querySelectorAll('.controls button');
  previous.onclick = () => showMedia(index - 1);
  next.onclick = () => showMedia(index + 1);

  const form = document.querySelector('form');
  const requested = new URLSearchParams(location.search).get('service');
  const chosen = [...document.querySelectorAll('.service-card')].find(card => card.dataset.service === requested);
  if (chosen && !form.elements.message.value) {
    const name = chosen.querySelector('span').textContent;
    form.elements.message.value = 'I’d like help with ' + name.toLowerCase() + '. ';
  }
  const status = form.querySelector('[role="status"]');
  function message() {
    const data = Object.fromEntries(new FormData(form));
    return [data.first + ' ' + data.last, data.phone, data.email, '', data.message].join('\r\n');
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    status.textContent = 'Send the draft in your email app. If it didn’t open, copy your message and email anypestanytime@gmail.com.';
    location.href = form.action + '?subject=Atlas%20service%20request&body=' + encodeURIComponent(message());
  });
  document.querySelector('#copy').onclick = async () => {
    if (!form.reportValidity()) return;
    const body = message();
    try {
      await navigator.clipboard.writeText(body);
      status.textContent = 'Message copied. Paste it into an email to anypestanytime@gmail.com.';
    } catch {
      status.textContent = 'Copy the text below and email it to anypestanytime@gmail.com.';
      const text = document.createElement('textarea');
      text.readOnly = true;
      text.value = body;
      status.append(text);
      text.select();
    }
  };
})();
