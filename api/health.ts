import { getScreeningConfig } from './_lib/screeningService.js';
import { handleApiError, isSupabaseAdminConfigured } from './_lib/supabaseAdmin.js';

export async function GET(): Promise<Response> {
  try {
    const config = getScreeningConfig();
    return Response.json(
      {
        status: 'ok',
        screening_mode: config.screening_mode,
        model: config.model,
        supabase_configured: isSupabaseAdminConfigured(),
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } catch (err) {
    return handleApiError('api/health', err);
  }
}
