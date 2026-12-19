'use strict';

// Frozen numbers from the reference screen. No quote service is connected.
// Identical symbols are kept at 1:1, including different labels for the same unit.
const featured = [
  { from: 2, to: 126, label: 'BANKOFAMERICA', factor: 45244.21253990 },
  { from: 2, to: 86, label: 'RFBUAH', factor: 2199731.73754041 },
  { from: 0, to: 46, label: 'CARDUSD', factor: 0.982724 },
  { from: 0, to: 86, label: 'RFBUAH', factor: 39.607128 }
];
const mockFactors = [0.975312, 1.07483, 2.46108, 0.5834, 1.348293, 3.1248, 0.8317];
const selected = { from: 0, to: 46 };
const sampleRanges = [
  { min: 150, max: 250, rate: 0.91884694 },
  { min: 250, max: 508, rate: 0.945380488 },
  { min: 508, max: 263000, rate: 0.982724 }
];
const isSample = () => selected.from === 0 && selected.to === 46;
let activeAmount = 'give';

function symbol(id) { return catalogue[id][1]; }
function nameOf(id) {
  const name = catalogue[id][0];
  return name.startsWith('@') ? t[name.slice(1)] : name;
}
function currencyName(id) {
  const name = nameOf(id);
  return name === symbol(id) ? name : name + ' ' + symbol(id);
}
function currencyIcon(id) {
  const sprite = catalogue[id][2];
  const node = element('i', '', 'currency-icon col' + (sprite % 16) + ' row' + Math.floor(sprite / 16));
  node.setAttribute('aria-hidden', 'true');
  return node;
}
function describe(id, short = false) {
  return [currencyIcon(id), document.createTextNode(short ? nameOf(id) : currencyName(id))];
}
function factor() {
  const { from, to } = selected;
  if (symbol(from) === symbol(to)) return 1;
  const preset = featured.find(item => item.from === from && item.to === to);
  if (preset) return preset.factor;
  const index = (from + to) % mockFactors.length;
  return from < to ? mockFactors[index] : 1 / mockFactors[index];
}
function printNumber(value, places = 8) {
  if (!Number.isFinite(value)) return '';
  const n = Number(value.toFixed(places));
  if (n === 0 && value > 0) return value.toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
  return n > 0 && n < 0.000001 ? n.toFixed(8).replace(/0+$/, '') : String(n);
}
function parseAmount(value) {
  return Number(value.replace(',', '.'));
}
function formatLimit(number) {
  const [whole, fraction] = printNumber(number, number < 0.01 ? 8 : 3).split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (fraction ? '.' + fraction : '');
}
function rangeInfo() {
  if (isSample()) return sampleRanges;
  return symbol(selected.from) === 'BTC'
    ? [{ min: 0.0001, max: 0.00199999 }, { min: 0.002, max: 0.00499999 }, { min: 0.005, max: 5 }]
    : [{ min: 1, max: 74.99 }, { min: 75, max: 149.99 }, { min: 150, max: 264596.485 }];
}
function rangeIndex() {
  const reverse = activeAmount === 'receive' && isSample();
  const value = parseAmount($(reverse ? '#receive' : '#give').value) || 0;
  const ranges = rangeInfo();
  const start = range => reverse ? range.min * range.rate : range.min;
  return value >= start(ranges[2]) ? 2 : value >= start(ranges[1]) ? 1 : 0;
}
function updateLimits() {
  const index = rangeIndex();
  $('.range').dataset.rangeIndex = index;
  const ranges = rangeInfo();
  const rate = ranges[index].rate ?? factor();
  $('#rate').textContent = t.exchangeRate + ': 1 ' + symbol(selected.from) + ' = ' + printNumber(rate, 9) + ' ' + symbol(selected.to);
  $('.range').textContent = t.range + ': ' + (index + 1);
  for (const id of ['give','receive']) {
    const [min, max] = displayLimits(id, ranges[index]);
    const lower = action(t.min + ': ' + (min < 0.001 ? printNumber(min) : formatLimit(min)), 'limit', 'min');
    const upper = action(t.max + ': ' + formatLimit(max), 'limit', 'max');
    $('#' + id + '-limits').replaceChildren(lower, upper);
  }
}
function displayLimits(id, range) {
  // The initial screen shows overall bounds, not the current tile's edges.
  if (isSample()) return id === 'give' ? [150, 264570.724] : [137.827, 260000];
  const scale = id === 'give' ? 1 : factor();
  return [range.min * scale, range.max * scale];
}
function calculate(id) {
  const src = $('#' + id);
  const target = id === 'give' ? $('#receive') : $('#give');
  const value = parseAmount(src.value);
  const rate = rangeInfo()[rangeIndex()].rate ?? factor();
  const result = id === 'give' ? value * rate : value / rate;
  target.value = src.value && Number.isFinite(value) ? printNumber(result, 6) : '';
  const available = !!src.value && Number.isFinite(value) && value > 0;
  $('#preview .primary').disabled = !available;
  if (rangeIndex() !== Number($('.range').dataset.rangeIndex)) updateLimits();
}
function setAmount(amount) {
  activeAmount = 'give';
  $('#give').value = printNumber(amount);
  calculate('give');
}
function renderPreview() {
  for (const side of ['from', 'to']) {
    $('#' + side).replaceChildren(...describe(selected[side]));
    $('#' + side + '-list').replaceChildren();
  }
  updateLimits();
  calculate(activeAmount);
}
function summary() {
  return $('#give').value + ' ' + symbol(selected.from) + ' → ' + $('#receive').value + ' ' + symbol(selected.to);
}
function selectPair(index) {
  const item = featured[index];
  selected.from = item.from;
  selected.to = item.to;
  setAmount(symbol(selected.from) === 'BTC' ? 0.02 : 508);
  renderPreview();
  $('#preview').focus({ preventScroll: true });
  $('#preview').scrollIntoView({ block: 'nearest' });
}
function bindAmounts() {
  const pattern = /^\d{0,8}(?:[.,]\d{0,8})?$/;
  for (const input of $$('.amount')) {
    let lastValid = '';
    input.addEventListener('focus', () => { lastValid = input.value; });
    input.addEventListener('beforeinput', event => {
      if (!event.data || !event.inputType.startsWith('insert')) return;
      const next = input.value.slice(0, input.selectionStart) + event.data + input.value.slice(input.selectionEnd);
      if (!pattern.test(next)) {
        event.preventDefault();
        notify(t.onlyNumber);
      }
    });
    input.addEventListener('paste', event => {
      const pasted = event.clipboardData.getData('text').trim();
      const next = input.value.slice(0, input.selectionStart) + pasted + input.value.slice(input.selectionEnd);
      event.preventDefault();
      if (!pattern.test(next)) return notify(t.onlyNumber);
      input.setRangeText(pasted, input.selectionStart, input.selectionEnd, 'end');
      input.dispatchEvent(new Event('input'));
    });
    input.addEventListener('drop', event => event.preventDefault());
    input.addEventListener('input', () => {
      if (!pattern.test(input.value)) {
        input.value = lastValid;
        notify(t.onlyNumber);
        return;
      }
      lastValid = input.value;
      activeAmount = input.id;
      calculate(input.id);
    });
    input.addEventListener('blur', () => {
      if (activeAmount !== input.id) return;
      input.value = input.value.replace(/[.,]$/, '').replace(/^([.,])/, '0$1');
      calculate(input.id);
    });
  }
  setAmount(508);
}

// The two lists have their own ordering. Filtering happens only while a list is open.
const categoryOrder = {
  from: 'all stable crypto transfers ARS KZT UZS TRY GEL wise eps accountName bankCard UAH COD EUR USD',
  to: 'all CAD Prex cash stable crypto transfers BRL ARS KZT CNY AZN INR UZS AMD KGS TRY THB GEL GBP PLN wise eps accountName bankCard UAH EUR USD'
};
const stableCodes = new Set('USDT USDC TUSD UAHG USDS'.split(' '));
const cryptoCodes = new Set('SOL BTC LTC DOGE ETH DASH BAT XMR ETC XRP ZEC ZRX BCH ADA XLM DOT TRX UNI BTT LINK XTZ AVAX YFI MANA TON NEAR CAKE NOT ARB OP TRUMP SUI XAUT BNB FIL AAVE SHIB BTCB PEPE POL'.split(' '));
function inGroup(id, group) {
  const name = catalogue[id][0];
  switch (group) {
    case 'all': return true;
    case 'stable': return stableCodes.has(symbol(id));
    case 'crypto': return cryptoCodes.has(symbol(id));
    case 'transfers': return /^(WU|Swift|Ria|MoneyGram|Sepa|Zelle)$/i.test(name);
    case 'eps': return /PayPal|Skrill|Revolut|Wise|Payoneer|Advcash|Neteller|PaySera|Alipay|WeChat|Idram|Prex|Paytm|PIX|BLIK/.test(name);
    case 'wise': return name === 'Wise';
    case 'Prex': return name === 'Prex';
    case 'bankCard': return /@bankCard|Visa|@humo|UZCARD|@union/.test(name);
    case 'accountName': return /@account|@company/.test(name);
    case 'cash': return name === '@cash';
    case 'COD': return name.includes('Code');
    default: return group === symbol(id);
  }
}
function renderList(side) {
  const list = $('#' + side + '-list');
  const search = element('div', undefined, 'searchbar');
  const input = element('input');
  input.type = 'search';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 36;
  input.placeholder = t.search;
  input.setAttribute('aria-label', t.search);
  const close = action('', 'cancelList', '');
  close.className = 'close-list';
  close.setAttribute('aria-label', t.close);
  const mobile = smallScreen.matches;
  const selectedLabel = currencyName(selected[side]);
  input.value = selectedLabel;
  input.setAttribute('aria-controls', list.id);
  if (mobile) {
    search.append(element('b', t.demo), close, input);
  } else {
    input.className = 'selector-search';
    input.setAttribute('role','combobox');
    input.setAttribute('aria-expanded','true');
    input.setAttribute('aria-autocomplete','list');
    list.after(input);
  }
  const filters = element('div', undefined, 'filters');
  const buttons = [];
  let group = 'all';
  for (const key of categoryOrder[side].split(' ')) {
    if (!choices[side].some(id => inGroup(id, key))) continue;
    filters.append(action(t[key] || key, 'filter', key, key === group));
  }
  for (const id of choices[side]) {
    const option = action(currencyName(id), side, id, id === selected[side]);
    option.prepend(currencyIcon(id));
    buttons.push(option);
  }
  const empty = element('p', t.empty, 'empty');
  empty.hidden = true;
  empty.setAttribute('role','status');
  list.replaceChildren(...(mobile ? [search] : []), filters, ...buttons, empty);
  let searching = mobile;
  function refresh() {
    const query = searching ? input.value.trim().toLocaleLowerCase(language) : '';
    const matches = [];
    let count = 0;
    for (const btn of buttons) {
      const id = Number(btn.dataset[side]);
      const match = !query || btn.textContent.toLocaleLowerCase(language).includes(query);
      if (match) matches.push(id);
      btn.hidden = !match || !inGroup(id, group);
      if (!btn.hidden) count++;
    }
    for (const chip of filters.children) {
      const key = chip.dataset.filter;
      chip.hidden = key !== 'all' && key !== group && !!query && !matches.some(id => inGroup(id, key));
    }
    empty.hidden = count > 0;
    list.scrollTop = 0;
    if (!mobile) {
      placeList($('#' + side));
      list.style.setProperty('--filters', filters.offsetHeight + 'px');
    }
  }
  input.addEventListener('focus', () => input.select());
  input.addEventListener('pointerup', () => {
    if (input.value === selectedLabel) input.select();
  });
  input.addEventListener('input', () => {
    input.value = input.value.replace(/[^\p{L}\p{M}\d .()/-]/gu, '').replace(/\d{5,}/g, '');
    searching = true;
    refresh();
  });
  filters.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    group = button.dataset.filter;
    if (input.value === selectedLabel) {
      searching = false;
      if (mobile) input.value = '';
    }
    for (const item of filters.children) item.setAttribute('aria-pressed', item === button);
    refresh();
  });
  refresh();
}
function selectOption(button) {
  const data = button.dataset;
  if ('from' in data || 'to' in data) {
    const side = 'from' in data ? 'from' : 'to';
    selected[side] = Number(data[side]);
    renderPreview();
  } else if ('range' in data) {
    setAmount(rangeInfo()[Number(data.range)].min);
  } else if ('limit' in data) {
    const side = button.parentElement.id === 'receive-limits' ? 'receive' : 'give';
    const limits = displayLimits(side, rangeInfo()[rangeIndex()]);
    activeAmount = side;
    const field = $('#' + side);
    field.value = printNumber(limits[data.limit === 'min' ? 0 : 1]);
    calculate(side);
    field.focus({ preventScroll: true });
  }
}
