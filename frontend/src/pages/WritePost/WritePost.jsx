import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { postApi } from "../../api/posts.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Header from "../../Components/Header.jsx";

/* Component styles are embedded here so this page stays in one file. */
const WRITE_POST_STYLES = String.raw`/* WritePost page: editor, cover upload, preview and publish controls. */

.editor-container {
  max-width: 880px;
}

.editor-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 36px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
}

.editor-hint {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
}

.editor-cover-preview {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}

.editor-cover-preview img {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: cover;
}

.editor-cover-remove {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 7px 14px;
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background 0.15s, border-color 0.15s;
}

.editor-cover-remove:hover {
  background: var(--danger-solid);
  border-color: var(--danger-solid);
}

.editor-cover-drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 20px;
  background: var(--bg-soft);
  border: 1.5px dashed var(--border-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.editor-cover-drop:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.editor-cover-icon {
  font-size: 26px;
  line-height: 1;
}

.editor-cover-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.editor-cover-hint {
  font-size: 12px;
  color: var(--muted);
}

.editor-title-input {
  padding: 8px 4px;
  font-family: var(--font-serif);
  font-size: 32px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--ink);
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--border);
  border-radius: 0;
}

.editor-title-input:focus {
  background: transparent;
  border-bottom-color: var(--primary);
  box-shadow: none;
}

.editor-title-input::placeholder {
  opacity: 0.6;
}

.editor-title-count {
  margin-top: -8px;
  font-size: 12px;
  text-align: right;
  color: var(--muted);
}

.editor-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
}

.editor-tab {
  margin-bottom: -1px;
  padding: 8px 16px;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}

.editor-tab:hover {
  color: var(--text);
}

.editor-tab.active {
  color: var(--primary);
  border-bottom-color: var(--primary);
}

.editor-content-input {
  min-height: 320px;
  padding: 16px;
  font-family: var(--font-serif);
  font-size: 17px;
  line-height: 1.8;
}

.editor-preview {
  min-height: 320px;
  padding: 24px;
  background: var(--bg-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}

.editor-preview-title {
  margin: 0 0 18px;
  font-size: 30px;
  line-height: 1.2;
}

.editor-preview-body {
  font-family: var(--font-serif);
  font-size: 17px;
  line-height: 1.8;
  color: var(--text-soft);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.editor-stats {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}

.editor-stat-sep {
  opacity: 0.5;
}

.editor-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.editor-status-toggle {
  display: flex;
  gap: 2px;
  padding: 3px;
  background: var(--bg-soft);
  border: 1px solid var(--border);
  border-radius: 999px;
}

.editor-status-btn {
  padding: 6px 14px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--muted);
  background: transparent;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.editor-status-btn:hover {
  color: var(--text);
}

.editor-status-btn.active {
  background: var(--card);
  color: var(--primary);
  box-shadow: var(--shadow-sm);
}

.editor-submit {
  white-space: nowrap;
}

@media (max-width: 640px) {
  .editor-card {
    padding: 24px 20px;
  }

  .editor-title-input {
    font-size: 24px;
  }

  .editor-footer {
    flex-direction: column;
    align-items: stretch;
  }

  .editor-controls {
    justify-content: space-between;
  }
}

/* Enhanced editor page layout */
.editor-page {
  width: min(100% - 40px, 980px);
  max-width: 980px;
  margin: 42px auto 88px;
  padding: 0;
  gap: 22px;
}

.editor-page-heading {
  padding: 8px 2px 4px;
}

.editor-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  color: var(--primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.editor-eyebrow::before {
  content: "";
  width: 22px;
  height: 1px;
  background: currentColor;
}

.editor-page-heading h1 {
  margin: 0 0 8px;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: clamp(28px, 4vw, 40px);
  letter-spacing: -0.035em;
}

.editor-page-heading p {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}

.editor-card {
  gap: 22px;
  padding: clamp(20px, 4vw, 44px);
  background: color-mix(in srgb, var(--card) 94%, var(--primary) 6%);
  border: 1px solid var(--border-strong);
  border-radius: 20px;
  box-shadow: var(--shadow-md);
}

.editor-cover-drop {
  min-height: 156px;
  justify-content: center;
  gap: 9px;
  padding: 28px 20px;
  border: 1px dashed var(--border-strong);
  border-radius: 14px;
}

.editor-cover-drop:hover {
  border-style: solid;
}

.editor-cover-icon {
  display: grid;
  width: 46px;
  height: 46px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
  font-size: 21px;
}

.editor-cover-label {
  font-size: 14px;
}

.editor-cover-preview {
  border-radius: 14px;
}

.editor-cover-preview img {
  max-height: 340px;
}

.editor-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.editor-title-input {
  width: 100%;
  padding: 12px 2px 14px;
  font-size: clamp(27px, 4.6vw, 38px);
  line-height: 1.2;
  letter-spacing: -0.035em;
  border-bottom-color: var(--border-strong);
}

.editor-title-count {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.editor-tabs {
  gap: 6px;
  border-bottom-color: var(--border-strong);
}

.editor-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 16px;
  font-size: 13px;
}

.editor-content-input {
  min-height: 390px;
  padding: 22px 20px;
  font-size: 17px;
  line-height: 1.9;
  background: var(--bg-soft);
  border: 1px solid var(--border);
  border-radius: 13px;
}

.editor-preview {
  min-height: 390px;
  padding: clamp(20px, 4vw, 34px);
  border-radius: 13px;
}

.editor-preview-title {
  font-size: clamp(27px, 4vw, 36px);
  letter-spacing: -0.03em;
}

.editor-preview-body {
  font-size: 17px;
  line-height: 1.9;
}

.editor-footer {
  align-items: center;
  padding-top: 22px;
  border-top-color: var(--border-strong);
}

.editor-stats {
  gap: 10px;
  font-size: 12px;
}

.editor-status-toggle {
  padding: 4px;
  border-radius: 12px;
}

.editor-status-btn {
  min-height: 34px;
  padding: 7px 14px;
}

.editor-status-btn.active {
  border: 1px solid var(--border);
  border-radius: 9px;
}

.editor-submit {
  min-height: 42px;
  padding-inline: 22px;
}

@media (max-width: 720px) {
  .editor-page {
    width: min(100% - 28px, 980px);
    margin: 28px auto 56px;
  }

  .editor-card {
    border-radius: 16px;
  }

  .editor-content-input,
  .editor-preview {
    min-height: 320px;
  }

  .editor-footer,
  .editor-controls {
    width: 100%;
  }

  .editor-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .editor-status-toggle {
    width: 100%;
  }

  .editor-status-btn {
    flex: 1;
  }

  .editor-submit {
    width: 100%;
  }

  .editor-hint {
    display: none;
  }
}
`;

export default function WritePost() {
  const nav = useNavigate();
  const { token, refreshAccount } = useAuth();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("published");
  const [image, setImage] = useState(null);
  const [imagePreview, setPreview] = useState(null);
  const [tab, setTab] = useState("write"); // "write" | "preview"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  /* ---------------- derived ---------------- */
  const wordCount = useMemo(
    () => content.trim().split(/\s+/).filter(Boolean).length,
    [content]
  );
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));
  const canSubmit = Boolean(title.trim() && content.trim()) && !loading;

  /* ---------------- cover image preview ---------------- */
  useEffect(() => {
    if (!image) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const onImagePick = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.");
      return;
    }
    setError("");
    setImage(file);
  };

  const removeImage = () => {
    setImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ---------------- submit ---------------- */
  const submit = async (e) => {
    if (e) e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      let imageUrl = null;
      if (image) {
        const fd = new FormData();
        fd.append("image", image);
        const upRes = await fetch(`${import.meta.env.VITE_API_URL}/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const upData = await upRes.json();
        if (!upRes.ok) throw new Error(upData.message || "Image upload failed");
        imageUrl = upData.data.url;
      }
      await postApi.createPost({ title, content, status, imageUrl }, token);
      await refreshAccount();
      nav("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- unsaved-changes guard ---------------- */
  useEffect(() => {
    if (!title.trim() && !content.trim()) return;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [title, content]);

  /* ---------------- ⌘/Ctrl+Enter to submit ---------------- */
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit(e);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canSubmit, title, content, status, image]);

  /* ---------------- render ---------------- */
  return (
    <>
      <style>{WRITE_POST_STYLES}</style>
      <Header showWrite={false}>
        <span className="editor-hint">
          ⌘ / Ctrl + Enter to {status === "published" ? "publish" : "save"}
        </span>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => nav("/dashboard")}
          disabled={loading}
          type="button"
        >
          Cancel
        </button>
      </Header>

      <main className="container editor-container editor-page">
        <div className="editor-page-heading">
          <span className="editor-eyebrow">YOUR CREATIVE SPACE</span>
          <h1>Craft your next story.</h1>
          <p>Put your thoughts into words and share them with the anyBlog community.</p>
        </div>

        <form onSubmit={submit} className="editor-card">
          {error && <div className="alert alert-error">{error}</div>}

          {/* ---------- cover image ---------- */}
          {imagePreview ? (
            <div className="editor-cover-preview">
              <img src={imagePreview} alt="Cover preview" />
              <button
                type="button"
                className="editor-cover-remove"
                onClick={removeImage}
              >
                ✕ Remove
              </button>
            </div>
          ) : (
            <label className="editor-cover-drop" htmlFor="cover-upload">
              <input
                id="cover-upload"
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => onImagePick(e.target.files[0])}
                hidden
              />
              <span className="editor-cover-icon">🖼️</span>
              <span className="editor-cover-label">Add a cover image</span>
              <span className="editor-cover-hint">Optional · click to browse</span>
            </label>
          )}

          {/* ---------- title ---------- */}
          <div className="editor-title-wrap">
            <input
              className="editor-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your story a compelling title…"
              maxLength={200}
              required
            />
            <div className="editor-title-count">{title.length} / 200</div>
          </div>

          {/* ---------- write / preview tabs ---------- */}
          <div className="editor-tabs" role="tablist" aria-label="Editor view">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "write"}
              className={`editor-tab ${tab === "write" ? "active" : ""}`}
              onClick={() => setTab("write")}
            >
              <span aria-hidden="true">✎</span> Write
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "preview"}
              className={`editor-tab ${tab === "preview" ? "active" : ""}`}
              onClick={() => setTab("preview")}
            >
              <span aria-hidden="true">◉</span> Preview
            </button>
          </div>

          {tab === "write" ? (
            <textarea
              className="editor-content-input"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tell your story…\n\nStart with an idea, a question, or a moment worth sharing."
              rows={16}
              required
            />
          ) : (
            <div className="editor-preview">
              {title && <h1 className="editor-preview-title">{title}</h1>}
              {content ? (
                <div className="editor-preview-body">{content}</div>
              ) : (
                <p className="muted">Nothing to preview yet — start writing!</p>
              )}
            </div>
          )}

          {/* ---------- footer ---------- */}
          <div className="editor-footer">
            <div className="editor-stats" aria-live="polite">
              <span>{wordCount} words</span>
              <span className="editor-stat-sep">•</span>
              <span>{readingTime} min read</span>
            </div>

            <div className="editor-controls">
              <div className="editor-status-toggle" role="group" aria-label="Publish status">
                <button
                  type="button"
                  className={`editor-status-btn ${status === "draft" ? "active" : ""}`}
                  onClick={() => setStatus("draft")}
                  aria-pressed={status === "draft"}
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  className={`editor-status-btn ${status === "published" ? "active" : ""}`}
                  onClick={() => setStatus("published")}
                  aria-pressed={status === "published"}
                >
                  Publish
                </button>
              </div>

              <button
                type="submit"
                className="btn btn-primary editor-submit"
                disabled={!canSubmit}
              >
                {loading
                  ? "Saving…"
                  : status === "published"
                    ? "Publish Post"
                    : "Save Draft"}
              </button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
