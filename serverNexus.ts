import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

export interface NexusProjectSnapshot {
  id: string;
  label: string;
  createdAt: string;
  data: Record<string, unknown>;
}

export interface NexusProject {
  id: string;
  title: string;
  type: 'video-ad' | 'quote' | 'social-campaign' | 'custom';
  status: 'active' | 'draft' | 'completed' | 'archived';
  favorite?: boolean;
  tags: string[];
  targetTab: 'studiovideo' | 'video' | 'quotes' | 'idea' | 'studio' | 'publish' | 'flow';
  productId?: string;
  notes: string;
  data: Record<string, unknown>;
  snapshots: NexusProjectSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface NexusWorkflowNode {
  id: string;
  kind: 'product' | 'ai-script' | 'ai-image' | 'ai-tts' | 'save-post' | 'notify';
  title: string;
  config: Record<string, string>;
}

export interface NexusWorkflow {
  id: string;
  name: string;
  description: string;
  nodes: NexusWorkflowNode[];
  lastRunAt?: string;
  lastRunOk?: boolean;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const WORKFLOWS_FILE = path.join(DATA_DIR, 'workflows.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonArray<T>(filePath: string): T[] {
  ensureDataDir();
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  ensureDataDir();
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function registerNexusRoutes(app: Express, deps: { mediaDir: string; ffmpegAvailable: () => boolean }) {
  // ===== Persistent Projects CRUD + Versioning =====
  app.get('/api/projects', (_req: Request, res: Response) => {
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    res.json({ projects, count: projects.length });
  });

  app.post('/api/projects', (req: Request, res: Response) => {
    const body = req.body as Partial<NexusProject>;
    const title = String(body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'عنوان المشروع مطلوب' });
      return;
    }
    const now = new Date().toISOString();
    const project: NexusProject = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 140),
      type:
        body.type === 'video-ad' || body.type === 'quote' || body.type === 'social-campaign'
          ? body.type
          : 'custom',
      status:
        body.status === 'active' || body.status === 'completed' || body.status === 'archived'
          ? body.status
          : 'draft',
      favorite: Boolean(body.favorite),
      tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10) : [],
      targetTab: body.targetTab || 'studiovideo',
      productId: typeof body.productId === 'string' ? body.productId : undefined,
      notes: String(body.notes || '').slice(0, 2000),
      data: body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : {},
      snapshots: [],
      createdAt: now,
      updatedAt: now,
    };
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    projects.unshift(project);
    writeJsonAtomic(PROJECTS_FILE, projects);
    res.status(201).json({ ok: true, project });
  });

  app.put('/api/projects/:id', (req: Request, res: Response) => {
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    const idx = projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المشروع غير موجود' });
      return;
    }
    const patch = req.body as Partial<NexusProject>;
    const current = projects[idx];
    const updated: NexusProject = {
      ...current,
      title: typeof patch.title === 'string' && patch.title.trim() ? patch.title.trim().slice(0, 140) : current.title,
      type: patch.type || current.type,
      status: patch.status || current.status,
      favorite: typeof patch.favorite === 'boolean' ? patch.favorite : current.favorite,
      tags: Array.isArray(patch.tags) ? patch.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10) : current.tags,
      targetTab: patch.targetTab || current.targetTab,
      productId: typeof patch.productId === 'string' ? patch.productId : current.productId,
      notes: typeof patch.notes === 'string' ? patch.notes.slice(0, 2000) : current.notes,
      data: patch.data && typeof patch.data === 'object' ? (patch.data as Record<string, unknown>) : current.data,
      updatedAt: new Date().toISOString(),
    };
    projects[idx] = updated;
    writeJsonAtomic(PROJECTS_FILE, projects);
    res.json({ ok: true, project: updated });
  });

  app.post('/api/projects/:id/snapshot', (req: Request, res: Response) => {
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    const idx = projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المشروع غير موجود' });
      return;
    }
    const label = String(req.body?.label || `نسخة ${new Date().toLocaleTimeString('ar-IQ')}`).slice(0, 80);
    const snapshot: NexusProjectSnapshot = {
      id: `snap-${Date.now()}`,
      label,
      createdAt: new Date().toISOString(),
      data: {
        notes: projects[idx].notes,
        status: projects[idx].status,
        productId: projects[idx].productId,
        data: projects[idx].data,
      },
    };
    projects[idx].snapshots = [snapshot, ...(projects[idx].snapshots || [])].slice(0, 15);
    projects[idx].updatedAt = new Date().toISOString();
    writeJsonAtomic(PROJECTS_FILE, projects);
    res.json({ ok: true, snapshot, project: projects[idx] });
  });

  app.post('/api/projects/:id/restore/:snapId', (req: Request, res: Response) => {
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    const idx = projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المشروع غير موجود' });
      return;
    }
    const snap = (projects[idx].snapshots || []).find((s) => s.id === req.params.snapId);
    if (!snap) {
      res.status(404).json({ error: 'النسخة غير موجودة' });
      return;
    }
    const sd = snap.data as { notes?: string; status?: NexusProject['status']; productId?: string; data?: Record<string, unknown> };
    projects[idx] = {
      ...projects[idx],
      notes: typeof sd.notes === 'string' ? sd.notes : projects[idx].notes,
      status: sd.status || projects[idx].status,
      productId: sd.productId ?? projects[idx].productId,
      data: sd.data && typeof sd.data === 'object' ? sd.data : projects[idx].data,
      updatedAt: new Date().toISOString(),
    };
    writeJsonAtomic(PROJECTS_FILE, projects);
    res.json({ ok: true, project: projects[idx] });
  });

  app.delete('/api/projects/:id', (req: Request, res: Response) => {
    const projects = readJsonArray<NexusProject>(PROJECTS_FILE);
    const next = projects.filter((p) => p.id !== req.params.id);
    if (next.length === projects.length) {
      res.status(404).json({ error: 'المشروع غير موجود' });
      return;
    }
    writeJsonAtomic(PROJECTS_FILE, next);
    res.json({ ok: true });
  });

  // ===== Persistent Workflows CRUD =====
  app.get('/api/workflows', (_req: Request, res: Response) => {
    const workflows = readJsonArray<NexusWorkflow>(WORKFLOWS_FILE);
    res.json({ workflows, count: workflows.length });
  });

  app.post('/api/workflows', (req: Request, res: Response) => {
    const body = req.body as Partial<NexusWorkflow>;
    const name = String(body?.name || '').trim();
    if (!name || !Array.isArray(body.nodes) || body.nodes.length === 0) {
      res.status(400).json({ error: 'اسم المسار وعقدة واحدة على الأقل مطلوبة' });
      return;
    }
    const workflows = readJsonArray<NexusWorkflow>(WORKFLOWS_FILE);
    const now = new Date().toISOString();
    const id = body.id && typeof body.id === 'string' ? body.id : `wf-${Date.now()}`;
    const workflow: NexusWorkflow = {
      id,
      name: name.slice(0, 120),
      description: String(body.description || '').slice(0, 400),
      nodes: body.nodes.slice(0, 12),
      lastRunAt: body.lastRunAt,
      lastRunOk: body.lastRunOk,
      updatedAt: now,
    };
    const existingIdx = workflows.findIndex((w) => w.id === id);
    if (existingIdx >= 0) workflows[existingIdx] = workflow;
    else workflows.unshift(workflow);
    writeJsonAtomic(WORKFLOWS_FILE, workflows);
    res.json({ ok: true, workflow });
  });

  app.delete('/api/workflows/:id', (req: Request, res: Response) => {
    const workflows = readJsonArray<NexusWorkflow>(WORKFLOWS_FILE);
    const next = workflows.filter((w) => w.id !== req.params.id);
    writeJsonAtomic(WORKFLOWS_FILE, next);
    res.json({ ok: true });
  });

  // ===== Real System Metrics for Diagnostics / Low-Memory 8GB Awareness =====
  app.get('/api/system/metrics', (_req: Request, res: Response) => {
    const mem = process.memoryUsage();
    const totalMemMb = Math.round(os.totalmem() / (1024 * 1024));
    const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
    const procRssMb = Math.round(mem.rss / (1024 * 1024));
    const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));
    let mediaCount = 0;
    let mediaBytes = 0;
    try {
      if (fs.existsSync(deps.mediaDir)) {
        for (const f of fs.readdirSync(deps.mediaDir, { withFileTypes: true })) {
          if (!f.isFile()) continue;
          mediaCount += 1;
          mediaBytes += fs.statSync(path.join(deps.mediaDir, f.name)).size;
        }
      }
    } catch {
      // ignore
    }
    const projectsCount = readJsonArray<NexusProject>(PROJECTS_FILE).length;
    const workflowsCount = readJsonArray<NexusWorkflow>(WORKFLOWS_FILE).length;
    res.json({
      nodeVersion: process.version,
      platform: os.platform(),
      arch: os.arch(),
      cpuCount: os.cpus().length,
      uptimeSec: Math.round(process.uptime()),
      totalMemMb,
      freeMemMb,
      procRssMb,
      heapUsedMb,
      lowMemoryModeRecommended: totalMemMb <= 8704,
      ffmpegAvailable: deps.ffmpegAvailable(),
      mediaCount,
      mediaMb: Number((mediaBytes / (1024 * 1024)).toFixed(2)),
      projectsCount,
      workflowsCount,
      timestamp: new Date().toISOString(),
    });
  });
}
