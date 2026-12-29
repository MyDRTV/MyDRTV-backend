export function parseCorsOrigins(value?: string): string[] | false {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of origins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(
        'CORS_ORIGIN entries must be exact HTTP(S) origins without paths',
      );
    }

    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.origin !== origin ||
      parsed.username ||
      parsed.password
    ) {
      throw new Error(
        'CORS_ORIGIN entries must be exact HTTP(S) origins without paths',
      );
    }
  }

  return origins.length ? origins : false;
}
