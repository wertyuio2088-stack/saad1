import React, { useRef, useState } from 'react';
import {
  Clapperboard,
  Copy,
  Edit3,
  FileDown,
  FileSpreadsheet,
  FileText,
  GitCompare,
  ImagePlus,
  LayoutGrid,
  List,
  Loader2,
  Paintbrush,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, PRODUCT_ORIGINS } from '../data/catalog.ts';
import { renderCatalogSummaryPdf } from '../utils/documentExports.ts';
import type {
  AIProvider,
  ElectricalPhase,
  GeneratedCampaign,
  ImpellerType,
  ProductCategory,
  ProductItem,
  ProductOrigin,
} from '../types.ts';

interface CatalogSectionProps {
  products: ProductItem[];
  selectedProductId: string;
  onSelectProduct: (product: ProductItem) => void;
  onAddProduct: (product: ProductItem) => Promise<void>;
  onUpdateProduct: (product: ProductItem) => Promise<void>;
  onSeedCatalog: () => Promise<void>;
  onGoSmartAdd?: () => void;
  onDeleteProduct: (id: string) => Promise<void>;
  onSendToStudio: (product: ProductItem) => void;
  onSendToVideo: (product: ProductItem, campaign?: GeneratedCampaign) => void;
  onSendToPublish: (product: ProductItem, campaign?: GeneratedCampaign) => void;
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  onCampaignGenerated: (campaign: GeneratedCampaign) => void;
  latestCampaign: GeneratedCampaign | null;
}

const PHASES: ElectricalPhase[] = ['سنكل فيز (220V)', 'ثري فيز (380V)', 'ميكانيكي / ديزل'];
const IMPELLERS: ImpellerType[] = ['دبل بشارة', 'بشارة واحدة', 'متعدد المراحل', 'تروس حلزونية', 'ريش هوائية', 'غير محدد'];

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  selectedProductId,
  onSelectProduct,
  onAddProduct,
  onUpdateProduct,
  onSeedCatalog,
  onGoSmartAdd,
  onDeleteProduct,
  onSendToStudio,
  onSendToVideo,
  onSendToPublish,
  aiProvider,
  ollamaUrl,
  ollamaModel,
  onCampaignGenerated,
  latestCampaign,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [originFilter, setOriginFilter] = useState<string>('الكل');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Quick intake / edit form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('مضخات لطش دبل بشارة');
  const [origin, setOrigin] = useState<ProductOrigin>('إيطالي');
  const [phase, setPhase] = useState<ElectricalPhase>('سنكل فيز (220V)');
  const [impellerType, setImpellerType] = useState<ImpellerType>('دبل بشارة');
  const [powerHp, setPowerHp] = useState('3 HP');
  const [powerKw, setPowerKw] = useState('2.2 kW');
  const [maxHeadM, setMaxHeadM] = useState('55 متر');
  const [maxFlow, setMaxFlow] = useState('160 لتر/دقيقة');
  const [inletOutlet, setInletOutlet] = useState('2 × 1.5 إنج');
  const [priceIqd, setPriceIqd] = useState('اتصل للاستفسار');
  const [warranty, setWarranty] = useState('ضمان حقيقي سنتان');
  const [sku, setSku] = useState('');
  const [stockStatus, setStockStatus] = useState<'متوفر بالمخزن' | 'حسب الطلب' | 'عرض خاص'>('متوفر بالمخزن');
  const [description, setDescription] = useState('');
  const [uploadedPreview, setUploadedPreview] = useState<string>('');
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [aiError, setAiError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openEditForm = (p: ProductItem) => {
    setEditingProductId(p.id);
    setName(p.name);
    setCategory(p.category);
    setOrigin(p.origin);
    setPhase(p.phase);
    setImpellerType(p.impellerType);
    setPowerHp(p.powerHp);
    setPowerKw(p.powerKw);
    setMaxHeadM(p.maxHeadM);
    setMaxFlow(p.maxFlow);
    setInletOutlet(p.inletOutlet);
    setPriceIqd(p.priceIqd);
    setWarranty(p.warranty);
    setSku(p.sku || '');
    setStockStatus(p.stockStatus || 'متوفر بالمخزن');
    setDescription(p.description);
    setUploadedPreview(p.imageUrl);
    setShowAddForm(true);
  };

  const resetForm = () => {
    setEditingProductId(null);
    setName('');
    setSku('');
    setStockStatus('متوفر بالمخزن');
    setDescription('');
    setUploadedPreview('');
    setShowAddForm(false);
  };

  const handleExportCsv = () => {
    const headers = ['الكود SKU', 'الاسم', 'الفئة', 'المنشأ', 'الكهرباء', 'البشارة', 'القدرة HP', 'kW', 'الرفع', 'التصريف', 'الفتحات', 'السعر', 'الحالة'];
    const rows = products.map((p) => [
      p.sku || p.id,
      p.name,
      p.category,
      p.origin,
      p.phase,
      p.impellerType,
      p.powerHp,
      p.powerKw,
      p.maxHeadM,
      p.maxFlow,
      p.inletOutlet,
      p.priceIqd,
      p.stockStatus || 'متوفر',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `janat-alhareth-catalog-${Date.now()}.csv`;
    a.click();
  };

  const handleDuplicate = async (p: ProductItem) => {
    const clone: ProductItem = {
      ...p,
      id: `prod-${Date.now()}`,
      name: `${p.name} (نسخة)`,
      sku: p.sku ? `${p.sku}-COPY` : undefined,
      createdAt: new Date().toISOString(),
    };
    await onAddProduct(clone);
    onSelectProduct(clone);
  };

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0];

  const filteredProducts = products.filter((p) => {
    const matchesCat = categoryFilter === 'الكل' || p.category === categoryFilter;
    const matchesOrigin = originFilter === 'الكل' || p.origin === originFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.origin.toLowerCase().includes(q) ||
      p.powerHp.toLowerCase().includes(q);
    return matchesCat && matchesOrigin && matchesSearch;
  });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAiEverything = async (targetProduct?: Partial<ProductItem>, imageBase64?: string) => {
    setIsGeneratingAll(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
          product: targetProduct,
          imageBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'حدث خطأ أثناء توليد الحملة بالذكاء الاصطناعي');
        return null;
      }
      onCampaignGenerated(data as GeneratedCampaign);
      return data as GeneratedCampaign;
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم');
      return null;
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const handleCreateAndGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError('');
    let finalMediaUrl = uploadedPreview || '/src/assets/images/pump_double_impeller_1797165194371.jpg';

    if (uploadedPreview.startsWith('data:image')) {
      try {
        const saveRes = await fetch('/api/media/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: uploadedPreview, prefix: 'pump_raw' }),
        });
        const saved = await saveRes.json();
        if (saved.url) finalMediaUrl = saved.url;
      } catch {
        // fallback to data url
      }
    }

    if (editingProductId) {
      const existing = products.find((p) => p.id === editingProductId);
      const updatedItem: ProductItem = {
        ...(existing || { id: editingProductId, createdAt: new Date().toISOString() }),
        name: name.trim() || `${category} ${origin} ${powerHp}`,
        category,
        origin,
        phase,
        impellerType,
        powerHp,
        powerKw,
        maxHeadM,
        maxFlow,
        inletOutlet,
        priceIqd,
        warranty,
        sku: sku.trim() || undefined,
        stockStatus,
        description: description.trim() || `${category} منشأ ${origin} ${phase} ${impellerType}.`,
        imageUrl: finalMediaUrl || existing?.imageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg',
      };
      await onUpdateProduct(updatedItem);
      onSelectProduct(updatedItem);
      resetForm();
      return;
    }

    const productDraft: ProductItem = {
      id: `prod-${Date.now()}`,
      name: name.trim() || `${category} ${origin} ${powerHp}`,
      category,
      origin,
      phase,
      impellerType,
      powerHp,
      powerKw,
      maxHeadM,
      maxFlow,
      inletOutlet,
      priceIqd,
      warranty,
      sku: sku.trim() || undefined,
      stockStatus,
      description: description.trim() || `${category} منشأ ${origin} ${phase} ${impellerType} متوفر في شركة جنة الحارث ببغداد.`,
      imageUrl: finalMediaUrl,
      createdAt: new Date().toISOString(),
    };

    const generated = await runAiEverything(productDraft, uploadedPreview.startsWith('data:image') ? uploadedPreview : undefined);
    if (generated?.extractedSpecs) {
      if (!name.trim() && generated.title) productDraft.name = generated.title.split('—')[0].trim();
      if (generated.extractedSpecs.powerHp) productDraft.powerHp = generated.extractedSpecs.powerHp;
      if (generated.extractedSpecs.maxHeadM) productDraft.maxHeadM = generated.extractedSpecs.maxHeadM;
      if (generated.extractedSpecs.maxFlow) productDraft.maxFlow = generated.extractedSpecs.maxFlow;
      if (generated.extractedSpecs.inletOutlet) productDraft.inletOutlet = generated.extractedSpecs.inletOutlet;
    }

    await onAddProduct(productDraft);
    onSelectProduct(productDraft);
    resetForm();
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Filter Strip */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">كتالوج مضخات ومعدات شركة جنة الحارث ({products.length} منتج)</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            أعطِ النظام صورة ومواصفات أي مضخة أو محرك ليقوم بتنظيف الخلفية، كتابة الإعلان، صناعة الفيديو، والنشر التلقائي.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onGoSmartAdd && (
            <button
              type="button"
              onClick={onGoSmartAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-l from-indigo-700 to-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              إضافة بالذكاء (صورة + مواصفات)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (showAddForm) resetForm();
              else {
                setEditingProductId(null);
                setShowAddForm(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? 'إغلاق النموذج' : 'إضافة يدوية'}
          </button>
          {selectedProduct && (
            <button
              type="button"
              disabled={isGeneratingAll}
              onClick={() => runAiEverything(selectedProduct)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isGeneratingAll ? <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" /> : <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />}
              توليد حملة AI
            </button>
          )}
          <details className="group relative">
            <summary className="inline-flex list-none items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer select-none [&::-webkit-details-marker]:hidden">
              <FileDown className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              تصدير
              <span className="text-[10px] text-slate-400 transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="absolute end-0 z-20 mt-1.5 w-56 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl">
              <button
                type="button"
                disabled={pdfBusy}
                onClick={async () => {
                  setPdfBusy(true);
                  try {
                    await renderCatalogSummaryPdf(filteredProducts);
                  } finally {
                    setPdfBusy(false);
                  }
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                {pdfBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4 text-red-600" />} PDF الكتالوج
              </button>
              <a href="/api/export/catalog-word" download="JanatAlHareth-Catalog.doc" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800">
                <FileText className="w-4 h-4 text-blue-700" /> Word (.doc)
              </a>
              <a href="/api/export/products-xlsx" download="JanatAlHareth-Products.xlsx" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Excel (.xlsx)
              </a>
              <a href="/api/export/catalog-html" download="JanatAlHareth-Interactive-Catalog.html" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800">
                <FileDown className="w-4 h-4 text-amber-600" /> كتالوج HTML تفاعلي
              </a>
              <button type="button" onClick={handleExportCsv} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> CSV
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                disabled={seedingBusy}
                onClick={async () => {
                  setSeedingBusy(true);
                  await onSeedCatalog();
                  setSeedingBusy(false);
                }}
                title="استكمال باقي الأقسام الافتراضية الـ 10 للشركة"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${seedingBusy ? 'animate-spin' : ''}`} /> استكمال الأصناف الـ 10
              </button>
            </div>
          </details>
        </div>
      </div>

      {/* Add / Edit Product Form */}
      {showAddForm && (
        <form onSubmit={handleCreateAndGenerate} className="rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingProductId ? 'تعديل مواصفات المنتج الحالي' : 'إدخال منتج جديد (أو رفع صورة لوحة المواصفات)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                المحرك النشط حالياً:{' '}
                <span className="font-semibold text-blue-700 dark:text-blue-400">
                  {aiProvider === 'auto-cascade'
                    ? 'التبديل الذكي التلقائي (Auto Cascade - 104 مزود)'
                    : aiProvider === 'gemini'
                      ? 'Gemini 4 Hydrogen (سحابي)'
                      : aiProvider === 'ollama'
                        ? `Ollama (${ollamaModel})`
                        : aiProvider === 'ollama-vision'
                          ? 'Ollama Vision OCR (محلي)'
                          : aiProvider === 'ollama-reasoning'
                            ? 'Ollama DeepSeek-R1 (محلي)'
                            : aiProvider.startsWith('pollinations') || aiProvider === 'openrouter-free'
                              ? `${aiProvider} (سحابي مجاني)`
                              : aiProvider === 'huggingface'
                                ? 'HuggingFace Qwen 72B (مجاني)'
                                : aiProvider === 'wikipedia-rag' || aiProvider === 'wikidata-rag' || aiProvider === 'duckduckgo-rag' || aiProvider === 'arxiv-rag'
                                  ? `${aiProvider} (بحث RAG مجاني)`
                                  : aiProvider === 'free'
                                    ? 'المحرك العراقي المدمج (أوفلاين)'
                                    : `${aiProvider} (خادم محلي)`}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              رفع صورة من الجهاز
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Image Dropzone */}
            <div className="lg:col-span-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex h-64 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-center hover:border-blue-500 hover:bg-blue-50/30 dark:hover:bg-blue-950/30 transition-colors"
              >
                {uploadedPreview ? (
                  <img
                    src={uploadedPreview}
                    alt="معاينة المنتج المرفوع"
                    className="max-h-52 w-full rounded-lg object-contain"
                  />
                ) : (
                  <>
                    <ImagePlus className="h-10 w-10 text-slate-400" />
                    <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">اضغط لرفع صورة المضخة أو المحرك</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">يدعم JPG, PNG, WebP — يمكن إزالة الخلفية وتبييضها في الخطوة التالية</p>
                  </>
                )}
              </div>
            </div>

            {/* Specs Inputs */}
            <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              <div className="sm:col-span-2 md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">اسم المنتج التجاري</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: مضخة لطش إيطالي دبل بشارة 3 حصان"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">الفئة</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">بلد المنشأ</label>
                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value as ProductOrigin)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {PRODUCT_ORIGINS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">نوع الكهرباء</label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as ElectricalPhase)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {PHASES.map((ph) => (
                    <option key={ph} value={ph}>
                      {ph}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">نوع البشارة / المرحلة</label>
                <select
                  value={impellerType}
                  onChange={(e) => setImpellerType(e.target.value as ImpellerType)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {IMPELLERS.map((imp) => (
                    <option key={imp} value={imp}>
                      {imp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">القدرة بالحصان (HP)</label>
                <input
                  type="text"
                  value={powerHp}
                  onChange={(e) => setPowerHp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">القدرة بالكيلوواط (kW)</label>
                <input
                  type="text"
                  value={powerKw}
                  onChange={(e) => setPowerKw(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">أقصى ارتفاع / ضغط</label>
                <input
                  type="text"
                  value={maxHeadM}
                  onChange={(e) => setMaxHeadM(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">التصريف (Flow)</label>
                <input
                  type="text"
                  value={maxFlow}
                  onChange={(e) => setMaxFlow(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">قياسات الدخول والخروج</label>
                <input
                  type="text"
                  value={inletOutlet}
                  onChange={(e) => setInletOutlet(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">السعر / العرض</label>
                <input
                  type="text"
                  value={priceIqd}
                  onChange={(e) => setPriceIqd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">الضمان</label>
                <input
                  type="text"
                  value={warranty}
                  onChange={(e) => setWarranty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">رمز المخزن (SKU)</label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="JHC-105"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">حالة التوفر</label>
                <select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value as 'متوفر بالمخزن' | 'حسب الطلب' | 'عرض خاص')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="متوفر بالمخزن">متوفر بالمخزن</option>
                  <option value="عرض خاص">عرض خاص</option>
                  <option value="حسب الطلب">حسب الطلب</option>
                </select>
              </div>

              <div className="sm:col-span-2 md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">مواصفات إضافية وتطبيقات العمل</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مثال: ملف نحاس 100%، تتحمل العمل المستمر، مناسبة للمزارع والمنظومات..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isGeneratingAll}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
            >
              {isGeneratingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {editingProductId ? 'حفظ التعديلات على المنتج' : 'حفظ المنتج وتوليد الإعلان والسيناريو تلقائياً'}
            </button>
          </div>
        </form>
      )}

      {aiError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300">
          {aiError}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، القدرة، الفئة، أو المنشأ..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 pr-9 pl-3 py-2 text-sm focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
          >
            <option value="الكل">جميع الفئات ({products.length})</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto">
            {['الكل', ...PRODUCT_ORIGINS].map((orig) => (
              <button
                key={orig}
                type="button"
                onClick={() => setOriginFilter(orig)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  originFilter === orig
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {orig}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="عرض بطاقات"
              className={`rounded-md p-1.5 cursor-pointer ${
                viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs' : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="عرض جدول مواصفات"
              className={`rounded-md p-1.5 cursor-pointer ${
                viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs' : 'text-slate-500'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Technical Side-by-Side Comparison Strip */}
      {compareIds.length > 0 && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
              <GitCompare className="w-4 h-4" />
              مقارنة المواصفات الهندسية ({compareIds.length}/2)
            </span>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              إغلاق المقارنة
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {compareIds.map((cid) => {
              const cp = products.find((x) => x.id === cid);
              if (!cp) return null;
              return (
                <div key={cp.id} className="rounded-lg border border-blue-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                    <span>{cp.name}</span>
                    <span className="font-mono text-blue-700 dark:text-blue-400">{cp.powerHp}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>المنشأ: {cp.origin}</span>
                    <span>الكهرباء: {cp.phase}</span>
                    <span>الرفع: {cp.maxHeadM}</span>
                    <span>التصريف: {cp.maxFlow}</span>
                    <span>البشارة: {cp.impellerType}</span>
                    <span>الفتحات: {cp.inletOutlet}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split: Product Grid + Selected Product AI Campaign Preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className={viewMode === 'table' ? 'xl:col-span-7 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900' : 'xl:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2'}>
          {filteredProducts.length === 0 ? (
            <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">لا توجد منتجات مطابقة للبحث الحالي</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('الكل');
                  setOriginFilter('الكل');
                }}
                className="mt-3 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                إعادة ضبط الفلاتر
              </button>
            </div>
          ) : viewMode === 'table' ? (
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-3 font-bold">المنتج</th>
                  <th className="p-3 font-bold">المنشأ</th>
                  <th className="p-3 font-bold">القدرة</th>
                  <th className="p-3 font-bold">الرفع</th>
                  <th className="p-3 font-bold">التصريف</th>
                  <th className="p-3 font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    onClick={() => onSelectProduct(product)}
                    className={`cursor-pointer hover:bg-blue-50/40 dark:hover:bg-slate-800/50 ${
                      selectedProduct?.id === product.id ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="p-3 font-bold text-slate-900 dark:text-white">{product.name}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{product.origin}</td>
                    <td className="p-3 font-mono font-semibold text-blue-700 dark:text-blue-400">{product.powerHp}</td>
                    <td className="p-3">{product.maxHeadM}</td>
                    <td className="p-3">{product.maxFlow}</td>
                    <td className="p-3 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProduct(product);
                          onSendToVideo(product);
                        }}
                        className="rounded bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        فيديو
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCompareIds((prev) =>
                            prev.includes(product.id) ? prev.filter((id) => id !== product.id) : [...prev.slice(-1), product.id],
                          );
                        }}
                        className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        قارن
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            filteredProducts.map((product) => {
              const isSelected = selectedProduct?.id === product.id;
              return (
                <div
                  key={product.id}
                  onClick={() => onSelectProduct(product)}
                  className={`group cursor-pointer rounded-xl border bg-white dark:bg-slate-900 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    isSelected
                      ? 'border-blue-600 ring-1 ring-blue-600 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="relative mb-3 flex h-44 items-center justify-center overflow-hidden rounded-lg bg-white border border-slate-100 dark:border-slate-800 p-2">
                    <img
                      src={product.processedImageUrl || product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {product.category} · {product.origin} · {product.phase}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white line-clamp-1">{product.name}</h3>

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs">
                    <div>
                      <span className="text-slate-400 block">القدرة</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{product.powerHp}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">الرفع</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{product.maxHeadM}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">التصريف</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{product.maxFlow}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProduct(product);
                          onSendToStudio(product);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                      >
                        <Paintbrush className="w-3.5 h-3.5" />
                        خلفية بيضاء
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProduct(product);
                          onSendToVideo(product);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                      >
                        <Clapperboard className="w-3.5 h-3.5" />
                        فيديو
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="مقارنة المواصفات الهندسية"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCompareIds((prev) =>
                            prev.includes(product.id) ? prev.filter((id) => id !== product.id) : [...prev.slice(-1), product.id],
                          );
                        }}
                        className={`rounded-md p-1.5 cursor-pointer ${
                          compareIds.includes(product.id)
                            ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
                            : 'text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700'
                        }`}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="تعديل المنتج"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditForm(product);
                        }}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="نسخ كمنتج جديد"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicate(product);
                        }}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="حذف المنتج"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProduct(product.id);
                        }}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Product Inspector & Instant AI Campaign Card */}
        {selectedProduct && (
          <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 sticky top-20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedProduct.origin} · {selectedProduct.impellerType} · {selectedProduct.inletOutlet}
                </p>
                <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{selectedProduct.name}</h3>
              </div>
              <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                {selectedProduct.powerHp} / {selectedProduct.powerKw}
              </span>
            </div>

            <div className="flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 bg-white p-4 h-52">
              <img
                src={selectedProduct.processedImageUrl || selectedProduct.imageUrl}
                alt={selectedProduct.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{selectedProduct.description}</p>

            {/* Quick Workflow Actions */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onSendToStudio(selectedProduct)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Paintbrush className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                تصميم خلفية بيضاء
              </button>
              <button
                type="button"
                onClick={() => onSendToVideo(selectedProduct, latestCampaign || undefined)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Clapperboard className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                صناعة فيديو مجاني
              </button>
              <button
                type="button"
                onClick={() => onSendToPublish(selectedProduct, latestCampaign || undefined)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                نشر تلقائي
              </button>
            </div>

            {/* Generated AI Copy Preview */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">النص التسويقي المولد بالذكاء الاصطناعي</h4>
                <button
                  type="button"
                  disabled={isGeneratingAll}
                  onClick={() => runAiEverything(selectedProduct)}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  {isGeneratingAll ? 'جاري التوليد...' : 'توليد / تحديث بالذكاء'}
                </button>
              </div>

              {latestCampaign ? (
                <div className="space-y-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>المحرك: {latestCampaign.providerUsed}</span>
                    <span>جاهز للفيس وتيك توك</span>
                  </div>
                  <p className="whitespace-pre-line font-medium text-slate-800 dark:text-slate-100">{latestCampaign.facebookCaption}</p>
                  <p className="text-blue-700 dark:text-blue-400 font-medium">{latestCampaign.hashtags.join(' ')}</p>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  اضغط على "توليد حملة AI للمنتج المحدد" لإنشاء منشور فيسبوك وكابشن تيك توك ونص الفيديو التسويقي تلقائياً.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
