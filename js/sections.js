'use strict';

// Navigation is native hash navigation so deep links also work from a local file.
const covers = [1,2,3,4,5,6,7,8,9,10,11,12,5,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,27,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,0,56,57,0];
function sectionLink(key, text = t[key]) {
  const link = element('a', text);
  link.href = '#' + key;
  return link;
}
function currentView() {
  const [key, number] = location.hash.slice(1).split('/');
  const pages = Math.ceil(archiveDates.length / 10);
  const pageNumber = Math.max(1, Math.min(Number.parseInt(number, 10) || 1, pages));
  const allowed = ['home', 'news', 'reviews', 'aml', 'deposit', ...ruleKeys];
  return {key: allowed.includes(key) ? key : 'home', pageNumber};
}

// Preserve the reference's typography. For tight windows, tuck the account and
// language controls into a menu before they would fall outside the viewport.
function fitTopbar() {
  const bar = $('.topbar');
  delete bar.dataset.fit;
  delete bar.dataset.tight;
  if (mobileMenu.matches) return;
  const edge = document.documentElement.clientWidth - 8;
  const fits = selector => $(selector).getBoundingClientRect().right <= edge;
  // The centered list can be wider than its trigger in some languages.
  if (fits('#language') && fits('#languages')) return;
  bar.dataset.fit = 'tight';
  if (fits('#language')) return;
  bar.dataset.tight = 'account';
  if (fits('#language')) return;
  delete bar.dataset.tight;
  bar.dataset.fit = 'more';
  if (fits('.more-actions')) return;
  bar.dataset.tight = 'true';
  if (!fits('.more-actions')) bar.dataset.tight = 'min';
}

function newsGrid(group) {
  const gallery = element('div', undefined, 'news-gallery');
  const start = (group - 1) * 10;
  archiveDates.slice(start, start + 10).forEach((iso, i) => {
    const id = start + i;
    const key = 'news' + (id + 1);
    const tile = element('article');
    const cover = element('img');
    cover.alt = '';
    cover.src = 'assets/images/news/' + (covers[id] || 57) + '.webp';
    cover.loading = i < 4 ? 'eager' : 'lazy';
    const label = element('div');
    const title = element('h2');
    if (id < 3) {
      const open = action(t[key], 'info', key);
      if (id < 2) open.prepend(element('i', '', 'news-icon n' + (id + 1)));
      title.append(open);
    } else title.textContent = t[key];
    label.append(title, date(iso));
    tile.append(cover, label);
    gallery.append(tile);
  });
  const pager = element('div', undefined, 'pager');
  const total = Math.ceil(archiveDates.length / 10);
  function pageLink(n, label, name) {
    const active = n > 0 && n <= total;
    const button = active ? sectionLink('news/' + n, label) : element('span', label);
    button.setAttribute('aria-label', name);
    if (n === group && label === String(n)) button.setAttribute('aria-current', 'page');
    pager.append(button);
  }
  pageLink(group - 1, '‹', t.previous);
  for (let i = 1; i <= total; i++) pageLink(i, String(i), t.pageNumber + ' ' + i);
  pageLink(group + 1, '›', t.next);
  return [gallery, pager];
}

function renderView(navigating = false) {
  const {key, pageNumber} = currentView();
  const home = key === 'home';
  const area = $('#material');
  area.hidden = home;
  $('.hero').hidden = !home;
  $('.sections').hidden = !home;
  area.replaceChildren();
  $('.skip').href = home ? '#preview' : '#' + key;
  for (const link of $$('.links a')) {
    if (link.hash === '#' + key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('.links .chevron').classList.toggle('active', ruleKeys.includes(key));
  document.title = (home ? t.page : t[key]) + ' — UAchanger · ' + t.demo;
  if (!home) {
    const trail = element('div', undefined, 'crumbs');
    trail.append(sectionLink('home'), element('span', '/'), element('span', t[key]));
    area.append(trail, element('h1', t[key]));
    if (key === 'news') area.append(...newsGrid(pageNumber));
    else if (key === 'reviews') {
      const grid = element('div', undefined, 'review-sheet');
      grid.append(...reviewDates.map((_, i) => review(i + 1)));
      area.append(grid, element('p', t.reviewNote, 'review-caption'));
    } else {
      const content = element('article', undefined, 'material-copy surface');
      fillDialog(key, content);
      area.append(content);
    }
    const credits = $('.credits').cloneNode(true);
    credits.classList.add('section-credits');
    area.append(credits);
  }
  if (navigating) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    (home ? $('.brand a') : area).focus({preventScroll: true});
  }
  scheduleBanner();
}
function bindSections() {
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
    supportChat.close(false);
    closeList();
    if (document.body.classList.contains('menu-open')) menu(false, false);
    renderView(true);
  });
  let frame;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      fitTopbar();
      if (openTrigger && !openTrigger.getClientRects().length) closeList();
      if (openTrigger?.matches('#from, #to') && !smallScreen.matches) placeList(openTrigger);
    });
  });
  document.fonts.ready.then(fitTopbar);
}
