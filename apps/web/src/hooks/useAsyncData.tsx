import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../api/client';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

export function useAsyncData<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    void loader()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'حدث خطأ غير متوقع.';
        setState({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

export function LoadGate<T>({
  state,
  children,
}: {
  state: LoadState<T>;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'loading') {
    return (
      <div className="panel loading-panel" role="status" aria-live="polite">
        <span className="spinner" aria-hidden />
        <span>جاري التحميل…</span>
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="alert error" role="alert">
        {state.message}
      </div>
    );
  }
  return <>{children(state.data)}</>;
}
