import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { setConfirmDialogHandler, type ConfirmRequest } from './confirmDelete';

export function ConfirmDialogHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const activeRequest = useRef<ConfirmRequest | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const finish = useCallback((confirmed: boolean) => {
    const current = activeRequest.current;
    if (!current) return;
    activeRequest.current = null;
    setRequest(null);
    current.resolve(confirmed);
  }, []);

  useEffect(() => {
    setConfirmDialogHandler((nextRequest) => {
      activeRequest.current?.resolve(false);
      activeRequest.current = nextRequest;
      setRequest(nextRequest);
    });
    return () => {
      setConfirmDialogHandler(null);
      activeRequest.current?.resolve(false);
      activeRequest.current = null;
    };
  }, []);

  useEffect(() => {
    if (!request) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [finish, request]);

  if (!request) return null;

  const { options } = request;
  const title = options.title ?? 'تأكيد الحذف';
  const subject = options.subject?.trim();
  const message = options.message ?? 'سيتم حذف هذا السجل نهائيًا، ولا يمكن التراجع عن هذه الخطوة.';

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) finish(false);
      }}
    >
      <section
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
      >
        <button type="button" className="confirm-dialog-close" aria-label="إغلاق" onClick={() => finish(false)}>
          <X size={18} />
        </button>
        <span className="confirm-dialog-icon" aria-hidden>
          <AlertTriangle size={28} />
        </span>
        <div className="confirm-dialog-copy">
          <h2 id="confirm-dialog-title">{title}</h2>
          {subject ? <strong className="confirm-dialog-subject">{subject}</strong> : null}
          <p id="confirm-dialog-message">{message}</p>
        </div>
        <div className="confirm-dialog-actions">
          <button ref={cancelRef} type="button" className="btn ghost" onClick={() => finish(false)}>
            إلغاء
          </button>
          <button type="button" className="btn confirm-danger" onClick={() => finish(true)}>
            <Trash2 size={17} aria-hidden />
            {options.confirmLabel ?? 'حذف نهائي'}
          </button>
        </div>
      </section>
    </div>
  );
}
