"use client";

import { Fragment } from "react";

type Props = {
  open: boolean;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
};

export default function ConfirmDialog({ open, title = "Confirm", description, confirmLabel = "Confirm", cancelLabel = "Cancel", loading = false, onConfirm, onCancel }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative w-full max-w-md mx-4 bg-white rounded-lg shadow-lg p-6">
        <h3 className="text-lg font-semibold text-black">{title}</h3>
        {description && <p className="mt-2 text-sm text-black">{description}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg border">{cancelLabel}</button>
          <button onClick={() => void onConfirm()} disabled={loading} className="px-4 py-2 rounded-lg bg-red-600 text-white">{loading ? 'Working...' : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
