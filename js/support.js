'use strict';

// Only local, prewritten questions and replies. No input, storage, or transport.
const supportChat = (() => {
  const panel = document.querySelector('#support-chat');
  const log = document.querySelector('#thread');
  const choices = document.querySelector('#replies');
  const initial = ['hello', 'question', 'helpMe'];
  const topics = ['help1', 'chatNews', 'chatRules', 'help2', 'help3'];
  const labels = { help1: 'calculator', chatNews: 'news', chatRules: 'rules', help2: 'privacy', help3: 'exchange' };
  const answers = {
    hello: 'welcome', question: 'askTopic', helpMe: 'askTopic',
    help1: 'termsText', chatNews: 'findNews', chatRules: 'findRules',
    help2: 'privacyText', help3: 'exchangeText'
  };
  const links = { chatNews: 'allNews', chatRules: 'rules', help2: 'privacy' };
  let messages = [];
  let pending = null;
  let previous;
  let unmountTimer;

  function setOpen(open) {
    document.body.classList.toggle('chat-open', open);
    document.querySelectorAll('[data-chat]').forEach(node => node.setAttribute('aria-expanded', open));
  }
  function bubble(message) {
    const row = element('div', undefined, 'chat-line ' + (message.mine ? 'mine' : 'theirs'));
    if (!message.mine) {
      const photo = element('img');
      photo.src = 'assets/images/consultant.svg';
      photo.alt = '';
      photo.width = photo.height = 32;
      row.append(photo);
    }
    const box = element('div', undefined, 'message');
    if (!message.mine) box.append(element('b', t.agent));
    box.append(element('p', t[message.key]));
    if (message.link) box.append(action(t[message.link], 'info', message.link));
    const time = element('time', message.date.toLocaleTimeString(language, {
      hour: '2-digit', minute: '2-digit', hour12: false
    }));
    time.dateTime = message.date.toISOString();
    box.append(time);
    row.append(box);
    return row;
  }
  function refresh() {
    if (panel.hidden) return;
    log.replaceChildren(...messages.map(bubble));
    choices.replaceChildren();
    if (pending) {
      log.append(element('span', t.typing, 'typing'));
    } else {
      const options = messages.length === 1 ? initial : topics;
      choices.replaceChildren(...options.map(key => {
        const button = action(t[labels[key] || key], 'reply', key);
        button.title = t[key];
        return button;
      }));
    }
    log.scrollTop = log.scrollHeight;
  }
  function begin() {
    clearTimeout(pending);
    pending = null;
    messages = [{ key: 'greeting', date: new Date() }];
    refresh();
  }
  function open(source) {
    if (isOpen()) return close();
    previous = source;
    clearTimeout(unmountTimer);
    panel.classList.remove('leaving');
    panel.hidden = false;
    setOpen(true);
    if (!messages.length) begin();
    else refresh();
    panel.querySelector('[data-close-chat]').focus({ preventScroll: true });
  }
  function close(restore = true) {
    if (!isOpen()) return;
    setOpen(false);
    panel.classList.add('leaving');
    const finish = () => {
      panel.hidden = true;
      panel.classList.remove('leaving');
    };
    if (reducedMotion.matches) finish();
    else unmountTimer = setTimeout(finish, 170);
    if (restore) {
      const destination = previous?.isConnected && previous.getClientRects().length ? previous : $('.chat');
      destination.focus({ preventScroll: true });
    }
  }
  function isOpen() {
    return !panel.hidden && !panel.classList.contains('leaving');
  }
  function reply(key) {
    if (pending || !Object.hasOwn(answers, key)) return;
    messages.push({ mine: true, key, date: new Date() });
    log.focus({ preventScroll: true });
    pending = setTimeout(() => {
      pending = null;
      messages.push({ key: answers[key], date: new Date(), link: links[key] });
      messages = messages.slice(-25);
      refresh();
    }, reducedMotion.matches ? 10 : 550);
    refresh();
  }
  return { open, close, isOpen, refresh, reply, begin };
})();
