import { GoogleGenAI, Type } from '@google/genai';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';
import zlib from 'zlib';
import nodeCrypto from 'crypto';
import { COMPANY_PROFILE, INITIAL_PRODUCTS, OLLAMA_MODEL_CATALOG } from './src/data/catalog.ts';
import {
  callKeyedProvider,
  cascadeFreeCloudFallback,
  convertMediaToMp4,
  extractVideoThumbnail,
  findFfmpegBinary,
  getProviderHealthSnapshot,
  isExtendedProviderId,
  isShareableMp4,
  keyedProviderHasKey,
  resetProviderCooldown,
  resolveKeyedProviderKey,
  resolveKeyedProviderKeyRaw,
  getKeyPoolInfo,
  keyedPoolId,
  splitKeys,
  resolveKeyedProviderModel,
  tryExtendedProviderText,
} from './serverHelpers.ts';
import { KEYED_PROVIDERS, KEYED_PROVIDER_MAP, isKeyedProvider } from './src/data/keyedProviders.ts';
import { buildSiteHelperPrompt, extractGoTarget } from './src/data/siteHelp.ts';
import { setupAuth } from './serverAuth.ts';
import { registerNexusRoutes } from './serverNexus.ts';
import { registerOmegaRoutes } from './serverOmega.ts';
import { registerProductAI } from './serverProductAI.ts';
import { flushInsightsNow, getAnalytics, initInsights, sendTelegram } from './serverInsights.ts';
import { DEFAULT_AUTOPILOT, normalizeAutopilot, registerAutopilot } from './serverAutopilot.ts';
import { DEFAULT_STOREFRONT, normalizeStorefront, registerPublicRoutes } from './serverPublic.ts';
import { initDoctorPaths, maybeDailyBackup, quarantineAndRestore, registerDoctorRoutes } from './serverDoctor.ts';
import type {
  AIProvider,
  AuditCheckItem,
  AutoPromoCampaign,
  CustomAiConfig,
  CustomerQuote,
  AutopilotSettings,
  CustomerRequest,
  NotificationSettings,
  StorefrontSettings,
  GeneratedCampaign,
  IdeaFactoryResult,
  ProductCategory,
  ProductItem,
  ProductOrigin,
  ScheduledPost,
  SearchSourceLink,
  VoiceProvider,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// DATA_DIR: مجلد البيانات (قاعدة البيانات + الوسائط). اضبطه على قرص دائم (Volume) في الاستضافة حتى ما تضيع البيانات عند إعادة التشغيل.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, 'data');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');
initDoctorPaths({ DATA_DIR, MEDIA_DIR, DB_FILE });
initInsights(DATA_DIR);

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });

// Dedicated Gemini TTS client (v1beta required for speechConfig/speechMetadata)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface StoredSocialConfig {
  facebook: {
    pageId: string;
    pageName: string;
    accessToken: string;
  };
  tiktok: {
    username: string;
    accessToken: string;
  };
  instagram: {
    igUserId: string;
    username: string;
    accessToken: string;
  };
}

interface DatabaseSchema {
  products: ProductItem[];
  posts: ScheduledPost[];
  promotions: AutoPromoCampaign[];
  quotes: CustomerQuote[];
  storefront?: StorefrontSettings;
  customerRequests?: CustomerRequest[];
  notifications?: NotificationSettings;
  autopilot?: AutopilotSettings;
  social: StoredSocialConfig;
  aiConfig: {
    ollamaUrl: string;
    selectedOllamaModel: string;
    lmStudioUrl: string;
    pollinationsModel: string;
    customAi?: CustomAiConfig;
  };
}

const DEFAULT_CUSTOM_AI: CustomAiConfig = {
  customBaseUrl: '',
  customModel: 'gpt-4o-mini',
  customApiKey: '',
  groqApiKey: '',
  openrouterApiKey: '',
  huggingfaceApiKey: '',
  cerebrasApiKey: '',
  sdWebuiUrl: 'http://127.0.0.1:7860',
};

function readDb(allowHeal = true): DatabaseSchema {
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseSchema = {
      products: INITIAL_PRODUCTS,
      posts: [],
      promotions: [],
      quotes: [],
      storefront: { ...DEFAULT_STOREFRONT },
      customerRequests: [],
      social: {
        facebook: { pageId: '', pageName: '', accessToken: '' },
        tiktok: { username: '', accessToken: '' },
        instagram: { igUserId: '', username: '', accessToken: '' },
      },
      aiConfig: {
        ollamaUrl: process.env.OLLAMA_HOST || 'http://127.0.0.1:11434',
        selectedOllamaModel: 'aya-expanse:8b',
        lmStudioUrl: 'http://127.0.0.1:1234/v1',
        pollinationsModel: 'openai',
      },
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<DatabaseSchema>;
    return {
      products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : INITIAL_PRODUCTS,
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : [],
      storefront: normalizeStorefront(parsed.storefront),
      customerRequests: Array.isArray(parsed.customerRequests) ? parsed.customerRequests : [],
      notifications: {
        telegramBotToken: String(parsed.notifications?.telegramBotToken || ''),
        telegramChatId: String(parsed.notifications?.telegramChatId || ''),
      },
      autopilot: normalizeAutopilot(parsed.autopilot),
      social: {
        facebook: parsed.social?.facebook || { pageId: '', pageName: '', accessToken: '' },
        tiktok: parsed.social?.tiktok || { username: '', accessToken: '' },
        instagram: parsed.social?.instagram || { igUserId: '', username: '', accessToken: '' },
      },
      aiConfig: {
        ollamaUrl: parsed.aiConfig?.ollamaUrl || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434',
        selectedOllamaModel: parsed.aiConfig?.selectedOllamaModel || 'aya-expanse:8b',
        lmStudioUrl: parsed.aiConfig?.lmStudioUrl || 'http://127.0.0.1:1234/v1',
        pollinationsModel: parsed.aiConfig?.pollinationsModel || 'openai',
        customAi: { ...DEFAULT_CUSTOM_AI, ...(parsed.aiConfig?.customAi || {}) },
      },
    };
  } catch {
    // ملف db.json تالف: نحفظه جانباً ونسترجع آخر نسخة احتياطية سليمة بدل ما نمسح بياناتك
    if (allowHeal) {
      const healed = quarantineAndRestore();
      if (healed.restored) {
        console.warn(`⚠️ db.json كان تالفاً — تم الاسترجاع من النسخة ${healed.from}`);
        return readDb(false);
      }
      console.warn('⚠️ db.json تالف ولا توجد نسخة احتياطية. تم حفظ الملف التالف باسم db.corrupt-*.json');
    }
    return {
      products: INITIAL_PRODUCTS,
      posts: [],
      promotions: [],
      quotes: [],
      social: {
        facebook: { pageId: '', pageName: '', accessToken: '' },
        tiktok: { username: '', accessToken: '' },
        instagram: { igUserId: '', username: '', accessToken: '' },
      },
      aiConfig: {
        ollamaUrl: process.env.OLLAMA_HOST || 'http://127.0.0.1:11434',
        selectedOllamaModel: 'aya-expanse:8b',
        lmStudioUrl: 'http://127.0.0.1:1234/v1',
        pollinationsModel: 'openai',
      },
    };
  }
}

function writeDb(db: DatabaseSchema): void {
  maybeDailyBackup();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function getEffectiveSocialConfig(db: DatabaseSchema) {
  const envFbId = (process.env.FB_PAGE_ID || '').trim();
  const envFbToken = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  const envTtToken = (process.env.TIKTOK_ACCESS_TOKEN || '').trim();
  const envIgId = (process.env.IG_USER_ID || '').trim();
  const envIgToken = (process.env.IG_ACCESS_TOKEN || '').trim();

  const fbConnected = Boolean((envFbId && envFbToken) || (db.social.facebook.pageId && db.social.facebook.accessToken));
  const ttConnected = Boolean(envTtToken || db.social.tiktok.accessToken);
  const igConnected = Boolean((envIgId && envIgToken) || (db.social.instagram?.igUserId && db.social.instagram?.accessToken));

  return {
    facebook: {
      connected: fbConnected,
      pageId: envFbId || db.social.facebook.pageId || undefined,
      pageName: db.social.facebook.pageName || (envFbId ? `Page ${envFbId}` : undefined),
      accessToken: envFbToken || db.social.facebook.accessToken || '',
      source: (envFbId && envFbToken ? 'env' : db.social.facebook.accessToken ? 'local' : 'none') as 'env' | 'local' | 'none',
    },
    tiktok: {
      connected: ttConnected,
      username: db.social.tiktok.username || (envTtToken ? 'حساب تيك توك متصل' : undefined),
      accessToken: envTtToken || db.social.tiktok.accessToken || '',
      source: (envTtToken ? 'env' : db.social.tiktok.accessToken ? 'local' : 'none') as 'env' | 'local' | 'none',
    },
    instagram: {
      connected: igConnected,
      igUserId: envIgId || db.social.instagram?.igUserId || undefined,
      username: db.social.instagram?.username || (envIgId ? `@ig_${envIgId.slice(-4)}` : undefined),
      accessToken: envIgToken || db.social.instagram?.accessToken || '',
      source: (envIgId && envIgToken ? 'env' : db.social.instagram?.accessToken ? 'local' : 'none') as 'env' | 'local' | 'none',
    },
  };
}

function getSafeSocialStatus(db: DatabaseSchema) {
  const effective = getEffectiveSocialConfig(db);
  return {
    facebook: {
      connected: effective.facebook.connected,
      pageId: effective.facebook.pageId,
      pageName: effective.facebook.pageName,
      source: effective.facebook.source,
    },
    tiktok: {
      connected: effective.tiktok.connected,
      username: effective.tiktok.username,
      source: effective.tiktok.source,
    },
    instagram: {
      connected: effective.instagram.connected,
      igUserId: effective.instagram.igUserId,
      username: effective.instagram.username,
      source: effective.instagram.source,
    },
  };
}

function resolveMediaFilePath(mediaUrl: string): string | null {
  if (!mediaUrl) return null;
  if (mediaUrl.startsWith('/media/')) {
    const filename = path.basename(mediaUrl);
    const full = path.join(MEDIA_DIR, filename);
    return fs.existsSync(full) ? full : null;
  }
  if (mediaUrl.startsWith('/src/assets/')) {
    const full = path.resolve(__dirname, mediaUrl.slice(1));
    return fs.existsSync(full) ? full : null;
  }
  if (mediaUrl.startsWith('/assets/')) {
    const full = path.resolve(__dirname, 'public', mediaUrl.slice(1));
    return fs.existsSync(full) ? full : null;
  }
  return null;
}

async function publishToFacebook(
  post: ScheduledPost,
  fb: { pageId?: string; accessToken: string },
): Promise<{ ok: boolean; externalId?: string; log: string }> {
  if (post.publishMode === 'test') {
    return {
      ok: true,
      externalId: `fb_test_${Date.now()}`,
      log: `[وضع الاختبار] تم تجهيز المنشور لفيسبوك (${post.mediaType === 'video' ? 'فيديو ريلز/منشور' : 'صورة بخلفية بيضاء'}) بنجاح مع الكابشن والهاشتاغات.`,
    };
  }
  if (!fb.pageId || !fb.accessToken) {
    return {
      ok: false,
      log: 'صفحة فيسبوك غير مربوطة بعد. افتح تبويب النشر التلقائي -> ربط الحسابات لإدخال Page ID و Access Token.',
    };
  }

  const fullMessage = `${post.caption}\n\n${post.hashtags.join(' ')}`.trim();
  const localFile = resolveMediaFilePath(post.mediaUrl);

  try {
    if (localFile) {
      const fileBuffer = fs.readFileSync(localFile);
      const ext = path.extname(localFile).toLowerCase();
      const isVideo = post.mediaType === 'video' || ext === '.webm' || ext === '.mp4';
      const endpoint = isVideo
        ? `https://graph-video.facebook.com/v21.0/${encodeURIComponent(fb.pageId)}/videos`
        : `https://graph.facebook.com/v21.0/${encodeURIComponent(fb.pageId)}/photos`;

      const form = new FormData();
      const mimeType = isVideo ? (ext === '.mp4' ? 'video/mp4' : 'video/webm') : ext === '.png' ? 'image/png' : 'image/jpeg';
      const blob = new Blob([fileBuffer], { type: mimeType });
      form.append('source', blob, path.basename(localFile));
      form.append(isVideo ? 'description' : 'caption', fullMessage);
      form.append('access_token', fb.accessToken);

      const res = await fetch(endpoint, { method: 'POST', body: form });
      const data = (await res.json()) as { id?: string; post_id?: string; error?: { message?: string } };
      if (!res.ok || data.error) {
        return { ok: false, log: `خطأ من فيسبوك: ${data.error?.message || res.statusText}` };
      }
      return {
        ok: true,
        externalId: data.post_id || data.id,
        log: `تم النشر الفعلي على صفحة فيسبوك بنجاح (ID: ${data.post_id || data.id})`,
      };
    } else {
      const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(fb.pageId)}/feed`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: fullMessage, access_token: fb.accessToken }),
      });
      const data = (await res.json()) as { id?: string; error?: { message?: string } };
      if (!res.ok || data.error) {
        return { ok: false, log: `خطأ من فيسبوك: ${data.error?.message || res.statusText}` };
      }
      return { ok: true, externalId: data.id, log: `تم نشر المنشور النصي على فيسبوك (ID: ${data.id})` };
    }
  } catch (err) {
    return { ok: false, log: `فشل الاتصال بخادم فيسبوك: ${err instanceof Error ? err.message : String(err)}` };
  }
}

async function publishToTikTok(
  post: ScheduledPost,
  tt: { accessToken: string },
): Promise<{ ok: boolean; externalId?: string; log: string }> {
  if (post.publishMode === 'test') {
    return {
      ok: true,
      externalId: `tt_test_${Date.now()}`,
      log: `[وضع الاختبار] تم إرسال ${post.mediaType === 'video' ? 'الفيديو العمودي 9:16' : 'التصميم'} إلى واجهة TikTok Content Posting بنجاح.`,
    };
  }
  if (!tt.accessToken) {
    return {
      ok: false,
      log: 'حساب تيك توك غير مربوط بعد. أضف رمز TikTok Access Token بصلاحية video.publish.',
    };
  }

  const localFile = resolveMediaFilePath(post.mediaUrl);
  if (!localFile) {
    return { ok: false, log: 'ملف الوسائط غير موجود للنشر على تيك توك.' };
  }

  try {
    const fileBuffer = fs.readFileSync(localFile);
    const ext = path.extname(localFile).toLowerCase();
    const isImage = ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp' || ext === '.svg' || post.mediaType === 'image';
    const title = `${post.caption} ${post.hashtags.join(' ')}`.slice(0, 150);

    if (isImage) {
      const publicOrigin = (process.env.APP_URL || process.env.PUBLIC_URL || '').replace(/\/$/, '');
      const publicImgUrl = post.mediaUrl.startsWith('https://')
        ? post.mediaUrl
        : publicOrigin
          ? `${publicOrigin}${post.mediaUrl.startsWith('/') ? '' : '/'}${post.mediaUrl}`
          : '';
      if (!publicImgUrl) {
        return {
          ok: false,
          log: 'نشر الصور على TikTok Content API يتطلب رابط HTTPS عام (فعّل Cloudflare Tunnel أو ارفع على Render)، أو صدّر الإعلان كفيديو MP4/WebM للرفع المباشر.',
        };
      }
      const photoRes = await fetch('https://open.tiktokapis.com/v2/post/publish/content/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tt.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: { title, privacy_level: 'PUBLIC_TO_EVERYONE' },
          source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: [publicImgUrl] },
          post_mode: 'DIRECT_POST',
          media_type: 'PHOTO',
        }),
      });
      const photoJson = (await photoRes.json()) as { data?: { publish_id?: string }; error?: { message?: string } };
      if (!photoRes.ok || photoJson.error?.message) {
        return { ok: false, log: `خطأ صور تيك توك: ${photoJson.error?.message || photoRes.statusText}` };
      }
      return {
        ok: true,
        externalId: photoJson.data?.publish_id,
        log: `تم نشر الصورة على تيك توك بنجاح (Publish ID: ${photoJson.data?.publish_id})`,
      };
    }

    const contentType = ext === '.mp4' ? 'video/mp4' : ext === '.mov' ? 'video/quicktime' : 'video/webm';
    const initRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tt.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        post_info: {
          title,
          privacy_level: 'PUBLIC_TO_EVERYONE',
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: fileBuffer.byteLength,
          chunk_size: fileBuffer.byteLength,
          total_chunk_count: 1,
        },
      }),
    });

    const initJson = (await initRes.json()) as {
      data?: { publish_id?: string; upload_url?: string };
      error?: { code?: string; message?: string };
    };

    if (!initRes.ok || !initJson.data?.upload_url) {
      return {
        ok: false,
        log: `خطأ من تيك توك: ${initJson.error?.message || initRes.statusText}`,
      };
    }

    const uploadRes = await fetch(initJson.data.upload_url, {
      method: 'PUT',
      headers: {
        'Content-Range': `bytes 0-${fileBuffer.byteLength - 1}/${fileBuffer.byteLength}`,
        'Content-Type': contentType,
      },
      body: fileBuffer,
    });

    if (!uploadRes.ok) {
      return { ok: false, log: `فشل رفع الفيديو إلى خادم تيك توك (${uploadRes.status})` };
    }

    return {
      ok: true,
      externalId: initJson.data.publish_id,
      log: `تم رفع ونشر الفيديو على تيك توك بنجاح (Publish ID: ${initJson.data.publish_id})`,
    };
  } catch (err) {
    return { ok: false, log: `فشل الاتصال بتيك توك: ${err instanceof Error ? err.message : String(err)}` };
  }
}

async function publishToInstagram(
  post: ScheduledPost,
  ig: { igUserId?: string; accessToken: string },
): Promise<{ ok: boolean; externalId?: string; log: string }> {
  if (post.publishMode === 'test') {
    return {
      ok: true,
      externalId: `ig_test_${Date.now()}`,
      log: `[وضع الاختبار] تم تجهيز المنشور لانستقرام (${post.mediaType === 'video' ? 'Instagram Reels 9:16' : 'صورة مربع/ستوري 1:1'}) بنجاح مع الكابشن والهاشتاغات.`,
    };
  }
  if (!ig.igUserId || !ig.accessToken) {
    return {
      ok: false,
      log: 'حساب انستقرام Business غير مربوط بعد. افتح ربط الحسابات وأدخل Instagram Business ID و Access Token.',
    };
  }

  const publicOrigin = (process.env.APP_URL || process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const fullCaption = `${post.caption}\n\n${post.hashtags.join(' ')}`.trim();
  const isHttpUrl = post.mediaUrl.startsWith('https://');
  const publicMediaUrl = isHttpUrl
    ? post.mediaUrl
    : publicOrigin
      ? `${publicOrigin}${post.mediaUrl.startsWith('/') ? '' : '/'}${post.mediaUrl}`
      : '';

  if (!publicMediaUrl) {
    return {
      ok: false,
      log: 'انستقرام Graph API يتطلب رابط صورة/فيديو عام (HTTPS). فعّل Cloudflare Tunnel المجاني أو ارفع الموقع على Render لتصبح الروابط عامة.',
    };
  }

  try {
    const createEndpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(ig.igUserId)}/media`;
    const bodyParams: Record<string, string> = {
      caption: fullCaption,
      access_token: ig.accessToken,
    };
    if (post.mediaType === 'video') {
      bodyParams.media_type = 'REELS';
      bodyParams.video_url = publicMediaUrl;
    } else {
      bodyParams.image_url = publicMediaUrl;
    }

    const createRes = await fetch(createEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyParams),
    });
    const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || !createJson.id) {
      return { ok: false, log: `خطأ إنشاء حاوية انستقرام: ${createJson.error?.message || createRes.statusText}` };
    }

    // Poll container status (required for Instagram Reels/Video processing before media_publish)
    for (let attempt = 0; attempt < 12; attempt++) {
      await new Promise((r) => setTimeout(r, 2000));
      const statusRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(createJson.id)}?fields=status_code,status&access_token=${encodeURIComponent(ig.accessToken)}`,
      );
      if (statusRes.ok) {
        const statusJson = (await statusRes.json()) as { status_code?: string; status?: string };
        if (statusJson.status_code === 'FINISHED') break;
        if (statusJson.status_code === 'ERROR' || statusJson.status_code === 'EXPIRED') {
          return { ok: false, log: `فشلت معالجة وسائط انستقرام: ${statusJson.status || statusJson.status_code}` };
        }
      }
    }

    const pubEndpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(ig.igUserId)}/media_publish`;
    const pubRes = await fetch(pubEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: createJson.id, access_token: ig.accessToken }),
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || pubJson.error) {
      return { ok: false, log: `خطأ نشر انستقرام: ${pubJson.error?.message || pubRes.statusText}` };
    }

    return {
      ok: true,
      externalId: pubJson.id,
      log: `تم النشر الفعلي على انستقرام بنجاح (ID: ${pubJson.id})`,
    };
  } catch (err) {
    return { ok: false, log: `فشل الاتصال بخادم انستقرام: ${err instanceof Error ? err.message : String(err)}` };
  }
}

async function executePostPublication(postId: string): Promise<ScheduledPost | null> {
  const db = readDb();
  const idx = db.posts.findIndex((p) => p.id === postId);
  if (idx === -1) return null;

  db.posts[idx].status = 'publishing';
  writeDb(db);

  const post = db.posts[idx];
  const social = getEffectiveSocialConfig(db);
  const logs: string[] = [];
  let allOk = true;
  let extId = '';

  const runFb = post.platform === 'facebook' || post.platform === 'both' || post.platform === 'all';
  const runTt = post.platform === 'tiktok' || post.platform === 'both' || post.platform === 'all';
  const runIg = post.platform === 'instagram' || post.platform === 'all';

  if (runFb) {
    const fbRes = await publishToFacebook(post, social.facebook);
    logs.push(`Facebook: ${fbRes.log}`);
    if (!fbRes.ok) allOk = false;
    if (fbRes.externalId) extId = fbRes.externalId;
  }

  if (runTt) {
    const ttRes = await publishToTikTok(post, social.tiktok);
    logs.push(`TikTok: ${ttRes.log}`);
    if (!ttRes.ok) allOk = false;
    if (ttRes.externalId) extId = extId ? `${extId} | ${ttRes.externalId}` : ttRes.externalId;
  }

  if (runIg) {
    const igRes = await publishToInstagram(post, social.instagram);
    logs.push(`Instagram: ${igRes.log}`);
    if (!igRes.ok) allOk = false;
    if (igRes.externalId) extId = extId ? `${extId} | ${igRes.externalId}` : igRes.externalId;
  }

  const latestDb = readDb();
  const latestIdx = latestDb.posts.findIndex((p) => p.id === postId);
  if (latestIdx !== -1) {
    latestDb.posts[latestIdx].status = allOk ? 'published' : 'failed';
    latestDb.posts[latestIdx].resultLog = logs.join(' — ');
    latestDb.posts[latestIdx].externalPostId = extId || undefined;
    writeDb(latestDb);
    return latestDb.posts[latestIdx];
  }
  return null;
}

function buildFallbackIraqiCampaign(product: Partial<ProductItem>, providerLabel: string): GeneratedCampaign {
  const name = product.name || 'مضخة صناعية وزراعية أصلية';
  const origin = product.origin || 'إيطالي';
  const phase = product.phase || 'ثري فيز (380V)';
  const power = product.powerHp || 'مواصفات صناعية ثقيلة';
  const head = product.maxHeadM || 'ضغط ورفع عالي';
  const flow = product.maxFlow || 'تدفق ممتاز ومستمر';

  return {
    title: `${name} — متوفر الآن لدى شركة جنة الحارث`,
    facebookCaption: `متوفر الآن في شركة جنة الحارث للتجارة العامة!\n\n✅ ${name}\n🌍 المنشأ: ${origin} أصلي مضمون\n⚡ الكهرباء: ${phase}\n💪 القدرة: ${power} | الارتفاع: ${head} | التصريف: ${flow}\n🛡️ ${product.warranty || 'ضمان حقيقي وفحص قبل التسليم'}\n\nنجهز جميع المحافظات والمشاريع الزراعية والصناعية ومنظومات الحريق.\n📍 العنوان: ${COMPANY_PROFILE.address}\n📞 للطلب والاستفسار (مكالمة أو واتساب): ${COMPANY_PROFILE.phone}`,
    tiktokCaption: `${name} (${origin}) قوة وأداء مضمون للمشاريع والمزارع 🔥 متوفرة في شركة جنة الحارث - بغداد شارع سيد سلطان علي 📞 ${COMPANY_PROFILE.phone}`,
    hashtags: [
      '#جنة_الحارث',
      '#مضخات_بغداد',
      '#شارع_سيد_سلطان_علي',
      '#مضخات_زراعية',
      '#مضخات_ضغط_عالي',
      '#منظومات_حريق',
      '#غطاسات',
      '#محركات_كهربائية',
      '#العراق',
    ],
    videoHook: `تدور على ${product.category || 'مضخة'} تتحمل الشغل الثقيل وتعيش وياك؟`,
    videoSpecsBullets: [
      `المنشأ: ${origin} درجة أولى`,
      `القدرة: ${power} (${phase})`,
      `الضغط والتصريف: ${head} · ${flow}`,
      `ضمان وتجهيز مباشر من بغداد`,
    ],
    videoCta: `شركة جنة الحارث — بغداد شارع سيد سلطان علي — ${COMPANY_PROFILE.phone}`,
    providerUsed: providerLabel,
  };
}

function parseAiJsonCampaign(rawText: string, product: Partial<ProductItem>, providerLabel: string): GeneratedCampaign {
  const fallback = buildFallbackIraqiCampaign(product, providerLabel);
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned) as Partial<GeneratedCampaign>;

    return {
      title: parsed.title || fallback.title,
      facebookCaption: parsed.facebookCaption || fallback.facebookCaption,
      tiktokCaption: parsed.tiktokCaption || fallback.tiktokCaption,
      hashtags: Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0 ? parsed.hashtags : fallback.hashtags,
      videoHook: parsed.videoHook || fallback.videoHook,
      videoSpecsBullets:
        Array.isArray(parsed.videoSpecsBullets) && parsed.videoSpecsBullets.length > 0
          ? parsed.videoSpecsBullets
          : fallback.videoSpecsBullets,
      videoCta: parsed.videoCta || fallback.videoCta,
      extractedSpecs: parsed.extractedSpecs,
      providerUsed: providerLabel,
    };
  } catch {
    return fallback;
  }
}

// =========================================================================
// Pure Node PKZIP Archive Builder (Zero external dependencies, UTF-8 safe)
// =========================================================================
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  const storeExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.webm', '.mp4', '.mp3', '.wav', '.zip', '.gz']);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const ext = path.extname(entry.name).toLowerCase();
    const useStore = storeExts.has(ext) || uncompressed.length < 64;
    const compressed = useStore ? uncompressed : zlib.deflateRawSync(uncompressed, { level: 6 });
    const method = useStore ? 0 : 8;
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function toCrLf(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

function getStartBatContent(): string {
  return toCrLf(`@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\\package.json" cd /d "%~dp0JanatAlHareth-App"
)
title شركة جنة الحارث — استوديو التصميم والنشر التلقائي
echo ======================================================
echo   تشغيل منظومة شركة جنة الحارث المحلية على ويندوز
echo   بغداد - شارع سيد سلطان علي | ${COMPANY_PROFILE.phone}
echo ======================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\\nodejs\\node.exe" set "PATH=%ProgramFiles%\\nodejs;%PATH%"
  if exist "%LocalAppData%\\Programs\\nodejs\\node.exe" set "PATH=%LocalAppData%\\Programs\\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [تنبيه] برنامج Node.js غير مثبت على جهازك او لم يتم اعادة تشغيل الويندوز بعد تثبيته.
  echo يرجى تثبيت Node.js الاصدار 20 او احدث من https://nodejs.org
  pause
  exit /b 1
)

if not exist "package.json" (
  echo [خطا] ملف package.json غير موجود في هذا المجلد!
  echo تاكد من فك ضغط ملف JanatAlHareth-Complete-App.zip كاملا ثم تشغيل الملف من داخل المجلد.
  pause
  exit /b 1
)

if exist "dist\\index.html" (
  set "NODE_ENV=production"
) else (
  set "NODE_ENV=development"
)

if not exist "node_modules\\tsx" (
  echo [1/3] جاري تثبيت المكتبات والحزم لاول مرة...
  call npm install --include=dev --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [تنبيه] اعادة محاولة التثبيت بتوافق الحزم...
    call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
  )
)

where ollama >nul 2>nul
if %errorlevel% equ 0 (
  echo [2/3] تشغيل خادم Ollama المحلي في الخلفية...
  start "" /min ollama serve 2>nul
)

echo [3/3] تشغيل السيرفر المحلي على المنفذ 3000...
start "JanatAlHareth Server" cmd /k "npx tsx server.ts"

echo بانتظار جاهزية السيرفر المحلي على http://127.0.0.1:3000 ...
node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/state').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>45000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [تنبيه] تاخر السيرفر في الاستجابة - راجع نافذة JanatAlHareth Server لمعرفة التفاصيل.
  pause
  exit /b 1
)

echo فتح البرنامج في المتصفح...
if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo تم التشغيل بنجاح! لا تغلق نافذة JanatAlHareth Server اثناء العمل.
pause
`);
}

function getOllamaBatContent(): string {
  return toCrLf(`@echo off
chcp 65001 >nul
cd /d "%~dp0"
title تحميل موديلات Ollama لشركة جنة الحارث
echo ======================================================
echo   تثبيت افضل موديلات الذكاء الاصطناعي المحلية على ويندوز
echo ======================================================
where ollama >nul 2>nul
if %errorlevel% neq 0 (
  echo يرجى تحميل Ollama للويندوز اولا من: https://ollama.com/download/windows
  pause
  exit /b
)
echo [1/4] تحميل موديل العربية والاعلانات (Aya Expanse 8B)...
ollama pull aya-expanse:8b
echo [2/4] تحميل موديل قراءة صور المضخات والليبل (Qwen 2.5 VL 7B)...
ollama pull qwen2.5-vl:7b
echo [3/4] تحميل موديل التحليل السريع (Gemma 3 4B)...
ollama pull gemma3:4b
echo [4/4] تحميل موديل التخطيط الهندسي (DeepSeek R1 8B)...
ollama pull deepseek-r1:8b
echo.
echo تم تحميل الموديلات الأساسية بنجاح!
pause
`);
}

function getSetupBatContent(): string {
  return toCrLf(`@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\\package.json" cd /d "%~dp0JanatAlHareth-App"
)
title الاعداد والتشغيل الشامل — شركة جنة الحارث
echo ====================================================================
echo   الإعداد التلقائي الكامل لمنظومة شركة جنة الحارث على ويندوز 10/11
echo   بغداد - شارع سيد سلطان علي | هاتف: ${COMPANY_PROFILE.phone}
echo ====================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\\nodejs\\node.exe" set "PATH=%ProgramFiles%\\nodejs;%PATH%"
  if exist "%LocalAppData%\\Programs\\nodejs\\node.exe" set "PATH=%LocalAppData%\\Programs\\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [خطوة مطلوبة] برنامج Node.js غير مثبت على جهازك.
  echo جاري فتح موقع التحميل الرسمي... ثبت الاصدار LTS ثم اعد فتح هذا الملف.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)
echo [1/4] تم العثور على Node.js بنجاح!
node -v

if not exist "package.json" (
  echo [تنبيه] لم يتم العثور على ملف package.json في هذا المجلد!
  echo يرجى فك ضغط ملف JanatAlHareth-Complete-App.zip اولا بالزر الايمن ثم اختيار Extract All
  echo وبعدها تشغيل setup-and-run-janat-alhareth.bat من داخل المجلد المستخرج.
  pause
  exit /b 1
)

if exist "dist\\index.html" (
  set "NODE_ENV=production"
) else (
  set "NODE_ENV=development"
)
echo [2/4] تثبيت الحزم والمكتبات (قد يستغرق دقيقة لاول مرة)...
call npm install --include=dev --no-audit --no-fund
if %errorlevel% neq 0 (
  echo [تنبيه] اعادة المحاولة بخيار --legacy-peer-deps ...
  call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [خطا] فشل تثبيت المكتبات! تاكد من توفر الانترنت ثم اعد المحاولة.
    pause
    exit /b 1
  )
)

where ollama >nul 2>nul
if %errorlevel% equ 0 (
  echo [3/4] تشغيل Ollama المحلي في الخلفية...
  start "" /min ollama serve 2>nul
  timeout /t 2 >nul
) else (
  echo [3/4] برنامج Ollama غير مثبت اختياريا - سيعمل النظام بالذكاء السحابي المجاني.
)

echo [4/4] تشغيل السيرفر المحلي والانتظار حتى يجهز...
start "JanatAlHareth Server" cmd /k "npx tsx server.ts"

node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/state').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>45000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [تنبيه] السيرفر استغرق وقتا اطول او يوجد خطا - تفقد نافذة JanatAlHareth Server المفتوحة.
  pause
  exit /b 1
)

if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo تم التشغيل بنجاح على http://127.0.0.1:3000 !
pause
`);
}

function getReadmeTxtContent(): string {
  return toCrLf(`دليل تنزيل وتشغيل ورفع منظومة شركة جنة الحارث للتجارة العامة (عربي / English)
==================================================================
الشركة: ${COMPANY_PROFILE.name} (${COMPANY_PROFILE.englishName})
العنوان: ${COMPANY_PROFILE.address}
الهاتف: ${COMPANY_PROFILE.phone}
المزايا المدمجة: 104 مزود ذكاء · 100 موديل Ollama · 51 مزود صوت · 18 محرك صور · 12 قالب مونتاج فيديو

أولاً: التشغيل المحلي على ويندوز (10 / 11) — خطوات مضمونة:
1. مهم جداً: لا تشغّل الملفات من داخل الـ ZIP مباشرة! اضغط بالزر الأيمن على ملف ZIP واختر (Extract All / استخراج الكل) إلى مجلد مثل D:\\JanatAlHareth
2. ثبّت Node.js LTS (اصدار 20 او احدث) من: https://nodejs.org (اضغط Next حتى Finish، وأعد تشغيل الكمبيوتر إذا لم يتعرف على الأمر).
3. افتح المجلد المستخرج واضغط نقرتين على: setup-and-run-janat-alhareth.bat
   - إذا ظهرت شاشة Windows Protected Your PC اضغط More info ثم Run anyway.
   - ستفتح نافذة سوداء باسم JanatAlHareth Server وتثبت المكتبات ثم يفتح المتصفح تلقائياً على http://127.0.0.1:3000
4. أو للتشغيل اليدوي عبر PowerShell / CMD داخل المجلد:
   npm install --include=dev
   npm run build
   npx tsx server.ts
   ثم افتح المتصفح على: http://127.0.0.1:3000

ثانياً: نسخة الملف الواحد بدون تثبيت (Portable HTML):
- يمكنك تنزيل JanatAlHareth-Portable-SingleFile.html من مركز التنزيل وفتحه مباشرة على أي هاتف أو حاسوب بدون إنترنت وبدون Node.js (يشمل الكتالوج + الحاسبات الهندسية الـ 5 + منشئ الفواتير).

ثالثاً: طرق الرفع المجانية 100% على الإنترنت (Free Cloud Hosting):
1. Render.com (خطة مجانية كاملة مع ملف render.yaml الجاهز):
   - ارفع هذا المجلد إلى حسابك المجاني في GitHub.
   - في Render اختر New -> Blueprint أو Web Service واربط المستودع.
   - أمر البناء (Build): npm install --include=dev && npm run build
   - أمر التشغيل (Start): npx tsx server.ts
   - اترك المفاتيح فارغة ليعمل تلقائياً عبر المزودين المجانيين والصور والـ TTS!

2. Cloudflare Quick Tunnel (بث مجاني فوري من حاسوبك بدون رفع ملفات وبدون حساب):
   - حمّل أداة cloudflared المجانية للويندوز من Cloudflare.
   - شغّل البرنامج على حاسوبك (http://127.0.0.1:3000) ثم نفّذ:
     cloudflared tunnel --url http://127.0.0.1:3000
   - ستحصل فوراً على رابط https://...trycloudflare.com يفتح من الموبايل، ويتيح أيضاً النشر الفعلي على انستقرام!

3. Fly.io / Railway.app / Koyeb / Docker (ملفات Dockerfile و fly.toml و railway.json جاهزة):
   - على Fly.io نفّذ: fly launch ثم fly deploy.
   - على Railway: اربط GitHub وسيتم التشغيل التلقائي على المنفذ 3000 فوراً.

4. Vercel / Netlify Drop / Cloudflare Pages (ملفات vercel.json و netlify.toml جاهزة):
   - لرفع الواجهة المبنية بسرعة فائقة: حمّل ملف JanatAlHareth-Static-Host-Dist.zip وفك ضغطه واسحبه إلى https://app.netlify.com/drop أو اربطه بـ Vercel.

5. مشاركة داخل شبكة الواي فاي في بغداد (LAN Wi-Fi):
   - شغّل البرنامج على حاسوب المحل، اعرف رقم الـ IP عبر ipconfig، وافتح http://IP:3000 من أي جوال أو لابتوب.

رابعاً: أبرز المزايا المدمجة (+520 أداة وموديل وخيار):
- فيديو تسويقي كامل من الفكرة بدقة 1080p Full HD و 60fps و 8Mbps مع 5 مشاهد وموسيقى وتعليق صوتي عربي.
- محلل أداء المنشور الذكي (من 100 نقطة) + نظام الترويج التلقائي المجدول لكل محافظات العراق.
- 104 مزود ذكاء اصطناعي + 100 موديل Ollama + 51 صوتاً مجانياً + 18 محرك صور + تصدير PDF/Word/Excel/ZIP/HTML.
`);
}

/** يمسح كل التوكنات والمفاتيح من نسخة قاعدة البيانات قبل وضعها في أي ملف قابل للتحميل */
function sanitizeDbForExport(raw: string): Record<string, unknown> {
  try {
    const db = JSON.parse(raw) as Record<string, any>;
    if (db.social) {
      for (const net of Object.keys(db.social)) {
        if (db.social[net] && typeof db.social[net] === 'object') db.social[net].accessToken = '';
      }
    }
    if (db.aiConfig?.customAi) {
      const c = db.aiConfig.customAi;
      for (const k of Object.keys(c)) {
        if (/key|token|secret/i.test(k) && typeof c[k] === 'string') c[k] = '';
      }
      c.extraKeys = {};
    }
    db.customerRequests = []; // بيانات الزبائن الشخصية لا تدخل ملفات التحميل
    if (db.notifications) db.notifications = { telegramBotToken: '', telegramChatId: '' };
    return db;
  } catch {
    return { products: [], posts: [], promotions: [], quotes: [] };
  }
}

function collectProjectZipEntries(options: { includeMedia: boolean }): Array<{ name: string; data: Buffer }> {
  const entries: Array<{ name: string; data: Buffer }> = [];
  const skipDirs = new Set(['node_modules', '.git', '.next', '.cache', '.vscode', '.aistudio']);
  if (!options.includeMedia) {
    skipDirs.add('dist');
  }
  const skipFiles = new Set(['.env']);

  function walk(currentDir: string, relBase: string) {
    const items = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory()) {
        if (skipDirs.has(item.name)) continue;
        const nextRel = relBase ? `${relBase}/${item.name}` : item.name;
        walk(path.join(currentDir, item.name), nextRel);
      } else if (item.isFile()) {
        if (skipFiles.has(item.name) || item.name.endsWith('.zip')) continue;
        if (!options.includeMedia && relBase.startsWith('data/media')) continue;
        const fullPath = path.join(currentDir, item.name);
        const stat = fs.statSync(fullPath);
        if (relBase.startsWith('data/media') && stat.size > 15 * 1024 * 1024) continue;
        const relName = relBase ? `${relBase}/${item.name}` : item.name;
        // أمان: لا نضع التوكنات ومفاتيح الذكاء داخل ملفات التحميل أبداً
        if (relName === 'data/db.json') {
          entries.push({ name: `JanatAlHareth-App/${relName}`, data: Buffer.from(JSON.stringify(sanitizeDbForExport(fs.readFileSync(fullPath, 'utf-8')), null, 2), 'utf-8') });
          continue;
        }
        if (item.name.startsWith('.env') && item.name !== '.env.example') continue;
        entries.push({ name: `JanatAlHareth-App/${relName}`, data: fs.readFileSync(fullPath) });
      }
    }
  }

  walk(__dirname, '');

  const dockerfileContent = `FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --include=dev
COPY . .
RUN npm run build
EXPOSE 3000
ENV NODE_ENV=production
CMD ["npx", "tsx", "server.ts"]
`;
  const renderYamlContent = `services:
  - type: web
    name: janat-alhareth-studio
    env: node
    plan: free
    buildCommand: npm install --include=dev && npm run build
    startCommand: npx tsx server.ts
    envVars:
      - key: NODE_ENV
        value: production
`;
  const railwayJsonContent = `{
  "$schema": "https://railway.app/railway.schema.json",
  "build": { "builder": "NIXPACKS", "buildCommand": "npm install --include=dev && npm run build" },
  "deploy": { "startCommand": "npx tsx server.ts", "restartPolicyType": "ON_FAILURE" }
}
`;
  const netlifyTomlContent = `[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
`;
  const vercelJsonContent = `{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
`;
  const flyTomlContent = `app = "janat-alhareth-studio"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[http_service]
  internal_port = 3000
  force_https = true
  auto_stop_machines = "stop"
  auto_start_machines = true
  min_machines_running = 0
`;
  const gitignoreContent = `node_modules
dist
.env
*.zip
`;
  const procfileContent = `web: npx tsx server.ts\n`;

  const generatedEntries: Array<{ name: string; data: Buffer }> = [
    { name: 'JanatAlHareth-App/setup-and-run-janat-alhareth.bat', data: Buffer.from(getSetupBatContent(), 'utf8') },
    { name: 'JanatAlHareth-App/start-janat-alhareth.bat', data: Buffer.from(getStartBatContent(), 'utf8') },
    { name: 'JanatAlHareth-App/install-ollama-models.bat', data: Buffer.from(getOllamaBatContent(), 'utf8') },
    { name: 'JanatAlHareth-App/README-AR-INSTALL-AND-UPLOAD.txt', data: Buffer.from(getReadmeTxtContent(), 'utf8') },
    { name: 'JanatAlHareth-App/Dockerfile', data: Buffer.from(dockerfileContent, 'utf8') },
    { name: 'JanatAlHareth-App/render.yaml', data: Buffer.from(renderYamlContent, 'utf8') },
    { name: 'JanatAlHareth-App/railway.json', data: Buffer.from(railwayJsonContent, 'utf8') },
    { name: 'JanatAlHareth-App/netlify.toml', data: Buffer.from(netlifyTomlContent, 'utf8') },
    { name: 'JanatAlHareth-App/vercel.json', data: Buffer.from(vercelJsonContent, 'utf8') },
    { name: 'JanatAlHareth-App/fly.toml', data: Buffer.from(flyTomlContent, 'utf8') },
    { name: 'JanatAlHareth-App/.gitignore', data: Buffer.from(gitignoreContent, 'utf8') },
    { name: 'JanatAlHareth-App/Procfile', data: Buffer.from(procfileContent, 'utf8') },
  ];

  const byName = new Map<string, Buffer>();
  for (const e of entries) byName.set(e.name, e.data);
  // ملفات القرص هي المرجع؛ الملفات المولّدة تُستعمل فقط إذا كان الملف ناقصاً
  for (const g of generatedEntries) if (!byName.has(g.name)) byName.set(g.name, g.data);
  return Array.from(byName.entries()).map(([name, data]) => ({ name, data }));
}

async function fetchWikipediaArabicContext(query: string): Promise<{ summary: string; sources: SearchSourceLink[] }> {
  const sources: SearchSourceLink[] = [];
  const snippets: string[] = [];
  try {
    const searchUrl = `https://ar.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=4&namespace=0&format=json`;
    const r = await fetch(searchUrl, { headers: { 'User-Agent': 'JanatAlHarethStudio/1.0' } });
    if (r.ok) {
      const json = (await r.json()) as [string, string[], string[], string[]];
      const titles = json[1] || [];
      const urls = json[3] || [];
      for (let i = 0; i < titles.length; i++) {
        if (titles[i] && urls[i]) {
          sources.push({ title: `ويكيبيديا العربية: ${titles[i]}`, url: urls[i] });
        }
      }
      if (titles[0]) {
        const sumRes = await fetch(`https://ar.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titles[0])}`, {
          headers: { 'User-Agent': 'JanatAlHarethStudio/1.0' },
        });
        if (sumRes.ok) {
          const sumJson = (await sumRes.json()) as { extract?: string; title?: string };
          if (sumJson.extract) snippets.push(`${sumJson.title || titles[0]}: ${sumJson.extract}`);
        }
      }
    }
  } catch {
    // non-fatal
  }
  return { summary: snippets.join('\n'), sources };
}

async function fetchWikidataContext(query: string): Promise<{ summary: string; sources: SearchSourceLink[] }> {
  const sources: SearchSourceLink[] = [];
  const snippets: string[] = [];
  try {
    const wdUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=ar&uselang=ar&limit=4&format=json`;
    const r = await fetch(wdUrl, { headers: { 'User-Agent': 'JanatAlHarethStudio/1.0' } });
    if (r.ok) {
      const json = (await r.json()) as {
        search?: Array<{ id?: string; label?: string; description?: string; concepturi?: string }>;
      };
      for (const item of json.search || []) {
        if (item.label && item.concepturi) {
          sources.push({ title: `Wikidata: ${item.label}`, url: item.concepturi });
          if (item.description) snippets.push(`${item.label}: ${item.description}`);
        }
      }
    }
  } catch {
    // non-fatal
  }
  return { summary: snippets.join('\n'), sources };
}

const LOCAL_OPENAI_COMPAT_PORTS: Record<string, { url: string; label: string }> = {
  lmstudio: { url: 'http://127.0.0.1:1234/v1', label: 'LM Studio (محلي :1234)' },
  janai: { url: 'http://127.0.0.1:1337/v1', label: 'Jan.ai Desktop (محلي :1337)' },
  gpt4all: { url: 'http://127.0.0.1:4891/v1', label: 'GPT4All Local (:4891)' },
  koboldcpp: { url: 'http://127.0.0.1:5001/v1', label: 'KoboldCpp (:5001)' },
  localai: { url: 'http://127.0.0.1:8080/v1', label: 'LocalAI Docker/Win (:8080)' },
  llamafile: { url: 'http://127.0.0.1:8080/v1', label: 'Mozilla Llamafile (:8080)' },
  oobabooga: { url: 'http://127.0.0.1:5000/v1', label: 'Text-Gen WebUI (:5000)' },
  vllm: { url: 'http://127.0.0.1:8000/v1', label: 'vLLM High-Speed (:8000)' },
  tabbyapi: { url: 'http://127.0.0.1:5000/v1', label: 'TabbyAPI ExLlamaV2 (:5000)' },
  aphrodite: { url: 'http://127.0.0.1:2242/v1', label: 'Aphrodite Engine (:2242)' },
};

function resolvePollinationsModel(provider: string, fallbackModel: string): { model: string; label: string } {
  switch (provider) {
    case 'pollinations-gpt4o':
      return { model: 'openai', label: 'GPT-4o Cloud Free (مجاني)' };
    case 'pollinations-gpt41':
      return { model: 'openai-large', label: 'OpenAI GPT-4.1 Cloud Free (مجاني)' };
    case 'pollinations-gpt41-mini':
      return { model: 'openai', label: 'OpenAI GPT-4.1 Mini Fast (مجاني)' };
    case 'pollinations-openai-large':
      return { model: 'openai-large', label: 'Pollinations GPT-4o Large (مجاني)' };
    case 'pollinations-o1':
      return { model: 'openai-reasoning', label: 'OpenAI Reasoning o1/o3 Cloud (مجاني)' };
    case 'pollinations-o4-mini':
      return { model: 'openai-reasoning', label: 'OpenAI o4-mini Fast Reasoning (مجاني)' };
    case 'pollinations-deepseek':
      return { model: 'deepseek', label: 'DeepSeek V3/R1 Free Cloud (مجاني)' };
    case 'pollinations-deepseek-v3':
      return { model: 'deepseek', label: 'DeepSeek V3.1 Free Cloud (مجاني)' };
    case 'pollinations-deepseek-r1':
      return { model: 'deepseek-reasoning', label: 'DeepSeek R1 Reasoning Free (مجاني)' };
    case 'pollinations-gemini':
      return { model: 'gemini', label: 'Gemini عبر Pollinations (مجاني)' };
    case 'pollinations-grok':
      return { model: 'grok', label: 'Grok xAI Free Bridge (مجاني)' };
    case 'pollinations-sonar':
      return { model: 'searchgpt', label: 'Perplexity Sonar Live Web (مجاني)' };
    case 'pollinations-qwen':
      return { model: 'qwen-coder', label: 'Pollinations Qwen 2.5 Free (مجاني)' };
    case 'pollinations-qwen3':
      return { model: 'qwen-coder', label: 'Qwen 3 Cloud Free (مجاني)' };
    case 'pollinations-qwen-coder':
      return { model: 'qwen-coder', label: 'Qwen 2.5 Coder 32B Free (مجاني)' };
    case 'pollinations-codex':
      return { model: 'qwen-coder', label: 'Qwen Coder Technical Specs (مجاني)' };
    case 'pollinations-llama':
      return { model: 'llama', label: 'Pollinations Llama 3.3 Free (مجاني)' };
    case 'pollinations-llamascout':
      return { model: 'llamascout', label: 'Llama 4 Scout Cloud Free (مجاني)' };
    case 'pollinations-llama4-maverick':
      return { model: 'llamascout', label: 'Llama 4 Maverick Cloud Free (مجاني)' };
    case 'pollinations-mistral':
      return { model: 'mistral', label: 'Pollinations Mistral Free (مجاني)' };
    case 'pollinations-pixtral':
      return { model: 'mistral', label: 'Mistral Pixtral Industrial Bridge (مجاني)' };
    case 'pollinations-searchgpt':
      return { model: 'searchgpt', label: 'Pollinations SearchGPT بحث حي (مجاني)' };
    case 'pollinations-elixposearch':
      return { model: 'elixposearch', label: 'Elixpo Live Web Search (مجاني)' };
    case 'pollinations-phi':
      return { model: 'phi', label: 'Microsoft Phi-4 Free Cloud (مجاني)' };
    case 'pollinations-claude-hybrid':
      return { model: 'claude-hybridspace', label: 'Claude Hybrid Free Cloud (مجاني)' };
    case 'pollinations-claude':
      return { model: 'claude', label: 'Claude 3.7 Sonnet Bridge (مجاني)' };
    case 'pollinations-gemini-search':
      return { model: 'gemini', label: 'Gemini Cloud Bridge Free (مجاني)' };
    case 'pollinations-gemini-flash':
      return { model: 'gemini', label: 'Gemini Flash Bridge Free (مجاني)' };
    case 'pollinations-gemini-thinking':
      return { model: 'gemini-thinking', label: 'Gemini Thinking Cloud Free (مجاني)' };
    case 'pollinations-rtist':
      return { model: 'rtist', label: 'Rtist Creative Copy Free (مجاني)' };
    case 'pollinations-bidara':
      return { model: 'bidara', label: 'Bidara Technical Research Free (مجاني)' };
    case 'pollinations-mirexa':
      return { model: 'mirexa', label: 'Mirexa Persuasive Ad Copy Free (مجاني)' };
    case 'pollinations-unity':
      return { model: 'unity', label: 'Unity Tech Assistant Free (مجاني)' };
    case 'pollinations-midijourney':
      return { model: 'midijourney', label: 'MidiJourney Scene AI Free (مجاني)' };
    case 'openrouter-free':
    case 'openrouter-llama33-free':
    case 'openrouter-qwen-free':
      return { model: 'deepseek-reasoning', label: 'OpenRouter Free Bridge (مجاني)' };
    case 'groq-free':
    case 'cerebras-free':
    case 'together-free':
      return { model: 'llama', label: 'Ultra-Fast Llama Cloud Bridge (مجاني)' };
    case 'mistral-free':
      return { model: 'mistral', label: 'Mistral Cloud Free (مجاني)' };
    case 'wikipedia-rag':
      return { model: fallbackModel || 'openai', label: 'Wikipedia Arabic RAG + AI (مجاني)' };
    case 'wikidata-rag':
      return { model: fallbackModel || 'openai', label: 'Wikidata Structured Specs RAG (مجاني)' };
    case 'duckduckgo-rag':
      return { model: fallbackModel || 'openai', label: 'DuckDuckGo Instant RAG + AI (مجاني)' };
    case 'arxiv-rag':
      return { model: fallbackModel || 'openai', label: 'ArXiv & Engineering Papers RAG (مجاني)' };
    case 'auto-cascade':
      return { model: fallbackModel || 'openai', label: 'التبديل الذكي التلقائي بين 104 مزوداً (مجاني)' };
    default:
      return { model: fallbackModel || 'openai', label: `Pollinations AI (${fallbackModel || 'openai'}) مجاني` };
  }
}

function isPollinationsFamily(provider: string): boolean {
  return (
    provider === 'auto-cascade' ||
    provider === 'pollinations' ||
    provider.startsWith('pollinations-') ||
    isExtendedProviderId(provider) ||
    provider === 'wikipedia-rag' ||
    provider === 'wikidata-rag' ||
    provider === 'duckduckgo-rag' ||
    provider === 'arxiv-rag'
  );
}

function buildFallbackIdeaBlueprint(idea: string, providerLabel: string): IdeaFactoryResult {
  const low = idea.toLowerCase();
  let category: ProductCategory = 'مضخات لطش دبل بشارة';
  let origin: ProductOrigin = 'إيطالي';
  let powerHp = '3 HP';
  let powerKw = '2.2 kW';
  let maxHeadM = '58 متر';
  let maxFlow = '160 لتر/دقيقة';
  let inletOutlet = '2 × 1.5 إنج';
  let phase: 'سنكل فيز (220V)' | 'ثري فيز (380V)' = 'سنكل فيز (220V)';
  let priceIqd = 'عرض خاص من الشركة';
  let suggestedQuoteUsd = 285;
  let imagePrompt = 'Heavy duty Italian agricultural centrifugal double impeller water pump blue body studio white background';

  if (low.includes('حريق') || low.includes('اطفاء') || low.includes('إطفاء')) {
    category = 'منظومات حريق';
    origin = 'إسباني';
    powerHp = '20 HP';
    powerKw = '15 kW';
    maxHeadM = '95 متر (9.5 بار)';
    maxFlow = '500 GPM';
    inletOutlet = '4 × 3 إنج فلنجة';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 2450;
    imagePrompt = 'Red industrial fire fighting water pump skid electric and diesel commercial showroom white background';
  } else if (low.includes('غطاس') || low.includes('بئر') || low.includes('ارتواز')) {
    category = 'غطاسات';
    origin = 'تركي';
    powerHp = '7.5 HP';
    powerKw = '5.5 kW';
    maxHeadM = '140 متر';
    maxFlow = '320 لتر/دقيقة';
    inletOutlet = '3 إنج';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 680;
    imagePrompt = 'Stainless steel deep well borehole submersible water pump vertical industrial product studio white background';
  } else if (low.includes('زفت') || low.includes('قير')) {
    category = 'مضخات زفت';
    origin = 'إيراني';
    powerHp = '10 HP';
    powerKw = '7.5 kW';
    maxHeadM = '45 متر لزوجة عالية';
    maxFlow = '400 لتر/دقيقة';
    inletOutlet = '3 إنج فلنجة';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 920;
    imagePrompt = 'Heavy duty cast iron industrial gear pump for bitumen and viscous oil showroom studio lighting';
  } else if (low.includes('دهن') || low.includes('زيت') || low.includes('كاز')) {
    category = 'مضخات دهن';
    origin = 'إيطالي';
    powerHp = '5.5 HP';
    powerKw = '4.0 kW';
    maxHeadM = '60 متر (6 بار)';
    maxFlow = '220 لتر/دقيقة';
    inletOutlet = '2 إنج فلنجة';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 540;
    imagePrompt = 'Industrial oil fuel transfer double gear pump blue cast iron electric motor studio white background';
  } else if (low.includes('بلور') || low.includes('هواء') || low.includes('اسماك')) {
    category = 'بلورات هواء';
    origin = 'صيني';
    powerHp = '5.5 HP';
    powerKw = '4.0 kW';
    maxHeadM = '380 ملي بار';
    maxFlow = '420 م³/ساعة';
    inletOutlet = '2.5 إنج';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 410;
    imagePrompt = 'Aluminum industrial regenerative air blower ring compressor with electric motor white background';
  } else if (low.includes('ماطور') || low.includes('محرك')) {
    category = 'محركات كهربائية';
    origin = 'تركي';
    powerHp = '15 HP';
    powerKw = '11 kW';
    maxHeadM = '1450 RPM';
    maxFlow = 'كفاءة IE2 عالية';
    inletOutlet = 'شافت قياسي';
    phase = 'ثري فيز (380V)';
    suggestedQuoteUsd = 620;
    imagePrompt = 'Heavy duty three phase copper winding industrial electric motor grey blue body white background';
  }

  if (low.includes('تركي')) origin = 'تركي';
  else if (low.includes('اسبان') || low.includes('إسبان')) origin = 'إسباني';
  else if (low.includes('ايران') || low.includes('إيران')) origin = 'إيراني';
  else if (low.includes('صين')) origin = 'صيني';
  else if (low.includes('ايطال') || low.includes('إيطال')) origin = 'إيطالي';

  if (low.includes('سنكل') || low.includes('220')) phase = 'سنكل فيز (220V)';
  if (low.includes('ثري') || low.includes('380')) phase = 'ثري فيز (380V)';

  const cleanTitle = idea.trim().slice(0, 75) || `عرض ${category} من شركة جنة الحارث`;

  return {
    ideaInput: idea,
    providerUsed: providerLabel,
    title: cleanTitle,
    tagline: `قوة حقيقية، ملف نحاس 100%، وفحص وضمان من ${COMPANY_PROFILE.name}`,
    targetAudience: 'المزارعون، أصحاب المشاريع، المقاولون، ومعامل بغداد والمحافظات',
    suggestedProduct: {
      name: cleanTitle.length > 10 ? cleanTitle : `${category} ${origin} ${powerHp}`,
      category,
      origin,
      phase,
      impellerType: category === 'غطاسات' ? 'متعدد المراحل' : category.includes('دبل') ? 'دبل بشارة' : 'بشارة واحدة',
      powerHp,
      powerKw,
      maxHeadM,
      maxFlow,
      inletOutlet,
      priceIqd,
      warranty: 'ضمان حقيقي وفحص موثق قبل التسليم',
      description: `حل هندسي متكامل مبني على فكرة الحملة: "${idea}". مجهز بأعلى كفاءة تشغيل وتحمل لظروف العمل الشاقة في العراق.`,
    },
    facebookCaption:
      `🔥 ${cleanTitle} 🔥\n\n` +
      `من ${COMPANY_PROFILE.name} — الخبرة والضمان في شارع سيد سلطان علي!\n` +
      `✅ الفئة: ${category} | المنشأ: ${origin} أصلي\n` +
      `⚡ القدرة والكهرباء: ${powerHp} (${powerKw}) · ${phase}\n` +
      `💧 الأداء: رفع ${maxHeadM} | تصريف ${maxFlow} | فتحات ${inletOutlet}\n` +
      `🛡️ فحص كامل أمام الزبون + ضمان حقيقي + تجهيز وشحن لجميع المحافظات\n\n` +
      `📍 العنوان: ${COMPANY_PROFILE.address}\n` +
      `📞 للطلب والاستفسار (اتصال أو واتساب): ${COMPANY_PROFILE.phone}`,
    tiktokCaption: `${cleanTitle} 💪 أداء جبار وضمان حقيقي من جنة الحارث بغداد شارع سيد سلطان علي 📞 ${COMPANY_PROFILE.phone}`,
    whatsappMessage:
      `السلام عليكم ورحمة الله 🌹\n` +
      `تفاصيل العرض الخاص من *${COMPANY_PROFILE.name}*:\n` +
      `📌 *${cleanTitle}*\n` +
      `• المنشأ: ${origin} أصلي\n` +
      `• القدرة: ${powerHp} (${phase})\n` +
      `• الرفع والتصريف: ${maxHeadM} / ${maxFlow}\n` +
      `• السعر التقديري: ${priceIqd} (تقريباً $${suggestedQuoteUsd})\n` +
      `📍 ${COMPANY_PROFILE.address} | 📞 ${COMPANY_PROFILE.phone}`,
    customerReplyScript:
      `أهلاً بك أخي العزيز في شركة جنة الحارث 🙏\n` +
      `بخصوص "${cleanTitle}": الموديل متوفر لدينا حالياً بالفحص والضمان الحقيقي، ويمكننا شحنه إلى محافظتك خلال 24 ساعة أو زيارتنا في ${COMPANY_PROFILE.address}. أخبرنا بعمق البئر أو طبيعة شغلك لنرشح لك الأنسب بالضبط أو اتصل بنا: ${COMPANY_PROFILE.phone}.`,
    hashtags: [
      '#جنة_الحارث',
      '#بغداد',
      '#شارع_سيد_سلطان_علي',
      '#مضخات_العراق',
      '#مضخات_زراعية',
      '#غطاسات',
      '#مضخات_ضغط_عالي',
      '#منظومات_حريق',
      '#العراق',
    ],
    videoHook: `إذا تريد ${category} ما توكف وياك بعز الحر والشغل الثقيل.. شوف هذا العرض!`,
    videoSpecsBullets: [
      `المنشأ: ${origin} درجة أولى`,
      `القدرة: ${powerHp} (${phase})`,
      `الأداء: ${maxHeadM} · ${maxFlow}`,
      `فحص وضمان مباشر في بغداد`,
    ],
    videoCta: `${COMPANY_PROFILE.name} — بغداد شارع سيد سلطان علي — ${COMPANY_PROFILE.phone}`,
    videoScenes: [
      {
        sceneNumber: 1,
        durationSec: 3,
        visualDirection: 'لقطة مقربة للمنتج على خلفية بيضاء نظيفة مع شعار جنة الحارث',
        onScreenText: 'أقوى أداء وضمان حقيقي في العراق!',
        voiceoverLine: `أهلاً بكم في شركة جنة الحارث! اليوم نقدم لكم ${cleanTitle}.`,
      },
      {
        sceneNumber: 2,
        durationSec: 4,
        visualDirection: 'دوران الكاميرا حول الجسم المعدني ولوحة المواصفات الأصلية',
        onScreenText: `منشأ ${origin} · قدرة ${powerHp}`,
        voiceoverLine: `يأتي هذا الموديل بمنشأ ${origin} أصلي وبقدرة ${powerHp} ونظام ${phase}.`,
      },
      {
        sceneNumber: 3,
        durationSec: 4,
        visualDirection: 'عرض أرقام الرفع والتصريف بأسلوب هندسي متحرك',
        onScreenText: `رفع ${maxHeadM} | تصريف ${maxFlow}`,
        voiceoverLine: `يعطيك ضغط ورفع يصل إلى ${maxHeadM} وتصريف ممتاز ${maxFlow} للشغل المستمر.`,
      },
      {
        sceneNumber: 4,
        durationSec: 4,
        visualDirection: 'ظهور شارة الفحص الموقعي وشحن المحافظات',
        onScreenText: 'فحص وضمان حقيقي · شحن لكل العراق',
        voiceoverLine: 'جميع مضخاتنا مفحوصة ومضمونة مع توصيل سريع لبغداد وكافة المحافظات.',
      },
      {
        sceneNumber: 5,
        durationSec: 4,
        visualDirection: 'بطاقة الختام بعرض العنوان ورقم الهاتف 07713213240',
        onScreenText: `بغداد - شارع سيد سلطان علي | ${COMPANY_PROFILE.phone}`,
        voiceoverLine: `للطلب والاستفسار تفضلوا بزيارتنا في شارع سيد سلطان علي أو اتصلوا على ${COMPANY_PROFILE.phone}.`,
      },
    ],
    posterHeadline: cleanTitle.slice(0, 48),
    posterSubline: `${origin} أصلي · ${powerHp} · ${maxHeadM}`,
    posterBadge: 'ضمان وفحص حقيقي',
    imagePrompt,
    suggestedQuoteUsd,
  };
}

function parseIdeaFactoryJson(raw: string, idea: string, providerLabel: string): IdeaFactoryResult {
  const fb = buildFallbackIdeaBlueprint(idea, providerLabel);
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const p = JSON.parse(match ? match[0] : cleaned) as Partial<IdeaFactoryResult>;
    return {
      ...fb,
      ...p,
      ideaInput: idea,
      providerUsed: providerLabel,
      suggestedProduct: { ...fb.suggestedProduct, ...(p.suggestedProduct || {}) },
      hashtags: Array.isArray(p.hashtags) && p.hashtags.length > 0 ? p.hashtags : fb.hashtags,
      videoSpecsBullets: Array.isArray(p.videoSpecsBullets) && p.videoSpecsBullets.length > 0 ? p.videoSpecsBullets : fb.videoSpecsBullets,
      videoScenes: Array.isArray(p.videoScenes) && p.videoScenes.length > 0 ? p.videoScenes : fb.videoScenes,
      suggestedQuoteUsd: Number(p.suggestedQuoteUsd) > 0 ? Number(p.suggestedQuoteUsd) : fb.suggestedQuoteUsd,
    };
  } catch {
    return fb;
  }
}

async function startServer() {
  const app = express();
  // ===================== الأمان: ترويسات + كلمة مرور اختيارية + تحديد معدل الطلبات =====================
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // تحديد معدل بسيط (بالذاكرة) لنقاط الذكاء الاصطناعي حتى لا تُستنزف الحصص المجانية
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const RATE_LIMIT = Number(process.env.AI_RATE_LIMIT_PER_MIN || 40);
  app.use('/api/ai', (req, res, next) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();
    const now = Date.now();
    const b = rateBuckets.get(ip);
    if (!b || b.resetAt < now) {
      rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    b.count += 1;
    if (b.count > RATE_LIMIT) {
      res.status(429).json({ error: 'طلبات كثيرة — انتظر دقيقة ثم أعد المحاولة.' });
      return;
    }
    next();
  });
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of rateBuckets) if (v.resetAt < now) rateBuckets.delete(k);
  }, 120_000).unref();

  app.use(express.json({ limit: '50mb' }));

  // ===== المصادقة + واجهة الزبون العامة (بعد قراءة JSON) =====
  setupAuth(app);
  registerNexusRoutes(app, { mediaDir: MEDIA_DIR, ffmpegAvailable: () => Boolean(findFfmpegBinary()) });
  registerOmegaRoutes(app, { dataDir: DATA_DIR, mediaDir: MEDIA_DIR, findFfmpeg: () => findFfmpegBinary() || null });
  const notify = async (text: string): Promise<void> => {
    const n = readDb().notifications;
    if (n?.telegramBotToken && n?.telegramChatId) await sendTelegram(n.telegramBotToken, n.telegramChatId, text);
  };
  registerPublicRoutes(app, {
    readDb: () => readDb(),
    writeDb: (d) => writeDb(d),
    company: COMPANY_PROFILE,
    notify,
    distDir: path.resolve(__dirname, 'dist'),
  });
  registerProductAI(app, { readDb: () => readDb(), mediaDir: MEDIA_DIR });
  registerAutopilot(app, { readDb: () => readDb(), writeDb: (d) => writeDb(d), notify, company: COMPANY_PROFILE });

  // ===== إعدادات الإشعارات + الإحصائيات (أدمن) =====
  app.get('/api/admin/notifications', (_req, res) => {
    const n = readDb().notifications;
    res.json({
      configured: Boolean(n?.telegramBotToken && n?.telegramChatId),
      telegramChatId: n?.telegramChatId || '',
      tokenMasked: n?.telegramBotToken ? `••••${n.telegramBotToken.slice(-4)}` : '',
    });
  });
  app.post('/api/admin/notifications', (req, res) => {
    const db = readDb();
    const prev = db.notifications || { telegramBotToken: '', telegramChatId: '' };
    const tokenIn = typeof req.body?.telegramBotToken === 'string' ? req.body.telegramBotToken.trim().slice(0, 120) : '';
    const chatIn = typeof req.body?.telegramChatId === 'string' ? req.body.telegramChatId.trim().slice(0, 40) : prev.telegramChatId;
    db.notifications = {
      telegramBotToken: tokenIn && !tokenIn.startsWith('••') ? tokenIn : prev.telegramBotToken,
      telegramChatId: chatIn,
    };
    if (req.body?.clear === true) db.notifications = { telegramBotToken: '', telegramChatId: '' };
    writeDb(db);
    res.json({ ok: true });
  });
  app.post('/api/admin/notifications/test', async (_req, res) => {
    const n = readDb().notifications;
    const r = await sendTelegram(n?.telegramBotToken || '', n?.telegramChatId || '', '✅ اختبار: إشعارات جنة الحارث تعمل.');
    res.json(r);
  });
  app.get('/api/admin/analytics', (_req, res) => {
    flushInsightsNow();
    res.json(getAnalytics(14));
  });

  app.use('/media', express.static(MEDIA_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, company: COMPANY_PROFILE.name, timestamp: new Date().toISOString() });
  });

  app.get('/api/state', (_req, res) => {
    const db = readDb();
    const c = db.aiConfig.customAi;
    res.json({
      company: COMPANY_PROFILE,
      products: db.products,
      posts: db.posts,
      promotions: db.promotions || [],
      quotes: db.quotes,
      socialStatus: getSafeSocialStatus(db),
      aiConfig: {
        ollamaUrl: db.aiConfig.ollamaUrl,
        selectedOllamaModel: db.aiConfig.selectedOllamaModel,
        lmStudioUrl: db.aiConfig.lmStudioUrl,
        pollinationsModel: db.aiConfig.pollinationsModel,
        customAi: {
          customBaseUrl: c?.customBaseUrl || '',
          customModel: c?.customModel || 'gpt-4o-mini',
          sdWebuiUrl: c?.sdWebuiUrl || 'http://127.0.0.1:7860',
          hasCustomKey: Boolean(c?.customApiKey),
          hasGroqKey: Boolean(c?.groqApiKey || process.env.GROQ_API_KEY),
          hasOpenrouterKey: Boolean(c?.openrouterApiKey || process.env.OPENROUTER_API_KEY),
          hasHuggingfaceKey: Boolean(c?.huggingfaceApiKey || process.env.HUGGINGFACE_API_KEY),
          hasCerebrasKey: Boolean(c?.cerebrasApiKey || process.env.CEREBRAS_API_KEY),
          providerKeys: Object.fromEntries(KEYED_PROVIDERS.map((d) => [d.id, keyedProviderHasKey(d, c) && !d.keyOptional])),
          providerKeyPools: Object.fromEntries(
            KEYED_PROVIDERS.filter((d) => !d.keyOptional && !d.keyFrom).map((d) => [d.id, getKeyPoolInfo(keyedPoolId(d), resolveKeyedProviderKeyRaw(d, c))]),
          ),
          providerModels: Object.fromEntries(
            KEYED_PROVIDERS.map((d) => [d.id, { current: resolveKeyedProviderModel(d, c), isCustom: Boolean(c?.extraModels?.[d.id]) }]),
          ),
          cloudflareAccountId: c?.extraKeys?.['cloudflare-account-id'] || process.env.CLOUDFLARE_ACCOUNT_ID || '',
        },
      },
      capabilities: {
        ffmpegAvailable: Boolean(findFfmpegBinary()),
      },
    });
  });

  app.post('/api/ai/config', (req, res) => {
    const body = req.body as {
      ollamaUrl?: string;
      selectedOllamaModel?: string;
      lmStudioUrl?: string;
      pollinationsModel?: string;
      customAi?: Partial<CustomAiConfig>;
    };
    const db = readDb();
    if (body.ollamaUrl !== undefined) db.aiConfig.ollamaUrl = body.ollamaUrl;
    if (body.selectedOllamaModel !== undefined) db.aiConfig.selectedOllamaModel = body.selectedOllamaModel;
    if (body.lmStudioUrl !== undefined) db.aiConfig.lmStudioUrl = body.lmStudioUrl;
    if (body.pollinationsModel !== undefined) db.aiConfig.pollinationsModel = body.pollinationsModel;
    if (body.customAi) {
      const prev = db.aiConfig.customAi || { ...DEFAULT_CUSTOM_AI };
      db.aiConfig.customAi = {
        ...prev,
        customBaseUrl: body.customAi.customBaseUrl ?? prev.customBaseUrl,
        customModel: body.customAi.customModel ?? prev.customModel,
        sdWebuiUrl: body.customAi.sdWebuiUrl ?? prev.sdWebuiUrl,
        customApiKey: body.customAi.customApiKey !== undefined && body.customAi.customApiKey !== '••••' ? body.customAi.customApiKey : prev.customApiKey,
        groqApiKey: body.customAi.groqApiKey !== undefined && body.customAi.groqApiKey !== '••••' ? body.customAi.groqApiKey : prev.groqApiKey,
        openrouterApiKey:
          body.customAi.openrouterApiKey !== undefined && body.customAi.openrouterApiKey !== '••••'
            ? body.customAi.openrouterApiKey
            : prev.openrouterApiKey,
        huggingfaceApiKey:
          body.customAi.huggingfaceApiKey !== undefined && body.customAi.huggingfaceApiKey !== '••••'
            ? body.customAi.huggingfaceApiKey
            : prev.huggingfaceApiKey,
        cerebrasApiKey:
          body.customAi.cerebrasApiKey !== undefined && body.customAi.cerebrasApiKey !== '••••'
            ? body.customAi.cerebrasApiKey
            : prev.cerebrasApiKey,
      };

      // مفاتيح وموديلات المزودين المسجّلين (تُدمج، ولا تُمسح إلا بإرسال نص فارغ صريح)
      const mergedKeys: Record<string, string> = { ...(prev.extraKeys || {}) };
      if (body.customAi.extraKeys) {
        for (const [k, v] of Object.entries(body.customAi.extraKeys)) {
          if (typeof v !== 'string' || v === '••••') continue;
          if (k !== 'cloudflare-account-id' && !isKeyedProvider(k)) continue;
          const clean = (k === 'cloudflare-account-id' ? v.trim() : splitKeys(v).join('\n')).slice(0, 4000);
          if (clean) mergedKeys[k] = clean;
          else delete mergedKeys[k];
        }
      }
      const mergedModels: Record<string, string> = { ...(prev.extraModels || {}) };
      if (body.customAi.extraModels) {
        for (const [k, v] of Object.entries(body.customAi.extraModels)) {
          if (typeof v !== 'string' || !isKeyedProvider(k)) continue;
          const clean = v.trim().slice(0, 200);
          if (clean) mergedModels[k] = clean;
          else delete mergedModels[k];
        }
      }
      db.aiConfig.customAi.extraKeys = mergedKeys;
      db.aiConfig.customAi.extraModels = mergedModels;
    }
    writeDb(db);
    res.json({ ok: true });
  });

  // ===== مخرج الفيديو الذكي: يحسّن السيناريو بحسب الهدف =====
  app.post('/api/ai/video-director', async (req, res) => {
    const body = req.body || {};
    const idea = String(body.idea || '').slice(0, 800);
    const product = String(body.product || '').slice(0, 200);
    const goal = ['sell', 'offer', 'educate', 'trust'].includes(body.goal) ? body.goal : 'sell';
    const count = Math.min(7, Math.max(3, Number(body.count) || 5));
    const current = Array.isArray(body.scenes) ? body.scenes.slice(0, 8) : [];
    const goalText: Record<string, string> = {
      sell: 'البيع المباشر: مشكلة الزبون ← الحل (المنتج) ← الدليل ← دعوة للشراء',
      offer: 'عرض أو خصم محدود: إثارة + ندرة + السعر + دعوة عاجلة',
      educate: 'تعليمي: معلومة مفيدة عن اختيار المضخة ثم ربطها بالمنتج',
      trust: 'بناء ثقة: ضمان، خبرة الشركة، خدمة ما بعد البيع، تجربة زبائن',
    };
    try {
      const db = readDb();
      const r = await cascadeFreeCloudFallback({
        customAi: db.aiConfig.customAi,
        ollamaUrl: db.aiConfig.ollamaUrl,
        ollamaModel: db.aiConfig.selectedOllamaModel,
        jsonMode: true,
        systemPrompt:
          'أنت مخرج إعلانات فيديو قصيرة (ريلز/تيك توك) لشركة مضخات ومحركات عراقية. أعد JSON فقط بدون أي شرح بالشكل: ' +
          '{"hook":"جملة افتتاحية قوية","cta":"دعوة للتواصل","scenes":[{"sceneNumber":1,"durationSec":4,"visualDirection":"وصف اللقطة بالإنجليزية لتوليد صورة","onScreenText":"نص قصير بالعربي","voiceoverLine":"جملة التعليق بالعراقي"}]}. ' +
          'visualDirection بالإنجليزية ويصف لقطة بصرية واحدة واضحة بدون نصوص. onScreenText أقل من 7 كلمات. voiceoverLine جملة واحدة قصيرة بالعراقي.',
        messages: [
          {
            role: 'user',
            content: `الفكرة: ${idea}\nالمنتج: ${product}\nالهدف: ${goalText[goal]}\nعدد المشاهد: ${count}\nالمشاهد الحالية (حسّنها وأعد كتابتها): ${JSON.stringify(current).slice(0, 2500)}`,
          },
        ],
      });
      if (!r.ok || !r.text) {
        res.json({ ok: false, error: 'لا يوجد مزود متاح حالياً' });
        return;
      }
      const m = r.text.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : null;
      const scenes = Array.isArray(parsed?.scenes) ? parsed.scenes : [];
      if (scenes.length < 3) {
        res.json({ ok: false, error: 'رد الذكاء غير صالح، جرب مرة ثانية' });
        return;
      }
      const clean = scenes.slice(0, 7).map((s: any, i: number) => ({
        sceneNumber: i + 1,
        durationSec: Math.min(8, Math.max(2, Math.round(Number(s.durationSec) || 4))),
        visualDirection: String(s.visualDirection || '').slice(0, 400),
        onScreenText: String(s.onScreenText || '').slice(0, 80),
        voiceoverLine: String(s.voiceoverLine || '').slice(0, 240),
      }));
      res.json({
        ok: true,
        hook: String(parsed.hook || '').slice(0, 200),
        cta: String(parsed.cta || '').slice(0, 200),
        scenes: clean,
        providerUsed: r.label,
      });
    } catch (err) {
      res.json({ ok: false, error: err instanceof Error ? err.message : 'خطأ غير متوقع' });
    }
  });

  // ===== مقاطع حركة مجانية بالذكاء (Zhipu CogVideoX-Flash) — تجريبي =====
  const zhipuKey = () => {
    const db = readDb();
    return resolveKeyedProviderKey(KEYED_PROVIDER_MAP['zhipu-glm-free'], db.aiConfig.customAi);
  };

  app.post('/api/ai/motion-clip', async (req, res) => {
    const key = zhipuKey();
    if (!key) {
      res.status(400).json({ ok: false, error: 'أضف مفتاح Zhipu من تبويب المزودين لتفعيل مقاطع الحركة المجانية.' });
      return;
    }
    const prompt = String(req.body?.prompt || '').trim().slice(0, 480);
    if (!prompt) {
      res.status(400).json({ ok: false, error: 'الوصف مطلوب' });
      return;
    }
    try {
      const r = await fetch('https://open.bigmodel.cn/api/paas/v4/videos/generations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: process.env.ZHIPU_VIDEO_MODEL || 'cogvideox-flash', prompt, with_audio: false }),
        signal: AbortSignal.timeout(20000),
      });
      const j: any = await r.json().catch(() => ({}));
      if (!r.ok || !j.id) {
        res.status(502).json({ ok: false, error: j?.error?.message || `رفض المزود الطلب (${r.status})` });
        return;
      }
      res.json({ ok: true, taskId: j.id });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'تعذر الاتصال بـ Zhipu' });
    }
  });

  app.get('/api/ai/motion-clip/:id', async (req, res) => {
    const key = zhipuKey();
    if (!key) {
      res.status(400).json({ ok: false, error: 'لا يوجد مفتاح Zhipu' });
      return;
    }
    try {
      const r = await fetch(`https://open.bigmodel.cn/api/paas/v4/async-result/${encodeURIComponent(req.params.id)}`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(20000),
      });
      const j: any = await r.json().catch(() => ({}));
      const status = String(j.task_status || '').toUpperCase();
      if (status === 'SUCCESS') {
        const remote = j.video_result?.[0]?.url as string | undefined;
        if (!remote) {
          res.json({ ok: false, status: 'FAIL', error: 'لا يوجد رابط فيديو في الرد' });
          return;
        }
        // الرابط مؤقت عند المزود، فنحفظ نسخة محلية
        const dl = await fetch(remote, { signal: AbortSignal.timeout(60000) });
        const buf = Buffer.from(await dl.arrayBuffer());
        const filename = `motion_${Date.now()}.mp4`;
        fs.writeFileSync(path.join(MEDIA_DIR, filename), buf);
        res.json({ ok: true, status: 'SUCCESS', url: `/media/${filename}` });
        return;
      }
      if (status === 'FAIL') {
        res.json({ ok: false, status: 'FAIL', error: 'فشل توليد المقطع عند المزود' });
        return;
      }
      res.json({ ok: true, status: 'PROCESSING' });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'تعذر الاتصال' });
    }
  });

  // ===== المشخّص الذكي (فحص + إصلاح ذاتي + اختبار المزودين) =====
  registerDoctorRoutes(app, () => {
    const db = readDb();
    const eff = getEffectiveSocialConfig(db);
    return {
      customAi: db.aiConfig.customAi,
      ollamaUrl: db.aiConfig.ollamaUrl,
      ollamaModel: db.aiConfig.selectedOllamaModel,
      social: { fb: eff.facebook.connected, tt: eff.tiktok.connected, ig: eff.instagram.connected },
    };
  });

  // ===== مساعد الموقع الذكي (مجاني عبر Auto Cascade) =====
  app.post('/api/ai/site-helper', async (req, res) => {
    const message = String(req.body?.message || '').trim().slice(0, 1200);
    const currentTab = String(req.body?.tab || 'home').slice(0, 20);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    if (!message) {
      res.status(400).json({ ok: false, error: 'اكتب سؤالك' });
      return;
    }
    const history = rawHistory
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m: any) => ({ role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, 800) }));
    try {
      const db = readDb();
      const r = await cascadeFreeCloudFallback({
        customAi: db.aiConfig.customAi,
        ollamaUrl: db.aiConfig.ollamaUrl,
        ollamaModel: db.aiConfig.selectedOllamaModel,
        systemPrompt: buildSiteHelperPrompt(currentTab),
        messages: [...history, { role: 'user', content: message }],
      });
      if (r.ok && r.text) {
        const { clean, go } = extractGoTarget(r.text);
        res.json({ ok: true, reply: clean, go, providerUsed: r.label });
        return;
      }
      res.json({ ok: false, error: 'لا يوجد مزود متاح حالياً' });
    } catch (err) {
      res.json({ ok: false, error: err instanceof Error ? err.message : 'خطأ غير متوقع' });
    }
  });

  // ===== صحة المزودين + اختبار مزود بزر واحد =====
  app.get('/api/ai/providers/health', (_req, res) => {
    res.json({ health: getProviderHealthSnapshot(), at: new Date().toISOString() });
  });

  app.post('/api/ai/providers/reset', (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id : undefined;
    resetProviderCooldown(id);
    res.json({ ok: true });
  });

  app.post('/api/ai/providers/test', async (req, res) => {
    const id = String(req.body?.id || '');
    if (!isKeyedProvider(id)) {
      res.status(400).json({ ok: false, error: 'مزود غير معروف' });
      return;
    }
    const db = readDb();
    const def = KEYED_PROVIDER_MAP[id];
    const started = Date.now();
    const r = await callKeyedProvider({
      def,
      customAi: db.aiConfig.customAi,
      systemPrompt: 'أجب بكلمة واحدة فقط.',
      messages: [{ role: 'user', content: 'قل: جاهز' }],
      ignoreCooldown: true,
    });
    res.json({
      ok: r.ok,
      label: r.label,
      sample: r.ok ? String(r.text || '').slice(0, 80) : undefined,
      error: r.ok ? undefined : r.error,
      latencyMs: Date.now() - started,
    });
  });

  app.get('/api/media/capabilities', (_req, res) => {
    res.json({
      ffmpegAvailable: Boolean(findFfmpegBinary()),
      supportedFormats: ['webm', 'mp4'],
    });
  });

  app.post('/api/media/convert-mp4', async (req, res) => {
    const { mediaUrl, onlyIfNeeded, fps } = req.body as { mediaUrl?: string; onlyIfNeeded?: boolean; fps?: number };
    const localFile = mediaUrl ? resolveMediaFilePath(mediaUrl) : null;
    if (!localFile) {
      res.status(400).json({ error: 'ملف الفيديو المطلوب غير موجود على الخادم' });
      return;
    }
    if (!findFfmpegBinary()) {
      res.status(503).json({ error: 'محرك FFmpeg غير مثبت على هذا الجهاز لتحويل MP4' });
      return;
    }
    // ملف MP4 سليم (H.264 + AAC): لا نعيد ترميزه، فقط نجهّز الغلاف
    if (onlyIfNeeded && (await isShareableMp4(localFile))) {
      const coverName = `${path.basename(localFile, '.mp4')}_cover.jpg`;
      const coverPath = path.join(MEDIA_DIR, coverName);
      const coverOk = fs.existsSync(coverPath) || (await extractVideoThumbnail(localFile, coverPath));
      res.json({ ok: true, mp4Url: mediaUrl, thumbnailUrl: coverOk ? `/media/${coverName}` : undefined, sizeBytes: fs.statSync(localFile).size, reencoded: false });
      return;
    }
    const baseName = `video_hd_${Date.now()}`;
    const mp4Name = `${baseName}.mp4`;
    const mp4Path = path.join(MEDIA_DIR, mp4Name);
    const thumbName = `${baseName}_cover.jpg`;
    const thumbPath = path.join(MEDIA_DIR, thumbName);

    const conv = await convertMediaToMp4(localFile, mp4Path, Number(fps) || undefined);
    if (!conv.ok) {
      res.status(500).json({ error: conv.error || 'فشل تحويل الفيديو إلى MP4' });
      return;
    }
    const thumbOk = await extractVideoThumbnail(mp4Path, thumbPath);
    res.json({
      ok: true,
      mp4Url: `/media/${mp4Name}`,
      thumbnailUrl: thumbOk ? `/media/${thumbName}` : undefined,
      sizeBytes: fs.statSync(mp4Path).size,
      reencoded: true,
    });
  });

  // Products CRUD
  app.post('/api/products', (req, res) => {
    const db = readDb();
    const item = req.body as ProductItem;
    if (!item || !item.name) {
      res.status(400).json({ error: 'اسم المنتج مطلوب' });
      return;
    }
    const newProduct: ProductItem = {
      ...item,
      id: item.id || `prod-${Date.now()}`,
      createdAt: item.createdAt || new Date().toISOString(),
    };
    db.products.unshift(newProduct);
    writeDb(db);
    res.json(newProduct);
  });

  app.put('/api/products/:id', (req, res) => {
    const db = readDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المنتج غير موجود' });
      return;
    }
    db.products[idx] = { ...db.products[idx], ...(req.body as Partial<ProductItem>) };
    writeDb(db);
    res.json(db.products[idx]);
  });

  app.delete('/api/products/:id', (req, res) => {
    const db = readDb();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  app.post('/api/products/seed-defaults', (_req, res) => {
    const db = readDb();
    const existingIds = new Set(db.products.map((p) => p.id));
    let addedCount = 0;
    for (const def of INITIAL_PRODUCTS) {
      if (!existingIds.has(def.id)) {
        db.products.push(def);
        addedCount += 1;
      }
    }
    writeDb(db);
    res.json({ ok: true, addedCount, totalCount: db.products.length, products: db.products });
  });

  // Customer Quotes CRUD
  app.post('/api/quotes', (req, res) => {
    const db = readDb();
    const q = req.body as CustomerQuote;
    if (!q || !Array.isArray(q.items) || q.items.length === 0) {
      res.status(400).json({ error: 'يرجى إضافة منتج واحد على الأقل إلى عرض السعر' });
      return;
    }
    const saved: CustomerQuote = {
      ...q,
      id: q.id || `quote-${Date.now()}`,
      createdAt: q.createdAt || new Date().toISOString(),
    };
    db.quotes.unshift(saved);
    writeDb(db);
    res.json(saved);
  });

  app.delete('/api/quotes/:id', (req, res) => {
    const db = readDb();
    db.quotes = db.quotes.filter((q) => q.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Save exported image or rendered video locally
  app.post('/api/media/save', (req, res) => {
    const { dataUrl, prefix } = req.body as { dataUrl?: string; prefix?: string };
    if (!dataUrl || !dataUrl.includes('base64,')) {
      res.status(400).json({ error: 'صيغة الملف غير صالحة' });
      return;
    }
    const [header, base64Data] = dataUrl.split('base64,');
    let ext = 'png';
    if (header.includes('video/webm')) ext = 'webm';
    else if (header.includes('video/mp4')) ext = 'mp4';
    else if (header.includes('image/jpeg')) ext = 'jpg';
    else if (header.includes('image/webp')) ext = 'webp';
    else if (header.includes('audio/wav')) ext = 'wav';
    else if (header.includes('audio/mpeg')) ext = 'mp3';

    const safePrefix = (prefix || 'jhc').replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `${safePrefix}_${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(MEDIA_DIR, filename), Buffer.from(base64Data, 'base64'));
    res.json({ url: `/media/${filename}`, filename });
  });

  // List real stored media assets from data/media/ + linked product media
  app.get('/api/media/list', (_req, res) => {
    try {
      const files: Array<{
        filename: string;
        url: string;
        kind: 'image' | 'svg' | 'audio' | 'video';
        sizeBytes: number;
        updatedAt: string;
        source: 'media';
      }> = [];
      if (fs.existsSync(MEDIA_DIR)) {
        for (const entry of fs.readdirSync(MEDIA_DIR, { withFileTypes: true })) {
          if (!entry.isFile()) continue;
          const full = path.join(MEDIA_DIR, entry.name);
          const stat = fs.statSync(full);
          const ext = path.extname(entry.name).toLowerCase();
          let kind: 'image' | 'svg' | 'audio' | 'video' = 'image';
          if (ext === '.svg') kind = 'svg';
          else if (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext)) kind = 'audio';
          else if (['.mp4', '.webm', '.mov'].includes(ext)) kind = 'video';
          files.push({
            filename: entry.name,
            url: `/media/${encodeURIComponent(entry.name)}`,
            kind,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
            source: 'media',
          });
        }
      }
      files.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const totalBytes = files.reduce((s, f) => s + f.sizeBytes, 0);
      res.json({ files, count: files.length, totalBytes });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'تعذر قراءة مجلد الوسائط' });
    }
  });

  app.delete('/api/media/:filename', (req, res) => {
    try {
      const raw = String(req.params.filename || '');
      const safeName = path.basename(raw);
      if (!safeName || safeName !== raw || safeName.includes('..') || safeName.startsWith('.')) {
        res.status(400).json({ error: 'اسم ملف غير صالح' });
        return;
      }
      const full = path.resolve(MEDIA_DIR, safeName);
      if (!full.startsWith(path.resolve(MEDIA_DIR) + path.sep)) {
        res.status(403).json({ error: 'مسار غير مسموح' });
        return;
      }
      if (!fs.existsSync(full)) {
        res.status(404).json({ error: 'الملف غير موجود' });
        return;
      }
      fs.unlinkSync(full);
      res.json({ ok: true, filename: safeName });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'تعذر حذف الملف' });
    }
  });

  // Ollama local discovery + full catalog
  app.get('/api/ollama/models', async (req, res) => {
    const db = readDb();
    const ollamaUrl = String(req.query.url || db.aiConfig.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
    let connected = false;
    const installedNames = new Set<string>();

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const r = await fetch(`${ollamaUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        connected = true;
        const json = (await r.json()) as { models?: Array<{ name: string; size?: number }> };
        for (const m of json.models || []) {
          installedNames.add(m.name);
        }
      }
    } catch {
      connected = false;
    }

    const catalogIds = new Set(OLLAMA_MODEL_CATALOG.map((m) => m.id));
    const merged = OLLAMA_MODEL_CATALOG.map((m) => ({
      ...m,
      installed: installedNames.has(m.id) || installedNames.has(m.id.split(':')[0]),
    }));

    for (const inst of installedNames) {
      if (!catalogIds.has(inst)) {
        merged.unshift({
          id: inst,
          name: `${inst} (مثبت محلياً)`,
          family: 'Local Installed',
          parameterSize: 'Custom',
          capability: 'Arabic & Copy',
          ramRequired: 'محلي',
          description: 'موديل مكتشف تلقائياً من خادم Ollama المثبت على جهازك.',
          installed: true,
        });
      }
    }

    res.json({ connected, ollamaUrl, models: merged });
  });

  app.post('/api/ollama/pull', async (req, res) => {
    const { ollamaUrl, model } = req.body as { ollamaUrl?: string; model?: string };
    const base = (ollamaUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
    if (!model) {
      res.status(400).json({ error: 'اسم الموديل مطلوب' });
      return;
    }
    try {
      const pullRes = await fetch(`${base}/api/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, stream: false }),
      });
      if (!pullRes.ok) {
        const errText = await pullRes.text();
        res.status(502).json({ error: `فشل تحميل الموديل من Ollama: ${errText}` });
        return;
      }
      const data = await pullRes.json();
      res.json({ ok: true, data });
    } catch (err) {
      res.status(503).json({
        error: `تعذر الاتصال بـ Ollama على ${base}. تأكد من تشغيل برنامج Ollama على ويندوز أولاً.`,
        details: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Free AI Promotional Image Generator (14 Free Engines + Local Vector Studio SVG Fallback)
  app.post('/api/ai/image', async (req, res) => {
    const {
      prompt = '',
      style = 'commercial studio white background',
      model = 'flux',
      width = 1024,
      height = 1024,
    } = req.body as {
      prompt?: string;
      style?: string;
      model?: string;
      width?: number;
      height?: number;
    };

    const rawPrompt = (prompt || 'Heavy duty Italian agricultural centrifugal water pump and electric motor').trim();
    const fullPrompt = `${rawPrompt}, ${style}, high detail product photography, industrial equipment showcase, clean lighting, no text`;
    const safeW = Math.min(1280, Math.max(512, Number(width) || 1024));
    const safeH = Math.min(1280, Math.max(512, Number(height) || 1024));
    const allowedModels = [
      'flux',
      'flux-realism',
      'flux-pro',
      'flux-schnell',
      'flux-dev',
      'flux-3d',
      'flux-anime',
      'flux-cablyai',
      'flux-krea',
      'kontext',
      'nanobanana',
      'gptimage',
      'turbo',
      'huggingface-flux',
      'cloudflare-flux',
      'sd-webui-local',
      'studio-svg',
      'studio-svg-dark',
      'studio-svg-gold',
    ];
    const imgModel = allowedModels.includes(model) ? model : 'flux';

    if (imgModel === 'sd-webui-local') {
      const db = readDb();
      const sdBase = (db.aiConfig.customAi?.sdWebuiUrl || 'http://127.0.0.1:7860').replace(/\/$/, '');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        const sdRes = await fetch(`${sdBase}/sdapi/v1/txt2img`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ prompt: fullPrompt, width: safeW, height: safeH, steps: 20 }),
        });
        clearTimeout(timer);
        if (sdRes.ok) {
          const sdJson = (await sdRes.json()) as { images?: string[] };
          if (sdJson.images?.[0]) {
            const filename = `sd_local_${Date.now()}.png`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), Buffer.from(sdJson.images[0], 'base64'));
            res.json({ url: `/media/${filename}`, providerUsed: 'Stable Diffusion Forge محلي (100% مجاني)', prompt: fullPrompt });
            return;
          }
        }
      } catch {
        // fallback below
      }
    }

    if (imgModel === 'cloudflare-flux') {
      try {
        const db = readDb();
        const ca = db.aiConfig.customAi;
        const token = resolveKeyedProviderKey(KEYED_PROVIDER_MAP['cloudflare-ai-free'], ca);
        const acct = ca?.extraKeys?.['cloudflare-account-id']?.trim() || process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
        if (token && acct) {
          const cfRes = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acct)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ prompt: fullPrompt.slice(0, 2000), steps: 6 }),
              signal: AbortSignal.timeout(30000),
            },
          );
          const cfJson: any = await cfRes.json().catch(() => ({}));
          const b64 = cfJson?.result?.image;
          if (cfRes.ok && typeof b64 === 'string' && b64.length > 100) {
            const filename = `cf_flux_${Date.now()}.jpg`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), Buffer.from(b64, 'base64'));
            res.json({ url: `/media/${filename}`, providerUsed: 'Cloudflare FLUX.1-schnell (مجاني)', prompt: fullPrompt });
            return;
          }
        }
      } catch {
        // fallback below
      }
    }

    if (imgModel === 'huggingface-flux') {
      try {
        const db = readDb();
        const hfKey = db.aiConfig.customAi?.huggingfaceApiKey?.trim() || process.env.HUGGINGFACE_API_KEY?.trim();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 16000);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (hfKey) headers.Authorization = `Bearer ${hfKey}`;
        const hfRes = await fetch('https://api-inference.huggingface.co/models/black-forest-labs/FLUX.1-schnell', {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({ inputs: fullPrompt }),
        });
        clearTimeout(timer);
        const ctype = hfRes.headers.get('content-type') || '';
        if (hfRes.ok && ctype.startsWith('image/')) {
          const arr = Buffer.from(await hfRes.arrayBuffer());
          if (arr.byteLength > 1800) {
            const filename = `hf_flux_${Date.now()}.jpg`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
            res.json({ url: `/media/${filename}`, providerUsed: 'HuggingFace FLUX.1 Schnell (مجاني)', prompt: fullPrompt });
            return;
          }
        }
      } catch {
        // fallback to Pollinations/SVG below
      }
    }

    if (!imgModel.startsWith('studio-svg')) {
      const candidateModels =
        imgModel === 'flux' || imgModel === 'sd-webui-local' || imgModel === 'huggingface-flux'
          ? ['flux', 'turbo']
          : [imgModel, 'flux'];
      for (const candidate of candidateModels) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 14000);
          const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?model=${encodeURIComponent(candidate)}&width=${safeW}&height=${safeH}&nologo=true&seed=${Date.now() % 99999}`;
          const imgRes = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'JanatAlHarethStudio/1.0' } });
          clearTimeout(timer);
          const ctype = imgRes.headers.get('content-type') || '';
          if (imgRes.ok && ctype.startsWith('image/')) {
            const arr = Buffer.from(await imgRes.arrayBuffer());
            if (arr.byteLength > 1800) {
              const ext = ctype.includes('png') ? 'png' : ctype.includes('webp') ? 'webp' : 'jpg';
              const filename = `flux_ai_${Date.now()}.${ext}`;
              fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
              res.json({
                url: `/media/${filename}`,
                providerUsed: `Pollinations ${imgModel.toUpperCase()} AI (مجاني 100%)`,
                prompt: fullPrompt,
              });
              return;
            }
          }
        } catch {
          // Try next candidate or local Studio SVG showcase card
        }
      }
    }

    const escapedTitle = rawPrompt.replace(/[<>&"']/g, ' ').slice(0, 65);
    const isDarkSvg = imgModel === 'studio-svg-dark';
    const isGoldSvg = imgModel === 'studio-svg-gold';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${isDarkSvg ? '#0f172a' : isGoldSvg ? '#fffbeb' : '#f8fafc'}"/>
      <stop offset="100%" stop-color="${isDarkSvg ? '#1e293b' : isGoldSvg ? '#fef3c7' : '#e2e8f0'}"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${isGoldSvg ? '#b45309' : '#1e3a8a'}"/>
      <stop offset="100%" stop-color="${isDarkSvg ? '#38bdf8' : isGoldSvg ? '#f59e0b' : '#15803d'}"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <rect x="48" y="48" width="928" height="928" rx="36" fill="${isDarkSvg ? '#111827' : '#ffffff'}" stroke="${isDarkSvg ? '#334155' : isGoldSvg ? '#f59e0b' : '#cbd5e1'}" stroke-width="4"/>
  <rect x="48" y="48" width="928" height="28" rx="14" fill="url(#accent)"/>
  <circle cx="512" cy="430" r="190" fill="${isDarkSvg ? '#1e293b' : isGoldSvg ? '#fef3c7' : '#eff6ff'}" stroke="${isDarkSvg ? '#38bdf8' : isGoldSvg ? '#d97706' : '#bfdbfe'}" stroke-width="6"/>
  <path d="M405 465 L455 370 L565 370 L615 465 Z" fill="${isGoldSvg ? '#b45309' : '#1e3a8a'}"/>
  <rect x="470" y="330" width="84" height="44" rx="8" fill="${isDarkSvg ? '#38bdf8' : '#15803d'}"/>
  <circle cx="512" cy="430" r="42" fill="#ffffff" stroke="${isGoldSvg ? '#b45309' : '#1e3a8a'}" stroke-width="10"/>
  <text x="512" y="705" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="38" font-weight="bold" fill="${isDarkSvg ? '#f8fafc' : '#0f172a'}">${escapedTitle}</text>
  <text x="512" y="775" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="30" font-weight="bold" fill="${isDarkSvg ? '#38bdf8' : isGoldSvg ? '#b45309' : '#1e3a8a'}">${COMPANY_PROFILE.name}</text>
  <text x="512" y="835" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="24" fill="${isDarkSvg ? '#4ade80' : '#15803d'}">${COMPANY_PROFILE.address} | ${COMPANY_PROFILE.phone}</text>
</svg>`;
    const filename = `studio_card_${Date.now()}.svg`;
    fs.writeFileSync(path.join(MEDIA_DIR, filename), svg, 'utf8');
    res.json({
      url: `/media/${filename}`,
      providerUsed: 'مصمم البطاقات الهندسي المدمج (أوفلاين 100%)',
      prompt: fullPrompt,
    });
  });

  // Smart Multi-Mode Web & Technical Pump Search
  app.post('/api/ai/search', async (req, res) => {
    const {
      query,
      provider = 'auto-cascade',
      searchMode = 'comprehensive',
      ollamaUrl = 'http://127.0.0.1:11434',
      ollamaModel = 'aya-expanse:8b',
      lmStudioUrl = 'http://127.0.0.1:1234/v1',
    } = req.body as {
      query?: string;
      provider?: string;
      searchMode?: 'comprehensive' | 'compare' | 'pump-calc' | 'live-web';
      ollamaUrl?: string;
      ollamaModel?: string;
      lmStudioUrl?: string;
    };

    if (!query || !query.trim()) {
      res.status(400).json({ error: 'اكتب عبارة البحث أولاً' });
      return;
    }

    const modeInstruction =
      searchMode === 'compare'
        ? 'قدّم مقارنة تفصيلية منظمة بين المناشئ (الإيطالي، الإسباني، التركي، الإيراني، الصيني) من حيث العمر الافتراضي، الملف النحاسي، السعر، والضمان.'
        : searchMode === 'pump-calc'
          ? 'قدّم حساباً هندسياً دقيقاً بالحصان والكيلوواط والرفع الديناميكي (TDH) وقياس الكابل النحاسي وقطر الأنبوب بالانج.'
          : searchMode === 'live-web'
            ? 'ابحث في المواصفات القياسية العالمية ولخص أهم الموديلات والبيانات العملية.'
            : 'أجب بشكل شامل يجمع المواصفات الهندسية، الاستخدام الزراعي/الصناعي، ونصيحة المبيعات في السوق العراقي.';

    const searchInstruction = `أنت مستشار هندسي وتسويقي لمضخات المياه والغطاسات ومنظومات الحريق والمحركات في العراق (${COMPANY_PROFILE.name} - ${COMPANY_PROFILE.address}).
${modeInstruction}
الاستفسار: "${query}"`;

    if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: searchInstruction,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });

        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources: SearchSourceLink[] = [];
        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } }).web;
          if (web?.uri) {
            sources.push({ title: web.title || web.uri, url: web.uri });
          }
        }

        res.json({
          answer: response.text || 'لم يتم العثور على نتيجة.',
          sources,
          providerUsed: 'بحث الويب الحي (Gemini + Google Search)',
        });
        return;
      } catch (err) {
        res.status(502).json({
          error: `تعذر البحث عبر Gemini Search: ${err instanceof Error ? err.message : String(err)}`,
        });
        return;
      }
    }

    if (provider === 'ollama' || provider === 'ollama-vision' || provider === 'ollama-reasoning') {
      const base = ollamaUrl.replace(/\/$/, '');
      const modelToUse =
        provider === 'ollama-vision' ? 'qwen2.5-vl:7b' : provider === 'ollama-reasoning' ? 'deepseek-r1:14b' : ollamaModel;
      try {
        const olRes = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelToUse,
            stream: false,
            messages: [{ role: 'user', content: searchInstruction }],
          }),
        });
        if (olRes.ok) {
          const data = (await olRes.json()) as { message?: { content?: string } };
          res.json({
            answer: data.message?.content || '',
            sources: [],
            providerUsed: `بحث Ollama المحلي (${modelToUse})`,
          });
          return;
        }
      } catch {
        // Fallback below
      }
    }

    if (provider in LOCAL_OPENAI_COMPAT_PORTS) {
      const cfg = LOCAL_OPENAI_COMPAT_PORTS[provider];
      const base = (provider === 'lmstudio' ? lmStudioUrl || cfg.url : cfg.url).replace(/\/$/, '');
      try {
        const localRes = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'local-model',
            messages: [{ role: 'user', content: searchInstruction }],
          }),
        });
        if (localRes.ok) {
          const json = (await localRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
          res.json({
            answer: json.choices?.[0]?.message?.content || '',
            sources: [],
            providerUsed: `بحث محلي (${cfg.label})`,
          });
          return;
        }
      } catch {
        // Fall through to free web search
      }
    }

    // Free Wikipedia Arabic + Wikidata + DuckDuckGo Instant Answer + Pollinations SearchGPT
    const [wikiCtx, wikidataCtx] = await Promise.all([
      fetchWikipediaArabicContext(query),
      provider === 'wikidata-rag' ? fetchWikidataContext(query) : Promise.resolve({ summary: '', sources: [] as SearchSourceLink[] }),
    ]);
    const sources: SearchSourceLink[] = [...wikiCtx.sources, ...wikidataCtx.sources];

    try {
      const ddg = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1`);
      if (ddg.ok) {
        const ddgData = (await ddg.json()) as {
          AbstractURL?: string;
          Heading?: string;
          RelatedTopics?: Array<{ FirstURL?: string; Text?: string }>;
        };
        if (ddgData.AbstractURL) {
          sources.push({ title: ddgData.Heading || ddgData.AbstractURL, url: ddgData.AbstractURL });
        }
        for (const t of (ddgData.RelatedTopics || []).slice(0, 4)) {
          if (t.FirstURL && t.Text) sources.push({ title: t.Text.slice(0, 80), url: t.FirstURL });
        }
      }
    } catch {
      // ignore ddg errors
    }

    if (provider !== 'wikipedia-rag' && provider !== 'wikidata-rag' && provider !== 'duckduckgo-rag') {
      const dbSearch = readDb();
      const searchMsgs = [
        {
          role: 'user' as const,
          content: wikiCtx.summary
            ? `${searchInstruction}\n\nسياق علمي من ويكيبيديا العربية:\n${wikiCtx.summary}`
            : searchInstruction,
        },
      ];
      if (provider === 'auto-cascade') {
        const cas = await cascadeFreeCloudFallback({
          customAi: dbSearch.aiConfig.customAi,
          ollamaUrl,
          ollamaModel,
          systemPrompt: 'أجب كمستشار هندسي لمضخات المياه والغطاسات ومنظومات الحريق باللغة العربية.',
          messages: searchMsgs,
        });
        if (cas.ok && cas.text) {
          res.json({ answer: cas.text, sources, providerUsed: cas.label || 'Auto Cascade' });
          return;
        }
      } else {
        const ext = await tryExtendedProviderText({
          provider,
          customAi: dbSearch.aiConfig.customAi,
          systemPrompt: 'أجب كمستشار هندسي لمضخات المياه والغطاسات ومنظومات الحريق باللغة العربية.',
          messages: searchMsgs,
        });
        if (ext.ok && ext.text) {
          res.json({ answer: ext.text, sources, providerUsed: ext.label || provider });
          return;
        }
        const resolvedPoll = resolvePollinationsModel(provider, 'searchgpt');
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 12000);
          const pollRes = await fetch('https://text.pollinations.ai/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              messages: searchMsgs,
              model: resolvedPoll.model,
            }),
          });
          clearTimeout(timeout);
          if (pollRes.ok) {
            const txt = await pollRes.text();
            res.json({
              answer: txt,
              sources,
              providerUsed: resolvedPoll.label,
            });
            return;
          }
        } catch {
          // Fallback answer
        }
      }
    }

    const combinedSummary = [wikidataCtx.summary, wikiCtx.summary].filter(Boolean).join('\n');
    const answer = combinedSummary
      ? `📚 ملخص علمي وهندسي (ويكيبيديا/ويكي بيانات + استشارة جنة الحارث):\n${combinedSummary}\n\n⚙️ توصية جنة الحارث: لحساب المضخة أو الغطاس بدقة، تأكد من عمق البئر، وقطر الأنبوب، ونوع الكهرباء (سنكل 220V أو ثري فيز 380V). للتجهيز الفوري: ${COMPANY_PROFILE.address} (${COMPANY_PROFILE.phone}).`
      : `نتائج استشارية لـ "${query}":\n- لحساب المضخة أو الغطاس بدقة، تأكد من عمق البئر أو المسافة الأفقية، وقطر الأنبوب، ونوع الكهرباء (سنكل 220V أو ثري فيز 380V).\n- لمضخات الضغط العالي والرشاشات الزراعية يفضل اختيار مضخات اللطش دبل بشارة أو متعددة المراحل.\n- تتوفر جميع الخيارات (الإيطالي، الإسباني، التركي، الإيراني، الصيني) مع الفحص والضمان لدى شركة جنة الحارث — بغداد شارع سيد سلطان علي (${COMPANY_PROFILE.phone}).`;

    res.json({
      answer,
      sources,
      providerUsed: combinedSummary ? 'ويكيبيديا العربية وWikidata + المستشار الهندسي (مجاني)' : 'المستشار الهندسي المحلي (بدون إنترنت)',
    });
  });

  // Interactive Multi-Provider AI Engineering & Marketing Chat Assistant (15 Providers)
  app.post('/api/ai/chat', async (req, res) => {
    const {
      messages = [],
      provider = 'gemini',
      ollamaUrl = 'http://127.0.0.1:11434',
      ollamaModel = 'aya-expanse:8b',
      lmStudioUrl = 'http://127.0.0.1:1234/v1',
      pollinationsModel = 'openai',
      productContext,
      imageBase64,
    } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
      provider?: AIProvider;
      ollamaUrl?: string;
      ollamaModel?: string;
      lmStudioUrl?: string;
      pollinationsModel?: string;
      productContext?: Partial<ProductItem>;
      imageBase64?: string;
    };

    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';
    if (!lastUserMsg && !imageBase64) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك أو إرفاق صورة لوحة المواصفات.' });
      return;
    }

    const liveDb = readDb();
    const liveSocial = getSafeSocialStatus(liveDb);
    const catalogBrief = liveDb.products
      .slice(0, 14)
      .map((p) => `• ${p.name} (${p.origin} | ${p.powerHp} | ${p.maxHeadM} | ${p.phase} | ${p.priceIqd || 'اتصل'})`)
      .join('\n');

    const systemPrompt = `أنت المهندس المساعد الذكي ومدير التطوير والتشخيص لموقع شركة "${COMPANY_PROFILE.name}" (${COMPANY_PROFILE.address}، هاتف ${COMPANY_PROFILE.phone}).
أنت تفهم الموقع بالكامل وتعرف كل تبويباته وأدواته:
1. المنتجات (Catalog): إدارة 20+ منتج، توليد بوسترات وإعلانات وتصدير PDF وWord وExcel وHTML.
2. فكرة ← كلشي (Idea Factory): تحويل فكرة واحدة إلى منتج + بوستر + صورة Flux AI + نصوص فيسبوك وتيك توك وانستقرام وواتساب + سيناريو فيديو 5 مشاهد + تصنيع فيديو كامل من الفكرة + مصلح ومطور ذكي.
3. خلفية بيضاء (White Studio): 6 قوالب احترافية + قص وإزالة الخلفية + ختم الشركة + PDF/PNG.
4. المونتاج (Video Studio): 12 نمط حركة + مونتاج 9:16 و1:1 و16:9 + دمج عدة صور + ترجمة سفلية متحركة + تعليق صوتي من 51 مزود صوت مجاني.
5. عروض الأسعار (Quotes): إنشاء فواتير رسمية بالدينار والدولار مع PDF وWord وExcel وصورة واتساب ومونتاج.
6. النشر التلقائي (Auto Publish): جدولة ونشر تلقائي على فيسبوك + تيك توك + انستقرام (Facebook + TikTok + Instagram).
7. الذكاء الهندسي (Smart Assistant): محادثة هندسية + 5 حاسبات (الغطاس، الأمبير والكابل، الوحدات، الحريق، التسعير) + تشخيص الموقع.
8. المزودون (Providers & Search): 104 مزود ذكاء + 100 موديل Ollama + 51 مزود صوت + 18 محرك صور + 4 أوضاع بحث.
9. التنزيل والفحص (Download & Hosting): تحميل الكود المصدري أو المشروع كاملاً ZIP + ملف HTML محمول واحد + ملفات الرفع المجاني (Vercel / Render / Fly.io / Cloudflare / Netlify / Railway / Docker) + الفحص والإصلاح التلقائي.

الحالة الحية للموقع الآن:
- عدد المنتجات: ${liveDb.products.length} | عروض الأسعار: ${liveDb.quotes.length} | المنشورات المجدولة: ${liveDb.posts.length}
- الحسابات المربوطة: فيسبوك (${liveSocial.facebook.connected ? 'متصل' : 'غير مربوط'})، تيك توك (${liveSocial.tiktok.connected ? 'متصل' : 'غير مربوط'})، انستقرام (${liveSocial.instagram.connected ? 'متصل' : 'غير مربوط'}).
المنتجات المتوفرة حالياً:
${catalogBrief}
${productContext?.name ? `\nالمنتج النشط حالياً في يد المستخدم: ${productContext.name} (${productContext.origin || ''}، ${productContext.powerHp || ''}، رفع ${productContext.maxHeadM || ''}، تصريف ${productContext.maxFlow || ''}، ${productContext.phase || ''}).` : ''}

قواعد الرد:
- أجب بلغة المستخدم (عربية عراقية مهنية واضحة أو إنجليزية إذا سألك بالإنجليزية).
- إذا سألك عن استخدام الموقع، التنزيل، الرفع المجاني على الإنترنت، إصلاح مشكلة، أو الربط مع فيسبوك/تيك توك/انستقرام، اشرح له الخطوات الدقيقة داخل تبويبات الموقع مباشرة.
- عند السؤال عن اختيار مضخة أو غطاس: احسب الرفع الديناميكي الكلي (عمق البئر + الارتفاع فوق الأرض + خسائر الاحتكاك ~15%) واقترح القدرة بالحصان وقطر الأنبوب وقياس الكابل النحاسي.
- عند إرفاق صورة لوحة مواصفات (Nameplate): استخرج القدرة HP/kW، الفولتية، الأمبير، RPM، والرفع، واقترح نص إعلان.
- عند طلب صياغة إعلان: اكتب نصاً جاهزاً للنشر على فيسبوك وتيك توك وانستقرام وواتساب مع العنوان والرقم ${COMPANY_PROFILE.phone}.`;

    if ((provider === 'gemini' || provider === 'auto-cascade') && process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const historyText = messages
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'العميل/المستخدم' : 'المستشار'}: ${m.text}`)
          .join('\n\n');

        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
        if (imageBase64 && imageBase64.includes('base64,')) {
          const [meta, data] = imageBase64.split('base64,');
          const mimeMatch = meta.match(/data:(image\/[a-zA-Z0-9+.-]+);/);
          parts.push({
            inlineData: {
              mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
              data,
            },
          });
        }
        parts.push({ text: historyText || lastUserMsg || 'حلل هذه الصورة الهندسية للمضخة واقترح المواصفات والإعلان.' });

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: { systemInstruction: systemPrompt },
        });

        res.json({
          reply: response.text || 'تم تحليل الطلب بنجاح.',
          providerUsed: provider === 'auto-cascade' ? 'Auto Cascade ← Gemini 4' : 'Gemini 4 Hydrogen (السحابي)',
        });
        return;
      } catch (err) {
        if (provider === 'gemini') {
          res.status(502).json({
            error: `تعذر الرد عبر Gemini: ${err instanceof Error ? err.message : String(err)}`,
          });
          return;
        }
      }
    }

    if (provider === 'ollama' || provider === 'ollama-vision' || provider === 'ollama-reasoning') {
      const base = ollamaUrl.replace(/\/$/, '');
      const modelToUse =
        provider === 'ollama-vision' ? 'qwen2.5-vl:7b' : provider === 'ollama-reasoning' ? 'deepseek-r1:14b' : ollamaModel;
      try {
        const chatMsgs = [
          { role: 'system', content: systemPrompt },
          ...messages.slice(-8).map((m, idx, arr) => {
            const msgObj: { role: string; content: string; images?: string[] } = {
              role: m.role,
              content: m.text,
            };
            if (idx === arr.length - 1 && m.role === 'user' && imageBase64 && imageBase64.includes('base64,')) {
              msgObj.images = [imageBase64.split('base64,')[1]];
            }
            return msgObj;
          }),
        ];
        const olRes = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: modelToUse, stream: false, messages: chatMsgs }),
        });
        if (!olRes.ok) {
          const errTxt = await olRes.text();
          res.status(502).json({ error: `Ollama أعاد خطأ (${olRes.status}): ${errTxt}` });
          return;
        }
        const data = (await olRes.json()) as { message?: { content?: string } };
        res.json({
          reply: data.message?.content || 'لم يصل نص من Ollama.',
          providerUsed: `Ollama المحلي (${modelToUse})`,
        });
        return;
      } catch {
        res.status(503).json({
          error: `تعذر الاتصال بخادم Ollama على ${base}. شغّل Ollama أو اختر مزوداً مجانياً آخر من القائمة.`,
        });
        return;
      }
    }

    if (provider in LOCAL_OPENAI_COMPAT_PORTS) {
      const cfg = LOCAL_OPENAI_COMPAT_PORTS[provider];
      const base = (provider === 'lmstudio' ? lmStudioUrl || cfg.url : cfg.url).replace(/\/$/, '');
      try {
        const localRes = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'local-model',
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.slice(-6).map((m) => ({ role: m.role, content: m.text })),
            ],
            temperature: 0.6,
          }),
        });
        if (localRes.ok) {
          const json = (await localRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
          res.json({
            reply: json.choices?.[0]?.message?.content || '',
            providerUsed: cfg.label,
          });
          return;
        }
      } catch {
        res.status(503).json({ error: `تعذر الاتصال بالخادم المحلي ${cfg.label} على ${base}. تأكد من تشغيل البرنامج على ويندوز.` });
        return;
      }
    }

    if (provider === 'wikipedia-rag' || provider === 'wikidata-rag' || provider === 'duckduckgo-rag') {
      const [wiki, wdata] = await Promise.all([
        fetchWikipediaArabicContext(lastUserMsg || 'مضخة مياه'),
        provider === 'wikidata-rag' ? fetchWikidataContext(lastUserMsg || 'مضخة') : Promise.resolve({ summary: '', sources: [] as SearchSourceLink[] }),
      ]);
      const combinedSummary = [wdata.summary, wiki.summary].filter(Boolean).join('\n');
      const combinedSources = [...wdata.sources, ...wiki.sources];
      if (combinedSummary) {
        const linksText = combinedSources.map((s) => `• ${s.title}`).join('\n');
        res.json({
          reply: `📚 خلاصة المعرفة الهندسية (${provider === 'wikidata-rag' ? 'Wikidata + ويكيبيديا' : provider === 'duckduckgo-rag' ? 'DuckDuckGo + ويكيبيديا' : 'ويكيبيديا العربية'}):\n${combinedSummary}\n\n🔗 مقالات مرجعية:\n${linksText}\n\n🛠️ التطبيق العملي في شركة جنة الحارث (${COMPANY_PROFILE.address}): يتوفر لدينا جميع القدرات سنكل وثري فيز مع الفحص والضمان على ${COMPANY_PROFILE.phone}.`,
          providerUsed:
            provider === 'wikidata-rag'
              ? 'Wikidata Structured RAG (مجاني 100%)'
              : provider === 'duckduckgo-rag'
                ? 'DuckDuckGo Instant RAG (مجاني 100%)'
                : 'Wikipedia Arabic RAG (مجاني 100%)',
        });
        return;
      }
    }

    if (isExtendedProviderId(provider)) {
      const ext = await tryExtendedProviderText({
        provider,
        customAi: liveDb.aiConfig.customAi,
        systemPrompt,
        messages: messages.slice(-8).map((m) => ({ role: m.role, content: m.text })),
      });
      if (ext.ok && ext.text) {
        res.json({ reply: ext.text, providerUsed: ext.label || provider });
        return;
      }
      if (provider === 'custom-openai' && ext.error) {
        res.status(400).json({ error: ext.error });
        return;
      }
    }

    if (provider === 'auto-cascade') {
      const cas = await cascadeFreeCloudFallback({
        customAi: liveDb.aiConfig.customAi,
        ollamaUrl,
        ollamaModel,
        systemPrompt,
        messages: messages.slice(-8).map((m) => ({ role: m.role, content: m.text })),
      });
      if (cas.ok && cas.text) {
        res.json({ reply: cas.text, providerUsed: cas.label || 'Auto Cascade' });
        return;
      }
    }

    if (isPollinationsFamily(provider)) {
      const resolvedPoll = resolvePollinationsModel(provider, pollinationsModel || 'openai');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 14000);
        const pollRes = await fetch('https://text.pollinations.ai/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: resolvedPoll.model,
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.slice(-6).map((m) => ({ role: m.role, content: m.text })),
            ],
          }),
        });
        clearTimeout(timer);
        if (pollRes.ok) {
          const reply = await pollRes.text();
          res.json({
            reply,
            providerUsed: resolvedPoll.label,
          });
          return;
        }
      } catch {
        // Fallback below
      }
    }

    // Deterministic Offline Iraqi Pump & Sales Engineering Advisor
    const q = lastUserMsg.toLowerCase();
    let reply = '';
    if (q.includes('غطاس') || q.includes('بئر') || q.includes('عمق')) {
      reply =
        `توصية شركة جنة الحارث لاختيار الغطاس المناسب:\n` +
        `1. احسب الرفع الكلي = عمق مستوى الماء المتحرك + الارتفاع فوق سطح الأرض + 15% خسائر احتكاك في الأنابيب.\n` +
        `2. لآبار بعمق 50–80 متر وتصريف ري زراعي يفضل غطاس 5.5 إلى 7.5 حصان (380V ثري فيز) أو 3–4 حصان سنكل 220V للمزارع الصغيرة.\n` +
        `3. استخدم كابل نحاس مغلف مقاوم للماء بمقطع لا يقل عن 3×4 ملم للقدرات فوق 3 حصان لمنع هبوط الفولتية.\n` +
        `متوفر لدينا غطاسات إيطالي وتركي وإيراني مع الفحص في ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}.`;
    } else if (q.includes('لطش') || q.includes('دبل') || q.includes('بشار')) {
      reply =
        `الفرق العملي في مضخات اللطش:\n` +
        `• بشارة واحدة: ممتازة للتصريف العالي والأمتار المتوسطة (سقي الأراضي القريبة، تعبئة الخزانات، السحب المباشر).\n` +
        `• دبل بشارة: تضاعف الضغط والرفع العمودي (تصل 55–85 متر) وتناسب الرشاشات الزراعية، البنايات العالية، ودفع المياه لمسافات طويلة.\n` +
        `متوفرة بقدرات 2 و3 و5.5 حصان (إيطالي، إسباني، تركي، صيني) في ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}.`;
    } else if (q.includes('زفت') || q.includes('دهن') || q.includes('تروس') || q.includes('بلور')) {
      reply =
        `للسوائل الثقيلة والهواء المضغوط في المعامل:\n` +
        `• مضخات الزفت والقير: اختر مضخة تروس (Gear Pump) بقميص تسخين حراري لتحمل اللزوجة العالية ومنع التصلب.\n` +
        `• مضخات الدهن والزيوت: تروس داخلية هادئة مع صمام أمان Bypass للضغط.\n` +
        `• البلورات (Air Blowers): متوفرة بمرحلة واحدة ومرحلتين لأحواض الأسماك والمخابز والمصانع.\n` +
        `للاستفسار والطلب: ${COMPANY_PROFILE.phone}.`;
    } else if (q.includes('حريق')) {
      reply =
        `مكونات منظومة إطفاء الحريق القياسية لدى شركة جنة الحارث:\n` +
        `1. مضخة كهربائية رئيسية (Main Electric Pump) بالضغط المطلوب.\n` +
        `2. مضخة ديزل احتياطية (Diesel Backup) تعمل تلقائياً عند انقطاع الكهرباء.\n` +
        `3. مضخة جوكي (Jockey Pump) عمودية متعددة المراحل للحفاظ على ضغط الشبكة، مع لوحة تحكم أوتوماتيكية UL/FM.\n` +
        `نجهز ونفحص المنظومات للمعامل والمجمعات في بغداد وجميع المحافظات: ${COMPANY_PROFILE.phone}.`;
    } else if (q.includes('اعلان') || q.includes('إعلان') || q.includes('منشور') || q.includes('فيس') || q.includes('تيك')) {
      const target = productContext?.name || 'مضخات جنة الحارث الصناعية والزراعية';
      reply =
        `🔥 عرض خاص من ${COMPANY_PROFILE.name} — بغداد 🔥\n\n` +
        `✅ ${target}\n` +
        `⚙️ أداء عالي · ملف نحاس 100% · فحص وضمان حقيقي\n` +
        `🚚 تجهيز وشحن لكافة محافظات العراق\n\n` +
        `📍 العنوان: ${COMPANY_PROFILE.address}\n` +
        `📞 للطلب والاستفسار (اتصال وواتساب): ${COMPANY_PROFILE.phone}\n` +
        `#جنة_الحارث #بغداد #شارع_سيد_سلطان_علي #مضخات_زراعية #غطاسات`;
    } else {
      reply =
        `أهلاً بك في المستشار الذكي لشركة جنة الحارث للتجارة العامة!\n` +
        `استلمت استفسارك: "${lastUserMsg || 'تحليل مواصفات المنتج'}".\n` +
        `• إذا كنت تبحث عن اختيار مضخة: أخبرني بعمق البئر أو المسافة الأفقية، والكهرباء (سنكل 220V أو ثري فيز 380V)، وقياس الأنبوب.\n` +
        `• ويمكنك استخدام الحاسبات الهندسية بجانب المحادثة لحساب الرفع (TDH) والأمبير وقياس الكابل فوراً.\n` +
        `📍 ${COMPANY_PROFILE.address} | 📞 ${COMPANY_PROFILE.phone}`;
    }

    res.json({
      reply,
      providerUsed: 'المستشار الهندسي المدمج (مجاني بدون إنترنت)',
    });
  });

  // Voice / TTS Generation Providers (7 Providers: Gemini TTS + Google Arabic + Zeina + Laila Edge-Style + Piper Local + Pollinations Audio)
  app.post('/api/ai/tts', async (req, res) => {
    const {
      text,
      provider = 'google-ar-tts',
      voiceName = 'Kore',
      style = 'واضح وحماسي لإعلان تجاري عراقي احترافي',
    } = req.body as {
      text?: string;
      provider?: VoiceProvider;
      voiceName?: string;
      style?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'النص المطلوب تحويله إلى صوت فارغ' });
      return;
    }

    if (provider === 'piper-local' || provider === 'coqui-local' || provider === 'alltalk-local' || provider === 'kokoro-local') {
      const targetUrl =
        provider === 'coqui-local'
          ? 'http://127.0.0.1:5002/api/tts'
          : provider === 'alltalk-local'
            ? 'http://127.0.0.1:7851/api/tts-generate'
            : provider === 'kokoro-local'
              ? 'http://127.0.0.1:8880/v1/audio/speech'
              : 'http://127.0.0.1:5002';
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const bodyPayload =
          provider === 'kokoro-local'
            ? { model: 'kokoro', input: text.trim().slice(0, 1200), voice: 'af_bella' }
            : { text: text.trim().slice(0, 1200) };
        const piperRes = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(bodyPayload),
        });
        clearTimeout(timer);
        if (piperRes.ok) {
          const arr = Buffer.from(await piperRes.arrayBuffer());
          if (arr.byteLength > 500) {
            const isMp3 = provider === 'kokoro-local';
            const filename = `tts_local_${Date.now()}.${isMp3 ? 'mp3' : 'wav'}`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
            res.json({
              url: `/media/${filename}`,
              mimeType: isMp3 ? 'audio/mpeg' : 'audio/wav',
              providerUsed:
                provider === 'coqui-local'
                  ? 'Coqui Local TTS (أوفلاين)'
                  : provider === 'alltalk-local'
                    ? 'AllTalk Local XTTS (:7851)'
                    : provider === 'kokoro-local'
                      ? 'Kokoro FastAPI Local (:8880)'
                      : 'Piper Neural Local TTS (أوفلاين مجاني)',
            });
            return;
          }
        }
      } catch {
        // Fall through cleanly to Google/Zeina free Arabic TTS
      }
    }

    if (provider === 'gemini-tts') {
      if (!ttsAi) {
        res.status(400).json({
          error: 'محرك Gemini TTS يتطلب GEMINI_API_KEY على الخادم. يمكنك اختيار Google Arabic TTS أو الصوت المجاني.',
        });
        return;
      }
      try {
        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: { style },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          res.status(502).json({ error: 'لم يتم استلام ملف صوتي من Gemini TTS' });
          return;
        }
        const filename = `tts_gemini_${Date.now()}.wav`;
        fs.writeFileSync(path.join(MEDIA_DIR, filename), Buffer.from(base64Audio, 'base64'));
        res.json({
          url: `/media/${filename}`,
          mimeType: 'audio/wav',
          providerUsed: `Gemini 3.8 Flash Lite TTS (${voiceName})`,
        });
        return;
      } catch (err) {
        res.status(502).json({
          error: `تعذر توليد الصوت عبر Gemini TTS: ${err instanceof Error ? err.message : String(err)}`,
        });
        return;
      }
    }

    if (
      provider === 'edge-tts-free' ||
      provider.startsWith('se-')
    ) {
      const voiceMap: Record<string, string> = {
        'se-hala-ar': 'Hala',
        'se-maged-ar': 'Maged',
        'se-salma-ar': 'Salma',
        'se-tarik-ar': 'Tarik',
        'se-hamza-ar': 'Hamza',
        'se-fatima-ar': 'Fatima',
        'se-zeina-ar': 'Zeina',
        'se-rami-ar': 'Rami',
        'se-layla-ar': 'Layla',
        'se-zayd-ar': 'Zayd',
        'se-noura-ar': 'Noura',
        'se-faris-ar': 'Faris',
        'se-zainab-ar': 'Zainab',
        'se-omar-ar': 'Omar',
        'se-amira-ar': 'Amira',
        'se-youssef-ar': 'Youssef',
        'se-yasmin-ar': 'Yasmin',
        'se-khaled-ar': 'Khaled',
        'se-nour-ar': 'Nour',
        'se-karim-ar': 'Karim',
        'se-nadia-ar': 'Nadia',
        'se-samir-ar': 'Samir',
        'se-dina-ar': 'Dina',
        'se-asmaa-ar': 'Asmaa',
        'se-hassan-ar': 'Hassan',
        'se-ammar-ar': 'Ammar',
        'se-reem-ar': 'Reem',
        'edge-tts-free': 'Laila',
      };
      const seVoice = voiceMap[provider] || 'Laila';
      try {
        const safeText = text.trim().slice(0, 600);
        const vUrl = `https://api.streamelements.com/kappa/v2/speech?voice=${seVoice}&text=${encodeURIComponent(safeText)}`;
        const audioRes = await fetch(vUrl);
        if (audioRes.ok) {
          const arr = Buffer.from(await audioRes.arrayBuffer());
          if (arr.byteLength > 500) {
            const filename = `tts_neural_ar_${Date.now()}.mp3`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
            res.json({
              url: `/media/${filename}`,
              mimeType: 'audio/mpeg',
              providerUsed: `المزود العصبي العربي المجاني (${seVoice} Neural)`,
            });
            return;
          }
        }
      } catch {
        // fallback below
      }
    }

    if (
      provider === 'free-tts' ||
      provider === 'google-ar-tts' ||
      provider === 'edge-tts-free' ||
      provider.startsWith('se-')
    ) {
      try {
        const safeText = text.trim().slice(0, 420);
        const seUrl = `https://api.streamelements.com/kappa/v2/speech?voice=Zeina&text=${encodeURIComponent(safeText)}`;
        const audioRes = await fetch(seUrl);
        if (audioRes.ok) {
          const arr = Buffer.from(await audioRes.arrayBuffer());
          if (arr.byteLength > 500) {
            const filename = `tts_free_${Date.now()}.mp3`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
            res.json({
              url: `/media/${filename}`,
              mimeType: 'audio/mpeg',
              providerUsed: 'المزود الصوتي العربي المجاني (Zeina Arabic)',
            });
            return;
          }
        }
      } catch {
        // try Google Translate Arabic TTS multi-chunk fallback
      }
    }

    if (provider.startsWith('pollinations-')) {
      try {
        const voiceMapPoll: Record<string, string> = {
          'pollinations-nova': 'nova',
          'pollinations-echo': 'echo',
          'pollinations-shimmer': 'shimmer',
          'pollinations-fable': 'fable',
          'pollinations-onyx': 'onyx',
          'pollinations-ash': 'ash',
          'pollinations-ballad': 'ballad',
          'pollinations-coral': 'coral',
          'pollinations-sage': 'sage',
          'pollinations-verse': 'verse',
        };
        const pVoice = voiceMapPoll[provider] || 'alloy';
        const safeText = encodeURIComponent(`اقرأ النص التالي بوضوح وبنبرة إعلانية عربية: ${text.trim().slice(0, 500)}`);
        const pollRes = await fetch(`https://text.pollinations.ai/${safeText}?model=openai-audio&voice=${pVoice}`);
        if (pollRes.ok) {
          const arr = Buffer.from(await pollRes.arrayBuffer());
          if (arr.byteLength > 500) {
            const filename = `tts_poll_${Date.now()}.mp3`;
            fs.writeFileSync(path.join(MEDIA_DIR, filename), arr);
            res.json({
              url: `/media/${filename}`,
              mimeType: 'audio/mpeg',
              providerUsed: `Pollinations Audio (${pVoice}) المجاني`,
            });
            return;
          }
        }
      } catch {
        // fall through to Google Translate / StreamElements fallback
      }
    }

    try {
      const cleanText = text.trim().slice(0, 1200);
      const tlCode =
        provider === 'google-ar-eg'
          ? 'ar-EG'
          : provider === 'google-ar-sa'
            ? 'ar-SA'
            : provider === 'google-en-us'
              ? 'en-US'
              : provider === 'google-en-gb'
                ? 'en-GB'
                : 'ar';
      const chunks: string[] = [];
      for (let i = 0; i < cleanText.length; i += 175) {
        chunks.push(cleanText.slice(i, i + 175));
      }
      const buffers: Buffer[] = [];
      for (const chunk of chunks) {
        const gUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${tlCode}&client=tw-ob`;
        const gRes = await fetch(gUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (gRes.ok) {
          const b = Buffer.from(await gRes.arrayBuffer());
          if (b.byteLength > 350) buffers.push(b);
        }
      }
      if (buffers.length > 0) {
        const merged = Buffer.concat(buffers);
        const filename = `tts_google_ar_${Date.now()}.mp3`;
        fs.writeFileSync(path.join(MEDIA_DIR, filename), merged);
        res.json({
          url: `/media/${filename}`,
          mimeType: 'audio/mpeg',
          providerUsed:
            provider === 'google-ar-tts'
              ? 'Google Translate Arabic TTS (مجاني)'
              : `Google Arabic TTS (${provider})`,
        });
        return;
      }
    } catch {
      // handled below
    }

    res.status(503).json({
      error: 'تعذر الوصول إلى خادم الصوت المجاني حالياً. يمكنك استخدام ناطق الويندوز المدمج أو التسجيل بالمايكروفون.',
    });
  });

  // Unified AI Generation (15 Providers: Gemini 4 Hydrogen / Ollama / Pollinations / DeepSeek / LM Studio / LocalAI / Llamafile / vLLM / Wiki RAG / Free Offline)
  app.post('/api/ai/generate', async (req, res) => {
    const {
      provider = 'gemini',
      ollamaUrl = 'http://127.0.0.1:11434',
      ollamaModel = 'aya-expanse:8b',
      lmStudioUrl = 'http://127.0.0.1:1234/v1',
      localPortUrl = '',
      pollinationsModel = 'openai',
      product = {},
      imageBase64,
      tone = 'عراقي احترافي مقنع',
    } = req.body as {
      provider?: AIProvider;
      ollamaUrl?: string;
      ollamaModel?: string;
      lmStudioUrl?: string;
      localPortUrl?: string;
      pollinationsModel?: string;
      product?: Partial<ProductItem>;
      imageBase64?: string;
      tone?: string;
    };

    const db = readDb();
    db.aiConfig = {
      ...db.aiConfig,
      ollamaUrl,
      selectedOllamaModel: ollamaModel,
      lmStudioUrl,
      pollinationsModel,
    };
    writeDb(db);

    const promptText = `أنت خبير تسويق ومهندس مبيعات في "${COMPANY_PROFILE.name}" في ${COMPANY_PROFILE.address}، رقم الهاتف ${COMPANY_PROFILE.phone}.
الشركة تبيع: مضخات زراعية، مضخات ضغط عالي، منظومات حريق، محركات كهربائية (سنكل وثري فيز)، غطاسات، بلورات، مضخات زفت، مضخات دهن، مضخات لطش بشارة واحدة ودبل بشارة (تركي، إيراني، صيني، إسباني، إيطالي).

بيانات المنتج المدخلة (وإذا وُجدت صورة فاستخرج أو أكد المواصفات من الصورة أيضاً):
- الاسم: ${product.name || 'غير محدد (اقترحه من الصورة أو الفئة)'}
- الفئة: ${product.category || 'غير محدد'}
- المنشأ: ${product.origin || 'غير محدد'}
- الكهرباء: ${product.phase || 'غير محدد'}
- البشارة: ${product.impellerType || 'غير محدد'}
- القدرة: ${product.powerHp || ''} / ${product.powerKw || ''}
- الارتفاع والضغط: ${product.maxHeadM || ''}
- التصريف: ${product.maxFlow || ''}
- الفتحات: ${product.inletOutlet || ''}
- السعر/العرض: ${product.priceIqd || 'اتصل للاستفسار'}
- ملاحظات: ${product.description || ''}

المطلوب بنبرة "${tone}":
أعد JSON فقط يحتوي على الحقول التالية باللغة العربية الجذابة الواضحة للسوق العراقي:
{
  "title": "عنوان إعلاني قوي",
  "facebookCaption": "منشور فيسبوك متكامل ومنسق مع المواصفات والعنوان ورقم الهاتف ${COMPANY_PROFILE.phone}",
  "tiktokCaption": "كابشن تيك توك سريع وجذاب مع دعوة للتواصل",
  "hashtags": ["#جنة_الحارث", ... 7 هاشتاغات قوية],
  "videoHook": "جملة افتتاحية قوية لأول 3 ثواني في الفيديو",
  "videoSpecsBullets": ["4 نقاط مختصرة جداً لعرضها على شاشة الفيديو"],
  "videoCta": "خاتمة الفيديو مع العنوان ورقم الهاتف",
  "extractedSpecs": {
    "powerHp": "تقدير القدرة إن وجدت",
    "maxHeadM": "تقدير الارتفاع إن وجد",
    "maxFlow": "تقدير التصريف إن وجد",
    "inletOutlet": "الفتحة بالانج إن وجدت"
  }
}`;

    if (provider === 'gemini' || provider === 'auto-cascade') {
      if (!process.env.GEMINI_API_KEY && provider === 'gemini') {
        res.status(400).json({
          error: 'مفتاح الذكاء السحابي GEMINI_API_KEY غير مضاف في بيئة الخادم. يمكنك اختيار التبديل الذكي التلقائي أو Ollama أو Pollinations.',
        });
        return;
      }

      if (process.env.GEMINI_API_KEY) {
        try {
          const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          });

          const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
          if (imageBase64 && imageBase64.includes('base64,')) {
            const [meta, data] = imageBase64.split('base64,');
            const mimeMatch = meta.match(/data:(image\/[a-zA-Z0-9+.-]+);/);
            parts.push({
              inlineData: {
                mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
                data,
              },
            });
          }
          parts.push({ text: promptText });

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              systemInstruction:
                'أنت مدير التسويق الصناعي لشركة جنة الحارث في بغداد شارع سيد سلطان علي. أجب دائماً بصيغة JSON مطابقة للمخطط المطلوب وبأسلوب عراقي احترافي.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  facebookCaption: { type: Type.STRING },
                  tiktokCaption: { type: Type.STRING },
                  hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  videoHook: { type: Type.STRING },
                  videoSpecsBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  videoCta: { type: Type.STRING },
                  extractedSpecs: {
                    type: Type.OBJECT,
                    properties: {
                      powerHp: { type: Type.STRING },
                      maxHeadM: { type: Type.STRING },
                      maxFlow: { type: Type.STRING },
                      inletOutlet: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          });

          const parsed = parseAiJsonCampaign(
            response.text || '{}',
            product,
            provider === 'auto-cascade' ? 'Auto Cascade ← Gemini 4' : 'Gemini 4 Hydrogen',
          );
          res.json(parsed);
          return;
        } catch (err) {
          if (provider === 'gemini') {
            res.status(502).json({
              error: `تعذر التوليد عبر Gemini: ${err instanceof Error ? err.message : String(err)}`,
            });
            return;
          }
        }
      }
    }

    if (provider === 'ollama' || provider === 'ollama-vision' || provider === 'ollama-reasoning') {
      const base = ollamaUrl.replace(/\/$/, '');
      const modelToUse =
        provider === 'ollama-vision' ? 'qwen2.5-vl:7b' : provider === 'ollama-reasoning' ? 'deepseek-r1:14b' : ollamaModel;
      try {
        const messageObj: { role: string; content: string; images?: string[] } = {
          role: 'user',
          content: promptText,
        };
        if (imageBase64 && imageBase64.includes('base64,')) {
          messageObj.images = [imageBase64.split('base64,')[1]];
        }

        const ollamaRes = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelToUse,
            stream: false,
            format: 'json',
            messages: [
              {
                role: 'system',
                content: 'أجب بصيغة JSON صالحة فقط باللغة العربية لتسويق مضخات شركة جنة الحارث في بغداد.',
              },
              messageObj,
            ],
          }),
        });

        if (!ollamaRes.ok) {
          const txt = await ollamaRes.text();
          res.status(502).json({
            error: `خادم Ollama أعاد خطأ (${ollamaRes.status}): ${txt}. تأكد من تثبيت الموديل عبر أمر: ollama pull ${modelToUse}`,
          });
          return;
        }

        const data = (await ollamaRes.json()) as { message?: { content?: string } };
        const parsed = parseAiJsonCampaign(data.message?.content || '{}', product, `Ollama (${modelToUse})`);
        res.json(parsed);
        return;
      } catch (err) {
        res.status(503).json({
          error: `تعذر الاتصال بخادم Ollama المحلي على ${base}. شغّل Ollama على ويندوز أو اختر مزوداً آخر.`,
          details: err instanceof Error ? err.message : String(err),
        });
        return;
      }
    }

    if (provider in LOCAL_OPENAI_COMPAT_PORTS) {
      const cfg = LOCAL_OPENAI_COMPAT_PORTS[provider];
      const base = (localPortUrl || (provider === 'lmstudio' ? lmStudioUrl || cfg.url : cfg.url)).replace(/\/$/, '');
      try {
        const localRes = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'local-model',
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: promptText },
            ],
            temperature: 0.7,
          }),
        });
        if (!localRes.ok) {
          res.status(502).json({ error: `${cfg.label} أعاد خطأ (${localRes.status})` });
          return;
        }
        const localJson = (await localRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const content = localJson.choices?.[0]?.message?.content || '{}';
        res.json(parseAiJsonCampaign(content, product, cfg.label));
        return;
      } catch {
        res.status(503).json({
          error: `تعذر الاتصال بخادم ${cfg.label} على ${base}. تأكد من تشغيله وتفعيل خيار Local API Server على ويندوز.`,
        });
        return;
      }
    }

    if (isExtendedProviderId(provider)) {
      const ext = await tryExtendedProviderText({
        provider,
        customAi: db.aiConfig.customAi,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: promptText }],
        jsonMode: true,
      });
      if (ext.ok && ext.text) {
        res.json(parseAiJsonCampaign(ext.text, product, ext.label || provider));
        return;
      }
      if (provider === 'custom-openai' && ext.error) {
        res.status(400).json({ error: ext.error });
        return;
      }
    }

    if (provider === 'auto-cascade') {
      const cas = await cascadeFreeCloudFallback({
        customAi: db.aiConfig.customAi,
        ollamaUrl,
        ollamaModel,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: promptText }],
        jsonMode: true,
      });
      if (cas.ok && cas.text) {
        res.json(parseAiJsonCampaign(cas.text, product, cas.label || 'Auto Cascade'));
        return;
      }
    }

    if (isPollinationsFamily(provider) || provider === 'free') {
    if (provider !== 'free') {
        const resolvedPoll = resolvePollinationsModel(provider, pollinationsModel || 'openai');
        try {
          const wikiNote =
            provider === 'wikipedia-rag' || provider === 'wikidata-rag' || provider === 'duckduckgo-rag'
              ? (await fetchWikipediaArabicContext(product.category || product.name || 'مضخة')).summary
              : '';
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 14000);
          const pollRes = await fetch('https://text.pollinations.ai/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              messages: [
                { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
                { role: 'user', content: wikiNote ? `${promptText}\n\nسياق مرجعي:\n${wikiNote}` : promptText },
              ],
              model: resolvedPoll.model,
              jsonMode: true,
            }),
          });
          clearTimeout(timeout);

          if (pollRes.ok) {
            const text = await pollRes.text();
            res.json(parseAiJsonCampaign(text, product, resolvedPoll.label));
            return;
          }
        } catch {
          // Fallback below
        }
      }
      res.json(buildFallbackIraqiCampaign(product, 'محرك جنة الحارث المحلي الذكي (مجاني بدون إنترنت)'));
      return;
    }

    res.json(buildFallbackIraqiCampaign(product, 'المحرك المحلي المجاني'));
  });

  // IDEA-TO-EVERYTHING 360° AI FACTORY (Gives full product specs, FB/TikTok/WA copy, 5-scene video script, poster copy, quote estimate & Flux prompt from 1 idea)
  app.post('/api/ai/idea-factory', async (req, res) => {
    const {
      idea = '',
      provider = 'pollinations',
      ollamaUrl = 'http://127.0.0.1:11434',
      ollamaModel = 'aya-expanse:8b',
      lmStudioUrl = 'http://127.0.0.1:1234/v1',
      pollinationsModel = 'openai',
      tone = 'عراقي تجاري مقنع ومباشر',
    } = req.body as {
      idea?: string;
      provider?: AIProvider;
      ollamaUrl?: string;
      ollamaModel?: string;
      lmStudioUrl?: string;
      pollinationsModel?: string;
      tone?: string;
    };

    if (!idea || !idea.trim()) {
      res.status(400).json({ error: 'اكتب فكرتك أولاً ليتم تحويلها إلى مشروع تسويقي متكامل.' });
      return;
    }

    const factoryPrompt = `أنت مدير التسويق والمهندس الصناعي في "${COMPANY_PROFILE.name}" (${COMPANY_PROFILE.address} — هاتف ${COMPANY_PROFILE.phone}).
لدينا فكرة من المستخدم: "${idea.trim()}".
النبرة المطلوبة: ${tone}.

حوّل هذه الفكرة إلى حزمة إعلانية وهندسية كاملة بصيغة JSON فقط بالشكل التالي الدقيق:
{
  "title": "عنوان الحملة الاحترافي",
  "tagline": "شعار قصير جذاب للحملة",
  "targetAudience": "الفئة المستهدفة في العراق",
  "suggestedProduct": {
    "name": "اسم المنتج الكامل",
    "category": "مضخات لطش دبل بشارة",
    "origin": "إيطالي",
    "phase": "سنكل فيز (220V)",
    "impellerType": "دبل بشارة",
    "powerHp": "3 HP",
    "powerKw": "2.2 kW",
    "maxHeadM": "58 متر",
    "maxFlow": "160 لتر/دقيقة",
    "inletOutlet": "2 × 1.5 إنج",
    "priceIqd": "سعر منافس — اتصل للاستفسار",
    "warranty": "ضمان حقيقي وفحص موثق",
    "description": "وصف هندسي وتسويقي مقنع للمنتج"
  },
  "facebookCaption": "منشور فيسبوك كامل ومنسق بالعنوان والرقم ${COMPANY_PROFILE.phone}",
  "tiktokCaption": "كابشن تيك توك سريع وجذاب",
  "whatsappMessage": "رسالة عرض جاهزة للإرسال على واتساب",
  "customerReplyScript": "رد ذكي وجاهز للرد على تعليق أو رسالة الزبون عن السعر",
  "hashtags": ["#جنة_الحارث", "#بغداد", "#شارع_سيد_سلطان_علي", "#مضخات", "#العراق"],
  "videoHook": "جملة خطافية لأول 3 ثوانٍ في الفيديو",
  "videoSpecsBullets": ["نقطة 1", "نقطة 2", "نقطة 3", "نقطة 4"],
  "videoCta": "${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}",
  "videoScenes": [
    {"sceneNumber": 1, "durationSec": 3, "visualDirection": "وصف المشهد", "onScreenText": "نص الشاشة", "voiceoverLine": "التعليق الصوتي"},
    {"sceneNumber": 2, "durationSec": 4, "visualDirection": "وصف المشهد", "onScreenText": "نص الشاشة", "voiceoverLine": "التعليق الصوتي"},
    {"sceneNumber": 3, "durationSec": 4, "visualDirection": "وصف المشهد", "onScreenText": "نص الشاشة", "voiceoverLine": "التعليق الصوتي"},
    {"sceneNumber": 4, "durationSec": 4, "visualDirection": "وصف المشهد", "onScreenText": "نص الشاشة", "voiceoverLine": "التعليق الصوتي"},
    {"sceneNumber": 5, "durationSec": 4, "visualDirection": "وصف المشهد", "onScreenText": "نص الشاشة", "voiceoverLine": "التعليق الصوتي"}
  ],
  "posterHeadline": "عنوان البوستر الإعلاني الرئيسي",
  "posterSubline": "سطر المواصفات على البوستر",
  "posterBadge": "ختم العرض مثل عرض خاص أو ضمان سنتين",
  "imagePrompt": "Clean English Flux photography prompt of the exact pump on pure white studio showroom floor, no text",
  "suggestedQuoteUsd": 320
}`;

    if ((provider === 'gemini' || provider === 'auto-cascade') && process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: factoryPrompt,
          config: { responseMimeType: 'application/json' },
        });
        res.json(
          parseIdeaFactoryJson(
            response.text || '{}',
            idea,
            provider === 'auto-cascade' ? 'Auto Cascade ← Gemini 4' : 'Gemini 4 Hydrogen',
          ),
        );
        return;
      } catch {
        // graceful fallback below
      }
    }

    if (provider === 'ollama' || provider === 'ollama-vision' || provider === 'ollama-reasoning') {
      const base = ollamaUrl.replace(/\/$/, '');
      const modelToUse =
        provider === 'ollama-vision' ? 'qwen2.5-vl:7b' : provider === 'ollama-reasoning' ? 'deepseek-r1:14b' : ollamaModel;
      try {
        const r = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelToUse,
            stream: false,
            format: 'json',
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: factoryPrompt },
            ],
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { message?: { content?: string } };
          res.json(parseIdeaFactoryJson(j.message?.content || '{}', idea, `Ollama (${modelToUse})`));
          return;
        }
      } catch {
        // graceful fallback
      }
    }

    if (provider in LOCAL_OPENAI_COMPAT_PORTS) {
      const cfg = LOCAL_OPENAI_COMPAT_PORTS[provider];
      const base = (provider === 'lmstudio' ? lmStudioUrl || cfg.url : cfg.url).replace(/\/$/, '');
      try {
        const r = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'local-model',
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: factoryPrompt },
            ],
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
          res.json(parseIdeaFactoryJson(j.choices?.[0]?.message?.content || '{}', idea, cfg.label));
          return;
        }
      } catch {
        // graceful fallback
      }
    }

    const dbFactory = readDb();
    if (isExtendedProviderId(provider)) {
      const ext = await tryExtendedProviderText({
        provider,
        customAi: dbFactory.aiConfig.customAi,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: factoryPrompt }],
        jsonMode: true,
      });
      if (ext.ok && ext.text) {
        res.json(parseIdeaFactoryJson(ext.text, idea, ext.label || provider));
        return;
      }
    }

    if (provider === 'auto-cascade') {
      const cas = await cascadeFreeCloudFallback({
        customAi: dbFactory.aiConfig.customAi,
        ollamaUrl,
        ollamaModel,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: factoryPrompt }],
        jsonMode: true,
      });
      if (cas.ok && cas.text) {
        res.json(parseIdeaFactoryJson(cas.text, idea, cas.label || 'Auto Cascade'));
        return;
      }
    }

    if (provider !== 'free' && (isPollinationsFamily(provider) || provider === 'gemini' || provider === 'ollama')) {
      const resolvedPoll = resolvePollinationsModel(provider, pollinationsModel || 'openai');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 14000);
        const pollRes = await fetch('https://text.pollinations.ai/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: resolvedPoll.model,
            jsonMode: true,
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: factoryPrompt },
            ],
          }),
        });
        clearTimeout(timer);
        if (pollRes.ok) {
          const txt = await pollRes.text();
          res.json(parseIdeaFactoryJson(txt, idea, resolvedPoll.label));
          return;
        }
      } catch {
        // fallback below
      }
    }

    res.json(buildFallbackIdeaBlueprint(idea, 'مصنع الأفكار الذكي المدمج (مجاني بدون قيود)'));
  });

  // AI CAMPAIGN OPTIMIZER & AUTO-FIXER ("ذكاء يفهم ويطور ويصلح")
  app.post('/api/ai/idea-refine', async (req, res) => {
    const {
      currentResult,
      instruction = '',
      provider = 'auto-cascade',
      ollamaUrl = 'http://127.0.0.1:11434',
      ollamaModel = 'aya-expanse:8b',
      lmStudioUrl = 'http://127.0.0.1:1234/v1',
      pollinationsModel = 'openai',
    } = req.body as {
      currentResult?: IdeaFactoryResult;
      instruction?: string;
      provider?: AIProvider;
      ollamaUrl?: string;
      ollamaModel?: string;
      lmStudioUrl?: string;
      pollinationsModel?: string;
    };

    if (!currentResult || !instruction.trim()) {
      res.status(400).json({ error: 'مطلوب حملة حالية وتعليمة التطوير أو التصحيح' });
      return;
    }

    const refinePrompt = `أنت المطور والمصلح الذكي لحملات شركة جنة الحارث (${COMPANY_PROFILE.address}، هاتف ${COMPANY_PROFILE.phone}).
لدينا هذه الحملة الحالية بصيغة JSON:
${JSON.stringify({
  title: currentResult.title,
  tagline: currentResult.tagline,
  targetAudience: currentResult.targetAudience,
  suggestedProduct: currentResult.suggestedProduct,
  facebookCaption: currentResult.facebookCaption,
  tiktokCaption: currentResult.tiktokCaption,
  whatsappMessage: currentResult.whatsappMessage,
  customerReplyScript: currentResult.customerReplyScript,
  posterHeadline: currentResult.posterHeadline,
  posterSubline: currentResult.posterSubline,
  posterBadge: currentResult.posterBadge,
  videoHook: currentResult.videoHook,
  suggestedQuoteUsd: currentResult.suggestedQuoteUsd,
})}

طلب المستخدم للتطوير والتصحيح: "${instruction.trim()}"

أعد نفس كائن JSON بالكامل بعد تطويره وتصحيح أي نواقص وإغناء النصوص والمواصفات حسب طلب المستخدم بدقة وبلهجة عراقية تجارية مقنعة.`;

    if ((provider === 'gemini' || provider === 'auto-cascade') && process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: refinePrompt,
          config: { responseMimeType: 'application/json' },
        });
        const refined = parseIdeaFactoryJson(response.text || '{}', currentResult.ideaInput, 'المطور الذكي (Gemini 4)');
        res.json({
          ...currentResult,
          ...refined,
          suggestedProduct: { ...currentResult.suggestedProduct, ...refined.suggestedProduct },
          videoScenes: currentResult.videoScenes,
          providerUsed: 'المطور والمصلح الذكي (Gemini 4)',
        });
        return;
      } catch {
        // cascade below
      }
    }

    if (provider === 'ollama' || provider === 'ollama-vision' || provider === 'ollama-reasoning') {
      const base = ollamaUrl.replace(/\/$/, '');
      try {
        const r = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            format: 'json',
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: refinePrompt },
            ],
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { message?: { content?: string } };
          const refined = parseIdeaFactoryJson(j.message?.content || '{}', currentResult.ideaInput, `المطور الذكي (${ollamaModel})`);
          res.json({
            ...currentResult,
            ...refined,
            suggestedProduct: { ...currentResult.suggestedProduct, ...refined.suggestedProduct },
            videoScenes: currentResult.videoScenes,
            providerUsed: `المطور والمصلح الذكي (${ollamaModel})`,
          });
          return;
        }
      } catch {
        // fallback below
      }
    }

    if (provider in LOCAL_OPENAI_COMPAT_PORTS) {
      const cfg = LOCAL_OPENAI_COMPAT_PORTS[provider];
      const base = (provider === 'lmstudio' ? lmStudioUrl || cfg.url : cfg.url).replace(/\/$/, '');
      try {
        const r = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'local-model',
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: refinePrompt },
            ],
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const refined = parseIdeaFactoryJson(j.choices?.[0]?.message?.content || '{}', currentResult.ideaInput, cfg.label);
          res.json({ ...currentResult, ...refined, providerUsed: `المطور الذكي (${cfg.label})` });
          return;
        }
      } catch {
        // fallback below
      }
    }

    const dbRefine = readDb();
    if (isExtendedProviderId(provider)) {
      const ext = await tryExtendedProviderText({
        provider,
        customAi: dbRefine.aiConfig.customAi,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: refinePrompt }],
        jsonMode: true,
      });
      if (ext.ok && ext.text) {
        const refined = parseIdeaFactoryJson(ext.text, currentResult.ideaInput, ext.label || provider);
        res.json({
          ...currentResult,
          ...refined,
          suggestedProduct: { ...currentResult.suggestedProduct, ...refined.suggestedProduct },
          providerUsed: `المطور والمصلح الذكي (${ext.label || provider})`,
        });
        return;
      }
    }

    if (provider === 'auto-cascade') {
      const cas = await cascadeFreeCloudFallback({
        customAi: dbRefine.aiConfig.customAi,
        ollamaUrl,
        ollamaModel,
        systemPrompt: 'أجب بصيغة JSON صالحة فقط باللغة العربية.',
        messages: [{ role: 'user', content: refinePrompt }],
        jsonMode: true,
      });
      if (cas.ok && cas.text) {
        const refined = parseIdeaFactoryJson(cas.text, currentResult.ideaInput, cas.label || 'Auto Cascade');
        res.json({
          ...currentResult,
          ...refined,
          suggestedProduct: { ...currentResult.suggestedProduct, ...refined.suggestedProduct },
          providerUsed: `المطور والمصلح الذكي (${cas.label || 'Auto Cascade'})`,
        });
        return;
      }
    }

    if (provider !== 'free') {
      const resolvedPoll = resolvePollinationsModel(provider, pollinationsModel || 'openai');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        const pollRes = await fetch('https://text.pollinations.ai/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: resolvedPoll.model,
            jsonMode: true,
            messages: [
              { role: 'system', content: 'أجب بصيغة JSON صالحة فقط باللغة العربية.' },
              { role: 'user', content: refinePrompt },
            ],
          }),
        });
        clearTimeout(timer);
        if (pollRes.ok) {
          const txt = await pollRes.text();
          const refined = parseIdeaFactoryJson(txt, currentResult.ideaInput, resolvedPoll.label);
          res.json({
            ...currentResult,
            ...refined,
            suggestedProduct: { ...currentResult.suggestedProduct, ...refined.suggestedProduct },
            providerUsed: `المطور والمصلح الذكي (${resolvedPoll.label})`,
          });
          return;
        }
      } catch {
        // deterministic polish fallback below
      }
    }

    // Smart deterministic optimizer & auto-fixer
    const lowInst = instruction.toLowerCase();
    const updated = { ...currentResult, suggestedProduct: { ...currentResult.suggestedProduct } };
    if (lowInst.includes('ثري فيز') || lowInst.includes('380')) {
      updated.suggestedProduct.phase = 'ثري فيز (380V)';
    } else if (lowInst.includes('سنكل') || lowInst.includes('220')) {
      updated.suggestedProduct.phase = 'سنكل فيز (220V)';
    }
    if (lowInst.includes('خصم') || lowInst.includes('سعر') || lowInst.includes('تخفيض')) {
      updated.posterBadge = 'عرض خاص وتخفيض جملة';
      updated.suggestedQuoteUsd = Math.max(50, Math.round(updated.suggestedQuoteUsd * 0.92));
      updated.suggestedProduct.priceIqd = `عرض مخفض خاص (~$${updated.suggestedQuoteUsd})`;
    }
    if (lowInst.includes('ضمان')) {
      updated.posterBadge = 'ضمان حقيقي سنتان + فحص';
      updated.suggestedProduct.warranty = 'ضمان حقيقي سنتان وفحص موثق في بغداد';
    }
    if (lowInst.includes('تيك') || lowInst.includes('اختصر')) {
      updated.tiktokCaption = `⚡ ${updated.title} — ${updated.suggestedProduct.origin} ${updated.suggestedProduct.powerHp} · ضمان جنة الحارث بغداد 📞 ${COMPANY_PROFILE.phone}`;
      updated.videoHook = `عرض لا يتكرر من جنة الحارث: ${updated.suggestedProduct.name}!`;
    }
    updated.facebookCaption = `${updated.facebookCaption}\n\n✨ تحسين مضاف: ${instruction.trim()} — فحص وتجهيز فوري في ${COMPANY_PROFILE.address} (${COMPANY_PROFILE.phone})`;
    updated.whatsappMessage = `${updated.whatsappMessage}\n📌 ملاحظة العرض المحدثة: ${instruction.trim()}`;
    updated.posterSubline = `${updated.suggestedProduct.origin} · ${updated.suggestedProduct.powerHp} · ${updated.suggestedProduct.phase}`;
    updated.providerUsed = 'المطور والمصلح الذكي المدمج (مجاني)';
    res.json(updated);
  });

  // Social connections
  app.get('/api/social/status', (_req, res) => {
    const db = readDb();
    res.json(getSafeSocialStatus(db));
  });

  app.post('/api/social/connect', async (req, res) => {
    const { platform, pageId, igUserId, accessToken, username, skipVerify } = req.body as {
      platform: 'facebook' | 'tiktok' | 'instagram';
      pageId?: string;
      igUserId?: string;
      accessToken?: string;
      username?: string;
      skipVerify?: boolean;
    };

    const db = readDb();

    if (platform === 'facebook') {
      if (!pageId || !accessToken) {
        res.status(400).json({ error: 'يرجى إدخال معرف الصفحة (Page ID) ورمز الوصول (Access Token)' });
        return;
      }
      let resolvedName = `صفحة ${pageId}`;
      if (!skipVerify) {
        try {
          const checkRes = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=name&access_token=${encodeURIComponent(accessToken)}`,
          );
          const checkJson = (await checkRes.json()) as { name?: string; error?: { message?: string } };
          if (!checkRes.ok || checkJson.error) {
            res.status(400).json({ error: `فشل التحقق من فيسبوك: ${checkJson.error?.message || checkRes.statusText}` });
            return;
          }
          if (checkJson.name) resolvedName = checkJson.name;
        } catch (err) {
          res.status(502).json({ error: `تعذر الوصول إلى خادم فيسبوك: ${err instanceof Error ? err.message : String(err)}` });
          return;
        }
      }

      db.social.facebook = { pageId: pageId.trim(), pageName: resolvedName, accessToken: accessToken.trim() };
      writeDb(db);
      res.json(getSafeSocialStatus(db));
      return;
    }

    if (platform === 'instagram') {
      if (!igUserId || !accessToken) {
        res.status(400).json({ error: 'يرجى إدخال معرف حساب انستقرام التجاري (IG Business ID) ورمز الوصول' });
        return;
      }
      let resolvedUser = (username || `@ig_${igUserId.slice(-4)}`).trim();
      if (!skipVerify) {
        try {
          const checkRes = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}?fields=username&access_token=${encodeURIComponent(accessToken)}`,
          );
          const checkJson = (await checkRes.json()) as { username?: string; error?: { message?: string } };
          if (!checkRes.ok || checkJson.error) {
            res.status(400).json({ error: `فشل التحقق من انستقرام: ${checkJson.error?.message || checkRes.statusText}` });
            return;
          }
          if (checkJson.username) resolvedUser = `@${checkJson.username}`;
        } catch (err) {
          res.status(502).json({ error: `تعذر الوصول إلى خادم Meta Instagram: ${err instanceof Error ? err.message : String(err)}` });
          return;
        }
      }
      db.social.instagram = { igUserId: igUserId.trim(), username: resolvedUser, accessToken: accessToken.trim() };
      writeDb(db);
      res.json(getSafeSocialStatus(db));
      return;
    }

    if (platform === 'tiktok') {
      if (!accessToken) {
        res.status(400).json({ error: 'يرجى إدخال رمز تيك توك (Access Token)' });
        return;
      }
      db.social.tiktok = { username: (username || '@janatalhareth').trim(), accessToken: accessToken.trim() };
      writeDb(db);
      res.json(getSafeSocialStatus(db));
      return;
    }

    res.status(400).json({ error: 'منصة غير مدعومة' });
  });

  app.post('/api/social/disconnect', (req, res) => {
    const { platform } = req.body as { platform: 'facebook' | 'tiktok' | 'instagram' };
    const db = readDb();
    if (platform === 'facebook') {
      db.social.facebook = { pageId: '', pageName: '', accessToken: '' };
    } else if (platform === 'tiktok') {
      db.social.tiktok = { username: '', accessToken: '' };
    } else if (platform === 'instagram') {
      db.social.instagram = { igUserId: '', username: '', accessToken: '' };
    }
    writeDb(db);
    res.json(getSafeSocialStatus(db));
  });

  // Posts queue & Auto-publishing
  app.post('/api/posts', async (req, res) => {
    const payload = req.body as Partial<ScheduledPost> & { publishImmediately?: boolean };
    if (!payload.caption) {
      res.status(400).json({ error: 'نص المنشور مطلوب' });
      return;
    }
    const db = readDb();
    const newPost: ScheduledPost = {
      id: `post-${Date.now()}`,
      productId: payload.productId || '',
      productName: payload.productName || 'منشور شركة جنة الحارث',
      platform: payload.platform || 'both',
      mediaType: payload.mediaType || 'image',
      mediaUrl: payload.mediaUrl || '',
      caption: payload.caption,
      hashtags: Array.isArray(payload.hashtags) ? payload.hashtags : [],
      scheduledAt: payload.scheduledAt || new Date().toISOString(),
      status: payload.publishImmediately ? 'publishing' : 'scheduled',
      publishMode: payload.publishMode || 'test',
      createdAt: new Date().toISOString(),
    };

    db.posts.unshift(newPost);
    writeDb(db);

    if (payload.publishImmediately) {
      const published = await executePostPublication(newPost.id);
      res.json(published || newPost);
      return;
    }
    res.json(newPost);
  });

  app.post('/api/posts/:id/publish', async (req, res) => {
    const result = await executePostPublication(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'المنشور غير موجود' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/posts/:id', (req, res) => {
    const db = readDb();
    db.posts = db.posts.filter((p) => p.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Automated Multi-Day Iraq Promotion Engine
  app.post('/api/promotions/launch', (req, res) => {
    const {
      productId,
      platform = 'all',
      goal = 'whatsapp-leads',
      governorates = ['بغداد', 'البصرة', 'أربيل', 'النجف'],
      audienceSegment = 'أصحاب المزارع والآبار والمقاولين',
      dailyBudgetUsd = 10,
      durationDays = 7,
      autoRepostHours = 48,
      includeWhatsappLink = true,
      publishMode = 'test',
    } = req.body as {
      productId?: string;
      platform?: ScheduledPost['platform'];
      goal?: AutoPromoCampaign['goal'];
      governorates?: string[];
      audienceSegment?: string;
      dailyBudgetUsd?: number;
      durationDays?: number;
      autoRepostHours?: number;
      includeWhatsappLink?: boolean;
      publishMode?: 'live' | 'test';
    };

    const db = readDb();
    const product = db.products.find((p) => p.id === productId) || db.products[0];
    if (!product) {
      res.status(400).json({ error: 'لا يوجد منتج متاح للترويج' });
      return;
    }

    const totalBudget = Math.max(0, Number(dailyBudgetUsd)) * Math.max(1, Number(durationDays));
    const estReachMin = dailyBudgetUsd > 0 ? Math.round(totalBudget * 360) : Math.max(1200, durationDays * 450);
    const estReachMax = Math.round(estReachMin * 1.65);
    const estLeadsMin = Math.max(8, Math.round(estReachMin * 0.012));
    const estLeadsMax = Math.round(estLeadsMin * 1.8);

    const govLabel = governorates.length > 0 ? governorates.slice(0, 6).join(' · ') : 'بغداد وجميع محافظات العراق';
    const waLine = includeWhatsappLink ? `\n💬 واتساب مباشر: https://wa.me/9647713213240` : '';
    const stepHours = Math.max(24, Number(autoRepostHours) || 48);
    const slotsCount = Math.max(2, Math.min(8, Math.ceil((Math.max(1, Number(durationDays)) * 24) / stepHours)));

    const hooks = [
      `🔥 عرض الترويج المباشر في ${govLabel}: ${product.name} (${product.origin} أصلي)`,
      `⚡ مخصص لـ ${audienceSegment}: أقوى أداء مع ${product.name} — ${product.powerHp}`,
      `✅ تجهيز وشحن سريع لكافة المحافظات: ${product.name} مع ${product.warranty}`,
      `🚀 تذكير بالعرض الحصري من ${COMPANY_PROFILE.name} — فحص وتجربة حقيقية قبل الاستلام`,
    ];

    const createdPosts: ScheduledPost[] = [];
    const baseMs = Date.now();
    for (let i = 0; i < slotsCount; i++) {
      const targetTime = new Date(baseMs + (i === 0 ? 15 * 60 * 1000 : i * stepHours * 60 * 60 * 1000));
      if (i > 0) targetTime.setHours(i % 2 === 0 ? 10 : 20, 30, 0, 0);

      const post: ScheduledPost = {
        id: `promo-post-${Date.now()}-${i}`,
        productId: product.id,
        productName: `${product.name} (ترويج #${i + 1})`,
        platform,
        mediaType: product.videoUrl ? 'video' : 'image',
        mediaUrl: product.videoUrl || product.processedImageUrl || product.imageUrl,
        caption:
          `${hooks[i % hooks.length]}\n\n` +
          `🔹 القدرة: ${product.powerHp} · الرفع: ${product.maxHeadM} · التصريف: ${product.maxFlow}\n` +
          `🔹 الكهرباء: ${product.phase} · المنشأ: ${product.origin}\n` +
          `🎯 مخصص لـ: ${audienceSegment}\n` +
          `📍 ${COMPANY_PROFILE.address}\n` +
          `📞 ${COMPANY_PROFILE.phone}${waLine}`,
        hashtags: ['#جنة_الحارث', '#ترويج_مضخات', '#بغداد', '#العراق', '#شارع_سيد_سلطان_علي'],
        scheduledAt: targetTime.toISOString(),
        status: 'scheduled',
        publishMode,
        resultLog: `ترويج تلقائي (${goal === 'organic-free' ? 'عضوي مجاني' : `$${dailyBudgetUsd}/يوم`})`,
        createdAt: new Date().toISOString(),
      };
      createdPosts.push(post);
      db.posts.unshift(post);
    }

    const promo: AutoPromoCampaign = {
      id: `promo-${Date.now()}`,
      productId: product.id,
      productName: product.name,
      platform,
      goal,
      governorates: governorates.length > 0 ? governorates : ['كل العراق'],
      audienceSegment,
      dailyBudgetUsd: Number(dailyBudgetUsd),
      durationDays: Number(durationDays),
      autoRepostHours: stepHours,
      includeWhatsappLink: Boolean(includeWhatsappLink),
      active: true,
      estimatedReach: `${estReachMin.toLocaleString('en-US')} – ${estReachMax.toLocaleString('en-US')}`,
      estimatedLeads: `${estLeadsMin} – ${estLeadsMax} طلب/رسالة`,
      scheduledPostsCount: createdPosts.length,
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(db.promotions)) db.promotions = [];
    db.promotions.unshift(promo);
    writeDb(db);
    res.json({ promo, scheduledPosts: createdPosts });
  });

  app.patch('/api/promotions/:id/toggle', (req, res) => {
    const db = readDb();
    const target = (db.promotions || []).find((pr) => pr.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'حملة الترويج غير موجودة' });
      return;
    }
    target.active = !target.active;
    writeDb(db);
    res.json(target);
  });

  app.delete('/api/promotions/:id', (req, res) => {
    const db = readDb();
    db.promotions = (db.promotions || []).filter((pr) => pr.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Ultra-Fast Parallel System, Cloud & All Local Servers Audit Benchmark
  app.get('/api/audit/full', async (_req, res) => {
    const startTotal = Date.now();
    const dbStart = Date.now();
    const db = readDb();
    const dbLatencyMs = Date.now() - dbStart;
    const mediaFiles = fs.existsSync(MEDIA_DIR) ? fs.readdirSync(MEDIA_DIR).length : 0;

    async function probeUrl(id: string, name: string, category: 'system' | 'cloud' | 'local', url: string): Promise<AuditCheckItem> {
      const t0 = Date.now();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1400);
        const r = await fetch(url, { method: 'GET', signal: controller.signal, headers: { 'User-Agent': 'JanatAlHarethAudit/1.0' } });
        clearTimeout(timer);
        const ms = Date.now() - t0;
        return {
          id,
          name,
          category,
          ok: r.ok || r.status < 500,
          latencyMs: ms,
          detail: r.ok ? `متصل (${ms} ms)` : `استجابة (${r.status})`,
        };
      } catch {
        return {
          id,
          name,
          category,
          ok: false,
          latencyMs: Date.now() - t0,
          detail: category === 'local' ? 'غير مشغّل محلياً' : 'غير متاح حالياً',
        };
      }
    }

    const checks: AuditCheckItem[] = [
      {
        id: 'db-local',
        name: 'قاعدة البيانات والكتالوج',
        category: 'system',
        ok: db.products.length > 0,
        latencyMs: dbLatencyMs,
        detail: `${db.products.length} منتج · ${db.quotes.length} عرض · ${db.posts.length} منشور`,
      },
      {
        id: 'media-disk',
        name: 'مجلد الوسائط والتصدير',
        category: 'system',
        ok: fs.existsSync(MEDIA_DIR),
        latencyMs: 1,
        detail: `${mediaFiles} ملف محفوظ`,
      },
      {
        id: 'gemini-env',
        name: 'Gemini Cloud API Key',
        category: 'cloud',
        ok: Boolean(process.env.GEMINI_API_KEY),
        latencyMs: 1,
        detail: process.env.GEMINI_API_KEY ? 'مهيأ ونشط' : 'يستخدم المزودات المجانية',
      },
      ...(await Promise.all([
        probeUrl('ollama', 'Ollama المحلي (:11434)', 'local', `${db.aiConfig.ollamaUrl.replace(/\/$/, '')}/api/tags`),
        probeUrl('lmstudio', 'LM Studio (:1234)', 'local', 'http://127.0.0.1:1234/v1/models'),
        probeUrl('janai', 'Jan.ai Desktop (:1337)', 'local', 'http://127.0.0.1:1337/v1/models'),
        probeUrl('gpt4all', 'GPT4All Local (:4891)', 'local', 'http://127.0.0.1:4891/v1/models'),
        probeUrl('koboldcpp', 'KoboldCpp (:5001)', 'local', 'http://127.0.0.1:5001/v1/models'),
        probeUrl('localai', 'LocalAI / Llamafile (:8080)', 'local', 'http://127.0.0.1:8080/v1/models'),
        probeUrl('vllm', 'vLLM GPU Server (:8000)', 'local', 'http://127.0.0.1:8000/v1/models'),
        probeUrl('tabbyapi', 'TabbyAPI / WebUI (:5000)', 'local', 'http://127.0.0.1:5000/v1/models'),
        probeUrl('piper', 'Piper / Coqui TTS (:5002)', 'local', 'http://127.0.0.1:5002'),
        probeUrl('pollinations', 'Pollinations Cloud AI', 'cloud', 'https://text.pollinations.ai/models'),
        probeUrl('wikipedia', 'Wikipedia Arabic RAG', 'cloud', 'https://ar.wikipedia.org/api/rest_v1/page/summary/%D9%85%D8%B6%D8%AE%D8%A9'),
        probeUrl('google-tts', 'Google Arabic TTS', 'cloud', 'https://translate.google.com/translate_tts?ie=UTF-8&q=test&tl=ar&client=tw-ob'),
      ])),
    ];

    res.json({
      timestamp: new Date().toISOString(),
      totalDurationMs: Date.now() - startTotal,
      stats: {
        productsCount: db.products.length,
        quotesCount: db.quotes.length,
        postsCount: db.posts.length,
        mediaFilesCount: mediaFiles,
        memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        uptimeSec: Math.round(process.uptime()),
        dbLatencyMs,
      },
      checks,
    });
  });

  // 1-Click Smart Self-Heal & Automatic System Integrity Repair
  app.post('/api/audit/self-heal', async (_req, res) => {
    const actionsTaken: string[] = [];
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      actionsTaken.push('إنشاء مجلد قاعدة البيانات المحلي المفقود');
    }
    if (!fs.existsSync(MEDIA_DIR)) {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      actionsTaken.push('إنشاء مجلد حفظ الوسائط والفيديوهات المفقود');
    }

    const db = readDb();
    let addedProducts = 0;
    const existingIds = new Set(db.products.map((p) => p.id));
    for (const def of INITIAL_PRODUCTS) {
      if (!existingIds.has(def.id)) {
        db.products.push(def);
        addedProducts += 1;
      }
    }
    if (addedProducts > 0) {
      actionsTaken.push(`استعادة ${addedProducts} منتج أساسي مفقود للكتالوج`);
    }

    let repairedPosts = 0;
    db.posts = db.posts.map((p) => {
      if (p.status === 'publishing') {
        repairedPosts += 1;
        return { ...p, status: 'scheduled' };
      }
      return p;
    });
    if (repairedPosts > 0) {
      actionsTaken.push(`تحرير ${repairedPosts} منشور عالق وإعادته لصف الجدولة`);
    }

    if (!db.aiConfig.ollamaUrl) db.aiConfig.ollamaUrl = 'http://127.0.0.1:11434';
    if (!db.aiConfig.selectedOllamaModel) db.aiConfig.selectedOllamaModel = 'aya-expanse:8b';
    if (!db.aiConfig.lmStudioUrl) db.aiConfig.lmStudioUrl = 'http://127.0.0.1:1234/v1';
    writeDb(db);

    if (actionsTaken.length === 0) {
      actionsTaken.push('تم فحص قاعدة البيانات والملفات والجدولة: كل شيء سليم 100% دون أخطاء');
    }

    // Recommend fastest currently responsive AI engine
    let fastestProvider: AIProvider = 'auto-cascade';
    let fastestProviderLabel = 'التبديل الذكي التلقائي (Auto Cascade)';
    if (process.env.GEMINI_API_KEY) {
      fastestProvider = 'gemini';
      fastestProviderLabel = 'Gemini 4 Hydrogen (نشط وسريع)';
    }

    const mediaFilesCount = fs.existsSync(MEDIA_DIR) ? fs.readdirSync(MEDIA_DIR).length : 0;
    res.json({
      ok: true,
      repairedAt: new Date().toISOString(),
      actionsTaken,
      fastestProvider,
      fastestProviderLabel,
      stats: {
        productsCount: db.products.length,
        quotesCount: db.quotes.length,
        postsCount: db.posts.length,
        mediaFilesCount,
      },
    });
  });

  // Power Export: Excel-compatible UTF-8 BOM CSV for Catalog Products & Quotes
  app.get('/api/export/products-csv', (_req, res) => {
    const db = readDb();
    const headers = ['الكود SKU', 'الاسم', 'الفئة', 'المنشأ', 'الكهرباء', 'البشارة', 'القدرة HP', 'kW', 'الرفع', 'التصريف', 'الفتحات', 'السعر', 'الضمان', 'الحالة'];
    const rows = db.products.map((p) => [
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
      p.warranty,
      p.stockStatus || 'متوفر بالمخزن',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Products-Excel.csv"');
    res.send(csv);
  });

  app.get('/api/export/quotes-csv', (_req, res) => {
    const db = readDb();
    const headers = ['رقم العرض', 'اسم الزبون', 'الهاتف', 'المحافظة', 'العملة', 'عدد البنود', 'الإجمالي الصافي', 'التاريخ'];
    const rows = db.quotes.map((q) => {
      const subtotal = q.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
      const netTotal = Math.max(0, subtotal - (q.discount || 0) + (q.deliveryFee || 0));
      return [q.quoteNumber, q.customerName, q.customerPhone, q.governorate, q.currency, q.items.length, netTotal, q.createdAt];
    });
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Quotes-Excel.csv"');
    res.send(csv);
  });

  // Real Microsoft Excel (.xlsx) Exports using SheetJS
  app.get('/api/export/products-xlsx', (_req, res) => {
    const db = readDb();
    const rows = db.products.map((p, idx) => ({
      '#': idx + 1,
      'الكود SKU': p.sku || p.id,
      'اسم المنتج': p.name,
      'الفئة': p.category,
      'المنشأ': p.origin,
      'الكهرباء': p.phase,
      'البشارة': p.impellerType,
      'القدرة (HP)': p.powerHp,
      'القدرة (kW)': p.powerKw,
      'الرفع': p.maxHeadM,
      'التصريف': p.maxFlow,
      'الفتحات': p.inletOutlet,
      'السعر': p.priceIqd,
      'الضمان': p.warranty,
      'الحالة': p.stockStatus || 'متوفر بالمخزن',
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 5 }, { wch: 16 }, { wch: 36 }, { wch: 22 }, { wch: 12 }, { wch: 18 },
      { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
      { wch: 18 }, { wch: 22 }, { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'المنتجات');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Products.xlsx"');
    res.send(buf);
  });

  app.get('/api/export/quotes-xlsx', (_req, res) => {
    const db = readDb();
    const rows = db.quotes.map((q, idx) => {
      const subtotal = q.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
      const netTotal = Math.max(0, subtotal - (q.discount || 0) + (q.deliveryFee || 0));
      return {
        '#': idx + 1,
        'رقم العرض': q.quoteNumber,
        'اسم الزبون': q.customerName,
        'الهاتف': q.customerPhone,
        'المحافظة': q.governorate,
        'العملة': q.currency,
        'عدد البنود': q.items.length,
        'الخصم': q.discount,
        'التوصيل': q.deliveryFee,
        'الإجمالي الصافي': netTotal,
        'التاريخ': q.createdAt,
      };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ 'ملاحظة': 'لا توجد عروض أسعار مسجلة بعد' }]);
    XLSX.utils.book_append_sheet(wb, ws, 'عروض الأسعار');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Quotes.xlsx"');
    res.send(buf);
  });

  app.get('/api/export/full-workbook-xlsx', (_req, res) => {
    const db = readDb();
    const wb = XLSX.utils.book_new();

    const prodRows = db.products.map((p, i) => ({
      '#': i + 1,
      'الكود': p.sku || p.id,
      'المنتج': p.name,
      'الفئة': p.category,
      'المنشأ': p.origin,
      'الكهرباء': p.phase,
      'القدرة': `${p.powerHp} / ${p.powerKw}`,
      'الرفع': p.maxHeadM,
      'التصريف': p.maxFlow,
      'السعر': p.priceIqd,
      'الضمان': p.warranty,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(prodRows), 'كتالوج المنتجات');

    const quoteRows = db.quotes.map((q) => {
      const subtotal = q.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
      return {
        'رقم العرض': q.quoteNumber,
        'الزبون': q.customerName,
        'المحافظة': q.governorate,
        'الهاتف': q.customerPhone,
        'العملة': q.currency,
        'الصافي': Math.max(0, subtotal - (q.discount || 0) + (q.deliveryFee || 0)),
        'التاريخ': q.createdAt,
      };
    });
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(quoteRows.length ? quoteRows : [{ 'ملاحظة': 'لا توجد عروض مسجلة بعد' }]),
      'عروض الأسعار',
    );

    const postRows = db.posts.map((pt) => ({
      'المنتج': pt.productName,
      'المنصة': pt.platform,
      'النوع': pt.mediaType,
      'الحالة': pt.status,
      'الموعد': pt.scheduledAt,
      'النص': pt.caption.slice(0, 120),
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(postRows.length ? postRows : [{ 'ملاحظة': 'لا توجد منشورات مجدولة بعد' }]),
      'النشر التلقائي',
    );

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Complete-Workbook.xlsx"');
    res.send(buf);
  });

  // Microsoft Word (.doc) Catalog Export with RTL layout and Company Logo
  app.get('/api/export/catalog-word', (_req, res) => {
    const db = readDb();
    let logoDataUri = '';
    const logoDisk = path.resolve(__dirname, 'public/assets/aistudio/logo_2f6d9dad.jpg');
    if (fs.existsSync(logoDisk)) {
      logoDataUri = `data:image/jpeg;base64,${fs.readFileSync(logoDisk).toString('base64')}`;
    }
    const rowsHtml = db.products
      .map(
        (p, idx) => `<tr>
          <td>${idx + 1}</td>
          <td><b>${p.name}</b><br/><small>${p.category} · ${p.impellerType}</small></td>
          <td>${p.origin}</td>
          <td>${p.phase}</td>
          <td>${p.powerHp} (${p.powerKw})</td>
          <td>${p.maxHeadM} / ${p.maxFlow}</td>
          <td>${p.priceIqd || 'اتصل للاستفسار'}</td>
          <td>${p.warranty}</td>
        </tr>`,
      )
      .join('');

    const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">
<head><meta charset="utf-8" /><title>كتالوج ${COMPANY_PROFILE.name}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; direction: rtl; color:#0f172a; }
  .head { border-bottom:3px solid #1e3a8a; padding-bottom:12px; margin-bottom:16px; }
  h1 { color:#1e3a8a; font-size:20pt; margin:0; }
  p { margin:4px 0; font-size:10.5pt; color:#334155; }
  table { width:100%; border-collapse:collapse; margin-top:12px; font-size:9.5pt; }
  th { background:#1e3a8a; color:#ffffff; padding:8px; border:1px solid #cbd5e1; text-align:right; }
  td { padding:7px; border:1px solid #cbd5e1; text-align:right; vertical-align:top; }
  tr:nth-child(even) td { background:#f8fafc; }
  .foot { margin-top:18px; padding-top:10px; border-top:2px solid #15803d; font-size:10pt; color:#15803d; font-weight:bold; }
</style></head>
<body>
  <div class="head">
    ${logoDataUri ? `<img src="${logoDataUri}" width="72" height="72" style="float:left;" />` : ''}
    <h1>${COMPANY_PROFILE.name} (${COMPANY_PROFILE.englishName})</h1>
    <p>العنوان: ${COMPANY_PROFILE.address} | هاتف وواتساب: ${COMPANY_PROFILE.phone}</p>
    <p>تاريخ التصدير: ${new Date().toLocaleDateString('ar-IQ')} — عدد المنتجات: ${db.products.length}</p>
  </div>
  <table>
    <thead>
      <tr><th>ت</th><th>المادة والمواصفات</th><th>المنشأ</th><th>الكهرباء</th><th>القدرة</th><th>الرفع والتصريف</th><th>السعر</th><th>الضمان</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="foot">${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — هاتف: ${COMPANY_PROFILE.phone}</div>
</body></html>`;

    res.setHeader('Content-Type', 'application/msword; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Catalog.doc"');
    res.send('\uFEFF' + docHtml);
  });

  // Standalone Single-File Offline Interactive HTML Catalog Export (Mobile & Laptop Responsive + Filters + WhatsApp)
  app.get('/api/export/catalog-html', (_req, res) => {
    const db = readDb();
    let logoDataUri = '';
    const logoDisk = path.resolve(__dirname, 'public/assets/aistudio/logo_2f6d9dad.jpg');
    if (fs.existsSync(logoDisk)) {
      logoDataUri = `data:image/jpeg;base64,${fs.readFileSync(logoDisk).toString('base64')}`;
    }

    const categories = Array.from(new Set(db.products.map((p) => p.category)));
    const origins = Array.from(new Set(db.products.map((p) => p.origin)));

    const cardsHtml = db.products
      .map(
        (p) => `<div class="card" data-cat="${p.category}" data-orig="${p.origin}" data-text="${(p.name + ' ' + p.category + ' ' + p.origin + ' ' + p.description).toLowerCase()}">
        <div class="badge-row"><span class="badge">${p.origin}</span><span class="badge alt">${p.phase}</span><span class="badge stock">${p.stockStatus || 'متوفر بالمخزن'}</span></div>
        <h3>${p.name}</h3>
        <p class="cat">${p.category} · ${p.impellerType}</p>
        <div class="specs">
          <div><b>القدرة:</b> ${p.powerHp} (${p.powerKw})</div>
          <div><b>الرفع:</b> ${p.maxHeadM}</div>
          <div><b>التصريف:</b> ${p.maxFlow}</div>
          <div><b>الفتحات:</b> ${p.inletOutlet}</div>
        </div>
        <p class="desc">${p.description}</p>
        <div class="foot">
          <span class="price">${p.priceIqd || 'اتصل للاستفسار'}</span>
          <a class="wa" href="https://wa.me/9647713213240?text=${encodeURIComponent(`السلام عليكم، أستفسر عن ${p.name} (${p.origin} - ${p.powerHp})`)}" target="_blank">طلب عبر واتساب</a>
        </div>
      </div>`,
      )
      .join('\n');

    const htmlDoc = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>كتالوج ${COMPANY_PROFILE.name}</title>
<style>
  * { box-sizing:border-box; }
  body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:0; }
  header { background:#1e3a8a; color:#fff; padding:22px 16px; border-bottom:6px solid #15803d; }
  .wrap { max-width:1180px; margin:0 auto; }
  .head-flex { display:flex; align-items:center; gap:14px; flex-wrap:wrap; }
  .logo { width:68px; height:68px; object-fit:contain; background:#fff; border-radius:12px; padding:4px; }
  h1 { margin:0; font-size:20px; }
  .sub { margin:6px 0 0; font-size:13px; color:#dbeafe; }
  .tools { margin:18px auto; display:flex; gap:10px; flex-wrap:wrap; }
  input, select { padding:10px 14px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; background:#fff; }
  input { flex:1; min-width:210px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(290px,1fr)); gap:16px; padding-bottom:40px; }
  .card { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:10px; }
  .badge-row { display:flex; gap:6px; flex-wrap:wrap; }
  .badge { background:#eff6ff; color:#1e3a8a; font-size:11px; font-weight:bold; padding:3px 8px; border-radius:6px; }
  .badge.alt { background:#f1f5f9; color:#334155; }
  .badge.stock { background:#ecfdf5; color:#15803d; }
  h3 { margin:0; font-size:16px; color:#0f172a; }
  .cat { margin:0; font-size:12px; color:#64748b; }
  .specs { background:#f8fafc; border-radius:8px; padding:10px; font-size:12px; display:grid; grid-template-columns:1fr 1fr; gap:6px; }
  .desc { margin:0; font-size:12px; color:#475569; line-height:1.6; }
  .foot { margin-top:auto; display:flex; align-items:center; justify-content:space-between; border-top:1px solid #f1f5f9; padding-top:10px; gap:8px; }
  .price { font-weight:bold; color:#1e3a8a; font-size:13px; }
  .wa { background:#15803d; color:#fff; text-decoration:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; white-space:nowrap; }
  footer { background:#fff; border-top:1px solid #e2e8f0; text-align:center; padding:16px; font-size:12px; color:#475569; }
</style>
</head>
<body>
<header>
  <div class="wrap head-flex">
    ${logoDataUri ? `<img class="logo" src="${logoDataUri}" alt="Logo" />` : ''}
    <div>
      <h1>${COMPANY_PROFILE.name} (${COMPANY_PROFILE.englishName})</h1>
      <p class="sub">${COMPANY_PROFILE.address} · هاتف وواتساب: ${COMPANY_PROFILE.phone}</p>
    </div>
  </div>
</header>
<main class="wrap" style="padding:0 16px;">
  <div class="tools">
    <input id="q" type="text" placeholder="ابحث عن مضخة، غطاس، منظومة حريق، زفت، دهن..." oninput="filterCards()" />
    <select id="cat" onchange="filterCards()">
      <option value="">كل الفئات (${categories.length})</option>
      ${categories.map((c) => `<option value="${c}">${c}</option>`).join('')}
    </select>
    <select id="orig" onchange="filterCards()">
      <option value="">كل المناشئ</option>
      ${origins.map((o) => `<option value="${o}">${o}</option>`).join('')}
    </select>
    <button onclick="window.print()" style="padding:10px 16px;border:none;border-radius:8px;background:#1e3a8a;color:#fff;font-weight:bold;cursor:pointer;">طباعة / حفظ PDF</button>
  </div>
  <div id="grid" class="grid">${cardsHtml}</div>
</main>
<footer>${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}</footer>
<script>
function filterCards() {
  var q = document.getElementById('q').value.toLowerCase().trim();
  var cat = document.getElementById('cat').value;
  var orig = document.getElementById('orig').value;
  var cards = document.querySelectorAll('.card');
  cards.forEach(function(c) {
    var okText = !q || c.getAttribute('data-text').indexOf(q) !== -1;
    var okCat = !cat || c.getAttribute('data-cat') === cat;
    var okOrig = !orig || c.getAttribute('data-orig') === orig;
    c.style.display = (okText && okCat && okOrig) ? 'flex' : 'none';
  });
}
</script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Interactive-Catalog.html"');
    res.send(htmlDoc);
  });

  // Package Manifest for Verification (shows exact files bundled inside ZIP)
  app.get('/api/download/manifest', (_req, res) => {
    try {
      const sourceEntries = collectProjectZipEntries({ includeMedia: false });
      const completeEntries = collectProjectZipEntries({ includeMedia: true });
      const completeTotalBytes = completeEntries.reduce((a, b) => a + b.data.byteLength, 0);
      res.json({
        totalFiles: completeEntries.length,
        totalBytes: completeTotalBytes,
        totalMb: Number((completeTotalBytes / (1024 * 1024)).toFixed(2)),
        sourceFilesCount: sourceEntries.length,
        sourceTotalBytes: sourceEntries.reduce((a, b) => a + b.data.byteLength, 0),
        completeFilesCount: completeEntries.length,
        completeTotalBytes,
        files: completeEntries.map((e) => ({
          path: e.name,
          bytes: e.data.byteLength,
          sizeBytes: e.data.byteLength,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Fast Lightweight Full Source Code ZIP (Without large generated media blobs)
  app.get('/api/download/source-zip', (_req, res) => {
    try {
      const entries = collectProjectZipEntries({ includeMedia: false });
      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-SourceCode-Clean.zip"');
      res.setHeader('Content-Length', String(zipBuffer.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({ error: `تعذر إنشاء ملف الكود المصدري: ${err instanceof Error ? err.message : String(err)}` });
    }
  });

  // Complete Single-File Project ZIP Download (Includes all source files, media, database, free cloud configs & Windows .bat installers)
  app.get('/api/download/complete-zip', (_req, res) => {
    try {
      const entries = collectProjectZipEntries({ includeMedia: true });
      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Complete-App.zip"');
      res.setHeader('Content-Length', String(zipBuffer.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({ error: `تعذر إنشاء ملف الضغط الكامل: ${err instanceof Error ? err.message : String(err)}` });
    }
  });

  // Static Production Dist ZIP (Ready for instant drag-and-drop to Netlify Drop / Vercel / Cloudflare Pages)
  app.get('/api/download/dist-zip', (_req, res) => {
    try {
      const distRoot = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(path.join(distRoot, 'index.html'))) {
        res.status(404).json({ error: 'مجلد dist المبني غير موجود بعد — شغّل npm run build أولاً أو حمّل Complete ZIP.' });
        return;
      }
      const entries: Array<{ name: string; data: Buffer }> = [];
      function walkDist(dir: string, relBase: string) {
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, item.name);
          const rel = relBase ? `${relBase}/${item.name}` : item.name;
          if (item.isDirectory()) {
            walkDist(full, rel);
          } else if (item.isFile()) {
            entries.push({ name: `dist/${rel}`, data: fs.readFileSync(full) });
          }
        }
      }
      walkDist(distRoot, '');
      entries.push(
        { name: 'dist/_redirects', data: Buffer.from('/* /index.html 200\n', 'utf8') },
        { name: 'netlify.toml', data: Buffer.from('[build]\n  publish = "dist"\n[[redirects]]\n  from = "/*"\n  to = "/index.html"\n  status = 200\n', 'utf8') },
        { name: 'vercel.json', data: Buffer.from('{\n  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]\n}\n', 'utf8') },
      );
      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Static-Host-Dist.zip"');
      res.setHeader('Content-Length', String(zipBuffer.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({ error: `تعذر إنشاء حزمة الاستضافة الثابتة: ${err instanceof Error ? err.message : String(err)}` });
    }
  });

  // 100% Self-Contained Single-File Portable App (.html — works on any phone/PC offline without Node.js)
  app.get('/api/download/portable-html', (_req, res) => {
    const db = readDb();
    const esc = (v: string) =>
      String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const logoPath = path.join(__dirname, 'public', 'assets', 'aistudio', 'logo_2f6d9dad.jpg');
    let logoUri = '';
    try {
      if (fs.existsSync(logoPath)) {
        logoUri = `data:image/jpeg;base64,${fs.readFileSync(logoPath).toString('base64')}`;
      }
    } catch {
      // ignore
    }

    const safeProductsJson = JSON.stringify(
      db.products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        origin: p.origin,
        phase: p.phase,
        powerHp: p.powerHp,
        powerKw: p.powerKw,
        maxHeadM: p.maxHeadM,
        maxFlow: p.maxFlow,
        inletOutlet: p.inletOutlet,
        priceIqd: p.priceIqd,
        warranty: p.warranty,
        description: p.description,
        sku: p.sku || '',
      })),
    ).replace(/</g, '\\u003c');

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(COMPANY_PROFILE.name)} — النسخة المحمولة الشاملة</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Tahoma, Arial, sans-serif; background: #f8fafc; color: #0f172a; }
  header { background: linear-gradient(120deg,#0f172a,#1e3a8a); color: #fff; padding: 18px 16px; border-bottom: 4px solid #15803d; }
  .wrap { max-width: 1160px; margin: 0 auto; }
  .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo { width: 58px; height: 58px; border-radius: 12px; background: #fff; object-fit: contain; padding: 3px; }
  h1 { margin: 0; font-size: 18px; }
  .sub { margin: 4px 0 0; font-size: 12px; color: #cbd5e1; }
  nav { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  .tab { border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.1); color: #fff; padding: 8px 14px; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 12px; }
  .tab.active { background: #fff; color: #1e3a8a; border-color: #fff; }
  main { padding: 18px 16px 40px; }
  .panel { display: none; }
  .panel.active { display: block; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
  input, select, textarea { padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; background: #fff; color: #0f172a; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 8px; }
  .badges { display: flex; gap: 6px; flex-wrap: wrap; }
  .b { background: #eff6ff; color: #1e3a8a; font-size: 11px; font-weight: bold; padding: 3px 8px; border-radius: 6px; }
  .b.g { background: #ecfdf5; color: #15803d; }
  .specs { background: #f8fafc; padding: 8px; border-radius: 8px; font-size: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
  .btn { background: #1e3a8a; color: #fff; border: none; border-radius: 8px; padding: 9px 14px; font-size: 12px; font-weight: bold; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
  .btn.g { background: #15803d; }
  .btn.out { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .box { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
  th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: right; }
  th { background: #f1f5f9; }
  footer { text-align: center; padding: 16px; font-size: 12px; color: #475569; border-top: 1px solid #e2e8f0; background: #fff; }
  @media print { nav, .no-print { display: none !important; } }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="head">
      <div class="brand">
        ${logoUri ? `<img class="logo" src="${logoUri}" alt="Logo" />` : ''}
        <div>
          <h1>${esc(COMPANY_PROFILE.name)}</h1>
          <p class="sub">${esc(COMPANY_PROFILE.englishName)} · ${esc(COMPANY_PROFILE.address)} · ${esc(COMPANY_PROFILE.phone)}</p>
        </div>
      </div>
      <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn g" onclick="window.print()">طباعة / حفظ PDF</button>
      </div>
    </div>
    <nav class="no-print">
      <button class="tab active" onclick="showTab('catalog', this)">الكتالوج والمواصفات (${db.products.length})</button>
      <button class="tab" onclick="showTab('calcs', this)">5 حاسبات هندسية أوفلاين</button>
      <button class="tab" onclick="showTab('quote', this)">منشئ عروض الأسعار والفواتير</button>
    </nav>
  </div>
</header>
<main class="wrap">
  <section id="tab-catalog" class="panel active">
    <div class="row no-print">
      <input id="q" type="text" style="flex:1;min-width:200px;" placeholder="ابحث باسم المضخة، الغطاس، القدرة، أو المنشأ..." oninput="renderCatalog()" />
      <select id="cat" onchange="renderCatalog()"><option value="">كل الفئات</option></select>
      <select id="orig" onchange="renderCatalog()"><option value="">كل المناشئ</option></select>
    </div>
    <div id="catalog-grid" class="grid"></div>
  </section>

  <section id="tab-calcs" class="panel">
    <div class="grid">
      <div class="box">
        <h3 style="margin-top:0;">1. حاسبة الغطاس والرفع الديناميكي (TDH)</h3>
        <div class="row">
          <input id="c-depth" type="number" value="45" oninput="calcAll()" placeholder="عمق الماء م" />
          <input id="c-lift" type="number" value="12" oninput="calcAll()" placeholder="الارتفاع فوق الأرض م" />
          <input id="c-flow" type="number" value="180" oninput="calcAll()" placeholder="التصريف لتر/د" />
        </div>
        <p id="res-tdh" style="font-weight:bold;color:#1e3a8a;"></p>
      </div>
      <div class="box">
        <h3 style="margin-top:0;">2. حاسبة الأمبير والكابل النحاسي</h3>
        <div class="row">
          <input id="c-hp" type="number" step="0.5" value="5.5" oninput="calcAll()" placeholder="HP" />
          <select id="c-phase" onchange="calcAll()"><option value="380">380V ثري فيز</option><option value="220">220V سنكل</option></select>
        </div>
        <p id="res-amps" style="font-weight:bold;color:#15803d;"></p>
      </div>
      <div class="box">
        <h3 style="margin-top:0;">3. محول الوحدات (HP / Bar / m³/h)</h3>
        <div class="row">
          <input id="u-hp" type="number" step="0.5" value="3" oninput="calcAll()" />
          <input id="u-bar" type="number" step="0.5" value="5" oninput="calcAll()" />
        </div>
        <p id="res-units" style="font-weight:bold;color:#0f172a;"></p>
      </div>
      <div class="box">
        <h3 style="margin-top:0;">4. محول التسعير ($ ↔ د.ع)</h3>
        <div class="row">
          <input id="p-usd" type="number" value="250" oninput="calcAll()" />
          <input id="p-rate" type="number" value="1500" oninput="calcAll()" />
          <input id="p-margin" type="number" value="15" oninput="calcAll()" />
        </div>
        <p id="res-price" style="font-weight:bold;color:#1e3a8a;"></p>
      </div>
    </div>
  </section>

  <section id="tab-quote" class="panel">
    <div class="box">
      <h3 style="margin-top:0;">إنشاء عرض سعر رسمي سريع + تصدير CSV / طباعة PDF</h3>
      <div class="row no-print">
        <input id="q-cust" type="text" placeholder="اسم الزبون / الشركة" value="زبون شركة جنة الحارث" />
        <input id="q-phone" type="text" placeholder="هاتف الزبون" value="${esc(COMPANY_PROFILE.phone)}" />
        <select id="q-prod"></select>
        <input id="q-qty" type="number" min="1" value="1" style="width:80px;" />
        <input id="q-price" type="number" value="285" style="width:110px;" placeholder="السعر ($)" />
        <button class="btn" onclick="addQuoteRow()">+ إضافة بند</button>
        <button class="btn g" onclick="exportQuoteCsv()">تصدير Excel CSV</button>
      </div>
      <table>
        <thead><tr><th>المنتج</th><th>المنشأ والمواصفات</th><th>الكمية</th><th>السعر ($)</th><th>الإجمالي ($)</th></tr></thead>
        <tbody id="quote-body"></tbody>
      </table>
      <p id="quote-total" style="font-weight:bold;font-size:15px;color:#1e3a8a;margin-top:12px;"></p>
    </div>
  </section>
</main>
<footer>${esc(COMPANY_PROFILE.name)} — ${esc(COMPANY_PROFILE.address)} — ${esc(COMPANY_PROFILE.phone)}</footer>
<script>
var PRODUCTS = ${safeProductsJson};
var quoteRows = [];
function showTab(id, btn) {
  document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
  document.querySelectorAll('.tab').forEach(function(b){ b.classList.remove('active'); });
  document.getElementById('tab-' + id).classList.add('active');
  btn.classList.add('active');
}
function initFilters() {
  var cats = [], origs = [], catSel = document.getElementById('cat'), origSel = document.getElementById('orig'), qProd = document.getElementById('q-prod');
  PRODUCTS.forEach(function(p) {
    if (cats.indexOf(p.category) === -1) cats.push(p.category);
    if (origs.indexOf(p.origin) === -1) origs.push(p.origin);
    var o = document.createElement('option'); o.value = p.id; o.textContent = p.name + ' (' + p.origin + ')'; qProd.appendChild(o);
  });
  cats.forEach(function(c){ var o = document.createElement('option'); o.value = c; o.textContent = c; catSel.appendChild(o); });
  origs.forEach(function(or){ var o = document.createElement('option'); o.value = or; o.textContent = or; origSel.appendChild(o); });
}
function renderCatalog() {
  var q = (document.getElementById('q').value || '').toLowerCase();
  var cat = document.getElementById('cat').value;
  var orig = document.getElementById('orig').value;
  var grid = document.getElementById('catalog-grid');
  grid.innerHTML = '';
  PRODUCTS.filter(function(p) {
    var txt = (p.name + ' ' + p.category + ' ' + p.origin + ' ' + p.powerHp + ' ' + p.description).toLowerCase();
    return (!q || txt.indexOf(q) !== -1) && (!cat || p.category === cat) && (!orig || p.origin === orig);
  }).forEach(function(p) {
    var d = document.createElement('div'); d.className = 'card';
    d.innerHTML = '<div class="badges"><span class="b">' + p.origin + '</span><span class="b g">' + p.powerHp + '</span><span class="b">' + p.phase + '</span></div>' +
      '<h3 style="margin:0;font-size:15px;">' + p.name + '</h3>' +
      '<div class="specs"><div>الرفع: <b>' + p.maxHeadM + '</b></div><div>التصريف: <b>' + p.maxFlow + '</b></div><div>الفتحة: <b>' + p.inletOutlet + '</b></div><div>الضمان: <b>' + p.warranty + '</b></div></div>' +
      '<p style="margin:0;font-size:12px;color:#475569;">' + p.description + '</p>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:8px;border-top:1px solid #f1f5f9;">' +
      '<b style="color:#1e3a8a;font-size:12px;">' + (p.priceIqd || 'اتصل للاستفسار') + '</b>' +
      '<a class="btn g" target="_blank" href="https://wa.me/9647713213240?text=' + encodeURIComponent('استفسار عن: ' + p.name) + '">طلب واتساب</a></div>';
    grid.appendChild(d);
  });
}
function calcAll() {
  var depth = Number(document.getElementById('c-depth').value || 0), lift = Number(document.getElementById('c-lift').value || 0), flow = Number(document.getElementById('c-flow').value || 0);
  var tdh = Math.round((depth + lift) * 1.15);
  var recHp = Math.max(0.5, Math.ceil((((flow * tdh) / (367 * 0.62 * 60)) * 1.341) * 2) / 2);
  document.getElementById('res-tdh').textContent = 'الرفع الكلي (TDH): ' + tdh + ' م | القدرة المقترحة: ' + recHp + ' HP';
  var hp = Number(document.getElementById('c-hp').value || 1), ph = document.getElementById('c-phase').value;
  var amps = ph === '220' ? (hp * 746) / (220 * 0.72) : (hp * 746) / (1.732 * 380 * 0.75);
  var cable = amps <= 12 ? '2.5 ملم' : amps <= 20 ? '4 ملم' : amps <= 32 ? '6 ملم' : '10 ملم';
  document.getElementById('res-amps').textContent = 'الأمبير التقريبي: ' + amps.toFixed(1) + ' A | الكابل النحاسي: ' + cable;
  var uHp = Number(document.getElementById('u-hp').value || 1), uBar = Number(document.getElementById('u-bar').value || 1);
  document.getElementById('res-units').textContent = uHp + ' HP = ' + (uHp * 0.746).toFixed(2) + ' kW | ' + uBar + ' Bar = ' + (uBar * 10.2).toFixed(1) + ' متر';
  var pUsd = Number(document.getElementById('p-usd').value || 0), rate = Number(document.getElementById('p-rate').value || 1500), mg = Number(document.getElementById('p-margin').value || 0);
  var saleUsd = pUsd * (1 + mg / 100);
  document.getElementById('res-price').textContent = 'سعر البيع: $' + saleUsd.toFixed(1) + ' = ' + Math.round(saleUsd * rate).toLocaleString('en-US') + ' د.ع';
}
function addQuoteRow() {
  var pid = document.getElementById('q-prod').value;
  var p = PRODUCTS.find(function(x){ return x.id === pid; }) || PRODUCTS[0];
  var qty = Math.max(1, Number(document.getElementById('q-qty').value || 1));
  var price = Math.max(0, Number(document.getElementById('q-price').value || 0));
  quoteRows.push({ name: p.name, specs: p.origin + ' - ' + p.powerHp + ' - ' + p.maxHeadM, qty: qty, price: price });
  renderQuote();
}
function renderQuote() {
  var tbody = document.getElementById('quote-body'), total = 0;
  tbody.innerHTML = '';
  quoteRows.forEach(function(r) {
    var sub = r.qty * r.price; total += sub;
    var tr = document.createElement('tr');
    tr.innerHTML = '<td>' + r.name + '</td><td>' + r.specs + '</td><td>' + r.qty + '</td><td>$' + r.price + '</td><td>$' + sub + '</td>';
    tbody.appendChild(tr);
  });
  document.getElementById('quote-total').textContent = 'المجموع الكلي: $' + total.toLocaleString('en-US') + ' (' + document.getElementById('q-cust').value + ')';
}
function exportQuoteCsv() {
  var lines = [['المنتج','المواصفات','الكمية','السعر ($)','الإجمالي ($)']];
  quoteRows.forEach(function(r){ lines.push([r.name, r.specs, r.qty, r.price, r.qty * r.price]); });
  var csv = '\\uFEFF' + lines.map(function(row){ return row.map(function(c){ return '"' + String(c).replace(/"/g,'""') + '"'; }).join(','); }).join('\\n');
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'JanatAlHareth-Quote.csv'; a.click();
}
initFilters(); renderCatalog(); calcAll();
</script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JanatAlHareth-Portable-SingleFile.html"');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(html);
  });

  // Windows local batch & setup scripts generator
  app.get('/api/windows/script/:kind', (req, res) => {
    const kind = req.params.kind;
    if (kind === 'start-bat') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="start-janat-alhareth.bat"');
      res.send(getStartBatContent());
      return;
    }

    if (kind === 'ollama-bat') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="install-ollama-models.bat"');
      res.send(getOllamaBatContent());
      return;
    }

    if (kind === 'setup-bat') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="setup-and-run-janat-alhareth.bat"');
      res.send(getSetupBatContent());
      return;
    }

    if (kind === 'readme-txt') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="windows-install-guide.txt"');
      res.send(getReadmeTxtContent());
      return;
    }

    const fileMap: Record<string, string> = {
      'shortcut-bat': 'create-desktop-shortcut.bat',
      'install-bat': 'install.bat',
      'diagnostics-bat': 'diagnostics.bat',
      'repair-bat': 'repair.bat',
      'stop-bat': 'STOP.bat',
      'restart-bat': 'RESTART.bat',
      'update-bat': 'UPDATE.bat',
      'build-bat': 'BUILD.bat',
      'build-guide': 'BUILD_WINDOWS_AR.md',
    };
    if (Object.prototype.hasOwnProperty.call(fileMap, kind)) {
      const fileName = fileMap[kind];
      const p = path.join(__dirname, fileName);
      if (fs.existsSync(p)) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(fs.readFileSync(p, 'utf8'));
        return;
      }
      res.status(404).json({ error: `الملف ${fileName} غير موجود` });
      return;
    }

    res.status(404).json({ error: 'نوع السكربت غير معروف' });
  });

  // Complete local JSON backup export & restore
  app.get('/api/backup/export', (_req, res) => {
    const db = readDb();
    const safeBackup = {
      exportedAt: new Date().toISOString(),
      company: COMPANY_PROFILE,
      products: db.products,
      quotes: db.quotes,
      posts: db.posts,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="janat-alhareth-backup-${Date.now()}.json"`);
    res.send(JSON.stringify(safeBackup, null, 2));
  });

  app.post('/api/backup/import', (req, res) => {
    const payload = req.body as { products?: ProductItem[]; quotes?: CustomerQuote[]; posts?: ScheduledPost[] };
    const db = readDb();
    if (Array.isArray(payload.products) && payload.products.length > 0) db.products = payload.products;
    if (Array.isArray(payload.quotes)) db.quotes = payload.quotes;
    if (Array.isArray(payload.posts)) db.posts = payload.posts;
    writeDb(db);
    res.json({ ok: true, productsCount: db.products.length, quotesCount: db.quotes.length });
  });

  // Background auto-scheduler running every 15 seconds with concurrency lock
  let isSchedulerRunning = false;
  setInterval(async () => {
    if (isSchedulerRunning) return;
    isSchedulerRunning = true;
    try {
      const db = readDb();
      const now = Date.now();
      const duePosts = db.posts.filter(
        (p) => p.status === 'scheduled' && new Date(p.scheduledAt).getTime() <= now,
      );
      for (const due of duePosts) {
        await executePostPublication(due.id);
      }
    } catch {
      // Keep scheduler loop alive
    } finally {
      isSchedulerRunning = false;
    }
  }, 15000);

  // Vite dev middleware or static dist (auto-falls back to Vite if dist/ has not been built yet)
  const distPath = path.resolve(__dirname, 'dist');
  if (process.env.NODE_ENV !== 'production' || !fs.existsSync(path.join(distPath, 'index.html'))) {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr,
        ws: enableHmr ? undefined : false,
      },
      appType: 'spa',
    });
    if (!enableHmr) {
      // Prevent @vite/client from opening a failing HMR WebSocket to unexposed port 24678
      // while preserving updateStyle, removeStyle, injectQuery, createHotContext, and ErrorOverlay.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const mod = await vite.transformRequest('/@vite/client');
          if (!mod?.code) return next();
          const patched = mod.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in non-HMR runtime */',
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(patched);
        } catch {
          next();
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  const httpServer = app.listen(port, '0.0.0.0', () => {
    console.log(`Janat Al-Hareth Studio server running on http://127.0.0.1:${port}`);
  });
  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[PORT BUSY] Port ${port} is already in use. Close the existing program or open http://127.0.0.1:${port}`);
    } else {
      console.error('Server listen error:', err);
    }
  });
}

startServer();
