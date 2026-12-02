import { X } from "lucide-react";

const ROWS = [
  ["/", "Focus search"],
  ["j / k", "Next / previous story"],
  ["o", "Open story"],
  ["s", "Save to reading list"],
  ["h", "Hide / unhide"],
  ["r", "Refresh feed"],
  ["n / t", "Sort: New / Top"],
  ["?", "Toggle this dialog"],
  ["Esc", "Close dialogs"],
];

export default function ShortcutsDialog({ open, onClose }) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer drawer-narrow"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="drawer-head">
          <h3>Keyboard shortcuts</h3>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X />
          </button>
        </header>

        <dl className="kbd-list">
          {ROWS.map(([key, label]) => (
            <div key={key} className="kbd-row">
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
