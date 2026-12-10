import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin, mockApiStore } from '../lib/supabaseAdmin.js';
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { ApiError } from '../middleware/errorHandler.js';
import { privilegedRateLimiter } from '../middleware/rateLimit.js';

export const adminRouter = Router();

adminRouter.use(privilegedRateLimiter, requireAuth, requireAdmin);

const ALLOWED_LICENSES = new Set([
  'Public Domain',
  'CC0',
  'CC BY 4.0',
  'CC BY-SA 4.0',
  'Open License',
]);

const importBookSchema = z.object({
  title: z.string().min(2).max(200),
  author: z.string().min(2).max(160),
  description: z.string().max(2000).default(''),
  categorySlug: z.string().min(1).default('classics'),
  coverUrl: z.string().url().nullable().optional().default(null),
  sourceUrl: z.string().url().nullable().optional().default(null),
  license: z.string().min(2),
  isStudentResource: z.boolean().default(false),
  keywords: z.array(z.string()).default([]),
  contentText: z.string().min(20),
});

export function splitIntoChapters(
  contentText: string
): Array<{ index: number; title: string; content: string }> {
  const normalized = contentText.replace(/\r\n/g, '\n').trim();
  const sections = normalized
    .split(/\n(?=Chapter\s+\w+|Book\s+\w+|Letter\s+\d+|Section\s+\d+)/i)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (sections.length === 0) {
    return [{ index: 0, title: 'Chapter 1', content: normalized }];
  }

  return sections.map((section, idx) => {
    const [firstLine, ...rest] = section.split('\n');
    const hasHeading = /^(Chapter|Book|Letter|Section)\s+/i.test(firstLine);
    return {
      index: idx,
      title: hasHeading ? firstLine.trim() : `Chapter ${idx + 1}`,
      content: hasHeading ? rest.join('\n').trim() || firstLine.trim() : section,
    };
  });
}

adminRouter.post('/admin/books/import', async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = importBookSchema.parse(req.body);

    if (!ALLOWED_LICENSES.has(input.license)) {
      throw new ApiError(
        400,
        'LICENSE_NOT_ALLOWED',
        'Only Public Domain or approved open-license content may be imported.'
      );
    }

    const chapters = splitIntoChapters(input.contentText);
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
      const book = {
        id: randomUUID(),
        title: input.title,
        author: input.author,
        description: input.description,
        categorySlug: input.categorySlug,
        sourceUrl: input.sourceUrl ?? null,
        license: input.license,
        isStudentResource: input.isStudentResource,
        chapters,
        createdAt: new Date().toISOString(),
      };
      mockApiStore.importedBooks.push(book);
      res.status(201).json({ book });
      return;
    }

    const { data: category } = await supabaseAdmin
      .from('categories')
      .select('id')
      .eq('slug', input.categorySlug)
      .maybeSingle();

    const { data: book, error } = await supabaseAdmin
      .from('books')
      .insert({
        title: input.title,
        author: input.author,
        description: input.description,
        category_id: category?.id ?? null,
        cover_url: input.coverUrl,
        content_text: input.contentText,
        chapters,
        page_count: Math.max(1, Math.ceil(input.contentText.length / 1500)),
        keywords: input.keywords,
        source_url: input.sourceUrl,
        license: input.license,
        is_student_resource: input.isStudentResource,
        created_by: req.user!.id,
      })
      .select('*')
      .single();

    if (error) {
      throw new ApiError(500, 'IMPORT_FAILED', error.message);
    }

    res.status(201).json({ book });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/admin/reports', async (req, res, next) => {
  try {
    const statusFilter =
      typeof req.query.status === 'string' &&
      ['open', 'resolved', 'dismissed'].includes(req.query.status)
        ? req.query.status
        : null;

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      const reports = statusFilter
        ? mockApiStore.reports.filter((r) => r.status === statusFilter)
        : mockApiStore.reports;
      res.json({ reports });
      return;
    }

    let query = supabaseAdmin
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (statusFilter) {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      throw new ApiError(500, 'QUERY_FAILED', error.message);
    }
    res.json({ reports: data ?? [] });
  } catch (err) {
    next(err);
  }
});

const resolveReportSchema = z.object({
  status: z.enum(['resolved', 'dismissed']),
  resolutionNote: z.string().max(1000).default(''),
  action: z.enum(['none', 'archive_room', 'suspend_user', 'delete_message']).default('none'),
});

adminRouter.patch('/admin/reports/:reportId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { reportId } = req.params;
    const payload = resolveReportSchema.parse(req.body);
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
      const report = mockApiStore.reports.find((r) => r.id === reportId);
      if (!report) {
        throw new ApiError(404, 'REPORT_NOT_FOUND', 'Moderation report not found.');
      }
      report.status = payload.status;
      report.resolution_note = payload.resolutionNote;
      report.reviewed_by = req.user!.id;
      report.updated_at = new Date().toISOString();
      if (payload.action === 'suspend_user' && report.target_type === 'user') {
        mockApiStore.suspendedUsers.set(report.target_id, true);
      }
      res.json({ report });
      return;
    }

    const { data: report, error } = await supabaseAdmin
      .from('reports')
      .update({
        status: payload.status,
        resolution_note: payload.resolutionNote,
        reviewed_by: req.user!.id,
      })
      .eq('id', reportId)
      .select('*')
      .single();

    if (error || !report) {
      throw new ApiError(404, 'REPORT_NOT_FOUND', 'Moderation report not found.');
    }

    if (payload.action === 'archive_room' && report.target_type === 'room') {
      await supabaseAdmin
        .from('reading_rooms')
        .update({ is_archived: true })
        .eq('id', report.target_id);
    } else if (payload.action === 'suspend_user' && report.target_type === 'user') {
      await supabaseAdmin
        .from('profiles')
        .update({ is_suspended: true })
        .eq('id', report.target_id);
    } else if (payload.action === 'delete_message' && report.target_type === 'discussion') {
      await supabaseAdmin.from('discussions').delete().eq('id', report.target_id);
    }

    res.json({ report });
  } catch (err) {
    next(err);
  }
});

const userStatusSchema = z.object({
  isSuspended: z.boolean(),
});

adminRouter.patch('/admin/users/:userId/status', async (req, res, next) => {
  try {
    const userId = String(req.params.userId);
    const { isSuspended } = userStatusSchema.parse(req.body);
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
      mockApiStore.suspendedUsers.set(userId, isSuspended);
      res.json({ profile: { id: userId, is_suspended: isSuspended } });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ is_suspended: isSuspended })
      .eq('id', userId)
      .select('id, email, display_name, role, is_suspended')
      .single();

    if (error || !data) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }

    res.json({ profile: data });
  } catch (err) {
    next(err);
  }
});
