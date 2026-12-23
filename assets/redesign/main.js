(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width:700px)');
  const narrow = matchMedia('(max-width:900px)');
  const hero = document.querySelector('[data-hero]');
  const pick = name => hero.querySelector(`[data-${name}]`);
  const names = [...hero.querySelectorAll('.world')];
  const headline = pick('hero-headline'), band = pick('worlds'), stage = pick('stage'), canvas = pick('room-canvas');
  const homePanel = pick('panel-home'), clientPanel = pick('panel-client');
  const pause = pick('pause'), announce = pick('worlds-live-region');
  const themeColor = document.querySelector('meta[name=theme-color]');
  const message = document.querySelector('#message');
  const home = { headline: headline.textContent, theme: themeColor?.content };
  const FIRST = 2;                                   // the slab that stands in front on arrival
  let current = null, room = null, request = 0, wished = '';

  // Light and glass for each client. Text colours live in worlds.css.
  const ROOMS = {
    zaneta:{wallA:'#eedfee',wallB:'#cdb3e0',floor:'#bfa2d8',light:'#ffe6cf',tint:'#b193ee'},
    malir:{wallA:'#fbf9f2',wallB:'#e9e3d0',floor:'#d9d1b8',light:'#ffe889',tint:'#ecc93c',leaves:.6},
    marina:{wallA:'#1d466a',wallB:'#0d2438',floor:'#0a1c2d',light:'#8d7a55',tint:'#79b4dd',leaves:.5,glow:.8},
    vytahy:{wallA:'#eaf2fa',wallB:'#bcd2e8',floor:'#a5bfdc',light:'#ffffff',tint:'#5468dc',leaves:.8},
    lucie:{wallA:'#33221a',wallB:'#130c09',floor:'#0f0907',light:'#80592f',tint:'#d09a4c',leaves:.5,glow:.7},
    provasklid:{wallA:'#e6f1fd',wallB:'#b6d6f5',floor:'#b0d3f2',light:'#fff3d2',tint:'#5f9be6'},
    jansaprax:{wallA:'#e6b77c',wallB:'#cd9358',floor:'#c8935b',light:'#ffe6bd',tint:'#a8682c'}
  };

  // Text side of a change of clothes.
  function wear(button) {
    root.dataset.world = button ? button.dataset.worldName : 'zaneta';
    headline.textContent = button ? button.dataset.headline : home.headline;
    if (button) {
      const { client, price, live, domain } = button.dataset;
      pick('worlds-client').textContent = client;
      pick('worlds-price').textContent = price ? `Podobný web od ${price} Kč.` : 'Web na míru od 6 900 Kč.';
      pick('worlds-case').href = button.dataset.case; pick('worlds-live').href = live; pick('worlds-domain').textContent = domain;
    }
    homePanel.inert = Boolean(button); clientPanel.inert = !button;
    if (themeColor) themeColor.content = getComputedStyle(root).getPropertyValue('--w-bg').trim() || home.theme;
  }
  function loadType(button) {
    if (!button || !document.fonts?.load) return Promise.resolve();
    const probe = document.createElement('span'); probe.dataset.world = button.dataset.worldName; probe.hidden = true; hero.append(probe);
    const type = getComputedStyle(probe), font = type.getPropertyValue('--w-weight').trim() + ' 40px ' + type.getPropertyValue('--w-font').trim(); probe.remove();
    // A slow connection must not hold the change back.
    return Promise.race([document.fonts.load(font, button.dataset.headline + 'Tvořím weby').catch(() => {}), new Promise(done => setTimeout(done, 700))]);
  }
  async function dress(button, { origin = null, say = false } = {}) {
    if (button === current) return;
    const ticket = ++request; current = button;
    names.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    if (button) band.scrollTo({ left: button.offsetLeft - (band.clientWidth - button.offsetWidth) / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
    if (say) announce.textContent = button ? 'Úvod má teď vzhled webu ' + button.dataset.client + '.' : 'Úvod má zpět původní vzhled.';
    await loadType(button);
    if (ticket !== request) return;
    const world = button ? button.dataset.worldName : 'zaneta';
    if (room) {
      const box = canvas.getBoundingClientRect(), at = stage.getBoundingClientRect();
      room.dress(world, (origin?.x ?? at.left + at.width / 2) - box.left, (origin?.y ?? at.top + at.height / 2) - box.top);
    } else still(world);
    if (reduce.matches || !hero.animate) { wear(button); return; }
    // The words step aside while the light passes over them.
    const parts = [...hero.querySelectorAll('.hero-line'), button ? homePanel : clientPanel];
    hero.classList.add('is-changing');
    await Promise.allSettled(parts.map((part, i) => part.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 210, delay: 70 + i * 35, easing: 'ease-in', fill: 'both' }).finished));
    parts.forEach(part => part.getAnimations().forEach(a => a.cancel()));
    if (ticket !== request) return;
    wear(button); hero.classList.remove('is-changing');
    [...hero.querySelectorAll('.hero-line'), button ? clientPanel : homePanel].forEach((part, i) => part.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: i * 60, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }));
  }
  function show(index, options) {
    const at = (index + names.length) % names.length;
    room?.go(at); dress(names[at], options);
  }
  const front = () => current ? names.indexOf(current) : FIRST;

  // Without a capable graphics card the same rooms are shown as pictures.
  function still(world) {
    const suffix = world === 'zaneta' ? '' : '-' + world;
    pick('room-still').src = `images/worlds/room${suffix}.webp`;
    // The stacked layout has no matching still picture: plain client colour, and no gap for the slabs.
    if (!narrow.matches) pick('room-empty').srcset = `images/worlds/room${suffix}.webp`;
    pick('room-still').hidden = narrow.matches && world !== 'zaneta';
    hero.classList.add('is-plain');
  }

  names.forEach((button, index) => {
    button.addEventListener('pointerenter', () => { loadType(button); room?.hover(index); });
    button.addEventListener('pointerleave', () => room?.hover(-1));
    button.addEventListener('click', event => {
      room?.hover(-1);
      show(index, { origin: event.detail ? { x: event.clientX, y: event.clientY } : null, say: true });
    });
  });
  hero.querySelectorAll('[data-step-world]').forEach(button => button.addEventListener('click', () => show(front() + (current ? Number(button.dataset.stepWorld) : Number(button.dataset.stepWorld) > 0 ? 1 : -1), { say: true })));
  pick('worlds-reset').addEventListener('click', event => {
    const last = current; dress(null, { say: true, origin: event.detail ? { x: event.clientX, y: event.clientY } : null });
    last?.focus({ preventScroll: true });
  });
  pick('worlds-want').addEventListener('click', () => {
    if (!current || !message || (message.value && message.value !== wished)) return;
    wished = message.value = `Zaujal mě web ${current.dataset.client} a líbil by se mi podobný.\n`;
  });

  // Without a graphics card the same scene is drawn as a still: one frame per change.
  function startRoom(card = true) {
    if (!window.createGlassRoom) return;
    try {
      room = createGlassRoom({
        force: !card,
        canvas, rooms: ROOMS, room: 'zaneta', start: FIRST, still: reduce.matches || !card, maxPixels: phone.matches ? 1.25e6 : card ? 2.1e6 : 1.5e6,
        slabs: names.map(button => ({ zoom: button.dataset.worldName === 'vytahy' ? .88 : 1, src: portrait => `images/worlds/${button.dataset.worldName}${portrait ? '-m' : '-1600'}.webp` })),
        stage() {
          const a = canvas.getBoundingClientRect(), b = stage.getBoundingClientRect();
          return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height, portrait: phone.matches, tuck: !phone.matches };
        },
        onFirst() { hero.classList.add('is-live'); if (card && !reduce.matches) pause.hidden = false; },
        onLost() { room = null; hero.classList.remove('is-live'); pause.hidden = true; still(current ? current.dataset.worldName : 'zaneta'); },
        onSlow() { pause.setAttribute('aria-pressed', 'true'); }
      });
    } catch { room = null; }
    if (!room) { if (card) startRoom(false); else still('zaneta'); return; }

    new ResizeObserver(() => room?.resize()).observe(hero);
    new IntersectionObserver(([entry]) => room?.show(entry.isIntersecting && !document.hidden)).observe(canvas);
    document.addEventListener('visibilitychange', () => room?.show(!document.hidden && hero.getBoundingClientRect().bottom > 0));
    addEventListener('scroll', () => { if (scrollY < innerHeight) room?.scroll(-scrollY / innerHeight * .5); }, { passive: true });
    pause.addEventListener('click', () => { const stop = pause.getAttribute('aria-pressed') !== 'true'; pause.setAttribute('aria-pressed', String(stop)); room?.play(!stop); });

    hero.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      room?.point(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
      if (event.target === canvas && !press) { const at = room?.hit(event.clientX, event.clientY) ?? -1; room?.hover(at); canvas.style.cursor = at < 0 ? '' : 'pointer'; if (at >= 0) loadType(names[at]); }
    });
    hero.addEventListener('pointerleave', () => { room?.point(0, 0); room?.hover(-1); });

    // Slabs can be pulled sideways with a mouse or a finger; vertical swipes still scroll the page.
    let press = null;
    canvas.addEventListener('pointerdown', event => { if (event.button) return; press = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false }; });
    addEventListener('pointermove', event => {
      if (!press || event.pointerId !== press.id || !room) return;
      const dx = event.clientX - press.x;
      if (!press.moved) { if (Math.abs(dx) < 8) return; press.moved = true; press.x = event.clientX; canvas.setPointerCapture(press.id); hero.classList.add('is-dragging'); room.dragStart(); return; }
      room.dragMove(dx);
    });
    const release = event => {
      if (!press || event.pointerId !== press.id || !room) return;
      const { moved } = press; press = null; hero.classList.remove('is-dragging');
      if (moved) { const before = front(), at = room.dragEnd(); if (at !== before || current) dress(names[at], { say: true }); return; }
      if (event.type === 'pointercancel') return;
      const at = room.hit(event.clientX, event.clientY);
      if (at >= 0) show(at, { origin: { x: event.clientX, y: event.clientY }, say: true });
    };
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
  }
  startRoom();

  // Sketch and finished site, one native slider.
  document.querySelectorAll('[data-compare]').forEach(compare => {
    const range = compare.querySelector('input');
    const sync = () => {
      compare.style.setProperty('--cut', range.value + '%');
      range.setAttribute('aria-valuetext', `Náčrt ${range.value} %, hotový web ${100 - range.value} %`);
    };
    range.addEventListener('input', sync);
    sync();
  });

  const form=document.querySelector('#contact-form');
  const status=form.querySelector('.form-status');
  // Spam guard: bots fill the hidden _gotcha field or submit within seconds of load.
  const shownAt=Date.now();
  form.addEventListener('submit',async(event)=>{
    if(!window.fetch || !window.FormData) return;
    event.preventDefault();
    if(!form.reportValidity()) return;
    if(form.querySelector('[name=_gotcha]')?.value || Date.now()-shownAt<3000){status.textContent='Děkuji za zprávu. Ozvu se vám na uvedený e-mail.';form.reset();return;}
    const submit=form.querySelector('button[type=submit]');
    submit.disabled=true; form.setAttribute('aria-busy','true');status.removeAttribute('data-error');status.textContent='Odesílám vaši zprávu…';
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),20000);
    try{
      const response=await fetch(form.action,{method:'POST',body:new FormData(form),headers:{Accept:'application/json'},signal:controller.signal});
      if(!response.ok) throw new Error('Form submission failed');
      status.textContent='Děkuji za zprávu. Ozvu se vám na uvedený e-mail.';
      form.reset();
    }catch(error){
      status.setAttribute('data-error','');
      status.innerHTML='Odeslání se nepodařilo potvrdit. Zkuste to znovu nebo napište na <a href="mailto:zaneta.janacova@gmail.com">zaneta.janacova@gmail.com</a>. Vaše zpráva zůstala vyplněná.';
    }finally{clearTimeout(timeout);submit.disabled=false;form.removeAttribute('aria-busy');}
  });
})();

