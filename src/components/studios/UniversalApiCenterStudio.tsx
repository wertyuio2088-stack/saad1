import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Inbox,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wifi,
} from 'lucide-react';

interface PairedDevice {
  id: string;
  name: string;
  platform: string;
  ip: string;
  pairedAt: string;
  lastSeenAt: string;
}

interface BridgeInfo {
  port: number;
  lanAddresses: string[];
  localUrl: string;
  lanUrls: string[];
  pairingPin: string;
  pairingTokenPreview: string;
  tokenCreatedAt: string;
  devices: PairedDevice[];
  inboxCount: number;
  endpoints: {
    registerDevice: string;
    inbox: string;
    health: string;
    chat: string;
  };
  securityNote: string;
}

interface BridgeInboxItem {
  id: string;
  fromDevice: string;
  kind: 'idea' | 'prompt' | 'command' | 'link' | 'note';
  content: string;
  createdAt: string;
}

interface UniversalApiCenterProps {
  isEn: boolean;
  onUseIdea?: (text: string) => void;
}

export const UniversalApiCenterStudio: React.FC<UniversalApiCenterProps> = ({ isEn, onUseIdea }) => {
  const [info, setInfo] = useState<BridgeInfo | null>(null);
  const [fullToken, setFullToken] = useState<string>('');
  const [inbox, setInbox] = useState<BridgeInboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [err, setErr] = useState('');

  const [newContent, setNewContent] = useState('');
  const [newKind, setNewKind] = useState<BridgeInboxItem['kind']>('idea');
  const [newFrom, setNewFrom] = useState('Local Workstation');
  const [sending, setSending] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const [infoRes, inboxRes, healthRes] = await Promise.all([
        fetch('/api/omega/bridge/info'),
        fetch('/api/omega/bridge/inbox'),
        fetch('/api/health'),
      ]);
      if (infoRes.ok) setInfo(await infoRes.json());
      if (inboxRes.ok) {
        const d = await inboxRes.json();
        setInbox(Array.isArray(d.items) ? d.items : []);
      }
      setHealthOk(healthRes.ok);
    } catch (e: any) {
      setErr(e?.message || (isEn ? 'Failed to reach bridge API.' : 'تعذر الاتصال بخدمة جسر الأجهزة.'));
      setHealthOk(false);
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
  };

  const handleRotate = async () => {
    setRotating(true);
    setErr('');
    try {
      const res = await fetch('/api/omega/bridge/pair/rotate', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rotation failed');
      setFullToken(data.pairingToken || '');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || (isEn ? 'Could not rotate pairing key.' : 'تعذر تجديد رمز الاقتران.'));
    } finally {
      setRotating(false);
    }
  };

  const handleRemoveDevice = async (id: string) => {
    try {
      await fetch(`/api/omega/bridge/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadAll();
    } catch {
      // ignore
    }
  };

  const handleAddInbox = async () => {
    const clean = newContent.trim();
    if (!clean) return;
    setSending(true);
    setErr('');
    try {
      const res = await fetch('/api/omega/bridge/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: clean,
          kind: newKind,
          fromDevice: newFrom.trim() || 'Local Workstation',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save item');
      setNewContent('');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || (isEn ? 'Could not send to inbox.' : 'تعذر الإرسال لصندوق الوارد.'));
    } finally {
      setSending(false);
    }
  };

  const handleDeleteInbox = async (id: string) => {
    try {
      await fetch(`/api/omega/bridge/inbox/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadAll();
    } catch {
      // ignore
    }
  };

  const kindLabel: Record<BridgeInboxItem['kind'], string> = isEn
    ? { idea: 'Idea', prompt: 'Prompt', command: 'Command', link: 'Link', note: 'Note' }
    : { idea: 'فكرة', prompt: 'برومبت', command: 'أمر', link: 'رابط', note: 'ملاحظة' };

  return (
    <div className="space-y-4">
      {/* Top Status & Controls */}
      <div className="studio-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Wifi className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Universal API & Mobile Bridge' : 'مركز الاتصال العالمي وجسر الهاتف'}
            </div>
            <div className="text-xs text-slate-500">
              {healthOk === null
                ? (isEn ? 'Checking bridge status...' : 'جاري فحص حالة الجسر...')
                : healthOk
                  ? (isEn ? `Local API online on port ${info?.port ?? 3000}` : `الخادم المحلي متصل على المنفذ ${info?.port ?? 3000}`)
                  : (isEn ? 'API unreachable' : 'تعذر الوصول للخادم المحلي')}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-cyan-500/50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isEn ? 'Refresh' : 'تحديث'}
          </button>
          <button
            type="button"
            onClick={handleRotate}
            disabled={rotating}
            className="inline-flex items-center gap-1.5 rounded-xl titan-btn-primary px-3.5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            {isEn ? 'Rotate PIN & Token' : 'تجديد رمز الاقتران'}
          </button>
        </div>
      </div>

      {err && <p className="text-xs font-semibold text-rose-400">{err}</p>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Pairing Credentials & LAN URLs */}
        <div className="xl:col-span-5 space-y-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              <KeyRound className="h-4 w-4 text-amber-400" />
              <span>{isEn ? 'Pairing Credentials' : 'بيانات الاقتران الآمن'}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3">
                <div className="text-[11px] text-slate-500">{isEn ? '6-Digit PIN' : 'رمز PIN السريع'}</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-xl font-black tracking-widest text-amber-500 dark:text-amber-400 tabular-nums">
                    {info?.pairingPin || '------'}
                  </span>
                  <button
                    type="button"
                    onClick={() => info?.pairingPin && copyText('pin', info.pairingPin)}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-cyan-400 cursor-pointer"
                    title={isEn ? 'Copy PIN' : 'نسخ الرمز'}
                  >
                    {copiedKey === 'pin' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3">
                <div className="text-[11px] text-slate-500">{isEn ? 'Token Preview' : 'معاينة التوكن'}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                    {fullToken || info?.pairingTokenPreview || '—'}
                  </span>
                  {fullToken && (
                    <button
                      type="button"
                      onClick={() => copyText('tok', fullToken)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-cyan-400 cursor-pointer"
                    >
                      {copiedKey === 'tok' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Globe className="h-3.5 w-3.5 text-cyan-400" />
                <span>{isEn ? 'Network Addresses (LAN)' : 'روابط الاتصال على الشبكة المحلية'}</span>
              </div>
              <div className="space-y-1.5">
                {info?.localUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs">
                    <span className="font-mono text-slate-700 dark:text-slate-200 truncate">{info.localUrl}</span>
                    <button
                      type="button"
                      onClick={() => copyText('local', info.localUrl)}
                      className="text-slate-400 hover:text-cyan-400 cursor-pointer"
                    >
                      {copiedKey === 'local' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}
                {(info?.lanUrls || []).map((url, idx) => (
                  <div key={url} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs">
                    <span className="font-mono text-cyan-600 dark:text-cyan-300 truncate">{url}</span>
                    <button
                      type="button"
                      onClick={() => copyText(`lan-${idx}`, url)}
                      className="text-slate-400 hover:text-cyan-400 cursor-pointer"
                    >
                      {copiedKey === `lan-${idx}` ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Security: Pairing requires the active PIN or rotated token. Ports are never exposed publicly automatically.'
                  : 'ملاحظة أمنية: يتطلب اقتران الهاتف أو أي جهاز خارجي إدخال رمز PIN النشط أو التوكن المجدد. لا يتم فتح منافذ عامة على الإنترنت تلقائياً.'}
              </span>
            </div>
          </div>

          {/* Connected Devices */}
          <div className="studio-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                <Smartphone className="h-4 w-4 text-blue-400" />
                <span>{isEn ? `Paired Devices (${info?.devices.length || 0})` : `الأجهزة المقترنة (${info?.devices.length || 0})`}</span>
              </div>
            </div>

            {!info || info.devices.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                {isEn
                  ? 'No paired devices yet. Send POST to /api/omega/bridge/devices/register with PIN.'
                  : 'لا توجد أجهزة مقترنة حالياً. أرسل طلب POST إلى /api/omega/bridge/devices/register مع رمز PIN لربط الهاتف.'}
              </p>
            ) : (
              <div className="space-y-2">
                {info.devices.map((dev) => (
                  <div key={dev.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{dev.name}</div>
                      <div className="font-mono text-[10.5px] text-slate-500 truncate">
                        {dev.platform} · {dev.ip}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDevice(dev.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      title={isEn ? 'Disconnect device' : 'فصل الجهاز'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Mobile Drop Inbox & API Endpoints */}
        <div className="xl:col-span-7 space-y-4">
          <div className="studio-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                <Inbox className="h-4 w-4 text-violet-400" />
                <span>{isEn ? `Mobile Drop Inbox (${inbox.length})` : `صندوق استقبال الأفكار والأوامر (${inbox.length})`}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                value={newFrom}
                onChange={(e) => setNewFrom(e.target.value)}
                placeholder={isEn ? 'Source device' : 'اسم الجهاز'}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
              />
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as BridgeInboxItem['kind'])}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
              >
                <option value="idea">{kindLabel.idea}</option>
                <option value="prompt">{kindLabel.prompt}</option>
                <option value="command">{kindLabel.command}</option>
                <option value="link">{kindLabel.link}</option>
                <option value="note">{kindLabel.note}</option>
              </select>
              <button
                type="button"
                disabled={sending || !newContent.trim()}
                onClick={handleAddInbox}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg titan-btn-primary px-3 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {isEn ? 'Push to Inbox' : 'إرسال للصندوق'}
              </button>
            </div>
            <textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              rows={2}
              placeholder={isEn ? 'Paste a mobile idea, prompt, URL, or task...' : 'اكتب فكرة، برومبت، رابط، أو مهمة قادمة من الهاتف...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] p-3 text-xs text-slate-900 dark:text-white outline-none resize-none"
            />

            <div className="space-y-2 max-h-[300px] overflow-y-auto pt-1">
              {inbox.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {isEn ? 'Inbox is empty.' : 'صندوق الوارد فارغ حالياً.'}
                </p>
              ) : (
                inbox.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="font-bold text-violet-400">{kindLabel[item.kind]} · {item.fromDevice}</span>
                      <span className="font-mono tabular-nums">{new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{item.content}</p>
                    <div className="flex items-center justify-end gap-1.5">
                      {onUseIdea && (
                        <button
                          type="button"
                          onClick={() => onUseIdea(item.content)}
                          className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-bold text-blue-500 dark:text-blue-300 cursor-pointer"
                        >
                          {isEn ? 'Send to Script Lab' : 'فتح في مختبر السيناريو'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(item.id, item.content)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-400 hover:text-cyan-400 cursor-pointer"
                      >
                        {copiedKey === item.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInbox(item.id)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* API Endpoints Reference */}
          <div className="studio-card p-5 space-y-2.5">
            <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Live REST Endpoints' : 'نقاط الربط الحقيقية (REST API)'}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {info &&
                Object.entries(info.endpoints).map(([key, ep]) => (
                  <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">{key}</div>
                      <div className="truncate font-mono text-slate-700 dark:text-slate-200">{ep}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`ep-${key}`, `${info.localUrl}${ep}`)}
                      className="text-slate-400 hover:text-cyan-400 cursor-pointer shrink-0"
                    >
                      {copiedKey === `ep-${key}` ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
