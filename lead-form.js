(() => {
  const tr = (arabic, english) => document.documentElement.lang === 'ar' ? arabic : english;
  for (const form of document.querySelectorAll('.contactGrid form[data-kind]')) {
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    const kind = form.dataset.kind;
    const player = kind === 'player';
    if (typeof normalizeLead !== 'function') return;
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
        const liveSite = ['ta2sema.com', 'www.ta2sema.com'].includes(location.hostname);
        const endpoint = liveSite ? 'https://api.ta2sema.com/api/leads' : form.action;
        const response = await fetch(endpoint, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify(lead), signal: AbortSignal.timeout(12000), redirect: 'error'
        });
        if ([404, 405, 501].includes(response.status)) {
          status.textContent = tr('التسجيل مش متاح دلوقتي. جرّب تاني بعد شوية.','Online registration is currently unavailable. Please try again later.');
          return;
        }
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
    button.disabled = false;
    status.replaceChildren();
  }
})();
