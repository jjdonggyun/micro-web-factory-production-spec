import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ingestAnalyticsBatch } from "@factory/analytics-server";
import { AppError, createLogger, toSafeErrorResponse } from "@factory/observability";
import { SupabaseAnalyticsRepository, SupabaseRateLimiter } from "@/lib/analytics/repository";
import { createControlAdminClient } from "@/lib/supabase/admin";

const maxBodyBytes = 64 * 1024;

export function OPTIONS(request: Request) {
  return withCors(new NextResponse(null, { status: 204 }), request.headers.get("origin"));
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const origin = request.headers.get("origin");
  const logger = createLogger({ requestId, operation: "analytics.ingest" });

  try {
    const body = await readJsonBody(request);
    const bodyRecord = typeof body === "object" && body !== null ? body : {};
    const bodySiteKey = "siteKey" in bodyRecord ? bodyRecord.siteKey : undefined;
    const headerSiteKey = request.headers.get("x-site-key");
    if (headerSiteKey && bodySiteKey && headerSiteKey !== bodySiteKey) {
      throw new AppError({
        kind: "VALIDATION",
        code: "SITE_KEY_MISMATCH",
        message: "Site key header and payload do not match.",
        publicMessage: "Invalid analytics payload.",
      });
    }

    const normalizedBody = headerSiteKey
      ? { ...bodyRecord, siteKey: headerSiteKey }
      : body;
    const supabase = createControlAdminClient();
    const result = await ingestAnalyticsBatch({
      request: { body: normalizedBody, origin, requestId },
      repository: new SupabaseAnalyticsRepository(supabase),
      rateLimiter: new SupabaseRateLimiter(supabase),
      logger,
    });

    return withCors(NextResponse.json(result, { status: 202 }), origin);
  } catch (error) {
    logger.warn("analytics.ingest.rejected", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    const normalizedError =
      error instanceof ZodError
        ? new AppError({
            kind: "VALIDATION",
            code: "VALIDATION_ERROR",
            message: error.message,
            publicMessage: "Invalid analytics payload.",
          })
        : error;
    const response = toSafeErrorResponse(normalizedError, requestId);
    const responseInit =
      response.status === 429
        ? { status: response.status, headers: { "Retry-After": "60" } }
        : { status: response.status };
    return withCors(NextResponse.json(response.body, responseInit), origin);
  }
}

async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json") && !contentType.startsWith("text/plain")) {
    throw new AppError({
      kind: "VALIDATION",
      code: "UNSUPPORTED_MEDIA_TYPE",
      httpStatus: 415,
      message: "Analytics ingestion only accepts JSON payloads.",
      publicMessage: "Unsupported analytics content type.",
    });
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBodyBytes) {
    throw payloadTooLargeError();
  }

  const bytes = new Uint8Array(maxBodyBytes);
  let offset = 0;
  const reader = request.body?.getReader();
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (offset + value.byteLength > maxBodyBytes) {
        await reader.cancel();
        throw payloadTooLargeError();
      }
      bytes.set(value, offset);
      offset += value.byteLength;
    }
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset))) as unknown;
  } catch (error) {
    throw new AppError({
      kind: "VALIDATION",
      code: "MALFORMED_JSON",
      message: "Analytics request body is not valid JSON.",
      publicMessage: "Invalid analytics payload.",
      cause: error,
    });
  }
}

function payloadTooLargeError() {
  return new AppError({
    kind: "VALIDATION",
    code: "PAYLOAD_TOO_LARGE",
    httpStatus: 413,
    message: "Analytics payload exceeds the maximum size.",
    publicMessage: "Analytics payload is too large.",
  });
}

function withCors(response: NextResponse, origin: string | null): NextResponse {
  if (origin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
  }
  response.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, X-Site-Key");
  response.headers.set("Access-Control-Max-Age", "600");
  response.headers.append("Vary", "Origin");
  return response;
}
