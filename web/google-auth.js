/* WAFI Wallet — Continue with Google (Supabase Auth). No secrets here.
 * 1) Load this file BEFORE the code that calls createClient().
 * 2) After creating the client:
 *      WafiGoogleAuth.init(supabase, { after: <login submit button> });
 */
(function (global) {
  'use strict';
  // Read OAuth errors immediately, before supabase-js touches the URL.
  var initialUrl = global.location.href;

  function readOAuthError(href) {
    var url = new URL(href);
    var sources = [url.searchParams, new URLSearchParams(url.hash.slice(1))];
    for (var i = 0; i < sources.length; i++) {
      var error = sources[i].get('error');
      if (!error) continue;
      var code = sources[i].get('error_code') || '';
      if (error === 'access_denied' && !code) return 'تم إلغاء تسجيل الدخول عبر Google.';
      if (code === 'signup_disabled') return 'إنشاء الحسابات الجديدة غير مفعّل حالياً.';
      return 'تعذّر تسجيل الدخول عبر Google. حاول مرة أخرى.';
    }
    return null;
  }

  function init(client, options) {
    var doc = global.document;
    var anchor = options && options.after;
    if (!anchor || doc.getElementById('wafi-google-btn')) return;

    var button = doc.createElement('button');
    button.id = 'wafi-google-btn';
    button.type = 'button';
    button.textContent = 'Continue with Google';
    button.setAttribute('dir', 'ltr');
    button.style.cssText = 'display:block;width:100%;min-height:48px;margin-top:12px;' +
      'border:1px solid #dadce0;border-radius:12px;background:#fff;color:#1f1f1f;' +
      'font:600 16px system-ui,sans-serif;cursor:pointer';

    var message = doc.createElement('p');
    message.setAttribute('role', 'alert');
    message.setAttribute('dir', 'rtl');
    message.style.cssText = 'margin:8px 0 0;color:#ffb4a9;text-align:center';

    anchor.insertAdjacentElement('afterend', button);
    button.insertAdjacentElement('afterend', message);

    var initialError = readOAuthError(initialUrl);
    if (initialError) {
      message.textContent = initialError;
      global.history.replaceState({}, doc.title, global.location.pathname);
    }

    function reset() { button.disabled = false; }
    function fail() {
      reset();
      message.textContent = 'تعذّر الاتصال بـ Google. تحقّق من الإنترنت وحاول مجدداً.';
    }

    button.addEventListener('click', async function () {
      button.disabled = true;
      message.textContent = '';
      try {
        var result = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: (options && options.redirectTo) || global.location.origin }
        });
        if (result.error) fail();
      } catch (e) {
        fail();
      }
    });
    // Returning with the browser's Back button must not leave the button disabled.
    global.addEventListener('pageshow', reset);
  }

  global.WafiGoogleAuth = { init: init, readOAuthError: readOAuthError };
})(window);
