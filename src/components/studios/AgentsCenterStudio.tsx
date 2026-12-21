import React, { useEffect, useState } from 'react';
import {
  Bot,
  Camera,
  Download,
  Film,
  Loader2,
  Megaphone,
  Mic,
  Paintbrush,
  PenTool,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';
import type { AIProvider } from '../../types.ts';

interface AgentDef {
  id: string;
  ar: string;
  en: string;
  roleAr: string;
  roleEn: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  targetTab: NavTabId;
  systemPrompt: string;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  at: string;
}

const AGENTS: AgentDef[] = [
  {
    id: 'video-director',
    ar: 'مخرج الفيديو',
    en: 'Video Director',
    roleAr: 'إخراج · زوايا كاميرا · إضاءة · مشاهد',
    roleEn: 'Directing · Camera · Lighting · Scenes',
    icon: Camera,
    tone: 'text-blue-400',
    targetTab: 'studiovideo',
    systemPrompt: 'أنت مخرج فيديو إعلاني وسينمائي محترف. قسّم الأفكار إلى مشاهد واضحة تشمل زاوية الكاميرا، الحركة، الإضاءة، المدة بالثواني، والأسلوب البصري. اكتب بالعربية الواضحة.',
  },
  {
    id: 'ad-expert',
    ar: 'خبير الإعلانات',
    en: 'Advertising Expert',
    roleAr: 'حملات · تسويق · إقناع · CTA',
    roleEn: 'Campaigns · Marketing · Hooks · CTA',
    icon: Megaphone,
    tone: 'text-amber-400',
    targetTab: 'idea',
    systemPrompt: 'أنت خبير تسويق وإعلانات تجارية لشركة جنة الحارث للمضخات والمحركات في بغداد. صمّم أفكار حملات وعناوين خطافة ونصوص إعلانية مقنعة دون اختلاق مواصفات غير موجودة.',
  },
  {
    id: 'script-writer',
    ar: 'كاتب السيناريو',
    en: 'Script Writer',
    roleAr: 'قصص · حوار · تعليق صوتي',
    roleEn: 'Stories · Dialogue · Voiceover',
    icon: PenTool,
    tone: 'text-violet-400',
    targetTab: 'scriptlab',
    systemPrompt: 'أنت كاتب سيناريوهات محترف للإعلانات القصيرة والوثائقيات. اكتب نصوصاً طبيعية مناسبة للتعليق الصوتي باللهجة العراقية أو الفصحى حسب طلب المستخدم.',
  },
  {
    id: 'video-editor',
    ar: 'مونتير الفيديو',
    en: 'Video Editor',
    roleAr: 'إيقاع · انتقالات · ألوان · قص',
    roleEn: 'Pacing · Transitions · Color · Cuts',
    icon: Film,
    tone: 'text-cyan-400',
    targetTab: 'video',
    systemPrompt: 'أنت مونتير فيديو محترف بمستوى DaVinci Resolve. اقترح ترتيب اللقطات، الإيقاع الزمني، الانتقالات، تدرج الألوان (Color Grading)، وتوقيت الموسيقى.',
  },
  {
    id: 'researcher',
    ar: 'المساعد الباحث',
    en: 'Research Assistant',
    roleAr: 'تلخيص · مقارنة · تحليل تقني',
    roleEn: 'Summary · Comparison · Analysis',
    icon: Search,
    tone: 'text-emerald-400',
    targetTab: 'research',
    systemPrompt: 'أنت باحث تقني دقيق. لا تختلق مصادر أو أرقاماً غير مؤكدة، ووضّح ما هو مؤكد وما يحتاج تحققاً إضافياً، وقدّم مقارنات منظمة.',
  },
  {
    id: 'tech-assistant',
    ar: 'المساعد التقني',
    en: 'Technical Assistant',
    roleAr: 'تشخيص أخطاء · FFmpeg · اتصالات',
    roleEn: 'Diagnostics · FFmpeg · Setup',
    icon: Wrench,
    tone: 'text-rose-400',
    targetTab: 'doctor',
    systemPrompt: 'أنت مهندس دعم تقني لبرنامج SAAD NEXUS OMEGA TITAN. اشرح الحلول خطوة بخطوة بوضوح، خصوصاً لمشاكل Windows وNode.js وFFmpeg وOllama.',
  },
  {
    id: 'image-designer',
    ar: 'مصمم الصور',
    en: 'Image Designer',
    roleAr: 'بوسترات · إضاءة منتج · تكوين',
    roleEn: 'Posters · Lighting · Composition',
    icon: Paintbrush,
    tone: 'text-pink-400',
    targetTab: 'designstudio',
    systemPrompt: 'أنت مخرج فني ومصمم صور تجارية. صف التكوين البصري، لوحة الألوان، الإضاءة، الخلفية، ونصوص البوستر لتحقيق مظهر فاخر.',
  },
  {
    id: 'audio-producer',
    ar: 'منتج الصوت',
    en: 'Audio Producer',
    roleAr: 'موسيقى · مؤثرات · تعليق صوتي',
    roleEn: 'Music · SFX · Mixing · Voice',
    icon: Mic,
    tone: 'text-indigo-400',
    targetTab: 'audiolab',
    systemPrompt: 'أنت منتج ومهندس صوت. اقترح نوع الموسيقى الخلفية، المؤثرات الصوتية لكل مشهد، نبرة التعليق الصوتي، وضبط مستويات الصوت.',
  },
  {
    id: 'prompt-engineer',
    ar: 'مهندس البرومبت',
    en: 'Prompt Engineer',
    roleAr: 'تحويل الأفكار إلى أوامر AI احترافية',
    roleEn: 'Craft pro video/image/audio prompts',
    icon: Sparkles,
    tone: 'text-sky-400',
    targetTab: 'studio',
    systemPrompt: 'أنت مهندس برومبتات محترف. حوّل فكرة المستخدم البسيطة إلى برومبت احترافي دقيق بالإنجليزية والعربية لتوليد الصور والفيديو والصوت، مع برومبت سلبي (Negative Prompt).',
  },
];

const HISTORY_KEY = 'omega_agents_history_v1';

interface AgentsCenterProps {
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  onNavigate: (id: NavTabId) => void;
  isEn: boolean;
}

export const AgentsCenterStudio: React.FC<AgentsCenterProps> = ({
  aiProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  onNavigate,
  isEn,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState(AGENTS[0].id);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [histories, setHistories] = useState<Record<string, ChatMsg[]>>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(histories));
    } catch {
      // ignore
    }
  }, [histories]);

  const agent = AGENTS.find((a) => a.id === selectedAgentId) || AGENTS[0];
  const messages = histories[agent.id] || [];
  const ActiveIcon = agent.icon;

  const handleSend = async () => {
    const clean = input.trim();
    if (!clean || busy) return;
    setBusy(true);
    setErr('');
    const userMsg: ChatMsg = { role: 'user', content: clean, at: new Date().toLocaleTimeString() };
    const nextHist = [...messages, userMsg];
    setHistories((prev) => ({ ...prev, [agent.id]: nextHist }));
    setInput('');

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          systemPrompt: agent.systemPrompt,
          messages: nextHist.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.reply || data.content || data.text;
      if (!res.ok || !reply) throw new Error(data.error || 'تعذر الحصول على رد من مزود الذكاء حالياً.');
      setHistories((prev) => ({
        ...prev,
        [agent.id]: [...(prev[agent.id] || []), { role: 'assistant', content: reply, at: new Date().toLocaleTimeString() }],
      }));
    } catch (e: any) {
      setErr(e?.message || 'فشل الاتصال بمحرك الذكاء.');
    } finally {
      setBusy(false);
    }
  };

  const exportMarkdown = () => {
    const md = [
      `# ${agent.ar} (${agent.en})`,
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'User' : agent.en} (${m.at})\n\n${m.content}\n`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agent-${agent.id}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: 9 Specialized Agents List */}
      <div className="xl:col-span-4 space-y-2">
        {AGENTS.map((a) => {
          const Icon = a.icon;
          const on = a.id === agent.id;
          const count = (histories[a.id] || []).length;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedAgentId(a.id)}
              className={`w-full flex items-center gap-3 rounded-xl border p-3 text-start transition-colors cursor-pointer ${
                on
                  ? 'border-blue-500/50 bg-blue-500/12 text-slate-900 dark:text-white'
                  : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b0d14] text-slate-700 dark:text-slate-300 hover:border-blue-500/30'
              }`}
            >
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-[#141927] ${a.tone}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-extrabold">{isEn ? a.en : a.ar}</span>
                  {count > 0 && <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">{count}</span>}
                </div>
                <div className="truncate text-[11px] text-slate-500">{isEn ? a.roleEn : a.roleAr}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Right: Dedicated Agent Workspace */}
      <div className="xl:col-span-8 studio-card flex flex-col min-h-[560px] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center gap-2.5">
            <ActiveIcon className={`h-5 w-5 ${agent.tone}`} />
            <div>
              <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                {isEn ? agent.en : agent.ar}
              </div>
              <div className="text-[11px] text-slate-500">{isEn ? agent.roleEn : agent.roleAr}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate(agent.targetTab)}
              className="rounded-lg bg-blue-500/15 border border-blue-500/30 px-2.5 py-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-300 hover:bg-blue-500/25 cursor-pointer"
            >
              {isEn ? 'Open Studio' : 'افتح الاستوديو المرتبط'}
            </button>
            <button
              type="button"
              disabled={messages.length === 0}
              onClick={exportMarkdown}
              className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-500 hover:text-blue-400 disabled:opacity-40 cursor-pointer"
              title={isEn ? 'Export Markdown' : 'تصدير المحادثة'}
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={messages.length === 0}
              onClick={() => setHistories((prev) => ({ ...prev, [agent.id]: [] }))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-40 cursor-pointer"
              title={isEn ? 'Clear chat' : 'مسح السجل'}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-slate-500">
              <Bot className="h-10 w-10 mx-auto opacity-30" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {isEn ? `Ask ${agent.en} anything` : `ابدأ محادثتك مع ${agent.ar}`}
              </p>
              <p className="text-xs max-w-md mx-auto">
                {agent.systemPrompt}
              </p>
            </div>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600/15 border border-blue-500/30 text-slate-900 dark:text-white ms-8'
                    : 'bg-slate-100 dark:bg-[#111521] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 me-8'
                }`}
              >
                <div className="mb-1 text-[10px] font-mono text-slate-400">
                  {m.role === 'user' ? (isEn ? 'You' : 'أنت') : isEn ? agent.en : agent.ar} · {m.at}
                </div>
                {m.content}
              </div>
            ))
          )}
          {busy && (
            <div className="flex items-center gap-2 text-xs text-cyan-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isEn ? 'Thinking...' : 'جاري التفكير والتنفيذ...'}</span>
            </div>
          )}
          {err && <p className="text-xs font-semibold text-rose-400">{err}</p>}
        </div>

        <div className="border-t border-slate-200/80 dark:border-slate-800 p-3 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isEn ? `Message ${agent.en}...` : `اكتب طلبك إلى ${agent.ar}...`}
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none"
          />
          <button
            type="button"
            disabled={busy || !input.trim()}
            onClick={handleSend}
            className="inline-flex items-center gap-1.5 rounded-xl titan-btn-primary px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isEn ? 'Send' : 'إرسال'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
