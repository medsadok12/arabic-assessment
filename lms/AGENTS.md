# Speech provider

قاعدة محمّد الدائمة من 1 يناير 2027 لجميع صفحات عارم بكل اللغات. استخدم 0–9 حصريًا، وامنع الأرقام الهندية والشرقية والفارسية في واجهة الموقع والدروس والتقييم والألعاب ولوحات الإدارة والمطبوعات. شغّل `npm run check:digits` من مجلّد التطبيق قبل نشره. تحقّق مع المراقب من النصوص المتغيّرة والتواريخ وتبديل اللغة والصور والمطبوعات مع حفظ بيانات المستخدمين كما هي.

Mohamed's explicit instruction, 2026-12-08: use ElevenLabs for generated speech;
do not use HeyGen to generate audio. This applies to current training work and
future additions. Keep existing teacher-approved recordings and independent
audio toggles. Prepare and verify stable recordings before publishing; do not
add runtime speech synthesis or silently substitute another provider.
