import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { postApi } from "../api/posts.js";
import { uploadImage } from "../api/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import Header from "../components/Header.jsx";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function WritePost() {
  const nav = useNavigate();
  const { token, refreshAccount } = useAuth();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("published");
  const [cover, setCover] = useState(null); // { file, url } | null
  const [tab, setTab] = useState("write"); // "write" | "preview"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  /* ---------------- derived ---------------- */
  const wordCount = useMemo(() => content.trim().split(/\s+/).filter(Boolean).length, [content]);
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));
  const canSubmit = Boolean(title.trim() && content.trim()) && !loading;

  /* ---------------- cover image ---------------- */
  // The blob URL is created in the event handler; this effect only frees the old one.
  useEffect(() => {
    const url = cover?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [cover]);

  const onImagePick = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file.");
    if (file.size > MAX_IMAGE_BYTES) return setError("Image must be under 5 MB.");
    setError("");
    setCover({ file, url: URL.createObjectURL(file) });
  };

  const removeImage = () => {
    setCover(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* ---------------- submit ---------------- */
  const submit = useCallback(
    async (e) => {
      e?.preventDefault();
      if (!canSubmit) return;

      setError("");
      setLoading(true);
      try {
        const imageUrl = cover ? await uploadImage(cover.file, token) : null;
        await postApi.createPost({ title, content, status, imageUrl }, token);
        await refreshAccount();
        nav("/dashboard");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [canSubmit, cover, title, content, status, token, refreshAccount, nav]
  );

  /* ---------------- unsaved-changes guard ---------------- */
  useEffect(() => {
    if (!title.trim() && !content.trim()) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [title, content]);

  /* ---------------- ⌘/Ctrl + Enter to submit ---------------- */
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit(e);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [submit]);

  /* ---------------- render ---------------- */
  return (
    <>
      <Header showWrite={false}>
        <span className="editor-hint">⌘ / Ctrl + Enter to {status === "published" ? "publish" : "save"}</span>
        <button className="btn btn-ghost btn-sm" onClick={() => nav("/dashboard")} disabled={loading} type="button">
          Cancel
        </button>
      </Header>

      <main className="container editor-container">
        <form onSubmit={submit} className="editor-card">
          {error && <div className="alert alert-error">{error}</div>}

          {/* ---------- cover image ---------- */}
          {cover ? (
            <div className="editor-cover-preview">
              <img src={cover.url} alt="Cover preview" />
              <button type="button" className="editor-cover-remove" onClick={removeImage}>✕ Remove</button>
            </div>
          ) : (
            <label className="editor-cover-drop" htmlFor="cover-upload">
              <input
                id="cover-upload"
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => onImagePick(e.target.files?.[0])}
                hidden
              />
              <span className="editor-cover-icon">🖼️</span>
              <span className="editor-cover-label">Add a cover image</span>
              <span className="editor-cover-hint">Optional · click to browse</span>
            </label>
          )}

          {/* ---------- title ---------- */}
          <input
            className="editor-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            maxLength={200}
            required
          />
          <div className="editor-title-count">{title.length} / 200</div>

          {/* ---------- write / preview tabs ---------- */}
          <div className="editor-tabs">
            <button type="button" className={`editor-tab ${tab === "write" ? "active" : ""}`} onClick={() => setTab("write")}>
              Write
            </button>
            <button type="button" className={`editor-tab ${tab === "preview" ? "active" : ""}`} onClick={() => setTab("preview")}>
              Preview
            </button>
          </div>

          {tab === "write" ? (
            <textarea
              className="editor-content-input"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tell your story…"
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
            <div className="editor-stats">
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
                >
                  Save draft
                </button>
                <button
                  type="button"
                  className={`editor-status-btn ${status === "published" ? "active" : ""}`}
                  onClick={() => setStatus("published")}
                >
                  Publish
                </button>
              </div>

              <button type="submit" className="btn btn-primary editor-submit" disabled={!canSubmit}>
                {loading ? "Saving…" : status === "published" ? "Publish post" : "Save draft"}
              </button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}