import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { postApi } from "../api/posts.js";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";

/* =====================================================================
 * Edit modal — fetches fresh post data, allows title/content/status/image edits
 * ===================================================================== */
function EditPostModal({ postId, token, onClose, onSaved }) {
  const [loading,  setLoading]  = useState(true);
  const [loadErr,  setLoadErr]  = useState("");
  const [title,    setTitle]    = useState("");
  const [content,  setContent]  = useState("");
  const [status,   setStatus]   = useState("draft");
  const [originalImage, setOriginalImage] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview,  setPreview]  = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState("");

  const fileRef = useRef(null);

  /* load fresh data */
  useEffect(() => {
    let cancelled = false;
    postApi.getPost(postId, token)
      .then((res) => {
        if (cancelled) return;
        const p = res.data;
        setTitle(p.title ?? "");
        setContent(p.content ?? "");
        setStatus(p.status ?? "draft");
        const url = p.media?.[0]?.url ?? null;
        setOriginalImage(url);
        setPreview(url);
      })
      .catch((err) => { if (!cancelled) setLoadErr(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [postId, token]);

  /* revoke object URLs on unmount */
  useEffect(() => {
    return () => {
      if (preview && preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  /* ESC to close */
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const onFile = (f) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { setError("Please pick an image file."); return; }
    if (f.size > 5 * 1024 * 1024)     { setError("Image must be under 5 MB.");    return; }
    setError("");
    setImageFile(f);
    setPreview(URL.createObjectURL(f));
    setRemoveImage(false);
  };

  const onRemoveImage = () => {
    setImageFile(null);
    setPreview(null);
    setRemoveImage(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }
    setSaving(true);
    setError("");

    try {
      const payload = {
        title:   title.trim(),
        content: content.trim(),
        status,
      };

      if (imageFile) {
        const fd = new FormData();
        fd.append("image", imageFile);
        const up = await fetch(`${BASE_URL}/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const upData = await up.json().catch(() => ({}));
        if (!up.ok) throw new Error(upData.message || "Image upload failed");
        payload.imageUrl = upData.data.url;
      } else if (removeImage && originalImage) {
        payload.removeImage = true;
      }

      await postApi.updatePost(postId, payload, token);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------- loading / error states ---------- */
  if (loading) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head"><h3>Loading…</h3></div>
        </div>
      </div>
    );
  }

  if (loadErr) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <h3>Cannot edit</h3>
            <button className="modal-close" onClick={onClose}>✕</button>
          </div>
          <div className="modal-body">
            <div className="alert alert-error">{loadErr}</div>
          </div>
          <div className="modal-foot">
            <button className="btn btn-ghost" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Edit post</h3>
          <button className="modal-close" onClick={onClose} disabled={saving}>✕</button>
        </div>

        <form onSubmit={submit} className="modal-body" id="edit-post-form">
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
              required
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
            {preview ? (
              <div className="edit-cover-preview">
                <img src={preview} alt="cover" />
                <button
                  type="button"
                  className="edit-cover-remove"
                  onClick={onRemoveImage}
                  disabled={saving}
                >
                  ✕ Remove
                </button>
              </div>
            ) : (
              <label className="edit-cover-drop" htmlFor="edit-cover-upload">
                <input
                  id="edit-cover-upload"
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
                <span>🖼️ Choose an image</span>
              </label>
            )}
            {preview && (
              <label className="edit-cover-replace">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
                Replace image
              </label>
            )}
          </div>
        </form>

        <div className="modal-foot">
          <button className="btn btn-ghost" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" form="edit-post-form" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * Delete confirmation
 * ===================================================================== */
function ConfirmDeleteModal({ post, onClose, onConfirm, busy, error }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, busy]);

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Delete post?</h3>
          <button className="modal-close" onClick={onClose} disabled={busy}>✕</button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            "<strong>{post.title}</strong>" will be permanently deleted, along with
            its comments and reactions. This cannot be undone.
          </p>
        </div>
        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete post"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * Dashboard page
 * ===================================================================== */
export default function Dashboard() {
  // 👈 Added `loading` here
  const { account, stats, myPosts, token, signOut, refreshAccount, loading } = useAuth();
  const nav = useNavigate();

  const [filter,  setFilter]  = useState("all");      // all | published | draft
  const [editing, setEditing] = useState(null);       // post id or null
  const [deleting, setDeleting] = useState(null);     // post object or null
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // 👈 Show loading while AuthContext is fetching
  if (loading) {
    return <div className="center">Loading your profile...</div>;
  }

  // 👈 Show error if not logged in, instead of a blank screen
  if (!account) {
    return (
      <div className="center">
        <h2>Session expired</h2>
        <p className="muted">Please sign in again to access your dashboard.</p>
        <Link to="/signin" className="btn btn-primary" style={{ marginTop: 16 }}>
          Go to Sign In
        </Link>
      </div>
    );
  }

  const logout = async () => {
    await signOut();
    nav("/signin");
  };

  const avatarUrl =
    account.avatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(account.username)}&background=af6a51&color=fff`;

  const socials = [
    { key: "websiteUrl",  label: "Website",     icon: "🌐", url: account.websiteUrl  },
    { key: "twitterUrl",  label: "Twitter / X", icon: "🐦", url: account.twitterUrl  },
    { key: "githubUrl",   label: "GitHub",      icon: "💻", url: account.githubUrl   },
    { key: "linkedinUrl", label: "LinkedIn",    icon: "💼", url: account.linkedinUrl },
  ].filter((s) => Boolean(s.url));

  const filtered = myPosts.filter((p) =>
    filter === "all" ? true : p.status === filter
  );

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await postApi.deletePost(deleting.id, token);
      await refreshAccount();
      setDeleting(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">anyBlog</Link>
        <div className="topbar-right">
          <span className="muted">{account.displayName || account.username}</span>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Sign out</button>
        </div>
      </header>

      <main className="container dash-container">
        {/* ---------- profile header ---------- */}
        <section className="dash-profile">
          <img src={avatarUrl} alt={account.username} className="dash-avatar" />

          <div className="dash-profile-body">
            <h1 className="dash-name">
              {account.displayName || account.username}
              <span className={`dash-badge ${account.emailVerified ? "ok" : "warn"}`}>
                {account.emailVerified ? "verified" : "unverified"}
              </span>
            </h1>

            <div className="dash-sub">
              <span className="dash-handle">@{account.username}</span>
              <span className="dash-sub-sep">•</span>
              <span>{account.email}</span>
            </div>

            {account.bio && <p className="dash-bio">"{account.bio}"</p>}

            {socials.length > 0 && (
              <div className="dash-socials">
                {socials.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dash-social"
                  >
                    <span>{s.icon}</span> {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="dash-actions">
            <Link to="/write" className="btn btn-primary">✍️ Write a Post</Link>
            <Link to="/profile" className="btn btn-ghost">Edit Profile</Link>
          </div>
        </section>

        {/* ---------- stats ---------- */}
        <section className="dash-stats">
          <button
            type="button"
            className={`dash-stat ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            <span className="dash-stat-num">{stats.totalPosts}</span>
            <span className="dash-stat-label">Total posts</span>
          </button>
          <button
            type="button"
            className={`dash-stat ${filter === "published" ? "active" : ""}`}
            onClick={() => setFilter("published")}
          >
            <span className="dash-stat-num">{stats.publishedPosts}</span>
            <span className="dash-stat-label">Published</span>
          </button>
          <button
            type="button"
            className={`dash-stat ${filter === "draft" ? "active" : ""}`}
            onClick={() => setFilter("draft")}
          >
            <span className="dash-stat-num">{stats.draftPosts}</span>
            <span className="dash-stat-label">Drafts</span>
          </button>
        </section>

        {/* ---------- posts list ---------- */}
        <section className="dash-posts">
          <div className="dash-posts-head">
            <h3>Your Posts</h3>
            {filter !== "all" && (
              <button
                type="button"
                className="dash-clear-filter"
                onClick={() => setFilter("all")}
              >
                Clear filter ✕
              </button>
            )}
          </div>

          {myPosts.length === 0 ? (
            <div className="dash-empty">
              <p className="muted">You haven't written anything yet.</p>
              <Link to="/write" className="btn btn-primary">Write your first post</Link>
            </div>
          ) : filtered.length === 0 ? (
            <p className="muted">No {filter} posts.</p>
          ) : (
            <div className="stack">
              {filtered.map((post) => (
                <div key={post.id} className="dash-post-row">
                  <div className="dash-post-main">
                    <Link to={`/post/${post.id}`} className="dash-post-title">
                      {post.title}
                    </Link>
                    <div className="dash-post-meta">
                      <span className={`dash-status ${post.status}`}>
                        {post.status === "published" ? "Published" : "Draft"}
                      </span>
                      {post.createdAt && (
                        <>
                          <span className="dash-meta-sep">•</span>
                          <span>
                            {new Date(post.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="dash-post-actions">
                    <Link to={`/post/${post.id}`} className="btn btn-ghost btn-sm">
                      View
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditing(post.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => { setDeleteError(""); setDeleting(post); }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ---------- modals ---------- */}
      {editing && (
        <EditPostModal
          postId={editing}
          token={token}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refreshAccount();
          }}
        />
      )}

      {deleting && (
        <ConfirmDeleteModal
          post={deleting}
          onClose={() => { if (!deleteBusy) setDeleting(null); }}
          onConfirm={confirmDelete}
          busy={deleteBusy}
          error={deleteError}
        />
      )}
    </>
  );
}