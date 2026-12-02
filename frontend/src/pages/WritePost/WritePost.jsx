import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { postApi } from "../../api/posts.js";
import { getPostUrl } from "../../api/postUrl.js";

import { useAuth } from "../../context/AuthContext.jsx";
import Header from "../../Components/Header.jsx";

import "./WritePost.css";

/* ============================================================
   Constants
   ============================================================ */

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/anyblog"
).replace(/\/+$/, "");

const MAX_IMAGE_MB = 5;
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

/* ============================================================
   Write Post
   ============================================================ */

export default function WritePost() {
  const nav = useNavigate();

  const { account, token, refreshAccount } = useAuth();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const [status, setStatus] = useState("published");

  const [image, setImage] = useState(null);
  const [imagePreview, setPreview] = useState(null);

  const [tab, setTab] = useState("write");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);
  const formRef = useRef(null);

  /* ============================================================
     Derived values
     ============================================================ */

  const wordCount = useMemo(
    () =>
      content
        .trim()
        .split(/\s+/)
        .filter(Boolean).length,
    [content]
  );

  const readingTime = Math.max(
    1,
    Math.ceil(wordCount / 200)
  );

  // ✅ CHANGED: content is now optional — only the title is required.
  //    This mirrors the backend, which no longer validates content
  //    on create (the check is commented out in PostService.createPost).
  const canSubmit =
    Boolean(title.trim()) &&
    !loading;

  /* ============================================================
     Cover image preview
     ============================================================ */

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return undefined;
    }

    const url = URL.createObjectURL(image);

    setPreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [image]);

  /* ============================================================
     Image selection
     ============================================================ */

  const onImagePick = (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError(`Image must be under ${MAX_IMAGE_MB} MB.`);
      return;
    }

    setError("");
    setImage(file);
  };

  const removeImage = () => {
    setImage(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  /* ============================================================
     Upload cover image
     ============================================================ */

  const uploadImage = async () => {
    if (!image) return null;

    const formData = new FormData();

    formData.append("image", image);

    let response;

    try {
      response = await fetch(`${API_BASE_URL}/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
    } catch {
      throw new Error(
        "Network error. Could not upload image."
      );
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data?.message || "Image upload failed."
      );
    }

    const imageUrl = data?.data?.url;

    if (!imageUrl) {
      throw new Error(
        "Image uploaded, but the server did not return its URL."
      );
    }

    return imageUrl;
  };

  /* ============================================================
     Submit post
     ============================================================ */

  const submit = async (event) => {
    event?.preventDefault();

    if (!canSubmit) return;

    if (!token) {
      nav("/signin");
      return;
    }

    setError("");
    setLoading(true);

    try {
      // 1. Upload image if selected.
      const imageUrl = await uploadImage();

      // 2. Create post.
      // Backend generates the unique SEO slug.
      const response = await postApi.createPost(
        {
          title: title.trim(),
          content: content.trim(),
          status,
          ...(imageUrl ? { imageUrl } : {}),
        },
        token
      );

      // API response:
      // { success: true, data: { id, title, slug, ... } }
      const createdPost = response?.data ?? response;

      if (!createdPost?.id) {
        throw new Error(
          "Post was created, but the server returned invalid post data."
        );
      }

      // 3. Refresh account information.
      try {
        await refreshAccount();
      } catch (refreshError) {
        console.error(
          "Account refresh failed:",
          refreshError
        );
      }

      // 4. Published posts open directly using their slug.
      if (status === "published") {
        if (!createdPost.slug) {
          console.error(
            "The backend did not return the generated post slug:",
            createdPost
          );

          // Avoid navigating to an invalid public URL.
          nav("/dashboard", { replace: true });
          return;
        }

        const publicUrl = getPostUrl(
          createdPost,
          account?.username
        );

        // New URL:
        // /username/post-title-unique-suffix
        nav(publicUrl, { replace: true });

        return;
      }

      // 5. Drafts remain in the dashboard.
      nav("/dashboard", { replace: true });

    } catch (err) {
      console.error("Post creation failed:", err);

      setError(
        err?.message ||
        "Something went wrong while creating your post."
      );

    } finally {
      setLoading(false);
    }
  };

  /* ============================================================
     Unsaved changes guard
     ============================================================ */

  useEffect(() => {
    if (!title.trim() && !content.trim()) return undefined;

    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);

    return () => {
      window.removeEventListener("beforeunload", handler);
    };
  }, [title, content]);

  /* ============================================================
     Ctrl + Enter / Cmd + Enter
     ============================================================ */

  useEffect(() => {
    const handler = (event) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === "Enter"
      ) {
        event.preventDefault();

        if (canSubmit) {
          formRef.current?.requestSubmit();
        }
      }
    };

    window.addEventListener("keydown", handler);

    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, [canSubmit]);

  /* ============================================================
     Render
     ============================================================ */

  return (
    <>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <Header showWrite={false}>
        <span className="editor-hint">
          ⌘ / Ctrl + Enter to{" "}
          {status === "published" ? "publish" : "save"}
        </span>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => nav("/dashboard")}
          disabled={loading}
        >
          Cancel
        </button>
      </Header>

      {/* ======================================================
          EDITOR
      ====================================================== */}

      <main className="container editor-container editor-page">

        {/* Heading */}
        <div className="editor-page-heading">
          <span className="editor-eyebrow">
            YOUR CREATIVE SPACE
          </span>

          <h1>Craft your next story.</h1>

          <p>
            Put your thoughts into words and share them
            with the anyBlog community.
          </p>
        </div>

        {/* ==================================================
            POST FORM
        ================================================== */}

        <form
          ref={formRef}
          onSubmit={submit}
          className="editor-card"
        >

          {/* Error */}
          {error && (
            <div
              className="alert alert-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* ==================================================
              COVER IMAGE
          ================================================== */}

          {/* Keep the input mounted so Replace works too. */}
          <input
            id="cover-upload"
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              onImagePick(event.target.files?.[0]);

              // Allow selecting the same image again.
              event.target.value = "";
            }}
          />

          {imagePreview ? (
            <div className="editor-cover-preview">

              <img
                src={imagePreview}
                alt="Cover preview"
              />

              <button
                type="button"
                className="editor-cover-remove"
                onClick={removeImage}
                disabled={loading}
              >
                ✕ Remove
              </button>

              <button
                type="button"
                className="edit-cover-replace"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
              >
                Replace image
              </button>

            </div>
          ) : (
            <button
              type="button"
              className="editor-cover-drop"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
            >
              <span className="editor-cover-icon">
                🖼️
              </span>

              <span className="editor-cover-label">
                Add a cover image
              </span>

              <span className="editor-cover-hint">
                Optional · click to browse
              </span>
            </button>
          )}

          {/* ==================================================
              POST TITLE
          ================================================== */}

          <div className="editor-title-wrap">

            <input
              className="editor-title-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Give your story a compelling title…"
              maxLength={200}
              required
              disabled={loading}
            />

            <div className="editor-title-count">
              {title.length} / 200
            </div>

          </div>

          {/* ==================================================
              WRITE / PREVIEW TABS
          ================================================== */}

          <div
            className="editor-tabs"
            role="tablist"
            aria-label="Editor view"
          >

            <button
              type="button"
              role="tab"
              aria-selected={tab === "write"}
              className={`editor-tab ${
                tab === "write" ? "active" : ""
              }`}
              onClick={() => setTab("write")}
              disabled={loading}
            >
              <span aria-hidden="true">✎</span>
              Write
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === "preview"}
              className={`editor-tab ${
                tab === "preview" ? "active" : ""
              }`}
              onClick={() => setTab("preview")}
              disabled={loading}
            >
              <span aria-hidden="true">◉</span>
              Preview
            </button>

          </div>

          {/* ==================================================
              CONTENT EDITOR
          ================================================== */}

          {tab === "write" ? (
            <textarea
              className="editor-content-input"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder={
                "Tell your story…\n\nStart with an idea, a question, or a moment worth sharing.\n\n(Optional — you can publish a title-only post.)"
              }
              rows={16}
              // ✅ CHANGED: `required` removed — content is optional.
              disabled={loading}
            />
          ) : (
            <div className="editor-preview">

              {title && (
                <h1 className="editor-preview-title">
                  {title}
                </h1>
              )}

              {content ? (
                <div className="editor-preview-body">
                  {content}
                </div>
              ) : (
                <p className="muted">
                  Nothing to preview yet — start writing!
                </p>
              )}

            </div>
          )}

          {/* ==================================================
              FOOTER
          ================================================== */}

          <div className="editor-footer">

            {/* Word count */}
            <div
              className="editor-stats"
              aria-live="polite"
            >
              <span>{wordCount} words</span>

              <span className="editor-stat-sep">
                •
              </span>

              <span>{readingTime} min read</span>
            </div>

            {/* Controls */}
            <div className="editor-controls">

              {/* Status toggle */}
              <div
                className="editor-status-toggle"
                role="group"
                aria-label="Publish status"
              >

                <button
                  type="button"
                  className={`editor-status-btn ${
                    status === "draft" ? "active" : ""
                  }`}
                  onClick={() => setStatus("draft")}
                  aria-pressed={status === "draft"}
                  disabled={loading}
                >
                  Save Draft
                </button>

                <button
                  type="button"
                  className={`editor-status-btn ${
                    status === "published" ? "active" : ""
                  }`}
                  onClick={() => setStatus("published")}
                  aria-pressed={status === "published"}
                  disabled={loading}
                >
                  Publish
                </button>

              </div>

              {/* Submit */}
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