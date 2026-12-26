(() => {
  'use strict';
  const calculator = document.querySelector('.pricing-page #calculator');
  if (!calculator) return;
  const modules = [...calculator.querySelectorAll('.calculator-modules input[type="checkbox"][data-price]')];
  const pages = calculator.querySelector('#extra-pages');
  const moduleIndex = (module) => Number(module.id.replace('module-', ''));
  const totalOutput = calculator.querySelector('#total-price');
  const summary = calculator.querySelector('#summary-items');
  const packageField = document.querySelector('#package');
  const messageField = document.querySelector('#message');
  const configurationField = document.querySelector('#configuration-field');
  const formatter = new Intl.NumberFormat('cs-CZ');
  const money = (value) => `${formatter.format(value)} Kč`;
  const base = 6900;
  let lastInsertedConfiguration = '';
  let configurationAttached = false;
  let feedback = null;

  function selectedModules() {
    const extra = Number(pages?.value || 0);
    const subpages = extra ? [{ name: `${pages.dataset.name} (${extra})`, price: extra * Number(pages.dataset.price) }] : [];
    return subpages.concat(modules.filter((module) => module.checked).map((module) => ({
      name: module.closest('label')?.querySelector('span')?.textContent.trim() || module.dataset.name,   // the wording the visitor ticked
      price: Number(module.dataset.price)
    })));
  }

  function configuration() {
    const selected = selectedModules();
    const total = base + selected.reduce((sum, module) => sum + module.price, 0);
    return [
      'Moje konfigurace webu:',
      `Základní web: ${money(base)}`,
      ...selected.map((module) => `${module.name}: ${money(module.price)}`),
      `Orientační cena celkem: ${money(total)}`
    ].join('\n');
  }

  function summaryRow(name, price) {
    const row = document.createElement('li');
    const label = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = name;
    value.textContent = money(price);
    row.append(label, value);
    return row;
  }

  function attachConfiguration() {
    if (!messageField) return;
    const next = configuration();
    const current = messageField.value;
    if (lastInsertedConfiguration && current.includes(lastInsertedConfiguration)) {
      messageField.value = current.replace(lastInsertedConfiguration, next);
    } else {
      messageField.value = current.trim() ? `${current.trim()}\n\n${next}` : `${next}\n\n`;
    }
    lastInsertedConfiguration = next;
    configurationAttached = true;
    if (configurationField) configurationField.value = next;
  }

  function clearConfiguration() {
    if (messageField && lastInsertedConfiguration && messageField.value.includes(lastInsertedConfiguration)) {
      messageField.value = messageField.value.replace(lastInsertedConfiguration, '').trim();
    }
    lastInsertedConfiguration = '';
    configurationAttached = false;
    if (configurationField) configurationField.value = '';
  }

  function updateSummary(animate = false) {
    const selected = selectedModules();
    const total = base + selected.reduce((sum, module) => sum + module.price, 0);
    totalOutput.textContent = money(total);
    summary.replaceChildren(summaryRow('Základní web', base), ...selected.map((module) => summaryRow(module.name, module.price)));
    if (configurationAttached) attachConfiguration();
    drawSketch(total);
    if (animate) summary.scrollTop = summary.scrollHeight;
    feedback?.cancel();
    if (animate && typeof totalOutput.animate === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      feedback = totalOutput.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }

  modules.forEach((module) => module.addEventListener('change', () => updateSummary(true)));
  pages?.addEventListener('change', () => updateSummary(true));
  document.querySelector('#calculator-cta')?.addEventListener('click', () => {
    if (packageField) packageField.value = 'vlastni';
    attachConfiguration();
  });
  document.querySelectorAll('.offer-package-link[data-package]').forEach((link) => {
    link.addEventListener('click', () => {
      if (packageField) packageField.value = link.dataset.package;
      clearConfiguration();
    });
  });
  packageField?.addEventListener('change', () => {
    if (packageField.value !== 'vlastni') clearConfiguration();
  });

  // Live sketch: the page in the summary gains a part for every ticked item.
  const bars = (list) => list.map(([x, y, w, h = 4, c = 'line']) => `<rect class="sk-${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`).join('');
  const part = (key, body) => `<g class="sk-part" data-on="${key}">${body}</g>`;
  const card = (x, y, w, h) => `<rect class="sk-card" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`;
  const sheet = (n) => part(n, `<rect class="sk-sheet" x="${105 + (n + 1) * 11}" y="${38 - (n + 1) * 9}" width="210" height="120" rx="4"/>`);
  const row = (height, body, key) => `<g class="sk-row" data-h="${height}"${key === undefined ? '' : ` data-on="${key}"`}>${body}</g>`;
  const drawing = `<svg class="sketch" viewBox="0 0 420 262" aria-hidden="true" focusable="false">
    ${sheet(2)}${sheet(1)}${sheet(0)}
    <rect class="sk-page" x="105" y="38" width="210" height="120" rx="4"/>
    <path class="sk-bar" d="M109 38h202a4 4 0 0 1 4 4v9H105v-9a4 4 0 0 1 4-4z"/>
    <circle class="sk-dot" cx="112" cy="44.5" r="1.6"/><circle class="sk-dot" cx="118" cy="44.5" r="1.6"/><circle class="sk-dot" cx="124" cy="44.5" r="1.6"/>
    <g transform="translate(0 51)">
      ${row(18, `<circle class="sk-brand" cx="121" cy="10" r="4"/>${bars([[240, 8.5, 16, 3], [261, 8.5, 16, 3], [282, 8.5, 16, 3]])}`)}
      ${row(62, `${bars([[117, 8, 76, 8, 'ink'], [117, 20, 56, 8, 'ink'], [117, 46, 42, 10, 'brand']])}${part(11, bars([[117, 34, 70, 2.5], [117, 39, 58, 2.5]]))}
        <rect class="sk-photo" x="207" y="4" width="96" height="54" rx="2"/><path class="sk-cross" d="M207 4l96 54M303 4l-96 54"/>
        ${part(14, '<rect class="sk-sky" x="207" y="4" width="96" height="54" rx="2"/><circle class="sk-sun" cx="278" cy="20" r="7"/><path class="sk-hill" d="M207 47l24-19 18 13 15-9 39 20v4a2 2 0 0 1-2 2h-92a2 2 0 0 1-2-2z"/>')}`)}
      ${row(30, bars([[117, 7, 60, 6, 'ink'], [207, 7, 96, 2.5], [207, 13, 90, 2.5], [207, 19, 94, 2.5], [117, 18, 72, 2.5]]), 12)}
      ${row(22, '<path class="sk-track" d="M117 11h186"/><path class="sk-track is-filled" d="M117 11h112"/><circle class="sk-knob" cx="229" cy="11" r="5.5"/>', 6)}
      ${row(42, [117, 181, 245].map((x) => `<rect class="sk-tile" x="${x}" y="5" width="58" height="19" rx="2"/>${bars([[x, 28, 44, 3, 'ink'], [x, 34, 34, 2.5]])}`).join(''), 8)}
      ${row(30, `<rect class="sk-field" x="117" y="8" width="60" height="12" rx="1.5"/><rect class="sk-field" x="183" y="8" width="60" height="12" rx="1.5"/>${bars([[249, 8, 54, 12, 'brand']])}`)}
    </g>
    ${part(3, `${card(6, 10, 124, 34)}<circle class="sk-stroke" cx="20" cy="25" r="5"/><path class="sk-stroke" d="M24 29l5 5"/>${bars([[38, 18, 66, 5, 'accent'], [38, 28, 82, 2.5], [38, 34, 60, 2.5]])}`)}
    ${part(9, `${card(10, 66, 82, 78)}${bars([[18, 74, 30, 4, 'ink'], [18, 88, 46, 2.5], [18, 102, 46, 2.5], [18, 116, 46, 2.5], [18, 129, 30, 8, 'accent']])}<g class="sk-switch"><rect x="70" y="85" width="14" height="8" rx="4"/><rect x="70" y="99" width="14" height="8" rx="4"/><rect x="70" y="113" width="14" height="8" rx="4"/></g><g class="sk-switch-knob"><circle cx="80" cy="89" r="2.7"/><circle cx="74" cy="103" r="2.7"/><circle cx="80" cy="117" r="2.7"/></g>`)}
    ${part(7, '<g class="sk-old"><rect x="8" y="168" width="68" height="56" rx="1"/><path d="M8 180h68M26 180v44M34 190h34M34 197h28M34 204h34"/></g><path class="sk-stroke" d="M82 196h15m-5-5 5 5-5 5"/>')}
    ${part(4, `${card(346, 62, 68, 48)}${bars([[355, 90, 7, 12, 'accent'], [366, 82, 7, 20, 'accent'], [377, 86, 7, 16, 'accent'], [388, 76, 7, 26, 'accent'], [399, 70, 7, 32, 'accent']])}`)}
    ${part(5, `${card(330, 122, 68, 52)}<path class="sk-road" d="M331 156l66-20M352 123l12 50"/><path class="sk-pin" d="M372 132a8 8 0 0 1 8 8c0 6-8 13-8 13s-8-7-8-13a8 8 0 0 1 8-8z"/><circle class="sk-pin-hole" cx="372" cy="140" r="2.7"/>`)}
    ${part(10, `<path class="sk-card" d="M333 186h75a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4h-60l-10 9v-9h-5a4 4 0 0 1-4-4v-30a4 4 0 0 1 4-4z"/>${bars([[338, 195, 52, 3], [338, 202, 62, 3], [338, 210, 26, 6, 'accent']])}`)}
  </svg>`;
  const sketch = document.createElement('div');
  sketch.className = 'sketch-stage';
  sketch.innerHTML = drawing;
  calculator.querySelector('.offers-summary-inner')?.prepend(sketch);

  // Phones: the running total and a miniature stay at the bottom edge while choosing.
  const dock = document.createElement('a');
  dock.className = 'price-dock';
  dock.href = '#summary-heading';
  dock.innerHTML = `${drawing}<span class="price-dock-copy"><span>Orientační cena</span><strong></strong></span><span class="price-dock-go">Souhrn</span>`;
  calculator.append(dock);
  const list = calculator.querySelector('.calculator-modules');
  const summaryBox = calculator.querySelector('.offers-summary');
  if (list && summaryBox && 'IntersectionObserver' in window) {
    let choosing = false;
    let summed = false;
    const watch = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.target === list) choosing = entry.isIntersecting; else summed = entry.isIntersecting; });
      dock.classList.toggle('is-shown', choosing && !summed);
    }, { rootMargin: '0px 0px -25% 0px' });
    watch.observe(list);
    watch.observe(summaryBox);
  }

  function drawSketch(total) {
    const on = new Set(modules.filter((module) => module.checked).map(moduleIndex));
    for (let page = 0; page < Number(pages?.value || 0); page += 1) on.add(page);
    calculator.querySelectorAll('svg.sketch').forEach((svg) => {
      svg.querySelectorAll('[data-on]').forEach((element) => element.classList.toggle('is-on', on.has(Number(element.dataset.on))));
      svg.classList.toggle('has-identity', on.has(13));
      let y = 0;
      svg.querySelectorAll('.sk-row').forEach((element) => {
        element.style.transform = `translateY(${y}px)`;
        if (!element.dataset.on || element.classList.contains('is-on')) y += Number(element.dataset.h);
      });
      const page = svg.querySelector('.sk-page');
      page.setAttribute('height', y + 17);
      page.style.height = `${y + 17}px`;
    });
    dock.querySelector('strong').textContent = money(total);
  }

  updateSummary();
})();
