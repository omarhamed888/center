/** Accept precisely one opaque token; header parsing is shared by every auth route. */
export function parseBearerToken(value: string | undefined): string | undefined {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(value ?? '');
  return match?.[1];
}
