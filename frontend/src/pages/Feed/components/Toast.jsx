export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <div className="toast" role="status">
      <span>{toast.message}</span>

      {toast.undo && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            toast.undo();
            onDismiss();
          }}
        >
          Undo
        </button>
      )}
    </div>
  );
}
