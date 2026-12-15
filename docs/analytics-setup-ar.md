# دليل إعداد التحليلات والإعلانات ومحركات البحث — اكزورا

> الجمهور: مالك الموقع الذي سيضبط الحسابات بنفسه. كل الخطوات تستخدم القيم الفعلية في المشروع.
> واجهات Google تتغير أحياناً في الأسماء والأماكن؛ إن اختلف شيء قليلاً، فالمفهوم نفسه غالباً موجود بجانبه.

## 0. ما هو مُركّب في الموقع فعلاً

| البند | القيمة / المكان |
|---|---|
| معرّف حاوية GTM | `GTM-TX7NM96K` (في `deploy.yml` كـ `NEXT_PUBLIC_GTM_ID`) |
| الدومين الرسمي | `https://xoraevents.com` |
| خريطة الموقع | `https://xoraevents.com/sitemap.xml` |
| تغذية المنتجات (Merchant) | `https://xoraevents.com/feeds/merchant.xml?locale=ar` و `…&locale=en` |
| كتالوج JSON | `https://xoraevents.com/catalog.json?locale=ar` |
| قائمة أحداث التحليلات | `https://xoraevents.com/catalog.json?locale=ar` ← المفتاح `analytics_events` |
| رمز التحقق من Google | متغير GitHub: `GOOGLE_SITE_VERIFICATION` |

الأحداث التي يرسلها الموقع إلى `dataLayer` (الاسم = اسم الحدث في GA4):

`page_data` · `view_item_list` · `select_item` · `view_item` · `add_to_wishlist` · `begin_checkout` · `add_payment_info` · `purchase` · `checkout_error` · `generate_lead` · `form_start` · `contact` · `sign_up` · `login` · `search` · `share` · `file_download` · `ui_click`

---

## 1. Google Search Console — تحقق الدومين (ضروري أولاً)

1. ادخل إلى <https://search.google.com/search-console> واختر **إضافة ملكية** → **بادئة عنوان URL** → `https://xoraevents.com`.
2. اختر طريقة التحقق **علامة HTML** (HTML tag). ستظهر لك جملة `content="…"` داخل `<meta name="google-site-verification" …>`.
3. انسخ **قيمة** `content` فقط (بدون الكلمات الأخرى).
4. في GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**
   - الاسم: `GOOGLE_SITE_VERIFICATION`
   - القيمة: رمز التحقق.
5. شغّل النشر (push إلى `main` أو **Run workflow**) ثم ارجع إلى Search Console واضغط **تحقق**.
6. بعد التحقق: **Sitemaps** ← أضف `sitemap.xml` ← إرسال.

**اختبار:** افتح `https://xoraevents.com/ar` ← عرض المصدر (View Source) ← ابحث عن `google-site-verification`. يجب أن يظهر داخل `<head>`.

---

## 2. Google Tag Manager (GTM) — الحاوية `GTM-TX7NM96K`

الموقع يضع GTM نفسه، ومعه **Consent Mode v2** (الموافقة الافتراضية قبل الحاوية). لا تحتاج تركيب أي كود آخر، فقط إعداد الوسوم داخل الحاوية.

### 2.1 إنشاء المتغيرات (Variables)

من القائمة اليسرى: **Variables → User-defined variables → New**.

| اسم المتغير | النوع | الإعداد |
|---|---|---|
| `DLV - ecommerce` | Data Layer Variable | Data Layer Variable Name: `ecommerce` · Version 2 |
| `DLV - booking_type` | Data Layer Variable | `booking_type` |
| `DLV - user_data` | Data Layer Variable | `user_data` (تحتوي SHA-256 للبريد والهاتف) |
| `DLV - element_id` | Data Layer Variable | `element_id` |
| `DLV - section` | Data Layer Variable | `section` |
| `DLV - form_id` | Data Layer Variable | `form_id` |
| `DLV - lead_type` | Data Layer Variable | `lead_type` |
| `DLV - contact_method` | Data Layer Variable | `contact_method` |
| `DLV - page_type` | Data Layer Variable | `page_type` |
| `DLV - content_group` | Data Layer Variable | `content_group` |
| `GA4 - Measurement ID` | Google Tag Settings / Constant | `G-XXXXXXX` (من GA4، الخطوة 3) |

### 2.2 إنشاء المشغّلات (Triggers)

**Triggers → New**:

| الاسم | النوع | الشرط |
|---|---|---|
| `CE - purchase` | Custom Event | Event name: `purchase` |
| `CE - generate_lead` | Custom Event | Event name: `generate_lead` |
| `CE - begin_checkout` | Custom Event | Event name: `begin_checkout` |
| `CE - ecommerce events` | Custom Event | Event name **matches RegEx**: `^(view_item|view_item_list|select_item|add_to_wishlist|add_payment_info)$` |
| `CE - contact` | Custom Event | Event name: `contact` |
| `CE - sign_up` | Custom Event | Event name: `sign_up` |
| `CE - login` | Custom Event | Event name: `login` |
| `CE - search` | Custom Event | Event name: `search` |
| `CE - share` | Custom Event | Event name: `share` |
| `CE - file_download` | Custom Event | Event name: `file_download` |
| `CE - form_start` | Custom Event | Event name: `form_start` |
| `CE - checkout_error` | Custom Event | Event name: `checkout_error` |
| `CE - ui_click` | Custom Event | Event name: `ui_click` |
| `CE - page_data` | Custom Event | Event name: `page_data` |

> `page_data` يُرسل مع كل تنقّل، لذلك يكفي وسم **GA4 Event** واحد عليه لإرسال الصفحات كلها (أو استخدم وسم **Configuration** — الخطوة 2.3).

### 2.3 وسم الإعداد الرئيسي (GA4 Configuration)

**Tags → New → Google Analytics: GA4 Configuration**
- Measurement ID: `{{GA4 - Measurement ID}}`
- **Send page view:** فعّله (الافتراضي). الموقع يُرسل كل تنقّل داخلي بحدث `page_data` مع نوع الصفحة ومجموعتها، فلا تحتاج مشغّلات تاريخ (History) إضافية.
- Trigger: **Initialization - All Pages**.
- إذا ظهرت صفحات مكررة في GA4 Realtime، عطّل **Send page view** واعتمد على `page_data` وحده.

### 2.4 وسوم أحداث GA4

لكل حدث، أنشئ **Tag → Google Analytics: GA4 Event**:
- Configuration Tag: الوسم من الخطوة 2.3.
- Event Name: اسم الحدث نفسه (مثلاً `purchase`).
- Trigger: المشغّل المقابل من 2.2.
- **Event Parameters** — عند الحاجة فقط. مثال للـ `purchase`:

| Name | Value |
|---|---|
| `transaction_id` | `{{DLV - ecommerce}}` ← لا تحتاج، فالوسم يقرأ `ecommerce` تلقائياً |

> ملاحظة مهمة: أحداث التجارة (`purchase`، `view_item`، `begin_checkout`…) تحمل كائن `ecommerce` كاملاً. لذا فعّل في الوسم **Send Ecommerce data** واختر **Data Layer (Version 2)**. لا تكتب المعاملات يدوياً.

للأحداث غير التجارية (`ui_click`، `contact`، `search`…) يكفي الوسم بدون معاملات إضافية؛ GA4 يلتقط معاملات الـ `dataLayer` تلقائياً إذا فعّلت **Send all data layer variables** في الوسم.

### 2.5 وسم أزرار ومنطقة الصفحة (اختياري لكن مفيد)

كل زر أو رابط في الموقع له اسم ثابت بالإنجليزية في `data-track`، مثل:

| الاسم | الزر |
|---|---|
| `header_cta_contact` | زر "تواصل معنا" في الأعلى |
| `header_nav_individual_events` | قائمة "فعاليات الأفراد" |
| `activity_card_book` | زر "احجز" على بطاقة نشاط |
| `footer_contact_phone` | الهاتف في التذييل |
| `hero_cta_contact` | رابط "تواصل معنا" في الصفحة الرئيسية |

الحدث `ui_click` يحمل هذه الأسماء في `element_id`. لعمل تقرير بأكثر النقرات:

1. GA4 ← **Explore** ← **Free-form**.
2. Rows: `element_id` · Values: `Event count` · Filter: `event_name = ui_click`.

الأزرار التي لا تحمل `data-track` تظهر بالبادئة `auto:` — وهي قائمة إصلاح لاحقة.

### 2.6 اختبار GTM قبل النشر

1. في GTM اضغط **Preview** وأدخل `https://xoraevents.com/ar`.
2. أو افتح الموقع بالرابط `https://xoraevents.com/ar/activities?analytics_debug=1` — ستظهر كل الأحداث في **Console** المتصفح بعنوان `[analytics]`.
3. اضغط زر حجز أو نموذج وتأكد أن الحدث يظهر في **Tags Fired**.
4. الحدث `purchase` لا يُرسل مرتين: ستجده مرة واحدة فقط في الـ Preview حتى بعد تحديث الصفحة.

---

## 3. Google Analytics 4 (GA4)

1. <https://analytics.google.com> ← **Admin** ← **Create → Property**. اسم الموقع: `Xora`. الدولة: السعودية. العملة: **SAR**.
2. **Data stream → Web** ← الرابط `https://xoraevents.com` ← ستحصل على **Measurement ID** (يبدأ بـ `G-`). ضعه في متغير `GA4 - Measurement ID` (الخطوة 2.1).
3. **Admin → Data settings → Data collection**: فعّل **Google signals** إن أردت الاستهداف عبر الأجهزة.
4. **Admin → Ecommerce settings**: لا يوجد إعداد يدوي لأن الأحداث `ecommerce` تُرسل بالمعيار.
5. **Admin → Events → Mark as key event** (تسميها "تحويل" في الواجهة الجديدة):
   - `generate_lead` ← طلبات النماذج
   - `purchase` ← الحجوزات المدفوعة
   - `contact` ← واتساب / هاتف / بريد
   - `sign_up` ← إنشاء حساب

   > انتظر ٢٤ ساعة قبل أن تظهر الأحداث في التقارير الكاملة.
6. **Admin → Custom definitions → Create custom dimension** (تتيح تقسيم التقارير حسب الصفحة):

| Dimension name | Scope | Event parameter |
|---|---|---|
| Page type | Event | `page_type` |
| Content group | Event | `content_group` |
| Section | Event | `section` |
| Element ID | Event | `element_id` |
| Booking type | Event | `booking_type` |
| Lead type | Event | `lead_type` |

7. **Admin → Data streams → Enhanced measurement**: أبقه مُفعّلاً (يلتقط scroll وouting links وdownloads تلقائياً).

### تقرير التحقق
**Reports → Realtime**: افتح الموقع في نافذة خاصة واضغط زراً. يجب أن يظهر الحدث خلال ثوانٍ.

---

## 4. Google Ads

### 4.1 ربط الحساب
1. <https://ads.google.com> ← أنشئ حساباً إن لم يكن موجوداً. عملة الحساب **SAR**، الدولة **السعودية**.
2. **Tools → Linked accounts → Google Analytics (GA4)** ← اربط مشروع GA4 الذي أنشأته.
3. **Tools → Conversions → New conversion action → Import → GA4**: اختر `purchase` و`generate_lead` و`sign_up`.

### 4.2 تحويل Ads مباشر من GTM (الأدق)
1. **Tools → Conversions → New → Website** ← الدومين `xoraevents.com`.
2. **Conversion name:** `Booking - purchase`. Value: **Use the value from the tag**. Count: **Every**. Conversion window: 30 يوماً.
3. انسخ **Conversion ID** (`AW-XXXXXXXXX`) و **Conversion label** (`AbCdEfGh`).
4. في GTM:
   - **Tags → New → Google Ads Conversion Tracking**
   - Conversion ID: `AW-XXXXXXXXX` · Conversion Label: `AbCdEfGh`
   - Conversion Value: `{{DLV - ecommerce}}` → استخدم **Value** = `ecommerce.value` (اختر متغيراً من نوع Data Layer اسمه `ecommerce.value`؛ أو `DLV - ecommerce` وحدد المسار `value`)
   - Transaction ID: `ecommerce.transaction_id`
   - **Include user-provided data from your website:** فعّله، وأدخل المتغير `DLV - user_data`. هذا يرسل البريد والهاتف مُشفّرين لتحسين المطابقة (Enhanced Conversions).
   - Trigger: `CE - purchase`.
5. كرر للتحويل الثاني `generate_lead` بتسمية `Lead - form` وقيمة ثابتة إن أردت.

### 4.3 Dynamic remarketing (إعلانات للأنشطة المشاهدة)
أحداث `view_item` و`view_item_list` تحمل `item_id` بالصيغة `activity_123` و`event_4_9` و`equipment_2`. نفس المعرفات موجودة في **Merchant Center** (القسم 6)، فتُربط تلقائياً.

1. Ads ← **Tools → Audience manager → Audience sources → Google Analytics (GA4)**.
2. أنشئ جمهوراً: `view_item` في آخر 30 يوماً ولم يحدث `purchase`.
3. استخدمه في حملات **Performance Max** أو **Display** مع تغذية المنتجات.

### 4.4 حملات مقترحة
- **Search**: كلمات مثل "احجز نشاط الرياض"، "فعاليات شركات الرياض" — الصفحات المقصودة: `/ar/activities` و`/ar/corporate-events` (لأنها تحمل `search` و`generate_lead`).
- **Performance Max**: مرتبط بتغذية Merchant (القسم 6).

---

## 5. Google Merchant Center (تغذية المنتجات)

تغذية الموقع تحوي الأنشطة وباقات الفعاليات والمعدات بتنسيق Google. الأسعار مأخوذة من الكتالوج نفسه، لذلك لا تحتاج رفع ملفات.

1. <https://merchants.google.com> ← أنشئ حساباً. **الدولة المستهدفة:** السعودية. **العملة:** SAR.
2. **Website claim:** الدومين `xoraevents.com` (يمكن استخدام نفس رمز Search Console — القسم 1).
3. **Products → Feeds → + (New feed)**:
   - Country: Saudi Arabia · Language: Arabic · Feed name: `Xora AR`
   - Input method: **Scheduled fetch**
   - File URL: `https://xoraevents.com/feeds/merchant.xml?locale=ar`
   - Fetch frequency: **Daily** (أو Hourly إن أردت)
4. كرر للإنجليزية: `https://xoraevents.com/feeds/merchant.xml?locale=en` · Language: English.
5. اختبر: بعد أول جلب ستظهر الحالة. **Diagnostics** تعرض أي حقل ناقص.

> إن لم تظهر أي منتجات: تأكد أن الأنشطة لها سعر موجب في لوحة الإدارة (السعر 0 يُستبعد عمداً).

**ربط Merchant بـ Ads:** Merchant Center ← **Settings → Linked accounts → Google Ads** ← اختر حساب Ads.

---

## 6. التحقق من كل شيء (قائمة مراجعة)

| الفحص | الأمر / الرابط | النتيجة المتوقعة |
|---|---|---|
| خريطة الموقع | `https://xoraevents.com/sitemap.xml` | قائمة روابط بالعربية والإنجليزية |
| روبوتس | `https://xoraevents.com/robots.txt` | يحتوي `Sitemap:` وروابط feeds |
| JSON | `https://xoraevents.com/catalog.json?locale=ar` | `totals` فيها أرقام الأنشطة والحجوزات |
| التغذية | `https://xoraevents.com/feeds/merchant.xml?locale=ar` | عناصر `<item>` بـ `g:id` و`g:price` |
| البيانات المنظمة | [Rich Results Test](https://search.google.com/test/rich-results) ← الصق رابط نشاط | Product + FAQ بلا أخطاء |
| تحليل الصفحة | Search Console ← URL Inspection | "URL is on Google" بعد الفهرسة |
| التتبع | GA4 Realtime + GTM Preview | الأحداث تظهر |
| الحجز | حجز تجريبي بطريقة دفع اختبارية | `purchase` مرة واحدة فقط |

### أداة التدقيق المحلية
لتشغيل تدقيق كامل للمحتوى والبيانات المنظمة والأزرار والصور:

```bash
cd xoar
node scripts/seo-audit.ts --base https://xoraevents.com --max 300 --concurrency 2
```

التقرير في `reports/seo-audit/report.md`. يمكن استخدام `--fail-on error` كبوابة في CI.

---

## 7. النشر: كيف تصل التغييرات إلى السيرفر

- الكود يُنشر بمسار GitHub Actions `deploy.yml` عند الدفع إلى `main`.
- الخطوات: بناء Next.js ← مزامنة `.next/` و`public/` ← `.htaccess` ← تثبيت الحزم على السيرفر.
- **مجلد `public/`** (مثل `robots.txt` وأيقونات) يُزامَن كاملاً مع `--delete`، لذلك تبقى الملفات على السيرفر مطابقة للمستودع.
- المسارات الديناميكية (`/sitemap.xml`، `/feeds/merchant.xml`، `/catalog.json`، `/llms.txt`) تُخدَم عبر تطبيق Node نفسه بفضل `PassengerBaseURI "/"` في `.htaccess` — لا تحتاج تعديل `.htaccess`.
- مسار السيرفر على cPanel: `/home/cjfyc2evye0k/public_html/xoraevents.com/xoar`.
- لتحديث يدوي على السيرفر (بعد `git pull`): شغّل `npm run build` ثم أعد تشغيل التطبيق من **Setup Node.js App** في cPanel.

---

## 8. أشياء تحتاج قراراً منك

1. **الموافقة على الكوكيز:** الإعداد الحالي يمنح الموافقة افتراضياً خارج أوروبا (بحسب PDPL). إن أردت بانر موافقة صريحاً، أخبرني وأضيفه.
2. **تحويل `/events/1`:** روابط فعاليات بمعرّف `1` تعود 404 — هذا محتوى من لوحة الإدارة، فتحقق من أن كل فعالية منشورة لها slug صحيح.
3. **أخطاء 404 مؤقتة:** إذا تأخر الـ API أكثر من ثوانٍ تُعرض صفحة النشاط 404 بدل 503. Google قد يُزيل صفحة صحيحة من الفهرس بسبب ذلك. الإصلاح الموصى به: إعادة 503 عند فشل الـ API.
