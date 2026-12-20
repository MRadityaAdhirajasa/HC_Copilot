import { screenAndPersistApplication } from './_lib/screeningService.js';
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

    let body: { application_id?: unknown };
    try {
      body = (await request.json()) as { application_id?: unknown };
    } catch {
      throw new HttpError(400, 'Body request harus berupa JSON yang valid.');
    }

    if (!isValidUuid(body?.application_id)) {
      throw new HttpError(400, 'Field application_id wajib diisi dengan format UUID yang valid.');
    }

    const result = await screenAndPersistApplication(client, body.application_id.trim(), authUser);
    return Response.json(result, { status: 200 });
  } catch (err) {
    return handleApiError('api/screen', err);
  }
}
