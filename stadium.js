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
    if (location.protocol !== 'file:') {
      const target = new URL(ar() ? './' : './en.html', location.href);
      target.hash = location.hash;
      history.replaceState(null,'',target);
      document.querySelector('link[rel=canonical]').href = 'https://ta2sema.com/' + (ar() ? '' : 'en.html');
    }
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

  document.querySelectorAll('.contactGrid form').forEach(form => {
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    const kind = form.dataset.kind;
    const player = kind === 'player';
    form.oninput = () => { if (!button.disabled) status.textContent = ''; };
    form.onsubmit = async event => {
      event.preventDefault();
      if (button.disabled || form.classList.contains('saved')) return;
      const lead = normalizeLead({ kind, ...Object.fromEntries(new FormData(form)) });
      if (!lead) {
        const badName = !/\p{L}/u.test(form.elements.details.value);
        status.textContent = badName ? tr('اكتب الاسم من فضلك.','Please enter a name.')
          : tr('اكتب رقم موبايل مصري صحيح أو رقم دولي بكود البلد.','Enter an Egyptian mobile number or include your country code.');
        form.elements[badName ? 'details' : 'phone'].focus();
        return;
      }
      if (location.protocol === 'file:') {
        status.textContent = tr('للتسجيل افتح الموقع من السيرفر.','Open the server preview to submit this form.');
        return;
      }
      button.disabled = true;
      for (const input of form.querySelectorAll('input')) input.readOnly = true;
      status.textContent = tr('بنسجّل بياناتك…','Saving…');
      try {
        const response = await fetch(form.action, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify(lead), signal: AbortSignal.timeout(12000), redirect: 'error'
        });
        if (!response.ok || (await response.json()).saved !== true) throw Error('Unconfirmed');
        form.reset();
        form.classList.add('saved');
        status.textContent = player ? tr('✓ سجّلناك في قائمة الانتظار.','✓ You’re on the waitlist.')
          : tr('✓ استلمنا بيانات ملعبك.','✓ We received your venue details.');
      } catch {
        status.textContent = tr('مقدرناش نأكد التسجيل. جرّب تاني بعد شوية.','Couldn’t confirm your request. Please try again shortly.');
      } finally {
        button.disabled = false;
        for (const input of form.querySelectorAll('input')) input.readOnly = false;
      }
    };
  });
})();
