# تطوير مدار BIM

## المصدر الوحيد للواجهة الرئيسية

- عدّل فقط `client/app.js` و `client/index.html` (النسخة العربية).
- الملفات `client/app-en.js` و `client/app-he.js` و `client/en.html` و `client/he.html` **تُولَّد تلقائياً**، فلا تعدّلها يدوياً.
- الترجمات في `i18n/en.json` و `i18n/he.json`: كل عبارة عربية في المصدر يقابلها نص إنجليزي وعبري.
- إذا أضفت عبارة عربية جديدة، أضف ترجمتها في الملفين، ثم ابنِ النسخ.
- الأدوات الأخرى (`production.js` وغيرها) تستخدم `t('عربي','English','עברית')` داخل الملف نفسه، ولا تحتاج بناء.

## الأوامر

```
npm install        # مرة واحدة، لأدوات الاختبار
npm run lang       # بناء النسختين الإنجليزية والعبرية من app.js
npm run dist       # بناء dist/server/index.js (ملفات الواجهة + الخادم) للنشر
npm run build      # الاثنان معاً
npm run check      # تشغيل كل الاختبارات الآلية
npm run dev        # خادم معاينة محلي على المنفذ 5173
```

قبل كل نشر: `npm run build` ثم `npm run check`.
الاختبار `check-lang.mjs` يفشل إذا عدّلت `app.js` ولم تبنِ النسخ.

## الحدود

- حدود حجم المشروع في `client/limits.js` (30000 عنصر، 10000 تفصيلة)، وفي `worker/index.js` للخادم.

## واجهة الإضافات

`window.madar`: `model()`، `setModel(json)`، `parts()`، `catalog()`، `download(ext, data)`، `onChange(fn)`، `addTool(label, render)`.
الإضافة وحدة ES تصدّر دالة افتراضية تستقبل الواجهة.

- الوصلات الإضافية الاثنتا عشرة (ومنها التربيط والمدادات وصفائح الجملون) وفحص قص الوصلات connectionRatios في client/connMore.js، وتُعرض في مكتبة الوصلات من الجدول extraKinds. اختبارها: scripts/check-connmore.mjs
