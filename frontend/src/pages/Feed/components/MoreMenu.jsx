import { useEffect, useRef, useState } from "react";
import { Ellipsis, Link2, Share2, UserX } from "lucide-react";
import { authorName, getAbsolutePostUrl } from "../utils.js";

export default function MoreMenu({ post, canMute, onCopy, onMute }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Slug-based public URL (never fall back to the UUID).
  let shareUrl = "#";
  try {
    shareUrl = getAbsolutePostUrl(post);
  } catch {
    // Post has no valid public URL yet.
  }

  const tweet = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    post.title || "anyBlog story"
  )}&url=${encodeURIComponent(shareUrl)}`;

  return (
    <div className="more-wrap" ref={ref}>
      <button
        type="button"
        className="action-btn"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More options"
        title="More options"
      >
        <Ellipsis />
      </button>

      {open && (
        <div className="more-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              onCopy();
              setOpen(false);
            }}
          >
            <Link2 />
            Copy link
          </button>

          {shareUrl !== "#" && (
            <a
              role="menuitem"
              className="menu-item"
              href={tweet}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              <Share2 />
              Share on X
            </a>
          )}

          {canMute && (
            <button
              type="button"
              role="menuitem"
              className="menu-item danger"
              onClick={() => {
                onMute();
                setOpen(false);
              }}
            >
              <UserX />
              Hide all from {authorName(post)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
