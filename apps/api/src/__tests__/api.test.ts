import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

const app = createApp();

describe('Lamplit API v1', () => {
  it('GET /api/v1/health returns ok status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('lamplit-api');
  });

  it('rejects unauthenticated access to admin reports', async () => {
    const res = await request(app).get('/api/v1/admin/reports');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects non-admin reader from admin routes (RBAC)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/reports')
      .set('Authorization', 'Bearer mock-token-alice');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows admin to fetch and resolve moderation reports', async () => {
    const listRes = await request(app)
      .get('/api/v1/admin/reports')
      .set('Authorization', 'Bearer mock-token-admin');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.reports)).toBe(true);
    expect(listRes.body.reports.length).toBeGreaterThan(0);

    const reportId = listRes.body.reports[0].id;
    const patchRes = await request(app)
      .patch(`/api/v1/admin/reports/${reportId}`)
      .set('Authorization', 'Bearer mock-token-admin')
      .send({
        status: 'resolved',
        resolutionNote: 'Reviewed and closed.',
        action: 'none',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.report.status).toBe('resolved');
  });

  it('rejects copyrighted book imports and allows Public Domain imports for admins', async () => {
    const badRes = await request(app)
      .post('/api/v1/admin/books/import')
      .set('Authorization', 'Bearer mock-token-admin')
      .send({
        title: 'Copyrighted Novel',
        author: 'Modern Author',
        license: 'All Rights Reserved',
        contentText: 'Chapter 1\nSome copyrighted sample text that must be rejected.',
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('LICENSE_NOT_ALLOWED');

    const goodRes = await request(app)
      .post('/api/v1/admin/books/import')
      .set('Authorization', 'Bearer mock-token-admin')
      .send({
        title: 'The Odyssey (Excerpt)',
        author: 'Homer',
        categorySlug: 'classics',
        license: 'Public Domain',
        contentText: 'Chapter 1\nTell me, O muse, of that ingenious hero who travelled far and wide.',
      });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.book.title).toBe('The Odyssey (Excerpt)');
    expect(goodRes.body.book.chapters.length).toBeGreaterThanOrEqual(1);
  });

  it('validates upload file type and size limits', async () => {
    const invalidType = await request(app)
      .post('/api/v1/uploads/validate')
      .set('Authorization', 'Bearer mock-token-alice')
      .send({
        fileName: 'script.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
      });
    expect(invalidType.status).toBe(400);
    expect(invalidType.body.error.code).toBe('INVALID_FILE_TYPE');

    const tooLarge = await request(app)
      .post('/api/v1/uploads/validate')
      .set('Authorization', 'Bearer mock-token-alice')
      .send({
        fileName: 'huge.png',
        mimeType: 'image/png',
        sizeBytes: 5 * 1024 * 1024,
      });
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error.code).toBe('FILE_TOO_LARGE');

    const valid = await request(app)
      .post('/api/v1/uploads/validate')
      .set('Authorization', 'Bearer mock-token-alice')
      .send({
        fileName: 'cover.webp',
        mimeType: 'image/webp',
        sizeBytes: 150000,
      });
    expect(valid.status).toBe(200);
    expect(valid.body.valid).toBe(true);
  });
});
