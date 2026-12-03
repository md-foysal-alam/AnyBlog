export default function ModalShell({ onClose, size = "modal-sm", children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${size}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}