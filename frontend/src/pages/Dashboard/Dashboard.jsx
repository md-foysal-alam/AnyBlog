import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  SquarePen,
  Globe,
  Twitter,
  Github,
  Linkedin,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { postApi } from "../../api/posts.js";
import { userApi } from "../../api/users.js";
import Header from "../../Components/Header.jsx";
import "./Dashboard.css";

/* =====================================================================
 * Constants
 * ===================================================================== */
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";
const MAX_IMAGE_MB = 5;
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

const SOCIAL_LINKS = [
  { key: "websiteUrl",  label: "Website",     Icon: Globe    },
  { key: "twitterUrl",  label: "Twitter / X", Icon: Twitter  },
  { key: "githubUrl",   label: "GitHub",      Icon: Github   },
  { key: "linkedinUrl", label: "LinkedIn",    Icon: Linkedin },
];

/* =====================================================================
 * Helpers
 * ===================================================================== */
function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getAvatarUrl(user) {
  return (
    user.avatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(user.username)}&background=af6a51&color=fff`
  );
}

/* =====================================================================
 * ModalShell — shared chrome for loading / error / form states
 * ===================================================================== */
function ModalShell({ onClose, size = "modal-sm", children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className={`modal ${size}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/* =====================================================================
 * EditPostModal
 * ===================================================================== */
function EditPostModal({ postId, token, onClose, onSaved }) {
  const [loading, setLoading]             = useState(true);
  const [loadErr, setLoadErr]             = useState("");
  const [title, setTitle]                 = useState("");
  const [content, setContent]             = useState("");
  const [status, setStatus]               = useState("draft");
  const [originalImage, setOriginalImage] = useState(null);
  const [imageFile, setImageFile]         = useState(null);
  const [preview, setPreview]             = useState(null);
  const [removeImage, setRemoveImage]     = useState(false);
  const [saving, setSaving]               = useState(false);
  const [error, setError]                 = useState("");

  const fileRef = useRef(null);

  // Load post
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
    return () => { cancelled = true; };
  }, [postId, token]);

  // Revoke stale blob preview URLs
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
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
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }
    setSaving(true);
    setError("");

    try {
      const payload = { title: title.trim(), content: content.trim(), status };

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
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------- loading ---------- */
  if (loading) {
    return (
      <ModalShell onClose={onClose}>
        <div className="modal-head">
          <h3>Loading…</h3>
        </div>
      </ModalShell>
    );
  }

  /* ---------- load error ---------- */
  if (loadErr) {
    return (
      <ModalShell onClose={onClose}>
        <div className="modal-head">
          <h3>Cannot edit</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="alert alert-error">{loadErr}</div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
      </ModalShell>
    );
  }

  /* ---------- form ---------- */
  return (
    <ModalShell onClose={onClose} size="">
      <div className="modal-head">
        <h3>Edit post</h3>
        <button type="button" className="modal-close" onClick={onClose} disabled={saving}>✕</button>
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
                onClick={handleRemoveImage}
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
                onChange={(e) => handleFile(e.target.files?.[0])}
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
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              Replace image
            </label>
          )}
        </div>
      </form>

      <div className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="submit" form="edit-post-form" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </ModalShell>
  );
}

/* =====================================================================
 * ConfirmDeleteModal
 * ===================================================================== */
function ConfirmDeleteModal({ post, onClose, onConfirm, busy, error }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Delete post?</h3>
          <button type="button" className="modal-close" onClick={onClose} disabled={busy}>✕</button>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            "<strong>{post.title}</strong>" will be permanently deleted. This cannot be undone.
          </p>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete post"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * PostRow
 * ===================================================================== */
function PostRow({ post, isOwner, onEdit, onDelete }) {
  return (
    <div className="dash-post-row">
      <div className="dash-post-main">
        <Link to={`/post/${post.id}`} className="dash-post-title">
          {post.title || "Untitled story"}
        </Link>
        <div className="dash-post-meta">
          <span className={`dash-status ${post.status}`}>
            {post.status === "published" ? "Published" : "Draft"}
          </span>
          {post.createdAt && (
            <>
              <span className="dash-meta-sep">•</span>
              <span>{formatDate(post.createdAt)}</span>
            </>
          )}
        </div>
      </div>

      <div className="dash-post-actions">
        <Link to={`/post/${post.id}`} className="btn btn-ghost btn-sm">View</Link>
        {isOwner && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(post.id)}>
              Edit
            </button>
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => onDelete(post)}>
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * SocialLink — real lucide icon + label
 * ===================================================================== */
function SocialLink({ href, label, Icon }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="dash-social"
    >
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}

/* =====================================================================
 * Dashboard page
 * ===================================================================== */
export default function Dashboard() {
  const { username: paramUsername } = useParams();
  const { account, token, signOut } = useAuth();
  const nav = useNavigate();

  // /dashboard       → signed-in user's handle  (protected route, account guaranteed)
  // /dashboard/jane  → URL param                (public route)
  // /u/jane          → URL param                (public alias)
  const effectiveUsername = paramUsername || account?.username;

  const [profile, setProfile]         = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState("");
  const [filter, setFilter]           = useState("all");
  const [editing, setEditing]         = useState(null);
  const [deleting, setDeleting]       = useState(null);
  const [deleteBusy, setDeleteBusy]   = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const fetchProfile = useCallback(async () => {
    if (!effectiveUsername) {
      setLoading(false);
      setError("No username provided.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await userApi.getProfile(effectiveUsername, token);
      setProfile(res?.data ?? res);
    } catch (err) {
      setError(err?.message || "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [effectiveUsername, token]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const handleSignOut = async () => {
    await signOut();
    nav("/signin");
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await postApi.deletePost(deleting.id, token);
      await fetchProfile();
      setDeleting(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  /* ---------- loading ---------- */
  if (loading) {
    return (
      <>
        <Header showSearch={false} />
        <main className="container dash-container">
          <p className="muted">Loading profile…</p>
        </main>
      </>
    );
  }

  /* ---------- error ---------- */
  if (error || !profile) {
    return (
      <>
        <Header showSearch={false} />
        <main className="container dash-container">
          <div className="alert alert-error">{error || "Profile not found."}</div>
          <Link to="/" className="btn btn-ghost">Back to feed</Link>
        </main>
      </>
    );
  }

  /* ---------- derived data ---------- */
  const user     = profile.account;
  const stats    = profile.stats ?? {};
  const isOwner  = Boolean(profile.isOwner);
  const allPosts = profile.posts ?? [];

  const visiblePosts  = isOwner ? allPosts : allPosts.filter((p) => p.status === "published");
  const filteredPosts = filter === "all" ? visiblePosts : visiblePosts.filter((p) => p.status === filter);
  const avatarUrl     = getAvatarUrl(user);
  const socials       = SOCIAL_LINKS
    .map((s) => ({ ...s, url: user[s.key] }))
    .filter((s) => Boolean(s.url));

  /* ---------- render ---------- */
  return (
    <>
      <Header showSearch={false}>
        {isOwner ? (
          <>
            <span className="muted">{account.displayName || account.username}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSignOut}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link to="/" className="btn btn-ghost btn-sm">Back to feed</Link>
            <Link
              to="/signin"
              state={{ from: `/dashboard/${user.username}` }}
              className="btn btn-primary btn-sm"
            >
              Sign in
            </Link>
          </>
        )}
      </Header>

      <main className="container dash-container">
        {/* ---------- profile header ---------- */}
        <section className="dash-profile">
          <img src={avatarUrl} alt={user.username} className="dash-avatar" />

          <div className="dash-profile-body">
            <h1 className="dash-name">
              {user.displayName || user.username}
              {isOwner && (
                <span className={`dash-badge ${account.emailVerified ? "ok" : "warn"}`}>
                  {account.emailVerified ? "verified" : "unverified"}
                </span>
              )}
            </h1>

            <div className="dash-sub">
              <span className="dash-handle">@{user.username}</span>
              {isOwner && (
                <>
                  <span className="dash-sub-sep">•</span>
                  <span>{account.email}</span>
                </>
              )}
            </div>

            {user.bio && <p className="dash-bio">"{user.bio}"</p>}

            {socials.length > 0 && (
              <div className="dash-socials">
                {socials.map((s) => (
                  <SocialLink key={s.key} href={s.url} label={s.label} Icon={s.Icon} />
                ))}
              </div>
            )}
          </div>

          {isOwner && (
            <div className="dash-actions">
              <Link to="/write" className="btn btn-primary">
                <SquarePen size={16} /> Write a Post
              </Link>
              <Link to="/profile" className="btn btn-ghost">Edit Profile</Link>
            </div>
          )}
        </section>

        {/* ---------- stats / filters ---------- */}
        <section className="dash-stats">
          {isOwner ? (
            <>
              <button
                type="button"
                className={`dash-stat ${filter === "all" ? "active" : ""}`}
                onClick={() => setFilter("all")}
              >
                <span className="dash-stat-num">{stats.totalPosts ?? 0}</span>
                <span className="dash-stat-label">Total posts</span>
              </button>
              <button
                type="button"
                className={`dash-stat ${filter === "published" ? "active" : ""}`}
                onClick={() => setFilter("published")}
              >
                <span className="dash-stat-num">{stats.publishedPosts ?? 0}</span>
                <span className="dash-stat-label">Published</span>
              </button>
              <button
                type="button"
                className={`dash-stat ${filter === "draft" ? "active" : ""}`}
                onClick={() => setFilter("draft")}
              >
                <span className="dash-stat-num">{stats.draftPosts ?? 0}</span>
                <span className="dash-stat-label">Drafts</span>
              </button>
            </>
          ) : (
            <div className="dash-stat active">
              <span className="dash-stat-num">{stats.publishedPosts ?? 0}</span>
              <span className="dash-stat-label">Published</span>
            </div>
          )}
        </section>

        {/* ---------- posts list ---------- */}
        <section className="dash-posts">
          <div className="dash-posts-head">
            <h3>{isOwner ? "Your Posts" : "Published Posts"}</h3>
            {isOwner && filter !== "all" && (
              <button
                type="button"
                className="dash-clear-filter"
                onClick={() => setFilter("all")}
              >
                Clear filter ✕
              </button>
            )}
          </div>

          {filteredPosts.length === 0 ? (
            isOwner ? (
              <div className="dash-empty">
                <p className="muted">
                  {filter === "all"
                    ? "You haven't written anything yet."
                    : `No ${filter} posts.`}
                </p>
                {filter === "all" && (
                  <Link to="/write" className="btn btn-primary">Write your first post</Link>
                )}
              </div>
            ) : (
              <p className="muted">No published posts yet.</p>
            )
          ) : (
            <div className="stack">
              {filteredPosts.map((post) => (
                <PostRow
                  key={post.id}
                  post={post}
                  isOwner={isOwner}
                  onEdit={setEditing}
                  onDelete={(p) => { setDeleteError(""); setDeleting(p); }}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ---------- modals ---------- */}
      {editing && isOwner && (
        <EditPostModal
          postId={editing}
          token={token}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await fetchProfile();
          }}
        />
      )}

      {deleting && isOwner && (
        <ConfirmDeleteModal
          post={deleting}
          onClose={() => { if (!deleteBusy) setDeleting(null); }}
          onConfirm={handleConfirmDelete}
          busy={deleteBusy}
          error={deleteError}
        />
      )}
    </>
  );
}