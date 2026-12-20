import { screenBatchAndPersist } from './_lib/screeningService.js';
import {
  authenticateRequest,
  extractBearerToken,
  getSupabaseAdmin,
  handleApiError,
  HttpError,
  isValidUuid,
} from './_lib/supabaseAdmin.js';

export async function POST(request: Request): Promise<Response> {
  try {
    if (!extractBearerToken(request)) {
      throw new HttpError(401, 'Header Authorization Bearer token wajib disertakan.');
    }

    const client = getSupabaseAdmin();
    const authUser = await authenticateRequest(request, client);

    if (authUser.role !== 'hr') {
      throw new HttpError(403, 'Hanya HR yang dapat menjalankan batch screening.');
    }

    let body: { job_id?: unknown; include_rescreen?: unknown } = {};
    const rawBody = await request.text();
    if (rawBody.trim()) {
      try {
        body = JSON.parse(rawBody) as { job_id?: unknown; include_rescreen?: unknown };
      } catch {
        throw new HttpError(400, 'Body request harus berupa JSON yang valid.');
      }
    }

    let jobId: string | undefined;
    if (body.job_id !== undefined && body.job_id !== null && body.job_id !== '') {
      if (!isValidUuid(body.job_id)) {
        throw new HttpError(400, 'Field job_id harus berupa UUID yang valid.');
      }
      jobId = body.job_id.trim();
    }

    const includeRescreen = body.include_rescreen === true;

    const result = await screenBatchAndPersist(client, authUser, {
      jobId,
      includeRescreen,
    });

    return Response.json(result, { status: 200 });
  } catch (err) {
    return handleApiError('api/screen-batch', err);
  }
}
