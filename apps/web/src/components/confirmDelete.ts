export type ConfirmDeleteOptions = {
  title?: string;
  subject?: string;
  message?: string;
  confirmLabel?: string;
};

export type ConfirmRequest = {
  options: ConfirmDeleteOptions;
  resolve: (confirmed: boolean) => void;
};

let showConfirmDialog: ((request: ConfirmRequest) => void) | null = null;

export function setConfirmDialogHandler(handler: ((request: ConfirmRequest) => void) | null) {
  showConfirmDialog = handler;
}

export function confirmDelete(options: ConfirmDeleteOptions = {}): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (!showConfirmDialog) {
      resolve(false);
      return;
    }
    showConfirmDialog({ options, resolve });
  });
}
