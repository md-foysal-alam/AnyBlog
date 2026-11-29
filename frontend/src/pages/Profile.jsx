import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BASE_URL } from "../api/auth.js";
import { useAuth } from "../context/AuthContext.jsx";
import Header from "../components/Header.jsx";
import { avatarUrl } from "../utils/format.js";

const SOCIAL_FIELDS = [
  { key: "websiteUrl", label: "Website", icon: "🌐", placeholder: "https://yourwebsite.com" },
  { key: "twitterUrl", label: "Twitter / X", icon: "🐦", placeholder: "https://twitter.com/username" },
  { key: "githubUrl", label: "GitHub", icon: "💻", placeholder: "https://github.com/username" },
  { key: "linkedinUrl", label: "LinkedIn", icon: "💼", placeholder: "https://linkedin.com/in/username" },
];

const BIO_MAX = 280;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const URL_RE = /^https?:\/\/[^\s]+\.[^\s]+$/i;
const isUrlLike = (v) => v === "" || URL_RE.test(v.trim());

export default function Profile() {
  const { account, token, refreshAccount } = useAuth();
  const nav = useNavigate();

  const [form, setForm] = useState({
    displayName: account?.displayName || "",
    bio: account?.bio || "",
    websiteUrl: account?.websiteUrl || "",
    twitterUrl: account?.twitterUrl || "",
    githubUrl: account?.githubUrl || "",
    linkedinUrl: account?.linkedinUrl || "",
  });

  const [avatar, setAvatar] = useState(null); // { file, url } | null
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState({});
  const fileInputRef = useRef(null);

  /* ---------------- avatar preview ---------------- */
  // The blob URL is created in the event handler; this effect only frees the old one.
  useEffect(() => {
    const url = avatar?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [avatar]);

  const previewAvatar = avatar?.url || avatarUrl(account);

  /* ---------------- dirty detection ---------------- */
  const dirty = useMemo(
    () =>
      avatar !== null ||
      form.displayName !== (account?.displayName || "") ||
      form.bio !== (account?.bio || "") ||
      form.websiteUrl !== (account?.websiteUrl || "") ||
      form.twitterUrl !== (account?.twitterUrl || "") ||
      form.githubUrl !== (account?.githubUrl || "") ||
      form.linkedinUrl !== (account?.linkedinUrl || ""),
    [form, avatar, account]
  );

  /* ---------------- url validation ---------------- */
  const urlErrors = useMemo(() => {
    const errors = {};
    for (const f of SOCIAL_FIELDS) {
      if (!isUrlLike(form[f.key])) errors[f.key] = "Must start with http:// or https://";
    }
    return errors;
  }, [form]);
  const hasErrors = Object.keys(urlErrors).length > 0;

  /* ---------------- handlers ---------------- */
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const blur = (key) => () => setTouched((t) => ({ ...t, [key]: true }));

  const onAvatarPick = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please pick an image file.");
    if (file.size > MAX_AVATAR_BYTES) return setError("Avatar must be under 5 MB.");
    setError("");
    setAvatar({ file, url: URL.createObjectURL(file) });
  };

  const clearAvatar = () => {
    setAvatar(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const submit = useCallback(
    async (e) => {
      e?.preventDefault();
      if (loading || hasErrors) return;

      setError("");
      setLoading(true);
      try {
        const fd = new FormData();
        Object.entries(form).forEach(([key, value]) => fd.append(key, value));
        if (avatar) fd.append("avatar", avatar.file);

        const res = await fetch(`${BASE_URL}/profile`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Failed to update profile");

        await refreshAccount();
        setAvatar(null); // so "dirty" is false after saving
        nav("/dashboard");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [loading, hasErrors, form, avatar, token, refreshAccount, nav]
  );

  /* ---------------- ⌘/Ctrl + S ---------------- */
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setTouched((t) => ({ ...t, ...Object.fromEntries(SOCIAL_FIELDS.map((f) => [f.key, true])) }));
        if (!hasErrors) submit();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [hasErrors, submit]);

  /* ---------------- unsaved-changes guard ---------------- */
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const previewSocials = SOCIAL_FIELDS.filter((f) => form[f.key].trim() && isUrlLike(form[f.key]));

  /* ---------------- render ---------------- */
  return (
    <>
      <Header showWrite={false}>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => nav("/dashboard")} disabled={loading}>
          Cancel
        </button>
      </Header>

      <main className="profile-container">
        <form onSubmit={submit} className="profile-card">
          {error && <div className="alert alert-error">{error}</div>}

          <div className="profile-section">
            <h2>Edit your profile</h2>
            <p className="muted">Update how you appear across anyBlog.</p>
          </div>

          {/* ---------- avatar ---------- */}
          <div className="profile-avatar-row">
            <label className="profile-avatar-btn" htmlFor="avatar-upload" title="Change profile picture">
              <img src={previewAvatar} alt="Avatar preview" className="profile-avatar-img" />
              <span className="profile-avatar-overlay">Change</span>
            </label>
            <input
              id="avatar-upload"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => onAvatarPick(e.target.files?.[0])}
            />

            <div className="profile-avatar-meta">
              <div className="profile-avatar-label">Profile picture</div>
              <p className="muted">JPG, PNG or GIF · max 5 MB</p>
              {avatar && (
                <button type="button" className="profile-avatar-remove" onClick={clearAvatar}>
                  Remove new photo
                </button>
              )}
            </div>
          </div>

          {/* ---------- display name ---------- */}
          <div className="profile-field">
            <label htmlFor="displayName">Display name</label>
            <input id="displayName" value={form.displayName} onChange={set("displayName")} placeholder="Your name" maxLength={64} />
          </div>

          {/* ---------- bio ---------- */}
          <div className="profile-field">
            <label htmlFor="bio">Bio</label>
            <textarea
              id="bio"
              value={form.bio}
              onChange={set("bio")}
              placeholder="Tell readers a little about yourself…"
              rows={3}
              maxLength={BIO_MAX}
            />
            <div className={`profile-char ${form.bio.length > BIO_MAX * 0.9 ? "warn" : ""}`}>
              {form.bio.length} / {BIO_MAX}
            </div>
          </div>

          {/* ---------- socials ---------- */}
          <div className="profile-section-head">
            <h3>Social links</h3>
            <p className="muted">Optional — shown on your dashboard.</p>
          </div>

          <div className="profile-social-grid">
            {SOCIAL_FIELDS.map((f) => {
              const showErr = touched[f.key] && urlErrors[f.key];
              return (
                <div key={f.key} className={`profile-field ${showErr ? "has-error" : ""}`}>
                  <label htmlFor={f.key}>
                    <span className="profile-field-icon">{f.icon}</span>
                    {f.label}
                  </label>
                  <input
                    id={f.key}
                    value={form[f.key]}
                    onChange={set(f.key)}
                    onBlur={blur(f.key)}
                    placeholder={f.placeholder}
                    inputMode="url"
                  />
                  {showErr && <span className="profile-field-error">{urlErrors[f.key]}</span>}
                </div>
              );
            })}
          </div>

          {/* ---------- actions ---------- */}
          <div className="profile-actions">
            <button type="submit" className="btn btn-primary profile-save" disabled={loading || hasErrors || !dirty}>
              {loading ? "Saving…" : "Save changes"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => nav("/dashboard")} disabled={loading}>
              Cancel
            </button>
            {dirty && <span className="profile-dirty-hint">Unsaved changes</span>}
          </div>
        </form>

        {/* ---------- live preview ---------- */}
        <aside className="profile-preview">
          <div className="profile-preview-label">Live preview</div>
          <div className="profile-preview-card">
            <img src={previewAvatar} alt="" className="profile-preview-avatar" />
            <div className="profile-preview-name">{form.displayName || account?.username}</div>
            <div className="profile-preview-handle">@{account?.username}</div>

            {form.bio && <p className="profile-preview-bio">“{form.bio}”</p>}

            {previewSocials.length > 0 && (
              <div className="profile-preview-socials">
                {previewSocials.map((f) => (
                  <span key={f.key} className="profile-preview-social" title={f.label}>
                    {f.icon}
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
    </>
  );
}