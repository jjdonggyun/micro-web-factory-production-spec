import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ingestAnalyticsBatch } from "@factory/analytics-server";
import { AppError, createLogger, toSafeErrorResponse } from "@factory/observability";
import { SupabaseAnalyticsRepository, SupabaseRateLimiter } from "@/lib/analytics/repository";
import { createControlAdminClient } from "@/lib/supabase/admin";

const maxBodyBytes = 64 * 1024;

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const logger = createLogger({ requestId, operation: "analytics.ingest" });

  try {
    const contentLength = request.headers.get("content-length");
    if (contentLength && Number(contentLength) > maxBodyBytes) {
      throw new AppError({
        kind: "VALIDATION",
        message: "Analytics payload exceeds maximum size.",
        publicMessage: "Analytics payload is too large.",
      });
    }

    const body = (await request.json()) as unknown;
    const supabase = createControlAdminClient();
    const result = await ingestAnalyticsBatch({
      request: {
        body,
        origin: request.headers.get("origin"),
        requestId,
      },
      repository: new SupabaseAnalyticsRepository(supabase),
      rateLimiter: new SupabaseRateLimiter(supabase),
      logger,
    });

    return NextResponse.json(result, { status: 202 });
  } catch (error) {
    logger.warn("analytics.ingest.rejected", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid analytics payload." }, { status: 400 });
    }
    const response = toSafeErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
