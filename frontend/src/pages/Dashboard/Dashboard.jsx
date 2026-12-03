import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { SquarePen, Globe, UserPlus, UserCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { postApi } from "../../api/posts.js";
import { userApi } from "../../api/users.js";
import { getPostUrl } from "../../api/postUrl.js";
import Header from "../../Components/Header.jsx";
import "./Dashboard.css";

/* =====================================================================
 * Constants
 * ===================================================================== */
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";
const MAX_IMAGE_MB = 5;
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

/* =====================================================================
 * Brand icons (inline SVG: newer lucide-react versions removed these)
 * ===================================================================== */
const svgProps = (size, strokeWidth) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth,
  strokeLinecap: "round",
  strokeLinejoin: "round",
});

function TwitterIcon({ size = 14, strokeWidth = 2, ...rest }) {
  return (
    <svg {...svgProps(size, strokeWidth)} {...rest}>
      <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" />
    </svg>
  );
}

function GithubIcon({ size = 14, strokeWidth = 2, ...rest }) {
  return (
    <svg {...svgProps(size, strokeWidth)} {...rest}>
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
    </svg>
  );
}

function LinkedinIcon({ size = 14, strokeWidth = 2, ...rest }) {
  return (
    <svg {...svgProps(size, strokeWidth)} {...rest}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  { key: "websiteUrl", label: "Website", Icon: Globe },
  { key: "twitterUrl", label: "Twitter / X", Icon: TwitterIcon },
  { key: "githubUrl", label: "GitHub", Icon: GithubIcon },
  { key: "linkedinUrl", label: "LinkedIn", Icon: LinkedinIcon },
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
    user?.avatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.displayName || user?.username || "user"
    )}&background=af6a51&color=fff`
  );
}

/* =====================================================================
 * ModalShell
 * ===================================================================== */
function ModalShell({ onClose, size = "modal-sm", children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${size}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/* =====================================================================
 * EditPostModal
 * ===================================================================== */
function EditPostModal({ postId, token, onClose, onSaved }) {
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

    // if (!title.trim() || !content.trim()) {
    //   setError("Title and content are required.");
    //   return;
    // }

    if(!title.trim()) {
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

/* =====================================================================
 * ConfirmDeleteModal
 * ===================================================================== */
function ConfirmDeleteModal({ post, onClose, onConfirm, busy, error }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Delete post?</h3>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={busy}
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            "<strong>{post.title}</strong>" will be permanently deleted. This
            cannot be undone.
          </p>
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Deleting…" : "Delete post"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * PostRow
 * Public post links use /:username/:slug (no database UUID).
 * Edit/delete still use post.id internally.
 * ===================================================================== */
function PostRow({ post, username, isOwner, onEdit, onDelete }) {
  const postUrl = getPostUrl(post, username);

  return (
    <div className="dash-post-row">
      <div className="dash-post-main">
        <Link to={postUrl} className="dash-post-title">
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
        <Link to={postUrl} className="btn btn-ghost btn-sm">
          View
        </Link>
        {isOwner && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onEdit(post.id)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => onDelete(post)}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * SocialLink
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
 * Dashboard page (public profile: /user/:username)
 * ===================================================================== */
export default function Dashboard() {
  const { username: paramUsername } = useParams();
  const { account, token, signOut, loading: authLoading } = useAuth();
  const nav = useNavigate();

  const effectiveUsername = paramUsername || account?.username;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");

  const fetchProfile = useCallback(async () => {
    if (!effectiveUsername) {
      setLoading(false);
      setError("No username provided.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Token is optional: guests get public posts; owners can get drafts too.
      const res = await userApi.getProfile(effectiveUsername, token);
      setProfile(res?.data ?? res);
    } catch (err) {
      setProfile(null);
      setError(err?.message || "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [effectiveUsername, token]);

  useEffect(() => {
    if (authLoading) return;
    setFilter("all");
    fetchProfile();
  }, [authLoading, fetchProfile]);

  const handleSignOut = async () => {
    await signOut();
    nav("/signin");
  };

  const handleToggleFollow = async () => {
    if (!profile) return;

    const target = profile.account.username;

    if (!account) {
      nav("/signin", { state: { from: `/user/${target}` } });
      return;
    }

    if (followBusy) return;

    const previous = profile;
    const wasFollowing = Boolean(profile.relationship?.isFollowing);

    setFollowBusy(true);
    setFollowError("");
    setProfile((p) => ({
      ...p,
      relationship: {
        ...p.relationship,
        isFollowing: !wasFollowing,
      },
      stats: {
        ...p.stats,
        followersCount: Math.max(
          0,
          (p.stats?.followersCount ?? 0) + (wasFollowing ? -1 : 1)
        ),
      },
    }));

    try {
      const res = wasFollowing
        ? await userApi.unfollow(target, token)
        : await userApi.follow(target, token);
      const d = res?.data ?? res;

      setProfile((p) => ({
        ...p,
        relationship: {
          isFollowing: Boolean(d.isFollowing),
          followsYou: Boolean(d.followsYou),
        },
        stats: {
          ...p.stats,
          followersCount: Number(d.followersCount ?? 0),
        },
      }));
    } catch (err) {
      setProfile(previous);
      setFollowError(
        err?.message || "Could not update follow. Please try again."
      );
    } finally {
      setFollowBusy(false);
    }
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
      setDeleteError(err.message || "Could not delete post.");
    } finally {
      setDeleteBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <Header showSearch={false} />
        <main className="container dash-container">
          <p className="muted">Loading profile…</p>
        </main>
      </>
    );
  }

  if (error || !profile) {
    return (
      <>
        <Header showSearch={false} />
        <main className="container dash-container">
          <div className="alert alert-error">
            {error || "Profile not found."}
          </div>
          <Link to="/" className="btn btn-ghost">
            Back to feed
          </Link>
        </main>
      </>
    );
  }

  const user = profile.account;
  const stats = profile.stats ?? {};
  const isOwner = Boolean(profile.isOwner) && Boolean(account);
  const allPosts = profile.posts ?? [];

  const isFollowing = Boolean(profile.relationship?.isFollowing);
  const followsYou = Boolean(profile.relationship?.followsYou);
  const followLabel = isFollowing
    ? "Following"
    : followsYou
      ? "Follow back"
      : "Follow";

  const visiblePosts = isOwner
    ? allPosts
    : allPosts.filter((p) => p.status === "published");
  const filteredPosts =
    filter === "all"
      ? visiblePosts
      : visiblePosts.filter((p) => p.status === filter);

  const avatarUrl = getAvatarUrl(user);
  const socials = SOCIAL_LINKS.map((s) => ({
    ...s,
    url: user[s.key],
  })).filter((s) => Boolean(s.url));

  return (
    <>
      <Header showSearch={false}>
        {isOwner ? (
          <>
            <span className="muted">
              {account.displayName || account.username}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link to="/" className="btn btn-ghost btn-sm">
              Back to feed
            </Link>
            {!account && (
              <Link
                to="/signin"
                state={{ from: `/user/${user.username}` }}
                className="btn btn-primary btn-sm"
              >
                Sign in
              </Link>
            )}
          </>
        )}
      </Header>

      <main className="container dash-container">
        <section className="dash-profile">
          <img
            src={avatarUrl}
            alt={user.username}
            className="dash-avatar"
          />

          <div className="dash-profile-body">
            <h1 className="dash-name">
              {user.displayName || user.username}
              {isOwner && (
                <span
                  className={`dash-badge ${account.emailVerified ? "ok" : "warn"}`}
                >
                  {account.emailVerified ? "verified" : "unverified"}
                </span>
              )}
            </h1>

            <div className="dash-sub">
              <span className="dash-handle">@{user.username}</span>
              {!isOwner && account && followsYou && (
                <span className="dash-follows-you">Follows you</span>
              )}
              {isOwner && (
                <>
                  <span className="dash-sub-sep">•</span>
                  <span>{account.email}</span>
                </>
              )}
            </div>

            <div className="dash-follow-counts">
              <span className="dash-count">
                <strong>{stats.followersCount ?? 0}</strong>{" "}
                {(stats.followersCount ?? 0) === 1
                  ? "follower"
                  : "followers"}
              </span>
              <span className="dash-count">
                <strong>{stats.followingCount ?? 0}</strong> following
              </span>
            </div>

            {user.bio && <p className="dash-bio">"{user.bio}"</p>}

            {socials.length > 0 && (
              <div className="dash-socials">
                {socials.map((s) => (
                  <SocialLink
                    key={s.key}
                    href={s.url}
                    label={s.label}
                    Icon={s.Icon}
                  />
                ))}
              </div>
            )}
          </div>

          {isOwner ? (
            <div className="dash-actions">
              <Link to="/write" className="btn btn-primary">
                <SquarePen size={16} /> Write a Post
              </Link>
              <Link to="/profile" className="btn btn-ghost">
                Edit Profile
              </Link>
            </div>
          ) : (
            <div className="dash-actions">
              <button
                type="button"
                className={`btn ${
                  isFollowing ? "btn-ghost dash-following" : "btn-primary"
                }`}
                onClick={handleToggleFollow}
                disabled={followBusy}
                aria-pressed={isFollowing}
                title={isFollowing ? "Click to unfollow" : undefined}
              >
                {isFollowing ? (
                  <UserCheck size={16} />
                ) : (
                  <UserPlus size={16} />
                )}{" "}
                {followLabel}
              </button>
              {followError && (
                <span className="dash-follow-error">{followError}</span>
              )}
            </div>
          )}
        </section>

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
                className={`dash-stat ${
                  filter === "published" ? "active" : ""
                }`}
                onClick={() => setFilter("published")}
              >
                <span className="dash-stat-num">
                  {stats.publishedPosts ?? 0}
                </span>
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
              <span className="dash-stat-num">
                {stats.publishedPosts ?? 0}
              </span>
              <span className="dash-stat-label">Published</span>
            </div>
          )}
        </section>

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
                  <Link to="/write" className="btn btn-primary">
                    Write your first post
                  </Link>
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
                  username={user.username}
                  isOwner={isOwner}
                  onEdit={setEditing}
                  onDelete={(p) => {
                    setDeleteError("");
                    setDeleting(p);
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </main>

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
          onClose={() => {
            if (!deleteBusy) setDeleting(null);
          }}
          onConfirm={handleConfirmDelete}
          busy={deleteBusy}
          error={deleteError}
        />
      )}
    </>
  );
}
