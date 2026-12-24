/* Виджет «чат + заявки в Telegram» для сайтов, которые уже есть. Установка и настройки — README.md рядом.
 *
 *   <script async src="https://…/widget.js" data-site="acme-roofing" data-name="ACME Roofing"></script>
 *
 * Посетитель отвечает на 3 коротких вопроса → POST <сервер>/lead/<site> (solcopy/leads.py) → Telegram.
 * Без ИИ, cookies и сторонних библиотек. Настройки читаются из data-* или из адреса скрипта (?site=…&name=…):
 * второй способ нужен для конструкторов сайтов, которые вырезают data-*.
 */
(function () {
  'use strict';
  // Адрес сервера заявок (https://<ip-через-дефисы>.sslip.io) вписать при публикации. Хранится здесь, а не у клиентов:
  // если сервер переедет, меняем одну строку, а не сайты всех клиентов.
  var SERVER = '';

  var script = document.currentScript || document.querySelector('script[data-site],script[src*="widget.js?"]');
  if (!script || window.__hbWidget) return;

  var query = new URLSearchParams((script.src.split('?')[1] || '').split('#')[0]);
  function opt(name, def) {
    var v = script.getAttribute('data-' + name);
    if (v === null) v = query.get(name);
    return v === null ? def : v.trim();
  }

  var site = (opt('site', '') || '').toLowerCase();
  var demo = opt('demo', null) !== null; // демо: ничего не отправляет и честно об этом пишет
  var server = opt('server', SERVER).replace(/\/+$/, '');
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(site) || (!server && !demo)) {
    console.error('[hb-widget] ' + (server || demo ? 'data-site is missing or invalid' : 'server address is not set') + ', widget is off');
    return;
  }
  window.__hbWidget = true;

  // Не-ASCII буквы записаны как \uXXXX: иначе на сайтах со старой кодировкой страницы вместо них будут кракозябры
  var T = {
    en: {
      open: 'Send a request', close: 'Close', title: 'Send us a request', auto: 'Automated assistant',
      hello: 'Hi! What do you need help with?', contact: 'What phone number or email can we reach you at?',
      name: 'And your name?', skip: 'Skip', check: 'Please check your request:', send: 'Send request', again: 'Start over',
      need: 'Request', reach: 'Contact', who: 'Name', next: 'Next', typeHere: 'Type here\u2026', phContact: 'Phone or email', phName: 'Your name',
      badContact: 'That does not look like a phone number or email. Please check it.',
      sending: 'Sending\u2026', done: 'Thank you! Your request has been sent. We will get back to you.',
      demoDone: 'This is a demo, so nothing was sent. On a live site this request goes straight to the owner\u2019s Telegram.',
      fail: 'The request was not sent. Please try again', many: 'Too many requests from this connection. Please try later',
      orCall: ' or call us: ', note: 'We use these details only to answer your request.', privacy: 'Privacy policy'
    },
    it: {
      open: 'Invia una richiesta', close: 'Chiudi', title: 'Invia una richiesta', auto: 'Assistente automatico',
      hello: 'Buongiorno! Di cosa ha bisogno?', contact: 'A quale numero di telefono o email possiamo risponderle?',
      name: 'E il suo nome?', skip: 'Salta', check: 'Controlli la sua richiesta:', send: 'Invia richiesta', again: 'Ricomincia',
      need: 'Richiesta', reach: 'Contatto', who: 'Nome', next: 'Avanti', typeHere: 'Scriva qui\u2026', phContact: 'Telefono o email', phName: 'Il suo nome',
      badContact: 'Non sembra un numero di telefono o un\u2019email. Pu\u00f2 controllare?',
      sending: 'Invio in corso\u2026', done: 'Grazie! La richiesta \u00e8 stata inviata. Le risponderemo al pi\u00f9 presto.',
      demoDone: 'Questa \u00e8 una demo: non \u00e8 stato inviato nulla. Sul sito vero la richiesta arriva subito su Telegram al titolare.',
      fail: 'La richiesta non \u00e8 stata inviata. Riprovi', many: 'Troppe richieste da questa connessione. Riprovi pi\u00f9 tardi',
      orCall: ' oppure ci chiami: ', note: 'Usiamo questi dati solo per rispondere alla sua richiesta.', privacy: 'Informativa privacy'
    }
  };
  var lang = opt('lang', document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  var t = T[lang] || T.en;
  if (!T[lang]) lang = 'en';

  var company = opt('name', '');
  var phone = opt('phone', '');
  var topics = opt('topics', '').split('|').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6);
  var side = opt('side', 'right') === 'left' ? 'left' : 'right';
  var bottom = Math.max(0, parseInt(opt('bottom', '20'), 10) || 0);
  var color = /^#[0-9a-f]{6}$/i.test(opt('color', '')) ? opt('color', '') : '#1d4ed8';
  var privacy = /^(https?:\/\/|\/)/i.test(opt('privacy', '')) ? opt('privacy', '') : '';

  // Белый или тёмный текст на цвете клиента: берём тот, что контрастнее (WCAG)
  var lum = [1, 3, 5].map(function (i) {
    var c = parseInt(color.substr(i, 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  var L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
  var ink = 1.05 / (L + 0.05) >= (L + 0.05) / 0.0605 ? '#ffffff' : '#111827';

  var css = ':host{all:initial}*{box-sizing:border-box}' +
    '.w{position:fixed;z-index:2147483000;' + side + ':20px;bottom:calc(' + bottom + 'px + env(safe-area-inset-bottom,0px));' +
    'font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111827}' +
    'button,input,textarea{font:inherit;color:inherit}button{cursor:pointer}[hidden]{display:none!important}' +
    ':focus-visible{outline:3px solid ' + color + ';outline-offset:2px}' +
    '.fab,.main{background:' + color + ';color:' + ink + ';border:0}' +
    '.fab{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 20px;border-radius:26px;font-weight:600;box-shadow:0 6px 20px rgba(17,24,39,.25)}' +
    '.panel{width:360px;max-width:calc(100vw - 24px);height:500px;max-height:calc(100vh - ' + (bottom + 20) + 'px);max-height:calc(100dvh - ' + (bottom + 20) + 'px);' +
    'display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 16px 48px rgba(17,24,39,.3)}' +
    '.head{display:flex;align-items:center;gap:12px;padding:12px 8px 12px 16px;background:' + color + ';color:' + ink + '}' +
    '.head div{flex:1;min-width:0}.head b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head span{font-size:13px}' +
    '.x{width:44px;height:44px;border:0;border-radius:10px;background:none;font-size:26px;line-height:1;color:inherit}' +
    '.x:focus-visible{outline-color:' + ink + ';outline-offset:-4px}' +
    '.log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px}' +
    '.m{max-width:85%;padding:10px 14px;border-radius:14px;background:#f1f5f9;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.me{align-self:flex-end;background:' + color + ';color:' + ink + '}.err{background:#fef2f2;color:#991b1b}.m a{color:inherit;font-weight:600}' +
    '.foot{padding:12px 16px 16px;border-top:1px solid #e2e8f0}.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}' +
    '.chip{min-height:40px;padding:6px 14px;border:1px solid #94a3b8;border-radius:20px;background:#fff}.chip:hover{background:#f1f5f9}' +
    'form{display:flex;gap:8px;align-items:flex-end}.in{flex:1;min-width:0;min-height:44px;padding:9px 12px;border:1px solid #64748b;border-radius:10px;background:#fff;resize:none}' +
    '.main{min-height:44px;padding:0 16px;border-radius:10px;font-weight:600}.main:disabled{opacity:.6;cursor:default}.wide{width:100%}' +
    '.link{min-height:40px;border:0;background:none;text-decoration:underline;color:#475569}.note{margin:10px 0 0;font-size:13px;color:#475569}.note a{color:inherit}' +
    '.hp{position:absolute;left:-9999px}' +
    '@media(max-width:480px){.w{left:12px;right:12px}.fab{margin-' + (side === 'left' ? 'right' : 'left') + ':auto}.panel{width:100%;max-width:none}}' +
    '@media print{.w{display:none}}';

  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k in n && k !== 'role') n[k] = props[k]; else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { n.append(c); }); // строки вставляются как текст, не как HTML
    return n;
  }

  var log, foot, panel, fab, trap, lead, started = false;

  function say(text, cls) {
    var m = el('div', { className: 'm ' + (cls || '') }, [].concat(text));
    log.append(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }

  function setFoot(kids, focus) {
    foot.replaceChildren.apply(foot, kids);
    log.scrollTop = log.scrollHeight;
    if (focus && !panel.hidden) focus.focus();
  }

  // Один шаг разговора: вопрос, быстрые ответы и поле ввода
  function ask(o) {
    say(o.q);
    var multi = o.multi;
    var input = el(multi ? 'textarea' : 'input', { className: 'in', placeholder: o.ph, 'aria-label': o.q, maxLength: o.max, autocomplete: o.auto || 'off' });
    if (multi) input.rows = 2;
    var bad = null;
    function answer(v, shown) {
      v = v.trim();
      if (!v && !o.optional) { input.focus(); return; }
      if (v && o.check && !o.check(v)) {
        if (!bad) bad = say(o.bad, 'err');
        input.focus();
        return;
      }
      if (bad) bad.remove();
      say(shown || v || t.skip, 'me');
      o.then(v);
    }
    var form = el('form', { noValidate: true }, [input, el('button', { className: 'main', type: 'submit' }, [t.next])]);
    form.addEventListener('submit', function (e) { e.preventDefault(); answer(input.value); });
    if (multi) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); answer(input.value); }
    });
    var chips = (o.chips || []).map(function (c) {
      var b = el('button', { className: 'chip', type: 'button' }, [c]);
      b.addEventListener('click', function () { answer(o.optional ? '' : c, c); });
      return b;
    });
    setFoot((chips.length ? [el('div', { className: 'chips' }, chips)] : []).concat(form), input);
  }

  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function isPhone(v) { return /^[\d\s()+.\-\/x]+$/i.test(v) && v.replace(/\D/g, '').length >= 7 && v.length <= 40; }

  function start() {
    lead = {};
    log.replaceChildren();
    ask({
      q: t.hello, ph: t.typeHere, max: 1500, multi: true, chips: topics,
      then: function (v) {
        lead.message = v;
        ask({
          q: t.contact, ph: t.phContact, max: 120, bad: t.badContact,
          check: function (v) { return isEmail(v) || isPhone(v); },
          then: function (v) {
            lead[isEmail(v) ? 'email' : 'phone'] = v;
            ask({ q: t.name, ph: t.phName, max: 120, auto: 'name', optional: true, chips: [t.skip], then: function (v) { if (v) lead.name = v; review(); } });
          }
        });
      }
    });
  }

  function review() {
    say(t.check + '\n\n' + t.need + ': ' + lead.message + '\n' + t.reach + ': ' + (lead.phone || lead.email) + (lead.name ? '\n' + t.who + ': ' + lead.name : ''));
    var send = el('button', { className: 'main wide', type: 'button' }, [t.send]);
    var again = el('button', { className: 'link wide', type: 'button' }, [t.again]);
    var note = el('p', { className: 'note' }, [t.note + ' ']);
    if (privacy) note.append(el('a', { href: privacy, target: '_blank', rel: 'noopener' }, [t.privacy]));
    var err = null;
    again.addEventListener('click', start);
    send.addEventListener('click', function () {
      if (err) { err.remove(); err = null; }
      send.disabled = again.disabled = true;
      send.textContent = t.sending;
      post().then(function () {
        say(demo ? t.demoDone : t.done);
        var b = el('button', { className: 'link wide', type: 'button' }, [t.again]);
        b.addEventListener('click', start);
        setFoot([b], b);
      }, function (e) {
        var parts = [e.status === 429 ? t.many : t.fail];
        if (phone) parts.push(t.orCall, el('a', { href: 'tel:' + phone.replace(/[^\d+]/g, '') }, [phone])); else parts.push('.');
        err = say(parts, 'err');
        send.disabled = again.disabled = false;
        send.textContent = t.send;
        send.focus();
      });
    });
    setFoot([send, again, note], send);
  }

  function post() {
    if (demo) return Promise.resolve();
    var body = Object.assign({ page: location.origin + location.pathname }, lead); // без ?параметров: там бывают личные данные
    if (trap.value) body.hp = trap.value;
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(server + '/lead/' + site, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal,
      credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (r) {
      if (!r.ok) throw Object.assign(new Error('lead ' + r.status), { status: r.status });
    }).finally(function () { clearTimeout(timer); });
  }

  function toggle(open) {
    panel.hidden = !open;
    fab.hidden = open;
    if (!open) { fab.focus(); return; }
    if (!started) { started = true; start(); return; }
    var f = foot.querySelector('.in,.main,button');
    if (f) f.focus();
  }

  function mount() {
    var host = el('div', { id: 'hb-widget', lang: lang });
    var root = host.attachShadow({ mode: 'open' }); // стили сайта и виджета не мешают друг другу
    fab = el('button', { className: 'fab', type: 'button', 'aria-haspopup': 'dialog' }, [opt('button', '') || t.open]);
    var x = el('button', { className: 'x', type: 'button', 'aria-label': t.close }, ['\u00d7']);
    log = el('div', { className: 'log', role: 'log', 'aria-live': 'polite' });
    foot = el('div', { className: 'foot' });
    trap = el('input', { className: 'hp', name: 'website', tabIndex: -1, autocomplete: 'off', 'aria-hidden': 'true' });
    panel = el('div', { className: 'panel', role: 'dialog', 'aria-label': t.title, hidden: true }, [
      el('div', { className: 'head' }, [el('div', {}, [el('b', {}, [company || t.title]), el('span', {}, [t.auto])]), x]), log, foot, trap]);
    fab.addEventListener('click', function () { toggle(true); });
    x.addEventListener('click', function () { toggle(false); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
    root.append(el('style', {}, [css]), el('div', { className: 'w' }, [panel, fab]));
    document.body.append(host);
  }

  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
