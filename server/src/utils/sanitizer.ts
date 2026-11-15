/**
 * Sensitive Credential & Secret Sanitization Utility
 * Ensures that API keys, tokens, cookies, passwords, database credentials,
 * and authorization headers are never logged or exposed.
 */

// Gemini / Google Cloud API keys typically begin with 'AIzaSy' or 'AIza'
const GEMINI_PREFIX_REGEX = /AIzaSy[a-zA-Z0-9_-]+/g;
const GOOGLE_KEY_REGEX = /AIza[a-zA-Z0-9_-]{20,}/g;

// OpenAI API keys (sk-..., sk-proj-...)
const OPENAI_API_KEY_REGEX = /sk-(?:proj-)?[a-zA-Z0-9_-]{15,}/g;

// Standard 3-part JWT tokens (eyJ...header.eyJ...payload.signature)
const JWT_TOKEN_REGEX = /\beyJ[a-zA-Z0-9_-]{8,}\.eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\b/g;

// Bearer and Basic authentication tokens
const BEARER_TOKEN_REGEX = /Bearer\s+[a-zA-Z0-9._~+/-]+=*/gi;
const BASIC_AUTH_REGEX = /Basic\s+[a-zA-Z0-9._~+/-]+=*/gi;

// Database connection URI credentials (e.g., mongodb://user:pass@host, mongodb+srv://user:pass@host, postgres://, redis://)
const DB_URI_CREDENTIALS_REGEX = /((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|rediss):\/\/[^:/\s@]+:)([^@\s]+)(@)/gi;

// Sensitive URL query parameters (e.g., ?key=AIzaSy... or &apiKey=... or &password=...)
const QUERY_SECRET_REGEX = /([?&](?:key|api[_-]?key|secret|token|access[_-]?token|refresh[_-]?token|password|pwd|cookie|signature)=)([^&\s#]+)/gi;

// Sensitive JSON / object property values (e.g., "authorization": "...", "password": "...", "cookie": "...", "jwtSecret": "...")
const JSON_SECRET_FIELD_REGEX =
  /("(?:authorization|x-goog-api-key|x-api-key|api-key|api_key|apikey|client_secret|password|newPassword|currentPassword|jwt_secret|jwtSecret|cookie_secret|cookieSecret|cookie|set-cookie|token|accessToken|refreshToken|gemini_api_key|openai_api_key|mongodb_uri)"\s*:\s*")[^"]*(")/gi;

// Plain-text HTTP headers (e.g., Authorization: ..., Cookie: ..., Set-Cookie: ..., x-goog-api-key: ...)
const HEADER_LINE_REGEX =
  /\b((?:authorization|x-goog-api-key|x-api-key|cookie|set-cookie)\s*:\s*)(?:Bearer\s+[^\r\n,;]+|[^\r\n]+)/gi;

// Cookie or key-value assignments (e.g., ai_studymate_token=..., accessToken=..., password=...)
const KEY_VALUE_SECRET_REGEX =
  /\b((?:ai_studymate_token|access_?token|refresh_?token|jwt_?secret|cookie_?secret|gemini_api_key|openai_api_key|password|passwd|pwd)\s*=\s*)([^\s;&,"']+)/gi;

/**
 * Redacts known sensitive patterns (Gemini API keys, OpenAI keys, JWTs, Bearer/Basic tokens,
 * cookies, passwords, database credentials, and query credentials) from a string.
 */
export function sanitizeSecretStrings(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input
    .replace(GEMINI_PREFIX_REGEX, '[REDACTED]')
    .replace(GOOGLE_KEY_REGEX, '[REDACTED]')
    .replace(OPENAI_API_KEY_REGEX, '[REDACTED]')
    .replace(DB_URI_CREDENTIALS_REGEX, '$1[REDACTED]$3')
    .replace(QUERY_SECRET_REGEX, '$1[REDACTED]')
    .replace(BEARER_TOKEN_REGEX, 'Bearer [REDACTED]')
    .replace(BASIC_AUTH_REGEX, 'Basic [REDACTED]')
    .replace(JWT_TOKEN_REGEX, '[REDACTED_JWT]')
    .replace(JSON_SECRET_FIELD_REGEX, '$1[REDACTED]$2')
    .replace(KEY_VALUE_SECRET_REGEX, '$1[REDACTED]')
    .replace(HEADER_LINE_REGEX, (_match, prefix: string) => {
      if (/^authorization\s*:/i.test(prefix)) {
        return `${prefix}[REDACTED]`;
      }
      return `${prefix}[REDACTED]`;
    });
}

/**
 * Sanitizes an error message or error object for safe logging or persistence.
 * Preserves error name, HTTP status, provider name, and error message while redacting credentials.
 */
export function sanitizeErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const raw = err.message || err.name || 'Unknown error';
    return sanitizeSecretStrings(raw);
  }
  if (typeof err === 'string') {
    return sanitizeSecretStrings(err);
  }
  try {
    return sanitizeSecretStrings(JSON.stringify(err));
  } catch {
    return 'Unknown unstringifiable error';
  }
}

/**
 * Recursively sanitizes structured log details, stack traces, or metadata objects
 * so that no secret values are emitted to stdout/stderr or diagnostic payloads.
 */
export function sanitizeLogDetails(details: unknown, depth = 0): unknown {
  if (details === null || details === undefined) {
    return details;
  }
  if (typeof details === 'string') {
    return sanitizeSecretStrings(details);
  }
  if (typeof details === 'number' || typeof details === 'boolean') {
    return details;
  }
  if (details instanceof Error) {
    return {
      name: details.name,
      message: sanitizeSecretStrings(details.message),
      ...(details.stack ? { stack: sanitizeSecretStrings(details.stack) } : {}),
    };
  }
  if (depth > 4) {
    return '[Truncated]';
  }
  if (Array.isArray(details)) {
    return details.map((item) => sanitizeLogDetails(item, depth + 1));
  }
  if (typeof details === 'object') {
    const sanitizedObj: Record<string, unknown> = {};
    const sensitiveKeyPattern =
      /^(?:authorization|cookie|set-cookie|password|newpassword|currentpassword|secret|jwt_?secret|cookie_?secret|api_?key|x-goog-api-key|x-api-key|token|accesstoken|refreshtoken|mongodb_uri)$/i;

    for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
      if (sensitiveKeyPattern.test(key)) {
        sanitizedObj[key] = '[REDACTED]';
      } else {
        sanitizedObj[key] = sanitizeLogDetails(value, depth + 1);
      }
    }
    return sanitizedObj;
  }
  return sanitizeSecretStrings(String(details));
}
