'use strict';

// Static home page. Nothing is submitted to the exchange.
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileMenu = matchMedia('(max-width: 1007px)');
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
let autoplay = !reducedMotion.matches;
let carouselTimer;
let currentDialog = '';
let previousFocus;

let archivePage = 0;
const partners = ['Monitorings', 'Gridinsoft', 'TopEx', 'Monetory', 'Kursoff LAT', 'BestChange', 'Kursoff', 'Obmify', 'MarketExchangers'];
const ruleKeys = ['promotion', 'fees', 'refund', 'policy', 'agreement', 'terms', 'creditRules', 'contacts'];
const reviewDates = [
  '2026-12-09', '2026-11-14', '2026-06-24', '2026-06-24', '2026-06-15', '2026-06-15',
  '2026-06-15', '2026-05-27', '2026-05-27', '2026-05-27', '2026-03-23', '2025-12-09',
  '2025-11-09', '2025-09-24', '2025-02-11', '2025-01-18', '2025-01-09', '2025-01-09',
  '2025-01-09', '2024-12-23', '2024-11-24', '2024-11-23', '2024-10-30', '2024-10-14',
  '2024-10-03', '2024-09-10', '2024-09-08', '2024-08-30', '2024-08-23', '2024-08-22',
  '2024-08-14', '2024-08-09', '2024-07-25', '2024-07-13', '2024-06-04', '2024-05-31',
  '2024-03-14', '2024-03-04', '2024-03-04', '2024-03-04', '2023-12-22', '2023-12-21',
  '2023-11-12', '2023-09-21'
];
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
  const animation = node.getAnimations().find(item => item.animationName === 'leave');
  if (animation) animation.finished.then(end, end);
  else end();
}

// Static labels, dynamically generated content and accessible names share one dictionary.
function renderLanguage() {
  t = translations[language];
  document.documentElement.lang = language;
  document.title = t.page + ' — UAchanger · ' + t.demo;
  dateFormat = new Intl.DateTimeFormat(language, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  $$('[data-i]').forEach(node => { node.textContent = t[node.dataset.i]; });
  $$('[data-label]').forEach(node => node.setAttribute('aria-label', t[node.dataset.label]));
  $$('[data-tip]').forEach(node => { node.title = t[node.dataset.tip]; });
  $('#language').textContent = t.language;
  $('#language').dataset.code = language.toUpperCase();
  $('#language').setAttribute('aria-label', t.chooseLanguage + ' · ' + t.language);
  $('#languages').replaceChildren(...languages.map(code => {
    const button = action(translations[code].language, 'language', code, language === code);
    button.lang = code;
    return button;
  }));
  $('#rules').replaceChildren(...ruleKeys.map(key => sectionLink(key)));
  for (const row of [bannerRow, reviewRow, pairRow]) row.reset();
  renderBanner();
  renderPreview();
  renderPairs();
  renderSections();
  if (dialog.open) fillDialog(currentDialog);
  supportChat.refresh();
  renderView();
  fitTopbar();
}
function changeLanguage(code) {
  language = code;
  renderLanguage();
  try {
    localStorage.setItem(storageKey, code);
    notify(t.languageSet);
  } catch { notify(t.storageOff); }
}

async function copyExample() {
  try {
    await navigator.clipboard.writeText('UAchanger · ' + t.demo + ' · ' + summary());
    notify(t.copied);
  } catch { showDialog('copy'); }
}
function dots(container, count, selected, key) {
  container.replaceChildren(...Array.from({ length: count }, (_, i) => {
    const button = action('', key, i, i === selected);
    button.setAttribute('aria-label', t.slide + ' ' + (i + 1));
    return button;
  }));
}
function renderPairs() {
  const cards = featured.map((item, i) => {
    const card = action('', 'pair', i);
    card.className = 'pair';
    const header = element('small', symbol(item.from) + ' / ' + item.label);
    const from = element('span');
    const dest = element('span');
    from.append(...describe(item.from, true));
    dest.append(...describe(item.to, true));
    const rate = element('small', t.rate + ':');
    rate.append(element('b', '1 → ' + item.factor.toFixed(8)));
    card.append(header, from, dest, rate);
    return card;
  });
  $('#pairs').replaceChildren(...cards);
  dots($('#dots'), featured.length, 0, 'page');
  pairRow.refresh();
}

// Banner text stays selectable by assistive technology in every language.
function renderBanner() {
  $('#banners').replaceChildren(...[0,1,2].map(bannerCard));
  markBanner();
}
function bannerCard(slide) {
  const banner = element('button');
  banner.setAttribute('aria-haspopup','dialog');
  banner.className = 'slide-frame';
  banner.dataset.info = ['aml', 'demo', 'news1'][slide];
  // Portuguese and Spanish share the English artwork on the reference page.
  const suffix = language === 'ru' ? '' : language === 'uk' ? '-uk' : '-en';
  const image = element('img');
  image.src = 'assets/images/' + ['banner','features','ranges'][slide] + suffix + '.webp';
  image.alt = t['slide' + slide];
  image.draggable = false;
  banner.append(image);
  return banner;
}
function markBanner() {
  for (const [i, card] of [...$('#banners').children].entries()) {
    card.inert = i > 0;
    if (i) card.removeAttribute('id');
    else card.id = 'slide';
  }
}
const bannerRow = carousel($('.banner'), $('#banners'), markBanner);
const reviewRow = carousel($('.review-window'), $('.reviews'));
const partnerRow = carousel($('.partner-box'), $('#partners'));
const pairRow = pairPager($('.pair-window'), $('#pairs'), $('#dots'));

function scheduleCarousels() {
  clearTimeout(carouselTimer);
  if ($('.hero').hidden || !autoplay || reducedMotion.matches || document.hidden || dialog.open) return;
  carouselTimer = setTimeout(advanceRows, 5500);
}
function advanceRows() {
  for (const row of [bannerRow, reviewRow, partnerRow]) row.step(1, true);
  scheduleCarousels();
}

function loadPartners() {
  $('#partners').replaceChildren(...partners.map((name, index) => {
    const image = element('img');
    image.src = 'assets/images/partner' + index + '.webp';
    image.alt = name;
    image.draggable = false;
    image.loading = 'lazy';
    return image;
  }));
}

function review(index) {
  const card = element('article', undefined, 'review surface');
  const title = element('div');
  title.append(element('span', t['review' + index]), date(reviewDates[index - 1]));
  card.append(title, element('p', t['review' + index + 'Text']));
  return card;
}
function renderSections() {
  $('.reviews').replaceChildren(...reviewDates.map((_, i) => {
    const card = review(i + 1);
    card.dataset.index = i;
    return card;
  }));
  $('.news').replaceChildren(...[1,2].map(n => {
    const article = element('article', undefined, 'surface');
    const title = element('h3');
    const button = action(t['news' + n], 'info', 'news' + n);
    button.prepend(element('i', '', 'news-icon n' + n));
    title.append(button);
    article.append(title, element('p', t['news' + n + 'Text']), date(archiveDates[n-1]));
    return article;
  }));
}

// The same local content can be shown as a section or as a dialog.
function fillDialog(key, panel = $('#dialog-content')) {
  const standalone = panel.id !== 'dialog-content';
  panel.replaceChildren();
  if (!standalone) {
    dialog.classList.toggle('range-dialog', key === 'ranges');
    dialog.classList.toggle('account-dialog', key === 'login' || key === 'signup');
    $('#dialog-title').textContent = t[key];
    $('.close-dialog').textContent = key === 'ranges' ? 'OK' : t.ok;
  }
  const paragraph = text => panel.append(element('p', text));
  const list = element('div', undefined, 'dialog-list');
  const related = (...keys) => {
    list.append(...keys.map(item => {
      const target = { allNews: 'news', allReviews: 'reviews' }[item] || item;
      if (standalone && (ruleKeys.includes(item) || ['aml','deposit','news','reviews'].includes(target))) {
        return sectionLink(target, t[item]);
      }
      return action(t[item], 'info', item);
    }));
    panel.append(list);
  };
  const help = () => {
    ['termsText', 'privacyText', 'exchangeText'].forEach((answer, i) => {
      const row = element('details');
      row.append(element('summary', t['help' + (i+1)], 'chevron'), element('p', t[answer]));
      panel.append(row);
    });
  };
  switch (key) {
    case 'ranges': {
      const tiles = element('div', undefined, 'range-tiles');
      tiles.id = 'ranges';
      rangeInfo().forEach((range, i) => {
        const tile = action('', 'range', i, i === rangeIndex());
        const from = symbol(selected.from);
        const to = symbol(selected.to);
        tile.append(element('span', printNumber(range.min) + ' - ' + printNumber(range.max) + ' ' + from),
          element('small', t.rate + ': 1 ' + from + ' - ' + printNumber(range.rate ?? factor(), 9) + ' ' + to));
        tiles.append(tile);
      });
      panel.append(tiles);
      break;
    }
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
    case 'rules':
      related(...ruleKeys);
      break;
    case 'contacts': {
      const hours = $('.schedule').cloneNode(true);
      hours.classList.add('hours');
      const chatButton = action(t.openChat, 'chat', '');
      chatButton.className = 'primary';
      chatButton.setAttribute('aria-controls', 'support-chat');
      panel.append(hours, element('p', t.chatNote), chatButton);
      break;
    }
    case 'login':
    case 'signup':
      panel.append(element('strong', t.developing));
      paragraph(t.accountText);
      break;
    case 'promotion':
      paragraph(t.promotionText);
      related('allNews', 'allReviews');
      break;
    case 'fees':
      paragraph(t.feesText);
      const table = element('div', undefined, 'example-table');
      for (const row of featured) {
        const item = element('div');
        item.append(currencyIcon(row.from), element('span', symbol(row.from) + ' / ' + nameOf(row.to)),
          element('strong', printNumber(row.factor)));
        table.append(item);
      }
      panel.append(table);
      related('directions');
      break;
    case 'refund':
      paragraph(t.refundText);
      related('agreement', 'contacts');
      break;
    case 'policy':
      paragraph(t.policyText);
      related('aml', 'privacy');
      break;
    case 'agreement':
      paragraph(t.agreementText);
      related('privacy', 'terms');
      break;
    case 'terms':
      paragraph(t.termsText);
      related('fees', 'creditRules');
      break;
    case 'creditRules':
      paragraph(t.creditRulesText);
      related('deposit', 'terms');
      break;
    case 'aml':
      paragraph(t.amlIntro);
      paragraph(t.amlText);
      related('policy', 'privacy');
      break;
    case 'deposit':
      paragraph(t.news3Text);
      paragraph(t.depositText);
      related('news3', 'creditRules');
      break;
    case 'allReviews':
      paragraph(t.reviewNote);
      panel.append(...reviewDates.map((_, i) => review(i + 1)));
      break;
    case 'allNews': {
      const first = archivePage * 10;
      const pages = Math.ceil(archiveDates.length / 10);
      list.classList.add('archive');
      archiveDates.slice(first, first + 10).forEach((iso, i) => {
        const id = first + i + 1;
        const row = id <= 3 ? action(t['news' + id], 'info', 'news' + id) : element('article', t['news' + id]);
        row.append(date(iso));
        list.append(row);
      });
      const pager = element('div', undefined, 'pager');
      for (let i = 0; i < pages; i++) {
        const pageButton = action(i + 1, 'archive', i, i === archivePage);
        pageButton.setAttribute('aria-label', t.pageNumber + ' ' + (i + 1));
        pager.append(pageButton);
      }
      panel.append(list, pager);
      break;
    }
    case 'news1':
    case 'news2':
    case 'news3':
      panel.append(date(archiveDates[Number(key.at(-1)) - 1]));
      paragraph(t[key + 'Text']);
      paragraph(t[{ news1: 'news1More', news2: 'privacyText', news3: 'depositText' }[key]]);
      list.append(action(t.allNews, 'info', 'allNews'));
      panel.append(list);
      break;
    case 'directions':
      paragraph(t.feesText);
      for (const side of ['from','to']) {
        const group = element('details');
        group.append(element('summary', t[side] + ' · ' + choices[side].length, 'chevron'));
        const options = choices[side].map(id => {
          const button = action(currencyName(id), 'direction', side);
          button.dataset.currency = id;
          button.prepend(currencyIcon(id));
          return button;
        });
        group.append(...options);
        list.append(group);
      }
      panel.append(list);
      break;
    default:
      paragraph(t[key + 'Text']);
  }
  if (!standalone) dialog.scrollTop = 0;
}
function showDialog(key) {
  if (supportChat.isOpen()) supportChat.close();
  currentDialog = key;
  if (key === "allNews") archivePage = 0;
  fillDialog(key);
  if (!dialog.open) {
    previousFocus = document.activeElement;
    dialog.showModal();
  }
  $('.close').focus({ preventScroll: true });
  scheduleCarousels();
}
function closeDialog(after) {
  if (!dialog.open || dialog.classList.contains('leaving')) return;
  whenHidden(dialog, () => {
    dialog.close();
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    scheduleCarousels();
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
const smallScreen = matchMedia('(max-width: 899px)');
smallScreen.addEventListener('change', () => closeList());
function closeList(focus = false) {
  if (!openTrigger) return;
  const list = openTrigger.nextElementSibling;
  list.classList.remove('searching');
  document.body.classList.remove('sheet-open');
  list.parentElement.querySelector('.selector-search')?.remove();
  list.style.removeProperty('--available');
  openTrigger.setAttribute('aria-expanded', 'false');
  openTrigger.nextElementSibling.inert = true;
  const trigger = openTrigger;
  openedByHover = false;
  openTrigger = null;
  if (focus) trigger.focus({ preventScroll: true });
}
// Open the reference-style rules menu on mouse hover or keyboard/click.
const rulesTrigger = $('[aria-controls="rules"]');
const rulesContainer = rulesTrigger.parentElement;
let hoverTimer;
let openedByHover = false;
rulesContainer.addEventListener('pointerenter', event => {
  clearTimeout(hoverTimer);
  if (event.pointerType !== 'mouse' || mobileMenu.matches || openTrigger) return;
  toggleList(rulesTrigger);
  openedByHover = true;
});
rulesContainer.addEventListener('pointerleave', () => {
  if (mobileMenu.matches) return;
  hoverTimer = setTimeout(() => {
    if (openTrigger === rulesTrigger && !$('#rules').contains(document.activeElement)) closeList();
  }, 170);
});
function placeList(trigger) {
  const list = trigger.nextElementSibling;
  const bounds = trigger.getBoundingClientRect();
  const below = window.innerHeight - bounds.bottom - 16;
  const above = bounds.top - $('header').offsetHeight - 16;
  const up = below < Math.min(list.scrollHeight + 2, 502) && below < above;
  list.classList.toggle('above', up);
  list.style.setProperty('--available', Math.max(100, up ? above : below) + 'px');
}
function toggleList(trigger, keyboard = false) {
  const same = openTrigger === trigger;
  closeList();
  if (same) return;
  openTrigger = trigger;
  trigger.setAttribute('aria-expanded', 'true');
  const list = trigger.nextElementSibling;
  const isCurrency = list.classList.contains('currencies');
  if (isCurrency) {
    supportChat.close(false);
    renderList(trigger.id);
    document.body.classList.toggle('sheet-open', smallScreen.matches);
  }
  list.inert = false;
  if (isCurrency && !smallScreen.matches) placeList(trigger);
  const option = list.querySelector(':scope > button[aria-pressed=true]') || list.querySelector('button, a');
  if (!isCurrency) list.scrollTop = option.offsetTop - list.clientHeight / 2;
  if (isCurrency && smallScreen.matches) list.querySelector('.close-list').focus({ preventScroll: true });
  else if (isCurrency) {
    const field = trigger.parentNode.querySelector('.selector-search');
    field.focus({preventScroll:true});
    field.select();
  } else if (keyboard) option.focus();
}
function menu(open, focus = true) {
  if (open) {
    supportChat.close(false);
    document.body.classList.add('drawer-ready');
  }
  closeList();
  document.body.classList.toggle('menu-open', open);
  $('#burger').setAttribute('aria-expanded', open);
  $$('main,footer,.notice,.chat,.brand,.status,.skip').forEach(node => { node.inert = open; });
  if (open) $('#navigation').scrollTop = 0;
  if (focus) $('#burger').focus({ preventScroll: true });
}
function dismissNotice(remember) {
  const notice = $('.notice');
  if (notice.hidden || notice.classList.contains('leaving')) return;
  whenHidden(notice, () => { notice.hidden = true; });
  if (!remember) return;
  try { sessionStorage.setItem('ua-demo.notice', 'closed'); } catch { /* Optional per-tab preference. */ }
}
function activate(button, event) {
  const data = button.dataset;
  if ('cancelList' in data) return closeList(true);
  if (button === $('#burger')) return menu(!document.body.classList.contains('menu-open'));
  if (button === rulesTrigger && openedByHover) {
    openedByHover = false;
    return;
  }
  if (button.matches('.drop > button')) return toggleList(button, !event.detail);
  if ('chat' in data) {
    if (dialog.open) return closeDialog(() => supportChat.open($('.chat')));
    return supportChat.open(button);
  }
  if ('closeChat' in data) return supportChat.close();
  if ('resetChat' in data) return supportChat.begin();
  if ('reply' in data) return supportChat.reply(data.reply);
  if ('filter' in data) return;
  if ('range' in data) {
    selectOption(button);
    return closeDialog();
  }
  if (button.closest('.options')) closeList(true);
  if (button.matches('nav button') && document.body.classList.contains('menu-open')) menu(false);
  if (button.matches('.close,.close-dialog')) return closeDialog();
  if (button.id === 'dismiss' || button.id === 'decline') return dismissNotice(button.id === 'dismiss');
  if ('archive' in data) {
    archivePage = Number(data.archive);
    fillDialog('allNews');
    $('.close').focus({ preventScroll: true });
    return;
  }
  if ('direction' in data) {
    closeDialog(() => {
      if (currentView().key !== 'home') {
        history.replaceState(null, '', '#home');
        renderView();
      }
      selected[data.direction] = Number(data.currency);
      renderPreview();
      $('#preview').scrollIntoView({block:'center'});
      $('#' + data.direction).focus({preventScroll:true});
    });
    return;
  }
  if (button.id === 'copy') return copyExample();
  if (data.language) return changeLanguage(data.language);
  if (data.info) return showDialog(data.info);
  if ('auto' in data) {
    autoplay = !autoplay;
    button.setAttribute('aria-checked', autoplay);
    scheduleCarousels();
    return;
  }
  if ('pair' in data) {
    if (dialog.open) closeDialog(() => selectPair(Number(data.pair)));
    else selectPair(Number(data.pair));
  }
  if (['from','to','limit'].some(key => key in data)) return selectOption(button);
  if ('page' in data) pairRow.goTo(Number(data.page));
  if (data.shift) bannerRow.step(Number(data.shift));
  if (data.move) partnerRow.step(Number(data.move));
}
document.addEventListener('click', event => {
  if (document.body.classList.contains('sheet-open') && !openTrigger?.parentNode.contains(event.target)) {
    closeList(true);
    event.preventDefault();
    return;
  }
  if (openTrigger && !openTrigger.parentNode.contains(event.target)) closeList();
  if (event.target.closest('.scrim,nav a') && document.body.classList.contains('menu-open')) menu(false);
  const link = event.target.closest('a');
  if (link?.closest('#rules')) closeList();
  if (link?.matches('.skip')) {
    event.preventDefault();
    const target = $('#material').hidden ? $('#preview') : $('#material');
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start'});
    return;
  }
  if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    if (link.matches('#navigation a, .brand a, .crumbs a')) {
      event.preventDefault();
      renderView(true);
    }
  }
  if (event.target.closest('a[href="#home"]')) supportChat.close(false);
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
    else if (supportChat.isOpen()) supportChat.close();
    else if (document.body.classList.contains('menu-open')) menu(false);
    return;
  }
  if (event.key === 'Tab' && supportChat.isOpen() && smallScreen.matches) {
    const targets = $$('#support-chat button, #thread');
    if (event.shiftKey && event.target === targets[0]) {
      event.preventDefault(); targets.at(-1).focus();
    } else if (!event.shiftKey && event.target === targets.at(-1)) {
      event.preventDefault(); targets[0].focus();
    }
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
  const list = openTrigger?.nextElementSibling;
  if (list?.classList.contains('currencies')) {
    const search = list.parentElement.querySelector('input');
    const visible = [...list.querySelectorAll(':scope > button:not([hidden])')];
    if (event.target === search) {
      if (event.key === 'Enter' && visible.length) {
        event.preventDefault();
        visible[0].click();
      }
      if (['ArrowDown','ArrowUp'].includes(event.key) && visible.length) {
        event.preventDefault();
        const option = event.key === 'ArrowDown' ? visible[0] : visible.at(-1);
        option.focus();
        option.scrollIntoView({block:'nearest',behavior:'instant'});
      }
      if (event.key !== 'Tab') return;
    } else if (/^[\p{L}\d]$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      search.focus({preventScroll:true});
      search.value = event.key;
      search.dispatchEvent(new Event('input'));
      return;
    }
    if (event.key === 'Tab' && smallScreen.matches) {
      const tabs = [...list.querySelectorAll('input, button:not([hidden])')];
      if (event.shiftKey && event.target === tabs[0]) { event.preventDefault(); tabs.at(-1).focus(); }
      else if (!event.shiftKey && event.target === tabs.at(-1)) { event.preventDefault(); tabs[0].focus(); }
      return;
    }
  }
  if (!openTrigger || !['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
  event.preventDefault();
  const items = [...openTrigger.nextElementSibling.querySelectorAll('button:not([hidden]),a')].filter(el => el.getClientRects().length);
  if (!items.length) return;
  let index = items.indexOf(document.activeElement);
  if (event.key === 'Home') index = 0;
  if (event.key === 'End') index = items.length - 1;
  if (event.key === 'ArrowDown') index = (index + 1) % items.length;
  if (event.key === 'ArrowUp') index = (index + items.length - 1) % items.length;
  items[index].focus();
  if (list.classList.contains('currencies')) items[index].scrollIntoView({block:'nearest',behavior:'instant'});
});
mobileMenu.addEventListener('change', () => {
  document.body.classList.remove('drawer-ready');
  menu(false, false);
});
reducedMotion.addEventListener('change', () => {
  autoplay = !reducedMotion.matches;
  scheduleCarousels();
});
document.addEventListener('visibilitychange', scheduleCarousels);
bindSections();
try { $('.notice').hidden = sessionStorage.getItem('ua-demo.notice') === 'closed'; }
catch { $('.notice').hidden = false; }
bindAmounts();
renderLanguage();
loadPartners();
