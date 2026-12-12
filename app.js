/* Textile Home Office
   Dipendenze: textile.js (libreria di conversione) e sintassi.js (contenuto della scheda Sintassi). */
(function () {
  'use strict';

  /* ---------- Utilità ---------- */

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const STORAGE_KEY = 'textile-dingus';

  // localStorage può essere bloccato (navigazione privata, file locali in alcuni browser)
  const store = {
    get() { try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; } },
    set(value) { try { localStorage.setItem(STORAGE_KEY, value); return true; } catch (e) { return false; } }
  };

  const DEFAULT_TEXT = [
    'h1. Benvenuto in Textile Home Office',
    '',
    "Scrivi qui a sinistra: l'anteprima a destra si aggiorna mentre digiti.",
    '',
    'h2. Come iniziare',
    '',
    '* Apri la scheda *Sintassi* per vedere tutti i comandi, con esempi pronti da inserire',
    '* Il testo viene salvato in automatico nel browser',
    '* Con *Stampa* e *Scarica .html* esporti il risultato',
    '',
    'Un po\' di _enfasi_, un elenco e una tabella:',
    '',
    '|_. Voce |_. Valore |',
    '| Prima | 1 |',
    '| Seconda | 2 |'
  ].join('\n');

  // Stile del testo convertito: usato nell'anteprima, negli esempi della guida, in stampa ed export
  const RENDERED_CSS = [
    '.rendered{color:#000;font-size:14px;line-height:1.4;overflow-wrap:anywhere}',
    '.rendered h1{line-height:1.1;font-size:2em}',
    '.rendered h2{line-height:1.1;font-size:1.6em}',
    '.rendered h3{line-height:1.14;font-size:1.36em}',
    '.rendered h4{line-height:1.2;font-size:1.14em}',
    '.rendered h5,.rendered h6{line-height:1.24;font-size:1em}',
    '.rendered code{background:#f4f4f4}',
    '.rendered pre{overflow:auto;background:#f4f4f4;padding:6px}',
    '.rendered pre>code{display:block}',
    '.rendered table{border-collapse:collapse}',
    '.rendered table th,.rendered table td{padding:4px 8px;border:1px solid #000}',
    '.rendered ul{margin-left:0;padding-left:2em}',
    '.rendered acronym{text-decoration:none;border-bottom:1px dotted #888;cursor:help}',
    '.rendered blockquote{margin-left:.6em;padding-left:1em;border-left:.4em solid #ddd}',
    '.rendered .caps{font-variant:small-caps;text-transform:lowercase;letter-spacing:.1em}',
    '.rendered img{max-width:100%;height:auto}',
    '.rendered .footnote{font-size:.9em}'
  ].join('\n');

  const PLACEHOLDER_IMG = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="120" height="60" fill="#ddd"/>' +
    '<text x="60" y="35" font-size="12" text-anchor="middle" fill="#555" font-family="sans-serif">immagine</text></svg>'
  );

  const style = document.createElement('style');
  style.id = 'rendered-css';
  style.textContent = RENDERED_CSS;
  document.head.appendChild(style);

  const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* Ripulisce l'HTML prodotto da Textile prima di mostrarlo (Textile accetta HTML libero):
     toglie script, frame, moduli, gestori on* e indirizzi javascript:. Restituisce un frammento DOM. */
  const BLOCKED_TAGS = 'script,iframe,frame,frameset,object,embed,link,meta,base,form,style';

  function sanitize(html, opt) {
    opt = opt || {};
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const root = tpl.content;
    $$(BLOCKED_TAGS, root).forEach(n => n.remove());
    $$('*', root).forEach(el => {
      Array.from(el.attributes).forEach(at => {
        const name = at.name.toLowerCase();
        const value = at.value.replace(/[\u0000- ]/g, '').toLowerCase();
        if (name.indexOf('on') === 0) {
          el.removeAttribute(at.name);
        } else if (/^(href|src|xlink:href|action|formaction)$/.test(name) && /^(javascript|vbscript|data:text\/html)/.test(value)) {
          el.removeAttribute(at.name);
        } else if (opt.stripIds && name === 'id') {
          el.removeAttribute(at.name);
        }
      });
      if (el.tagName === 'A' && /^https?:/i.test(el.getAttribute('href') || '')) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
      if (opt.placeholderImages && el.tagName === 'IMG') {
        el.setAttribute('src', PLACEHOLDER_IMG);
      }
    });
    return root;
  }

  /* ---------- Elementi ---------- */

  const input = $('#tx_input');
  const preview = $('#text_preview');
  const htmlOutput = $('#html_output');
  const saveState = $('#save_state');
  const toastEl = $('#toast');

  let toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* ---------- Conversione e salvataggio automatico ---------- */

  const DEBOUNCE_MS = 120;
  let lastText = null;
  let renderTimer;

  function timeLabel() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function save() {
    const ok = store.set(input.value);
    saveState.textContent = ok ? 'Salvato alle ' + timeLabel() : 'Salvataggio non disponibile';
  }

  function render(force) {
    const text = input.value;
    if (!force && text === lastText) { return; }
    lastText = text;

    let html;
    if (typeof textile === 'undefined') {
      html = '<p><strong>Libreria textile.js non trovata.</strong> Il file <code>textile.js</code> deve stare ' +
        'nella stessa cartella di questa pagina, con questo nome esatto.</p>';
      preview.replaceChildren(sanitize(html));
      htmlOutput.value = 'Libreria textile.js non trovata: copia textile.js nella stessa cartella della pagina.';
      saveState.textContent = '';
      return;
    }
    try {
      html = textile.convert(text);
    } catch (err) {
      html = '<p>Errore nella conversione: ' + escapeHtml(err && err.message) + '</p>';
    }
    preview.replaceChildren(sanitize(html));
    htmlOutput.value = html;
    save();
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, DEBOUNCE_MS);
  }

  // Posizione del cursore scelta dall'utente (per inserire gli esempi dove sta scrivendo)
  let lastSel = null;
  function rememberSelection() { lastSel = { start: input.selectionStart, end: input.selectionEnd }; }

  input.addEventListener('input', () => { rememberSelection(); scheduleRender(); });
  ['keyup', 'mouseup', 'select'].forEach(evt => input.addEventListener(evt, rememberSelection));

  // Salva subito se la pagina viene chiusa o nascosta prima che scatti il rinvio
  function flush() { clearTimeout(renderTimer); render(); }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); } });

  $('#btn_clear').addEventListener('click', () => {
    if (input.value.trim() && !window.confirm("Svuotare l'editor? Il testo salvato verrà eliminato.")) { return; }
    input.value = '';
    lastSel = null;
    render(true);
    input.focus();
  });

  /* ---------- Schede ---------- */

  const tabLinks = $$('.tab a[href^="#"]');

  function showPane(id) {
    tabLinks.forEach(a => {
      const on = a.hash === '#' + id;
      a.parentNode.classList.toggle('current', on);
      a.setAttribute('aria-selected', on ? 'true' : 'false');
      $(a.hash).classList.toggle('active', on);
    });
  }

  tabLinks.forEach(a => {
    a.setAttribute('role', 'tab');
    a.addEventListener('click', e => {
      e.preventDefault();
      showPane(a.hash.slice(1));
    });
  });

  /* ---------- Stampa ed esportazione ---------- */

  function documentTitle() {
    const h = $('h1, h2, h3', preview);
    return (h && h.textContent.trim()) || 'Documento';
  }

  function slug(text) {
    return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'documento';
  }

  function buildDocument(bodyHtml, title) {
    return '<!DOCTYPE html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(title) + '</title>\n<style>\n' + RENDERED_CSS + '\n' +
      'body{font-family:Georgia,"Times New Roman",serif;max-width:50rem;margin:2rem auto;padding:0 1rem}\n' +
      '.rendered{font-size:12pt}\n' +
      '@media print{body{margin:0;max-width:none}}\n' +
      '</style>\n</head>\n<body>\n<div class="rendered">\n' + bodyHtml + '\n</div>\n</body>\n</html>\n';
  }

  function download(filename, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function isEmpty() {
    if (!input.value.trim()) { toast("Niente da esportare: l'editor è vuoto"); return true; }
    return false;
  }

  $('#btn_download_html').addEventListener('click', () => {
    if (isEmpty()) { return; }
    render();
    const title = documentTitle();
    download(slug(title) + '.html', buildDocument(preview.innerHTML, title), 'text/html');
  });

  $('#btn_download_textile').addEventListener('click', () => {
    if (isEmpty()) { return; }
    download(slug(documentTitle()) + '.textile', input.value, 'text/plain');
  });

  $('#btn_print').addEventListener('click', () => {
    if (isEmpty()) { return; }
    render();
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = win.document;
    doc.open();
    doc.write(buildDocument(preview.innerHTML, documentTitle()));
    doc.close();

    const cleanup = () => { if (frame.parentNode) { frame.remove(); } };
    const images = Array.from(doc.images).map(img => img.complete ? null : new Promise(res => { img.onload = img.onerror = res; }));
    Promise.all(images).then(() => {
      win.addEventListener('afterprint', cleanup);
      win.focus();
      win.print();
      setTimeout(cleanup, 60000); // rete di sicurezza se afterprint non scatta
    });
  });

  /* ---------- Scheda Sintassi ---------- */

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      ok ? resolve() : reject(new Error('copia non riuscita'));
    });
  }

  function insertIntoEditor(text) {
    const value = input.value;
    const start = lastSel ? Math.min(lastSel.start, value.length) : value.length;
    const end = lastSel ? Math.min(lastSel.end, value.length) : value.length;
    const before = value.slice(0, start);
    const after = value.slice(end);

    // separa l'esempio dal testo circostante con una riga vuota
    const gapBefore = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const gapAfter = !after ? '' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
    const chunk = gapBefore + text + gapAfter;

    input.focus();
    input.setSelectionRange(start, end);
    // execCommand mantiene la cronologia annulla/ripeti dell'editor; setRangeText è il ripiego
    let done = false;
    try { done = document.execCommand('insertText', false, chunk); } catch (e) { done = false; }
    if (!done) {
      input.setRangeText(chunk, start, end, 'end');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const caret = start + chunk.length - gapAfter.length;
    input.setSelectionRange(caret, caret);
    rememberSelection();
    render(true);
    toast("Esempio inserito nell'editor");
  }

  const normalize = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function buildGuide() {
    const guide = $('#syntax_guide');
    const data = window.SINTASSI;
    if (typeof textile === 'undefined') {
      guide.textContent = 'La guida richiede textile.js, che non è stato caricato.';
      return;
    }
    if (!Array.isArray(data)) {
      guide.textContent = 'Contenuto della guida non disponibile (sintassi.js non caricato).';
      return;
    }

    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) { node.className = className; }
      if (text != null) { node.textContent = text; }
      return node;
    };

    // Intestazione fissa: ricerca e indice
    const head = el('div', 'sx-head');
    const search = el('input', 'sx-search');
    search.type = 'search';
    search.placeholder = 'Cerca nella guida (es. tabella, grassetto, link)';
    search.setAttribute('aria-label', 'Cerca nella guida alla sintassi');
    const count = el('div', 'sx-count');
    count.setAttribute('aria-live', 'polite');
    const index = el('nav', 'sx-index');
    index.setAttribute('aria-label', 'Indice della guida');
    head.append(search, index, count);

    const body = el('div', 'sx-body');
    const empty = el('p', 'sx-empty', 'Nessun risultato. Prova con un\'altra parola.');
    empty.hidden = true;

    const sections = data.map(sec => {
      const wrap = el('section', 'sx-sec');
      wrap.id = 'sx-' + sec.id;
      wrap.append(el('h2', null, sec.titolo), el('p', 'sx-intro', sec.intro));

      const items = sec.esempi.map(ex => {
        const box = el('div', 'sx-ex');

        const bar = el('div', 'sx-bar');
        const btnInsert = el('button', 'sx-btn sx-insert', 'Inserisci');
        btnInsert.type = 'button';
        btnInsert.title = "Inserisce l'esempio nell'editor, nel punto del cursore";
        btnInsert.addEventListener('click', () => insertIntoEditor(ex.codice));
        const btnCopy = el('button', 'sx-btn', 'Copia');
        btnCopy.type = 'button';
        btnCopy.addEventListener('click', () => {
          copyText(ex.codice).then(() => toast('Esempio copiato'), () => toast('Copia non riuscita'));
        });
        bar.append(el('span', 'sx-nota', ex.nota), el('span', 'sx-actions'));
        bar.lastChild.append(btnInsert, btnCopy);

        const grid = el('div', 'sx-grid');
        const codeCell = el('div');
        const pre = el('pre', 'sx-code');
        pre.append(el('code', null, ex.codice));
        codeCell.append(el('div', 'sx-cap', 'Codice'), pre);

        const outCell = el('div');
        const out = el('div', 'sx-out rendered');
        try {
          out.replaceChildren(sanitize(textile.convert(ex.codice), { stripIds: true, placeholderImages: true }));
        } catch (err) {
          out.textContent = 'Anteprima non disponibile';
        }
        outCell.append(el('div', 'sx-cap', 'Risultato'), out);

        grid.append(codeCell, outCell);
        box.append(bar, grid);
        wrap.append(box);
        return { node: box, text: normalize(sec.titolo + ' ' + sec.intro + ' ' + ex.nota + ' ' + ex.codice) };
      });

      body.append(wrap);

      const chip = el('a', 'sx-chip', sec.titolo);
      chip.href = '#sx-' + sec.id;
      chip.addEventListener('click', e => {
        e.preventDefault();
        search.value = '';
        applyFilter();
        wrap.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      index.append(chip);

      return { node: wrap, chip: chip, items: items, headText: normalize(sec.titolo + ' ' + sec.intro) };
    });
    body.append(empty);

    // I link dentro gli esempi sono solo dimostrativi: non devono far uscire dalla pagina
    body.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('.sx-out a')) { e.preventDefault(); }
    });

    function applyFilter() {
      const words = normalize(search.value).split(/\s+/).filter(Boolean);
      let shown = 0;
      sections.forEach(sec => {
        let any = false;
        sec.items.forEach(item => {
          const match = words.every(w => item.text.indexOf(w) !== -1);
          item.node.hidden = !match;
          if (match) { any = true; shown++; }
        });
        sec.node.hidden = !any;
        sec.chip.hidden = !any;
      });
      empty.hidden = shown !== 0;
      count.textContent = words.length ? (shown === 1 ? '1 esempio trovato' : shown + ' esempi trovati') : '';
    }
    search.addEventListener('input', applyFilter);

    guide.append(head, body);
  }

  /* ---------- Avvio ---------- */

  buildGuide();

  const saved = store.get();
  input.value = saved !== null ? saved : DEFAULT_TEXT;
  render(true);
  input.focus();
})();
