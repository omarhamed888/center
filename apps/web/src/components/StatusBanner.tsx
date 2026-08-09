type Props = {
  tone: 'ok' | 'error' | 'info';
  children: string;
};

/** Lightweight status banner (success / error / info) used across CRUD pages. */
export function StatusBanner({ tone, children }: Props) {
  const cls = tone === 'ok' ? 'alert ok' : tone === 'error' ? 'alert error' : 'alert info';
  return (
    <div className={cls} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function messageTone(text: string | null, isErrorFlag?: boolean): 'ok' | 'error' | 'info' {
  if (!text) return 'info';
  if (isErrorFlag) return 'error';
  const lower = text.toLowerCase();
  if (
    lower.includes('تعذر')
    || lower.includes('خطأ')
    || lower.includes('failed')
    || lower.includes('forbidden')
    || lower.includes('unauthorized')
    || lower.includes('does not match')
  ) {
    return 'error';
  }
  return 'ok';
}
