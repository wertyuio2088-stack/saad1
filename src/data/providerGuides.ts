/**
 * شرح بالعراقي: شلون تجيب المفتاح المجاني لكل مزود.
 * المواقع تغيّر واجهاتها أحياناً — إذا اختلفت الأزرار شوية، ابحث عن أقرب كلمة (API Keys / Get API key).
 */

export interface ProviderGuide {
  steps: string[];
  note?: string;
}

export const PROVIDER_GUIDES: Record<string, ProviderGuide> = {
  'gemini-openai-free': {
    steps: [
      'افتح aistudio.google.com/apikey وسجّل دخول بحساب Gmail مالتك.',
      'دوس «Create API key» واختار أي مشروع (أو خله ينشئ واحد جديد).',
      'انسخ المفتاح (يبدأ بـ AIza) والصقه هنا بالحقل.',
    ],
    note: 'الطبقة المجانية لها حد يومي وحد بالدقيقة — إذا خلص الحد البرنامج يكمل تلقائياً على مزود ثاني.',
  },
  'sambanova-free': {
    steps: [
      'افتح cloud.sambanova.ai وسوّي حساب جديد (إيميل أو Google).',
      'من القائمة اختار «APIs» وبعدها «Create API Key».',
      'انسخ المفتاح والصقه هنا.',
    ],
  },
  'nvidia-nim-free': {
    steps: [
      'افتح build.nvidia.com وسجّل دخول (ممكن يطلب تأكيد رقم الموبايل).',
      'اختار أي موديل (مثلاً llama-3.3-70b-instruct) ودوس «Get API Key».',
      'انسخ المفتاح (يبدأ بـ nvapi-) والصقه هنا.',
    ],
    note: 'يعطيك رصيد مجاني محدود — مو غير محدود.',
  },
  'github-models-free': {
    steps: [
      'سجّل دخول على github.com ثم روح Settings ← Developer settings ← Personal access tokens.',
      'سوّي Fine-grained token جديد وفعّل صلاحية «Models» (قراءة).',
      'انسخ التوكن (يبدأ بـ github_pat_) والصقه هنا.',
    ],
    note: 'مجاني بحدود يومية قليلة نسبياً — مناسب كاحتياط.',
  },
  'cloudflare-ai-free': {
    steps: [
      'افتح dash.cloudflare.com وسوّي حساب مجاني.',
      'من القائمة Workers AI، انسخ «Account ID» والصقه بحقل Account ID أدناه.',
      'اضغط «Use REST API» ثم «Create a Workers AI API Token» وانسخ التوكن والصقه بحقل المفتاح.',
    ],
    note: 'لازم تدخل الاثنين: Account ID والتوكن.',
  },
  'zhipu-glm-free': {
    steps: [
      'افتح open.bigmodel.cn وسوّي حساب (ممكن الموقع صيني، استعمل ترجمة المتصفح).',
      'من «API Keys» دوس إنشاء مفتاح جديد.',
      'انسخ المفتاح والصقه هنا.',
    ],
    note: 'ممكن التسجيل يطلب رقم هاتف. إذا صعب عليك تجاهل هذا المزود — عندك غيره كثير.',
  },
  'siliconflow-free': {
    steps: [
      'افتح cloud.siliconflow.com وسوّي حساب.',
      'من «API Keys» اعمل مفتاح جديد.',
      'انسخه والصقه هنا. اختار موديل مجاني (عليه علامة Free) إذا تحب تغيّر الموديل.',
    ],
  },
  'cohere-free': {
    steps: [
      'افتح dashboard.cohere.com وسجّل حساب.',
      'من «API Keys» انسخ «Trial key» (مجاني).',
      'الصقه هنا.',
    ],
    note: 'المفتاح التجريبي للتجربة والاستعمال الخفيف وليس للتجارة الكثيفة.',
  },
  'llm7-free': {
    steps: ['ما يحتاج أي مفتاح — يشتغل مباشرة كاحتياط أخير.', 'إذا تريد حدود أعلى، خذ توكن مجاني من token.llm7.io والصقه هنا.'],
    note: 'بوابة عامة مجانية؛ الاستقرار مو مضمون فنستعملها آخر خيار بالـ Auto Cascade.',
  },
};

export const FALLBACK_GUIDE: ProviderGuide = {
  steps: ['افتح رابط التسجيل أعلاه.', 'سوّي حساب وابحث عن «API Keys».', 'انسخ المفتاح والصقه هنا واضغط «حفظ» ثم «اختبار».'],
};
