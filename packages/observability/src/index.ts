import type { LogContext } from "@factory/contracts";

export type AppErrorKind =
  | "VALIDATION"
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "BUSINESS"
  | "INFRASTRUCTURE"
  | "EXTERNAL_API"
  | "RATE_LIMIT"
  | "RETRYABLE"
  | "NON_RETRYABLE";

export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly publicMessage: string;
  readonly retryable: boolean;
  readonly code: string;
  readonly httpStatus: number | undefined;

  constructor(input: {
    kind: AppErrorKind;
    message: string;
    publicMessage?: string;
    retryable?: boolean;
    code?: string;
    httpStatus?: number;
    cause?: unknown;
  }) {
    super(input.message, { cause: input.cause });
    this.name = "AppError";
    this.kind = input.kind;
    this.publicMessage = input.publicMessage ?? "The request could not be completed.";
    this.retryable = input.retryable ?? input.kind === "RETRYABLE";
    this.code = input.code ?? `${input.kind}_ERROR`;
    this.httpStatus = input.httpStatus;
  }
}

const secretPatterns = [
  /password/i,
  /access[_-]?token/i,
  /refresh[_-]?token/i,
  /authorization/i,
  /cookie/i,
  /api[_-]?secret/i,
  /service[_-]?role/i,
  /client[_-]?secret/i,
];

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface Logger {
  child(context: LogContext): Logger;
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export function maskSensitive(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map((item) => maskSensitive(item));
  }

  if (input && typeof input === "object") {
    return Object.fromEntries(
      Object.entries(input).map(([key, value]) => [
        key,
        secretPatterns.some((pattern) => pattern.test(key)) ? "[REDACTED]" : maskSensitive(value),
      ]),
    );
  }

  return input;
}

export function createLogger(baseContext: LogContext = {}, minLevel: LogLevel = "info"): Logger {
  const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

  const write = (level: LogLevel, context: LogContext, message: string, meta?: Record<string, unknown>) => {
    if (order[level] < order[minLevel]) {
      return;
    }

    const payload = {
      level,
      message,
      time: new Date().toISOString(),
      ...context,
      meta: maskSensitive(meta ?? {}),
    };

    const line = JSON.stringify(payload);
    if (level === "error") {
      console.error(line);
      return;
    }
    if (level === "warn") {
      console.warn(line);
      return;
    }
    console.log(line);
  };

  return {
    child: (context) => createLogger({ ...baseContext, ...context }, minLevel),
    debug: (message, meta) => write("debug", baseContext, message, meta),
    info: (message, meta) => write("info", baseContext, message, meta),
    warn: (message, meta) => write("warn", baseContext, message, meta),
    error: (message, meta) => write("error", baseContext, message, meta),
  };
}

export function toSafeErrorResponse(
  error: unknown,
  requestId?: string,
): {
  status: number;
  body: { error: { code: string; message: string }; requestId?: string };
} {
  if (error instanceof AppError) {
    const statusByKind: Record<AppErrorKind, number> = {
      VALIDATION: 400,
      AUTHENTICATION: 401,
      AUTHORIZATION: 403,
      BUSINESS: 409,
      INFRASTRUCTURE: 503,
      EXTERNAL_API: 502,
      RATE_LIMIT: 429,
      RETRYABLE: 503,
      NON_RETRYABLE: 400,
    };

    return {
      status: error.httpStatus ?? statusByKind[error.kind],
      body: {
        error: { code: error.code, message: error.publicMessage },
        ...(requestId ? { requestId } : {}),
      },
    };
  }

  return {
    status: 500,
    body: {
      error: { code: "INTERNAL_ERROR", message: "An internal error occurred." },
      ...(requestId ? { requestId } : {}),
    },
  };
}
