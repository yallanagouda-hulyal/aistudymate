/**
 * Sensitive Credential & Secret Sanitization Utility
 * Ensures that API keys, tokens, and authorization credentials are never logged or exposed.
 */

// Gemini / Google Cloud API keys typically begin with 'AIzaSy' or 'AIza'
const GEMINI_PREFIX_REGEX = /AIzaSy[a-zA-Z0-9_-]+/g;
const GOOGLE_KEY_REGEX = /AIza[a-zA-Z0-9_-]{20,}/g;

// OpenAI API keys (sk-..., sk-proj-...)
const OPENAI_API_KEY_REGEX = /sk-(?:proj-)?[a-zA-Z0-9_-]{15,}/g;

// Bearer authentication tokens
const BEARER_TOKEN_REGEX = /Bearer\s+[a-zA-Z0-9._~+/-]+=*/gi;

// Sensitive URL query parameters (e.g., ?key=AIzaSy... or &apiKey=...)
const QUERY_SECRET_REGEX = /([?&](?:key|api[_-]?key|secret|token|password)=)([^&\s]+)/gi;

// Sensitive JSON / header field values (e.g., "authorization": "...", "x-goog-api-key": "...")
const HEADER_FIELD_REGEX = /("(?:authorization|x-goog-api-key|x-api-key|api-key|client_secret)"\s*:\s*")[^"]+(")/gi;

/**
 * Redacts known sensitive patterns (Gemini API keys, OpenAI keys, Bearer tokens,
 * query credentials) from a string and replaces them with [REDACTED].
 */
export function sanitizeSecretStrings(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input
    .replace(GEMINI_PREFIX_REGEX, '[REDACTED]')
    .replace(GOOGLE_KEY_REGEX, '[REDACTED]')
    .replace(OPENAI_API_KEY_REGEX, '[REDACTED]')
    .replace(QUERY_SECRET_REGEX, '$1[REDACTED]')
    .replace(BEARER_TOKEN_REGEX, 'Bearer [REDACTED]')
    .replace(HEADER_FIELD_REGEX, '$1[REDACTED]$2');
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
