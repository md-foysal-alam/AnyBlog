import { useEffect, useRef, useState } from "react";
import { postApi } from "../../../api/posts.js";
import {
  BASE_URL,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
} from "./constants.js";
import ModalShell from "./ModalShell.jsx";

export default function EditPostModal({ postId, token, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("draft");
  const [originalImage, setOriginalImage] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fileRef = useRef(null);

  // Editing continues to use the internal database ID. Public links use slugs.
  useEffect(() => {
    let cancelled = false;

    postApi
      .getPost(postId, token)
      .then((res) => {
        if (cancelled) return;
        const p = res.data;
        const url = p.media?.[0]?.url ?? null;
        setTitle(p.title ?? "");
        setContent(p.content ?? "");
        setStatus(p.status ?? "draft");
        setOriginalImage(url);
        setPreview(url);
      })
      .catch((err) => !cancelled && setLoadErr(err.message))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [postId, token]);

  // Revoke stale blob preview URLs.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Close on Escape.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleFile = (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please pick an image file.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError(`Image must be under ${MAX_IMAGE_MB} MB.`);
      return;
    }

    setError("");
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setPreview(null);
    setRemoveImage(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      setError("Title are required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        status,
      };

      if (imageFile) {
        const fd = new FormData();
        fd.append("image", imageFile);

        const res = await fetch(`${BASE_URL}/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Image upload failed");
        payload.imageUrl = data.data.url;
      } else if (removeImage && originalImage) {
        payload.removeImage = true;
      }

      await postApi.updatePost(postId, payload, token);
      onSaved();
    } catch (err) {
      setError(err.message || "Could not update post.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ModalShell onClose={onClose}>
        <div className="modal-head">
          <h3>Loading…</h3>
        </div>
      </ModalShell>
    );
  }

  if (loadErr) {
    return (
      <ModalShell onClose={onClose}>
        <div className="modal-head">
          <h3>Cannot edit</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div className="alert alert-error">{loadErr}</div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell onClose={onClose} size="">
      <div className="modal-head">
        <h3>Edit post</h3>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          disabled={saving}
        >
          ✕
        </button>
      </div>

      <form id="edit-post-form" className="modal-body" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        <div className="profile-field">
          <label>Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
          />
        </div>

        <div className="profile-field">
          <label>Content</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={10}
            style={{ resize: "vertical" }}
          />
        </div>

        <div className="profile-field">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>

        <div className="profile-field">
          <label>Cover image</label>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {preview ? (
            <>
              <div className="edit-cover-preview">
                <img src={preview} alt="Post cover" />
                <button
                  type="button"
                  className="edit-cover-remove"
                  onClick={handleRemoveImage}
                  disabled={saving}
                >
                  ✕ Remove
                </button>
              </div>
              <button
                type="button"
                className="edit-cover-replace"
                onClick={() => fileRef.current?.click()}
                disabled={saving}
              >
                Replace image
              </button>
            </>
          ) : (
            <button
              type="button"
              className="edit-cover-drop"
              onClick={() => fileRef.current?.click()}
              disabled={saving}
            >
              🖼️ Choose an image
            </button>
          )}
        </div>
      </form>

      <div className="modal-foot">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onClose}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-post-form"
          className="btn btn-primary"
          disabled={saving}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </ModalShell>
  );
}