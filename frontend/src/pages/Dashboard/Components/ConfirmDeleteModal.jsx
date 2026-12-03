import { useEffect } from "react";
import ModalShell from "./ModalShell.jsx";

export default function ConfirmDeleteModal({ post, onClose, onConfirm, busy, error }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <ModalShell onClose={busy ? undefined : onClose} size="modal-sm">
      <div className="modal-head">
        <h3>Delete post?</h3>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          disabled={busy}
        >
          ✕
        </button>
      </div>

      <div className="modal-body">
        {error && <div className="alert alert-error">{error}</div>}
        <p style={{ margin: 0, lineHeight: 1.55 }}>
          "<strong>{post.title}</strong>" will be permanently deleted. This
          cannot be undone.
        </p>
      </div>

      <div className="modal-foot">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onClose}
          disabled={busy}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? "Deleting…" : "Delete post"}
        </button>
      </div>
    </ModalShell>
  );
}