(() => {
  const $ = selector => document.querySelector(selector);
  const ar = () => document.documentElement.lang === 'ar';
  const tr = (arabic, english) => ar() ? arabic : english;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = $('.scene');
  const phone = $('.phone');
  const booking = $('#booking');
  const place = $('#place');
  const day = $('#day');
  const receipt = $('#receipt');
  $('#yr').textContent = new Date().getFullYear();
  $('#lang').onclick = () => {
    const root = document.documentElement;
    root.lang = tr('en','ar');
    root.dir = tr('rtl','ltr');
    try { localStorage.setItem('t2s-lang',root.lang); } catch {}
  };
  function venuePhoto() {
    $('.photo').classList.toggle('second',place.selectedIndex === 1);
  }
  place.addEventListener('change', venuePhoto);
  let padel = false;
  let manual = false;
  let confirmed = false;

  function localize() {
    const venues = padel
      ? [tr('بادل أرينا','Padel Arena'), tr('بادل النيل','Nile Padel')]
      : [tr('تشامبيونز أرينا','Champions Arena'), tr('ملعب فالكون','Falcon Pitch')];
    const selected = place.selectedIndex;
    place.replaceChildren(...venues.map(name => new Option(name)));
    place.selectedIndex = Math.max(0, selected);
    venuePhoto();
    day.options[0].text = tr('النهارده','Today');
    day.options[1].text = tr('بكرة','Tomorrow');
    $('#details').textContent = [place.value,day.value,booking.elements.hour.value].join('\n');
  }
  new MutationObserver(localize).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});

  // Reuse the header geometry for a scalable, sport-specific tab icon.
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/svg+xml';
  icon.sizes = 'any';
  const icons = [null, ['#85d1ff','#4f98c3','#206e9c']].map(colors => {
    const logo = $('.brand .mark').cloneNode(true);
    if (colors) logo.querySelectorAll('stop').forEach((stop,i) => stop.setAttribute('stop-color', colors[i]));
    return 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(logo));
  });
  document.querySelectorAll('link[rel="icon"]').forEach(link => link.remove());
  document.head.append(icon);

  function sport(next) {
    icon.href = icons[Number(next)];
    padel = next;
    document.documentElement.dataset.sport = next ? 'padel' : 'football';
    scene.style.setProperty('--mix', next ? 1 : 0);
    $('.device').classList.toggle('blue', next);
    document.querySelectorAll('.sports').forEach(group => {
      Array.from(group.children).forEach((button,i) => button.setAttribute('aria-pressed', String(i === Number(next))));
    });
    place.selectedIndex = 0;
    localize();
  }
  sport(false);
  document.querySelectorAll('.sports').forEach(group => {
    Array.from(group.children).forEach((button,i) => button.onclick = () => {
      manual = true;
      if (confirmed) reset();
      sport(i === 1);
    });
  });

  function updateMotion() {
    if (reduced.matches) return;
    const height = innerHeight;
    const y = $('#demo').getBoundingClientRect().top;
    if (!manual && (y < height * .74) !== padel) sport(!padel);
    const offset = $('.device').getBoundingClientRect().top + phone.offsetHeight / 2 - height / 2;
    phone.style.setProperty('--turn', Math.max(-22,Math.min(22,offset / height * 45)) + 'deg');
    phone.style.setProperty('--tilt', Math.max(-6,Math.min(6,offset / height * 12)) + 'deg');
  }
  addEventListener('scroll', updateMotion, {passive:true});
  addEventListener('resize', updateMotion);
  updateMotion();
  booking.addEventListener('input', () => { manual = true; });
  booking.onsubmit = event => {
    event.preventDefault();
    manual = confirmed = true;
    localize();
    booking.hidden = true;
    receipt.hidden = false;
    receipt.focus({preventScroll:true});
  };
  function reset() {
    confirmed = false;
    booking.reset();
    venuePhoto();
    receipt.hidden = true;
    booking.hidden = false;
  }
  $('#receipt button').onclick = () => { reset(); $('#game button').focus(); };

  // Static hosting. Only a visitor sending the draft delivers the request.
  document.querySelectorAll('.contactGrid form').forEach(form => {
    const email = window.T2S.email;
    const draft = form.querySelector('.draft');
    const field = form.querySelector('input');
    const message = draft.querySelector('textarea');
    field.oninput = () => {draft.hidden = true;};
    form.onsubmit = event => {
      event.preventDefault();
      const early = form.closest('section').id === 'early';
      const title = early ? 'ta2sema | Early access' : 'ta2sema | Venue partnership';
      const body = (early
        ? tr('بلغوني لما تطبيق تقسيمة ينزل على البريد ده','Please email me when ta2sema launches')
        : tr('مهتم بإضافة ملعبي لتقسيمة','I’d like to list my venue on ta2sema')) + '\n' + field.value.trim();
      message.value = title + '\n' + body;
      draft.querySelector('bdi').textContent = email;
      draft.hidden = false;
      location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
    };
    draft.querySelector('button').onclick = async event => {
      const button = event.currentTarget;
      try {
        await navigator.clipboard.writeText(message.value);
        button.textContent = tr('تم النسخ','Copied');
        setTimeout(() => button.textContent = tr('انسخ الرسالة','Copy message'),1600);
      } catch { message.select(); }
    };
  });
})();
