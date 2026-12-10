# طريق المعرفة

لعبة جري تعليمية (Android عبر Capacitor). واجهة اللعبة كاملة في www/index.html (نفس نسخة HTML المعتمدة).

- البناء: GitHub Actions → `.github/workflows/build-android.yml` (APK + AAB).
- الذكاء الاصطناعي: `cloudflare-worker/worker.js` (العنوان داخل index.html: DEFAULT_AI_ENDPOINT).
- الأيقونات: `resources/` ، وأيقونة المتجر `icon.png`.
