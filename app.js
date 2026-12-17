(() => {
  const $ = id => document.getElementById(id);
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('aylm.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('aylm.' + k, JSON.stringify(v)); } catch {} }
  };
  const bot = AYLM.create(KB, { load: () => ls.get('mem', null), save: v => ls.set('mem', v) });
  let chat = ls.get('chat', []), cfg = ls.get('cfg', {}), busy = false;
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  function bubble(m) {
    const d = document.createElement('div');
    d.className = 'msg ' + (m.me ? 'me' : 'ai rim');
    d.innerHTML = '<div class="txt">' + md(m.text) + '</div>' + (m.steps ? '<details><summary>استدلال · <span class="tag">' + esc(m.src) + '</span></summary><ol>' + m.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></details>' : '');
    $('log').appendChild(d); $('log').scrollTop = 1e9; return d;
  }
  function render() {
    $('log').innerHTML = chat.length ? '' : '<div class="hero"><b>سلام، چی حل کنیم؟</b>ریاضی، منطق، درس و هرچه یادم بدهی</div>';
    chat.forEach(bubble);
  }
  function mode() { $('mode').textContent = cfg.url && cfg.model ? 'موتور داخلی + ' + cfg.model : 'موتور داخلی · آفلاین'; }
  async function remote() {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
    try {
      const h = { 'Content-Type': 'application/json' };
      if (cfg.key) h.Authorization = 'Bearer ' + cfg.key;
      const r = await fetch(cfg.url.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', headers: h, signal: c.signal,
        body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: 'تو Alireza Yazdi LM هستی. فارسی، دقیق، ساختارمند و صادق جواب بده.' },
          ...chat.slice(-12).map(m => ({ role: m.me ? 'user' : 'assistant', content: m.text }))] }) });
      if (!r.ok) throw Error('خطای ' + r.status);
      const text = (await r.json()).choices?.[0]?.message?.content;
      if (!text) throw Error('پاسخ خالی');
      return { text, src: cfg.model, steps: ['موتور داخلی جواب نداشت', 'ارسال به مدل بزرگ'] };
    } finally { clearTimeout(t); }
  }
  async function send(q) {
    q = q.trim(); if (!q || busy) return;
    busy = true; $('send').disabled = true;
    if (!chat.length) $('log').innerHTML = '';
    const u = { me: 1, text: q }; chat.push(u); bubble(u);
    let r = bot.answer(q);
    if (r.unknown && cfg.url && cfg.model) {
      const w = bubble({ text: 'دارم فکر می‌کنم…' });
      try { r = await remote(); } catch (e) { r = { text: 'به مدل بزرگ وصل نشدم (' + e.message + '). آدرس، کلید یا اینترنت را چک کن.', src: 'خطا', steps: ['درخواست ناموفق'] }; }
      w.remove();
    }
    const a = { text: r.text, steps: r.steps, src: r.src };
    chat.push(a); chat = chat.slice(-200); ls.set('chat', chat); bubble(a);
    busy = false; $('send').disabled = false;
  }
  const grow = () => { const t = $('inp'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  $('form').onsubmit = e => { e.preventDefault(); if (busy) return; const v = $('inp').value; $('inp').value = ''; grow(); send(v); };
  $('inp').oninput = grow;
  $('inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('form').requestSubmit(); } };
  [['🧮 حساب', '(12+8)*3'], ['🧠 منطق', 'علی از رضا بزرگتر است. رضا از حسن بزرگتر است. آیا علی از حسن بزرگتر است؟'], ['📅 تاریخ', 'امروز چندمه'], ['🌫 فازی', 'منطق فازی چیست'], ['📚 مطالعه', 'چطور درس بخوانم'], ['✨ قابلیت‌ها', 'قابلیت ها']]
    .forEach(([l, q]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.onclick = () => send(q); $('chips').appendChild(b); });
  $('new').onclick = () => { if (busy || (chat.length && !confirm('گفتگو پاک شود؟'))) return; chat = []; ls.set('chat', chat); render(); };
  const count = () => $('count').textContent = bot.memory.taught.length + ' مورد';
  $('gear').onclick = () => { ['url', 'key', 'model'].forEach(k => $(k).value = cfg[k] || ''); count(); $('dlg').showModal(); };
  $('close').onclick = () => $('dlg').close();
  $('ok').onclick = () => {
    const u = $('url').value.trim();
    if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return alert('آدرس باید با https:// شروع شود');
    cfg = { url: u, key: $('key').value.trim(), model: $('model').value.trim() }; ls.set('cfg', cfg); mode(); $('dlg').close();
  };
  $('exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(bot.memory, null, 2)], { type: 'application/json' })); a.download = 'alireza-yazdi-lm-memory.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('imp').onchange = async e => { try { bot.importMemory(JSON.parse(await e.target.files[0].text())); count(); } catch { alert('این فایل پشتیبان معتبر نیست'); } e.target.value = ''; };
  $('wipe').onclick = () => { if (confirm('همه چیزهایی که یادش داده‌ای پاک شود؟')) { bot.clear(); count(); } };
  render(); mode();
})();
