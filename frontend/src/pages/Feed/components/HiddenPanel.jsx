import { Eye } from "lucide-react";

export default function HiddenPanel({
  hiddenCount,
  mutedAuthors,
  onUnhideAll,
  onUnmute,
}) {
  return (
    <div className="hidden-panel">
      <div className="hidden-panel-head">
        <p>
          <strong>Hidden stories.</strong>{" "}
          <span className="muted">
            Unhide a story below, or unmute a writer to see them again.
          </span>
        </p>

        {hiddenCount > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onUnhideAll}
          >
            <Eye size={14} />
            Unhide everything
          </button>
        )}
      </div>

      {mutedAuthors.length > 0 && (
        <div className="muted-authors" aria-label="Muted writers">
          {mutedAuthors.map((key) => (
            <span key={key} className="muted-author">
              {key}
              <button type="button" onClick={() => onUnmute(key)}>
                Unmute
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}