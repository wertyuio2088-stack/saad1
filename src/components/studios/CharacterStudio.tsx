import React, { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Plus, Trash2, UserRound, Wand2 } from 'lucide-react';

interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  appearance: string;
  expression: string;
  voiceTone: string;
  imageUrl?: string;
}

const STORAGE_KEY = 'nexus_titan_characters_v1';

export const CharacterStudio: React.FC<{ isEn: boolean }> = ({ isEn }) => {
  const [characters, setCharacters] = useState<CharacterProfile[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [name, setName] = useState('');
  const [role, setRole] = useState(isEn ? 'Product Specialist' : 'مهندس مبيعات مضخات');
  const [appearance, setAppearance] = useState('');
  const [expression, setExpression] = useState(isEn ? 'Confident & welcoming' : 'واثق وودود');
  const [voiceTone, setVoiceTone] = useState(isEn ? 'Warm authoritative' : 'واثق هادئ');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
    } catch {
      // ignore
    }
  }, [characters]);

  const active = characters.find((c) => c.id === selectedId) || characters[0];

  const handleAdd = () => {
    if (!name.trim()) return;
    const item: CharacterProfile = {
      id: `chr_${Date.now()}`,
      name: name.trim(),
      role: role.trim(),
      appearance: appearance.trim(),
      expression: expression.trim(),
      voiceTone: voiceTone.trim(),
    };
    setCharacters((prev) => [item, ...prev]);
    setSelectedId(item.id);
    setName('');
    setAppearance('');
    setMsg(isEn ? 'Character saved locally.' : 'تم حفظ الشخصية محلياً.');
  };

  const handleGeneratePortrait = async (chr: CharacterProfile) => {
    setGenBusy(true);
    setMsg('');
    try {
      const prompt = `Studio commercial portrait of ${chr.name}, ${chr.role}, ${chr.appearance || 'professional attire, clean dark studio lighting'}, expression: ${chr.expression}, ultra sharp realistic photography, no text`;
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      const url = data.imageUrl || data.url;
      if (!res.ok || !url) {
        throw new Error(data.error || 'تعذر توليد الصورة حالياً.');
      }
      setCharacters((prev) => prev.map((c) => (c.id === chr.id ? { ...c, imageUrl: url } : c)));
      setMsg(isEn ? 'Reference portrait generated.' : 'تم توليد الصورة المرجعية للشخصية.');
    } catch (e: any) {
      setMsg(e?.message || 'محرك الصور غير متاح حالياً.');
    } finally {
      setGenBusy(false);
    }
  };

  const copyPrompt = (chr: CharacterProfile) => {
    const p = `${chr.name} — ${chr.role}. ${chr.appearance}. Expression: ${chr.expression}. Voice tone: ${chr.voiceTone}.`;
    navigator.clipboard?.writeText(p);
    setCopiedId(chr.id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Create Character */}
      <div className="xl:col-span-4 studio-card p-4 space-y-3 h-fit">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <UserRound className="h-4 w-4 text-blue-400" />
          <span>{isEn ? 'New Character' : 'شخصية إعلانية جديدة'}</span>
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isEn ? 'Character name' : 'اسم الشخصية'}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
        />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder={isEn ? 'Role / Persona' : 'الدور (مثل: مهندس، مقدم إعلان)'}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
        />
        <textarea
          value={appearance}
          onChange={(e) => setAppearance(e.target.value)}
          rows={3}
          placeholder={isEn ? 'Visual description for consistency...' : 'وصف المظهر والملابس لضمان الثبات البصري...'}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] p-2.5 text-xs text-slate-900 dark:text-white resize-none"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder={isEn ? 'Expression' : 'التعبير'}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
          />
          <input
            value={voiceTone}
            onChange={(e) => setVoiceTone(e.target.value)}
            placeholder={isEn ? 'Voice tone' : 'نبرة الصوت'}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!name.trim()}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl titan-btn-primary py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isEn ? 'Save Character' : 'حفظ الشخصية'}
        </button>

        {msg && <p className="text-xs font-semibold text-cyan-400">{msg}</p>}
      </div>

      {/* Center: Selected Character Showcase */}
      <div className="xl:col-span-5 studio-card p-5 flex flex-col items-center justify-center min-h-[340px]">
        {active ? (
          <div className="w-full space-y-4">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
              {active.imageUrl ? (
                <img src={active.imageUrl} alt={active.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : (
                <div className="text-center space-y-2 p-6 text-slate-500">
                  <UserRound className="h-12 w-12 mx-auto opacity-40" />
                  <p className="text-xs">{isEn ? 'No portrait generated yet' : 'لم تُولّد صورة مرجعية بعد'}</p>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">{active.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {active.role} · {active.expression} · {active.voiceTone}
              </p>
              {active.appearance && <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">{active.appearance}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={genBusy}
                onClick={() => handleGeneratePortrait(active)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                {genBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                {isEn ? 'Generate Portrait' : 'توليد صورة مرجعية'}
              </button>
              <button
                type="button"
                onClick={() => copyPrompt(active)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copiedId === active.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {isEn ? 'Copy Consistency Prompt' : 'نسخ وصف الثبات البصري'}
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-2 text-slate-500">
            <UserRound className="h-12 w-12 mx-auto opacity-30" />
            <p className="text-sm font-semibold">{isEn ? 'Create your first brand character' : 'أنشئ أول شخصية إعلانية لعلامتك'}</p>
            <p className="text-xs">{isEn ? 'Keep consistent faces, tones, and expressions across video ads.' : 'احتفظ بأوصاف ثابتة ومراجع بصرية لكل إعلاناتك.'}</p>
          </div>
        )}
      </div>

      {/* Right: Character Library */}
      <div className="xl:col-span-3 studio-card p-4 space-y-3">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
          {isEn ? `Character Library (${characters.length})` : `مكتبة الشخصيات (${characters.length})`}
        </div>
        <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
          {characters.map((c) => (
            <div
              key={c.id}
              className={`flex items-center gap-2.5 rounded-lg border p-2 transition-colors ${
                active?.id === c.id
                  ? 'border-blue-500/50 bg-blue-500/12'
                  : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0e111a]'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="flex flex-1 min-w-0 items-center gap-2 text-start cursor-pointer"
              >
                <div className="h-9 w-9 shrink-0 rounded-lg bg-slate-800 overflow-hidden flex items-center justify-center">
                  {c.imageUrl ? <img src={c.imageUrl} alt={c.name} className="h-full w-full object-cover" /> : <UserRound className="h-4 w-4 text-slate-400" />}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">{c.name}</div>
                  <div className="truncate text-[10.5px] text-slate-400">{c.role}</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCharacters((prev) => prev.filter((x) => x.id !== c.id))}
                aria-label="Delete character"
                className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
