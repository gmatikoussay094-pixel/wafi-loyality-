(function () {
  'use strict';
  // Publishable key: safe in the browser, data is protected by RLS.
  var URL_ = 'https://xbpbmwbhohispfcwwdcp.supabase.co';
  var KEY = 'sb_publishable_9rSpaZwk2EM_gM9V4m6UdQ_dgkP_NlV';
  var page = document.body.dataset.page;
  var app = document.getElementById('app');
  var msg = document.getElementById('msg');
  if (!window.supabase) { app.textContent = 'تعذّر التحميل. تحقّق من الإنترنت ثم أعد فتح الصفحة.'; return; }
  var db = window.supabase.createClient(URL_, KEY);
  var here = location.origin + location.pathname;
  var userId = null, recovering = false, stopScan = function () {};

  var ERRORS = {
    'Invalid login credentials': 'البريد أو كلمة السر غير صحيحة.',
    'Email not confirmed': 'أكّد بريدك الإلكتروني أولاً (راجع صندوق الرسائل).',
    card_not_found: 'البطاقة غير موجودة أو لا تخص محلك.',
    card_full: 'البطاقة كاملة، سلّم المكافأة أولاً.',
    too_soon: 'أضيف ختم منذ لحظات. انتظر 30 ثانية.',
    not_enough_stamps: 'الأختام غير كافية للمكافأة.',
    shop_not_available: 'هذا المحل غير متاح.'
  };
  function say(t) { msg.textContent = t || ''; }
  function fail(e) { say(ERRORS[e.message] || 'حدث خطأ: ' + e.message); }
  async function ok(query) { var r = await query; if (r.error) throw r.error; return r.data; }

  function el(tag, props) {
    var n = Object.assign(document.createElement(tag), props || {});
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function box(title) {
    var n = el('section', { className: 'card' }, el('h2', { textContent: title }));
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function input(type, placeholder) { return el('input', { type: type, placeholder: placeholder }); }
  function btn(text, action, className) {
    var b = el('button', { type: 'button', textContent: text, className: className || '' });
    b.onclick = async function () {
      b.disabled = true; say('');
      try { await action(); } catch (e) { fail(e); }
      b.disabled = false;
    };
    return b;
  }

  function loginView() {
    var name = input('text', 'الاسم (للحساب الجديد)');
    var email = input('email', 'البريد الإلكتروني');
    var pass = input('password', 'كلمة السر (8 أحرف على الأقل)');
    var login = btn('دخول', async function () {
      await ok(db.auth.signInWithPassword({ email: email.value.trim(), password: pass.value }));
    });
    var signup = btn('إنشاء حساب', async function () {
      if (pass.value.length < 8) return say('كلمة السر قصيرة.');
      var data = await ok(db.auth.signUp({ email: email.value.trim(), password: pass.value,
        options: { emailRedirectTo: here, data: { full_name: name.value.trim() } } }));
      if (!data.session) say('إن كان البريد جديداً فستصلك رسالة تأكيد. افتحها ثم ادخل.');
    }, 'alt');
    var forgot = btn('نسيت كلمة السر', async function () {
      if (!email.value) return say('اكتب بريدك أولاً.');
      await ok(db.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: here }));
      say('راجع بريدك لتغيير كلمة السر.');
    }, 'alt');
    var section = box('تسجيل الدخول', email, pass, login, name, signup, forgot);
    app.replaceChildren(section);
    // Google refuses sign-in inside Android WebView.
    if (/; wv\)/.test(navigator.userAgent)) {
      section.append(el('p', { textContent: 'للدخول بحساب Google افتح الموقع في Chrome.' }));
      return;
    }
    window.WafiGoogleAuth.init(db, { after: login, redirectTo: here });
    fetch(URL_ + '/auth/v1/settings', { headers: { apikey: KEY } })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        var g = document.getElementById('wafi-google-btn');
        if (g && s.external && !s.external.google) {
          g.disabled = true; g.textContent = 'Google: غير مفعّل بعد';
        }
      }).catch(function () {});
  }

  function recoveryView() {
    var pass = input('password', 'كلمة السر الجديدة (8 أحرف على الأقل)');
    app.replaceChildren(box('كلمة سر جديدة', pass, btn('حفظ', async function () {
      if (pass.value.length < 8) return say('كلمة السر قصيرة.');
      await ok(db.auth.updateUser({ password: pass.value }));
      recovering = false; await render(); say('تم تغيير كلمة السر.');
    })));
  }

  async function wallet() {
    var cards = await ok(db.from('cards').select('*, shops(name,reward,stamps_required)')
      .eq('customer_id', userId).order('created_at'));
    var shops = await ok(db.from('shops').select('id,name,reward').eq('approved', true).order('name'));
    var out = [];
    cards.forEach(function (c) {
      var s = c.shops || { name: 'محل', reward: '', stamps_required: c.stamps };
      var qr = el('div', { className: 'qr' });
      var full = Math.min(c.stamps, s.stamps_required);
      out.push(box(s.name,
        el('div', { className: 'stamps', textContent: '●'.repeat(full) + '○'.repeat(s.stamps_required - full) }),
        el('p', { textContent: 'المكافأة: ' + s.reward + ' (استلمت ' + c.rewards + ')' }),
        qr, el('code', { textContent: c.code })));
      new window.QRCode(qr, { text: c.code, width: 180, height: 180 });
    });
    if (!cards.length) out.push(box('بطاقاتي', el('p', { textContent: 'لا توجد بطاقات بعد.' })));
    var joined = cards.map(function (c) { return c.shop_id; });
    shops.filter(function (s) { return joined.indexOf(s.id) < 0; }).forEach(function (s) {
      out.push(box(s.name, el('p', { textContent: s.reward }), btn('أضف بطاقة', async function () {
        await ok(db.rpc('join_shop', { p_shop: s.id })); await render();
      })));
    });
    out.push(btn('تحديث', render, 'alt'));
    return out;
  }

  async function scan(video, onCode) {
    stopScan();
    var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), live = true;
    stopScan = function () { live = false; stream.getTracks().forEach(function (t) { t.stop(); }); video.hidden = true; };
    video.hidden = false; video.srcObject = stream; await video.play();
    (function tick() {
      if (!live) return;
      if (video.videoWidth) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        var hit = window.jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (hit) { stopScan(); onCode(hit.data); return; }
      }
      setTimeout(tick, 200);
    })();
  }

  async function merchant() {
    var shops = await ok(db.from('shops').select('*').eq('owner_id', userId).order('created_at'));
    var out = [];
    if (!shops.length) {
      var n = input('text', 'اسم المحل'), r = input('text', 'المكافأة (مثلاً: قهوة مجانية)');
      var k = input('number', 'عدد الأختام (2 إلى 30)'); k.value = 10;
      return [box('سجّل محلك', n, r, k, btn('تسجيل', async function () {
        await ok(db.from('shops').insert({ name: n.value.trim(), reward: r.value.trim(), stamps_required: Number(k.value) }));
        await render();
      }))];
    }
    shops.forEach(function (s) {
      out.push(box(s.name, el('p', { textContent: s.approved ? 'المحل مفعّل ✅' : 'في انتظار موافقة المسؤول.' })));
    });
    var code = input('text', 'رمز البطاقة');
    var video = el('video', { hidden: true, muted: true, playsInline: true });
    async function act(kind) {
      var res = await ok(db.rpc('card_action', { p_code: code.value, p_kind: kind }));
      say((res.customer || 'الحريف') + ': ' + res.stamps + ' / ' + res.required);
    }
    out.push(box('ختم بطاقة حريف', code,
      btn('مسح QR بالكاميرا', function () { return scan(video, function (v) { code.value = v; }); }, 'alt'),
      video,
      btn('إضافة ختم', function () { return act('stamp'); }),
      btn('تسليم المكافأة', function () { return act('redeem'); }, 'alt')));
    return out;
  }

  async function control() {
    if (!(await ok(db.rpc('is_admin')))) return [box('غير مصرّح', el('p', { textContent: 'هذا الحساب ليس حساب مسؤول.' }))];
    var shops = await ok(db.from('shops').select('*').order('created_at', { ascending: false }));
    async function count(table) {
      var r = await db.from(table).select('*', { count: 'exact', head: true });
      if (r.error) throw r.error; return r.count;
    }
    var out = [box('الإحصائيات', el('p', { textContent: 'الحسابات: ' + await count('profiles') +
      ' • المحلات: ' + shops.length + ' • البطاقات: ' + await count('cards') }))];
    shops.forEach(function (s) {
      out.push(box(s.name, el('p', { textContent: s.reward + ' — ' + (s.approved ? 'مفعّل' : 'غير مفعّل') }),
        btn(s.approved ? 'إيقاف' : 'موافقة', async function () {
          await ok(db.rpc('set_shop_approved', { p_shop: s.id, p_approved: !s.approved })); await render();
        })));
    });
    return out;
  }

  async function render() {
    stopScan();
    if (recovering) return recoveryView();
    if (!userId) return loginView();
    var forUser = userId;
    try {
      var views = { wallet: wallet, merchant: merchant, control: control };
      var out = await views[page]();
      if (forUser !== userId) return; // signed out or switched while loading
      app.replaceChildren.apply(app, out.concat(btn('تسجيل الخروج', async function () {
        await ok(db.auth.signOut());
      }, 'alt')));
    } catch (e) { fail(e); }
  }

  var started = false;
  db.auth.onAuthStateChange(function (event, session) {
    var id = session ? session.user.id : null;
    if (event === 'PASSWORD_RECOVERY') recovering = true;
    else if (started && id === userId) return;
    started = true; userId = id;
    setTimeout(render, 0); // no Supabase calls inside this callback
  });
})();
