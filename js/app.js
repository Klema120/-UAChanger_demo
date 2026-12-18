'use strict';

// The page only switches between prepared examples. There is no live quote,
// conversion engine, payment form or network client.
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileMenu = matchMedia('(max-width: 1080px)');
const dialog = $('dialog');
const languages = Object.keys(translations);
const storageKey = 'ua-demo.language';
const indexOfLanguage = () => {
  try { return languages.indexOf(localStorage.getItem(storageKey)); }
  catch { return -1; }
};
let language = languages[indexOfLanguage()] || 'ru';
let t = translations[language];
let openTrigger = null;
let toastTimer;
let bannerTimer;
let slide = 0;
let autoplay = !reducedMotion.matches;
let page = 0;
let partnerIndex = 0;
let currentDialog = '';
let previousFocus;

const assets = {
  usdt: { code: 'USDT', name: 'Tether TRC20 USDT' },
  btc: { code: 'BTC', name: 'Bitcoin' },
  usd: { code: 'USD', label: 'card' },
  boa: { code: 'USD', name: 'Bank of America' },
  rf: { code: 'UAH', label: 'rf' }
};
const pairs = [
  { from: 'btc', to: 'boa', rate: 44000, values: [44, 88, 220, 440, 880, 2200] },
  { from: 'btc', to: 'rf', rate: 2130000, values: [2130, 4260, 10650, 21300, 42600, 106500] },
  { from: 'usdt', to: 'usd', rate: 0.9875, values: [148.125, 197.5, 246.875, 395, 501.65, 987.5] },
  { from: 'usdt', to: 'rf', rate: 40, values: [6000, 8000, 10000, 16000, 20320, 40000] },
  { from: 'usdt', to: 'boa', rate: 0.98, values: [147, 196, 245, 392, 497.84, 980] },
  { from: 'btc', to: 'usd', rate: 42000, values: [42, 84, 210, 420, 840, 2100] }
];
const samples = { usdt: [150, 200, 250, 400, 508, 1000], btc: [0.001, 0.002, 0.005, 0.01, 0.02, 0.05] };
const channels = { from: ['usdt', 'btc'], to: ['usd', 'boa', 'rf'] };
const partners = ['Monitorings', 'Gridinsoft', 'TopEx', 'Monetory', 'Kursoff LAT', 'BestChange', 'Kursoff', 'Obmify', 'MarketExchangers'];
const ruleKeys = ['fees', 'refund', 'policy', 'agreement', 'terms', 'privacy', 'contacts'];
const reviewDates = ['2026-06-24', '2026-06-24', '2026-06-15', '2026-06-14', '2026-06-11'];
const newsDates = ['2026-12-03', '2026-10-26', '2026-09-10'];
let pair = pairs[2];
let sample = 4;
let numberFormat;
let dateFormat;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function action(text, key, value, selected) {
  const button = element('button', text);
  button.type = 'button';
  button.dataset[key] = value;
  if (selected !== undefined) button.setAttribute('aria-pressed', selected);
  return button;
}
function icon(id) {
  const image = element('img');
  image.src = 'assets/icons/' + id + '.png';
  image.alt = '';
  image.width = image.height = 24;
  return image;
}
function assetName(id) {
  return assets[id].name || t[assets[id].label];
}
function describe(id) {
  return [icon(id), document.createTextNode(assetName(id))];
}
function date(iso) {
  const node = element('time', dateFormat.format(new Date(iso)));
  node.dateTime = iso;
  return node;
}
function notify(text) {
  clearTimeout(toastTimer);
  $('.toast').textContent = text;
  toastTimer = setTimeout(() => { $('.toast').textContent = ''; }, 2300);
}
function whenHidden(node, after) {
  node.classList.add('leaving');
  const end = () => {
    node.classList.remove('leaving');
    after();
  };
  if (reducedMotion.matches) end();
  else node.addEventListener('animationend', end, { once: true });
}

// Static labels, dynamically generated content and accessible names share one dictionary.
function renderLanguage() {
  t = translations[language];
  document.documentElement.lang = language;
  document.title = t.page + ' — UAchanger · ' + t.demo;
  numberFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 6 });
  dateFormat = new Intl.DateTimeFormat(language, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  $$('[data-i]').forEach(node => { node.textContent = t[node.dataset.i]; });
  $$('[data-label]').forEach(node => node.setAttribute('aria-label', t[node.dataset.label]));
  $$('[data-tip]').forEach(node => { node.title = t[node.dataset.tip]; });
  $('#language').textContent = t.language;
  $('#language').setAttribute('aria-label', t.chooseLanguage + ' · ' + t.language);
  $('#languages').replaceChildren(...languages.map(code => {
    const button = action(translations[code].language, 'language', code, language === code);
    button.lang = code;
    return button;
  }));
  $('#rules').replaceChildren(...ruleKeys.map(key => action(t[key], 'info', key)));
  renderBanner();
  renderPreview();
  renderPairs();
  renderSections();
  if (dialog.open) fillDialog(currentDialog);
}
function changeLanguage(code) {
  language = code;
  renderLanguage();
  try {
    localStorage.setItem(storageKey, code);
    notify(t.languageSet);
  } catch { notify(t.storageOff); }
}

// The values come from the tables above. The sample index determines the range.
function renderPreview() {
  const fmt = numberFormat.format;
  const range = Math.floor(sample / 2) + 1;
  $('.range').textContent = t.range + ' ' + range;
  $('#ranges').replaceChildren(...[1, 2, 3].map(n => {
    const values = samples[pair.from];
    const label = n + ' · ' + fmt(values[2*n-2]) + ' – ' + fmt(values[2*n-1]);
    return action(label, 'sample', (n - 1) * 2, n === range);
  }));
  for (const [side, ids] of Object.entries(channels)) {
    $('#' + side).replaceChildren(...describe(pair[side]));
    const options = ids.map(id => {
      const button = action(assetName(id), side, id, pair[side] === id);
      button.prepend(icon(id));
      return button;
    });
    $('#' + side + '-list').replaceChildren(...options);
  }
  for (const side of ['give', 'receive']) {
    const giving = side === 'give';
    const values = giving ? samples[pair.from] : pair.values;
    const code = assets[giving ? pair.from : pair.to].code;
    const button = $('#' + side);
    button.textContent = fmt(values[sample]);
    button.setAttribute('aria-label', [giving ? t.from : t.to, button.textContent, code, t.samples].join(' · '));
    $('#' + side + '-list').replaceChildren(...values.map((n, i) =>
      action(fmt(n) + ' ' + code, 'sample', i, i === sample)
    ));
    $('#' + side + '-limits').replaceChildren(
      action(t.min + ' ' + fmt(values[0]), 'sample', 0),
      action(t.max + ' ' + fmt(values.at(-1)), 'sample', values.length - 1)
    );
  }
  $('#rate').textContent = t.exchangeRate + ' · 1 ' + assets[pair.from].code + ' = ' + fmt(pair.rate) + ' ' + assets[pair.to].code;
}
function summary() {
  return $('#give').textContent + ' ' + assets[pair.from].code + ' → ' + $('#receive').textContent + ' ' + assets[pair.to].code;
}
async function copyExample() {
  try {
    await navigator.clipboard.writeText('UAchanger · ' + t.demo + ' · ' + summary());
    notify(t.copied);
  } catch { showDialog('copy'); }
}
function selectPair(index) {
  pair = pairs[index];
  renderPreview();
  $('#preview').focus({ preventScroll: true });
  $('#preview').scrollIntoView({ block: 'nearest' });
}
function dots(container, count, selected, key) {
  container.replaceChildren(...Array.from({ length: count }, (_, i) => {
    const button = action('', key, i, i === selected);
    button.setAttribute('aria-label', t.slide + ' ' + (i + 1));
    return button;
  }));
}
function renderPairs() {
  const cards = pairs.slice(page * 2, page * 2 + 2).map((item, i) => {
    const card = action('', 'pair', page * 2 + i);
    card.className = 'pair';
    const to = { rf: 'RFBUAH', boa: 'BANKOFAMERICA', usd: 'CARDUSD' }[item.to];
    const header = element('small', assets[item.from].code + ' / ' + to);
    const from = element('span');
    const dest = element('span');
    from.append(...describe(item.from));
    dest.append(...describe(item.to));
    const rate = element('small', t.rate);
    rate.append(element('b', '1 → ' + numberFormat.format(item.rate)));
    card.append(header, from, dest, rate);
    return card;
  });
  $('#pairs').replaceChildren(...cards);
  $('#pairs').scrollLeft = 0;
  dots($('#dots'), 2, page, 'page');
}

// Banner text stays selectable by assistive technology in every language.
function renderBanner() {
  const banner = $('#slide');
  const part = (text, name) => element('span', text, name);
  banner.className = ['', 'features', 'ranges'][slide];
  banner.dataset.info = ['aml', 'demo', 'news1'][slide];
  if (slide === 0) {
    const first = part(t.bannerA, 'first');
    first.append(element('br'), t.bannerB, element('mark', t.bannerC));
    const checks = part('', 'checks');
    checks.append(...[1, 2, 3].map(i => element('b', t['check' + i])));
    banner.replaceChildren(first, part(t.bannerD, 'middle'), checks);
  } else if (slide === 1) {
    banner.replaceChildren(...[1, 2, 3, 4].map(i => {
      const item = part(t['feature' + i], 'feature');
      item.prepend(element('i'));
      return item;
    }));
  } else {
    const first = part(t.rangesA, 'first');
    first.append(element('mark', t.rangesB));
    const right = part(t.rangesD, 'sample');
    const list = element('span');
    for (let i = 0; i < samples.usdt.length; i += 2) {
      const row = element('b', samples.usdt[i] + ' – ' + samples.usdt[i+1]);
      row.prepend(icon('usdt'));
      list.append(row);
    }
    right.append(list);
    banner.replaceChildren(first, part(t.rangesC, 'middle'), right);
  }
  scheduleBanner();
}
function scheduleBanner() {
  clearTimeout(bannerTimer);
  if (!autoplay || document.hidden || dialog.open || $('.banner').matches(':hover, :focus-within')) return;
  bannerTimer = setTimeout(() => shiftBanner(1), 12000);
}
function shiftBanner(step) {
  slide = (slide + step + 3) % 3;
  renderBanner();
}
function movePartners(step) {
  partnerIndex = (partnerIndex + step + partners.length) % partners.length;
  $('#partners').replaceChildren(...Array.from({length: 6}, (_, i) => {
    const index = (i + partnerIndex) % partners.length;
    const image = element('img');
    image.src = 'assets/images/partner' + index + '.webp';
    image.alt = partners[index];
    image.loading = 'lazy';
    return image;
  }));
}
function swipe(node, handler) {
  let start;
  node.addEventListener('pointerdown', event => { start = [event.clientX, event.clientY]; });
  node.addEventListener('pointercancel', () => { start = null; });
  node.addEventListener('pointerup', event => {
    if (!start) return;
    const dx = event.clientX - start[0];
    const dy = event.clientY - start[1];
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    handler(dx < 0 ? 1 : -1);
    node.addEventListener('click', event => event.stopPropagation(), { once: true, capture: true });
  });
}
function review(index) {
  const card = element('article', undefined, 'review surface');
  const title = element('div');
  title.append(element('span', t['review' + index]), date(reviewDates[index - 1]));
  card.append(title, element('p', t['review' + index + 'Text']));
  return card;
}
function renderSections() {
  $('.reviews').replaceChildren(...[1,2,3].map(review));
  dots($('#review-dots'), 3, 0, 'review');
  $('.news').replaceChildren(...[1,2].map(n => {
    const article = element('article', undefined, 'surface');
    const title = element('h3');
    title.append(action(t['news' + n], 'info', 'news' + n));
    article.append(title, element('p', t['news' + n + 'Text']), date(newsDates[n-1]));
    return article;
  }));
}

// All actions that would normally leave the page end at a local dialog.
function fillDialog(key) {
  const panel = $('#dialog-content');
  panel.replaceChildren();
  $('#dialog-title').textContent = t[key];
  const paragraph = text => panel.append(element('p', text));
  const list = element('div', undefined, 'dialog-list');
  const help = () => {
    ['termsText', 'privacyText', 'exchangeText'].forEach((answer, i) => {
      const row = element('details');
      row.append(element('summary', t['help' + (i+1)], 'chevron'), element('p', t[answer]));
      panel.append(row);
    });
  };
  switch (key) {
    case 'exchange':
    case 'copy':
      panel.append(element('strong', summary()));
      paragraph(key === 'copy' ? t.copyHint : t.exchangeText);
      break;
    case 'demo': {
      paragraph(t.demoText);
      const toggle = action(t.auto, 'auto', '');
      toggle.className = 'switch';
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-checked', autoplay);
      toggle.append(element('i'));
      panel.append(toggle);
      help();
      break;
    }
    case 'contacts':
    case 'support':
      paragraph(t.supportText);
      help();
      break;
    case 'login':
    case 'signup':
      paragraph(t.accountText);
      break;
    case 'policy':
      paragraph(t.amlText);
      break;
    case 'allReviews':
      paragraph(t.reviewNote);
      panel.append(...[1,2,3,4,5].map(review));
      break;
    case 'allNews':
      list.append(...[1,2,3].map(n => action(t['news' + n], 'info', 'news' + n)));
      panel.append(list);
      break;
    case 'news1':
    case 'news2':
    case 'news3':
      panel.append(date(newsDates[Number(key.at(-1)) - 1]));
      paragraph(t[key + 'Text']);
      paragraph(t[{ news1: 'news1More', news2: 'privacyText', news3: 'notice' }[key]]);
      break;
    case 'directions':
      paragraph(t.feesText);
      pairs.forEach((item, index) => {
        const button = action('', 'pair', index);
        button.append(...describe(item.from), ' → ', ...describe(item.to));
        list.append(button);
      });
      panel.append(list);
      break;
    default:
      paragraph(t[key + 'Text']);
  }
  dialog.scrollTop = 0;
}
function showDialog(key) {
  currentDialog = key;
  fillDialog(key);
  if (!dialog.open) {
    previousFocus = document.activeElement;
    dialog.showModal();
  }
  $('.close').focus({ preventScroll: true });
  scheduleBanner();
}
function closeDialog(after) {
  if (!dialog.open || dialog.classList.contains('leaving')) return;
  whenHidden(dialog, () => {
    dialog.close();
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    scheduleBanner();
    if (after) after();
  });
}
dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDialog();
});

// Dropdowns use ordinary buttons so touch, Tab, Enter and Space work without emulation.
function closeList(focus = false) {
  if (!openTrigger) return;
  openTrigger.setAttribute('aria-expanded', 'false');
  openTrigger.nextElementSibling.inert = true;
  if (focus) openTrigger.focus({ preventScroll: true });
  openTrigger = null;
}
function toggleList(trigger, keyboard = false) {
  const same = openTrigger === trigger;
  closeList();
  if (same) return;
  openTrigger = trigger;
  trigger.setAttribute('aria-expanded', 'true');
  const list = trigger.nextElementSibling;
  list.inert = false;
  const bounds = trigger.getBoundingClientRect();
  const below = window.innerHeight - bounds.bottom;
  list.classList.toggle('above', below < list.offsetHeight + 10 && below < bounds.top - 75);
  const selected = list.querySelector('[aria-pressed=true]') || list.firstElementChild;
  list.scrollTop = selected.offsetTop - list.clientHeight / 2;
  if (keyboard) selected.focus({ preventScroll: true });
}
function menu(open, focus = true) {
  closeList();
  document.body.classList.toggle('menu-open', open);
  $('#burger').setAttribute('aria-expanded', open);
  $$('main,footer,.notice,.chat,.brand,.status,.skip').forEach(node => { node.inert = open; });
  if (focus) $('#burger').focus({ preventScroll: true });
}
function dismissNotice() {
  const notice = $('.notice');
  if (notice.hidden || notice.classList.contains('leaving')) return;
  whenHidden(notice, () => { notice.hidden = true; });
  try { sessionStorage.setItem('ua-demo.notice', 'closed'); } catch { /* Optional per-tab preference. */ }
}
function activate(button, event) {
  const data = button.dataset;
  if (button === $('#burger')) return menu(!document.body.classList.contains('menu-open'));
  if (button.matches('.drop > button')) return toggleList(button, !event.detail);
  if (button.closest('.options')) closeList(true);
  if (button.matches('nav button') && document.body.classList.contains('menu-open')) menu(false);
  if (button.matches('.close,.close-dialog')) return closeDialog();
  if (button.id === 'dismiss') return dismissNotice();
  if (button.id === 'copy') return copyExample();
  if (data.language) return changeLanguage(data.language);
  if (data.info) return showDialog(data.info);
  if ('auto' in data) {
    autoplay = !autoplay;
    button.setAttribute('aria-checked', autoplay);
    scheduleBanner();
    return;
  }
  if ('pair' in data) {
    if (dialog.open) closeDialog(() => selectPair(Number(data.pair)));
    else selectPair(Number(data.pair));
  }
  if (data.from || data.to) {
    pair = pairs.find(p => p.from === (data.from || pair.from) && p.to === (data.to || pair.to));
    renderPreview();
  }
  if ('sample' in data) {
    sample = Number(data.sample);
    renderPreview();
    if (button.closest('.limits')) $('#give').focus({ preventScroll: true });
  }
  if ('page' in data) {
    page = Number(data.page);
    renderPairs();
    if (!event.detail) $$('#dots button')[page].focus();
  }
  if ('review' in data) {
    const node = $('.reviews');
    node.scrollTo({ left: Number(data.review) * (node.clientWidth + 16), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  if (data.shift) shiftBanner(Number(data.shift));
  if (data.move) movePartners(Number(data.move));
}
document.addEventListener('click', event => {
  if (openTrigger && !openTrigger.parentNode.contains(event.target)) closeList();
  if (event.target.closest('.scrim,nav a') && document.body.classList.contains('menu-open')) menu(false);
  const button = event.target.closest('button');
  if (button) activate(button, event);
});
document.addEventListener('focusin', event => {
  if (openTrigger && !openTrigger.parentNode.contains(event.target)) closeList();
});
document.addEventListener('keydown', event => {
  if (dialog.open) return;
  if (event.key === 'Escape') {
    if (openTrigger) closeList(true);
    else if (document.body.classList.contains('menu-open')) menu(false);
    return;
  }
  if (event.key === 'Tab' && document.body.classList.contains('menu-open')) {
    const items = $$('#burger, nav button, nav a').filter(item => !item.closest('[inert]') && item.getClientRects().length);
    if (event.shiftKey && event.target === items[0]) {
      event.preventDefault();
      items.at(-1).focus();
    } else if (!event.shiftKey && event.target === items.at(-1)) {
      event.preventDefault();
      items[0].focus();
    }
  }
  if (event.target.matches('.drop > button') && !openTrigger && ['ArrowDown','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    toggleList(event.target, true);
    return;
  }
  if (!openTrigger || !['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
  event.preventDefault();
  const items = [...openTrigger.nextElementSibling.children];
  let index = items.indexOf(document.activeElement);
  if (event.key === 'Home') index = 0;
  if (event.key === 'End') index = items.length - 1;
  if (event.key === 'ArrowDown') index = (index + 1) % items.length;
  if (event.key === 'ArrowUp') index = (index + items.length - 1) % items.length;
  items[index].focus();
});
$('.reviews').addEventListener('scroll', event => {
  const index = Math.round(event.target.scrollLeft / (event.target.clientWidth + 16));
  $$('#review-dots button').forEach((button, i) => button.setAttribute('aria-pressed', i === index));
}, { passive: true });
mobileMenu.addEventListener('change', () => menu(false, false));
reducedMotion.addEventListener('change', () => {
  autoplay = !reducedMotion.matches;
  scheduleBanner();
});
document.addEventListener('visibilitychange', scheduleBanner);
for (const name of ['mouseenter','mouseleave','focusin','focusout']) {
  $('.banner').addEventListener(name, () => requestAnimationFrame(scheduleBanner));
}
swipe($('.banner'), shiftBanner);
swipe($('#partners'), movePartners);
const sections = new IntersectionObserver(items => {
  for (const item of items) {
    if (!item.isIntersecting) continue;
    const id = item.target.id || 'home';
    $$('.links > a').forEach(link => {
      if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
}, { rootMargin: '-15% 0px -55%' });
for (const selector of ['.hero','#news','#reviews']) sections.observe($(selector));
try { $('.notice').hidden = sessionStorage.getItem('ua-demo.notice') === 'closed'; }
catch { $('.notice').hidden = false; }
renderLanguage();
movePartners(0);
