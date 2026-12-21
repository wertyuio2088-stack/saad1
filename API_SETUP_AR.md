# دليل إعداد مفاتيح الذكاء الاصطناعي

تُحفظ جميع المفاتيح على **الخادم فقط** (لا تظهر في كود الواجهة Frontend ولا في المتصفح).

## المزودون بدون مفتاح (مجانيون بحدود شبكة)
- **Pollinations**: يفرض حالياً حداً مجانياً (رد واحد كل 45 ثانية لكل شبكة)، كما أن بعض الموديلات المؤقتة قد ترجع `HTTP 400` من خادم Pollinations نفسه.
- **LLM7**: الموديلات النشطة محدثة (`gpt-oss:20b`, `gpt-oss:120b`, `gemma4:31b`, `mistral-Nemo-Instruct-2407`, `kimi-k2.7-code`)، وتفرض بوابة LLM7 حصة ساعية لكل عنوان IP بدون مفتاح.

## أفضل خيارات سريعة ومستقرة (طبقات مجانية بمفتاح)
1. **Google Gemini (AI Studio)**: https://aistudio.google.com/apikey
2. **Groq Cloud**: https://console.groq.com/keys
3. **OpenRouter**: https://openrouter.ai/keys
4. **SambaNova / Cloudflare / HuggingFace**: متوفرة في تبويب «المزودون بدون مفتاح».

يمكنك إضافة المفاتيح من داخل التطبيق أو داخل ملف `.env` (انظر `.env.example`).
