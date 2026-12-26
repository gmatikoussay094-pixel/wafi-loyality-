# WAFI Loyalty — Google Sign-In (غير مدمج بعد)

هذا المستودع لا يحتوي بعد على كود WAFI Wallet الأصلي.

## الدمج
حمّل `google-auth/wafi-google-auth.js` قبل كود التطبيق، ثم بعد `createClient`:

    WafiGoogleAuth.init(supabase, { after: زر_الدخول });

## الإعدادات
- Google Cloud (Web application)
  - Authorized JavaScript origin: `https://wafi-wallet.vercel.app`
  - Authorized redirect URI: `https://zcboislgiahvgohgvkvm.supabase.co/auth/v1/callback`
- Supabase → Providers → Google: Client ID و Client Secret (لا يوضع السر في GitHub)
- Supabase → URL Configuration → Redirect URLs: `https://wafi-wallet.vercel.app`

## الاختبار (محاكاة فقط)
    node tests/google-auth.test.js google-auth/wafi-google-auth.js
