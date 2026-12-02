import { getPostUrl } from "../../api/postUrl.js";
import { KEYS } from "./constants.js";

/* ---------- text / time ---------- */

export const readingTime = (content = "") => {
  const words = String(content ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return Math.max(1, Math.ceil(words / 200));
};

export const excerpt = (content = "", max = 220) => {
  const clean = String(content ?? "").replace(/\s+/g, " ").trim();

  return clean.length <= max ? clean : `${clean.slice(0, max).trimEnd()}…`;
};

export const getTimestamp = (value) => {
  const timestamp = new Date(value || 0).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
};

export const formatDate = (iso) => {
  const ts = getTimestamp(iso);

  if (!ts) return "";

  const min = Math.floor((Date.now() - ts) / 60_000);

  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;

  const hr = Math.floor(min / 60);

  if (hr < 24) return `${hr}h ago`;

  const day = Math.floor(hr / 24);

  if (day < 7) return `${day}d ago`;

  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const escapeRegExp = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- post / author data ---------- */

export const getAvatarUrl = (author) => {
  if (author?.avatarUrl) return author.avatarUrl;

  const name = author?.displayName || author?.username || "user";

  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=af6a51&color=fff`;
};

export const extractPosts = (response) => {
  const payload = response?.data ?? response;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.posts)) return payload.posts;

  return [];
};

export const getTags = (post) =>
  (Array.isArray(post?.tags) ? post.tags : [])
    .map((tag) => (typeof tag === "string" ? tag : tag?.name || tag?.slug))
    .filter(Boolean);

export const authorName = (post) =>
  post?.author?.displayName || post?.author?.username || "Anonymous";

// Author identifier used for muting.
export const authorKey = (post) =>
  String(post?.author?.username || post?.author?.displayName || "");

/* ---------- SEO-friendly post URLs: /username/post-slug ---------- */

export const getPublicPostUrl = (post) => {
  if (!post?.slug) {
    console.error("Post is missing its slug:", post);
    return null;
  }

  if (!post?.author?.username) {
    console.error("Post is missing its author's username:", post);
    return null;
  }

  return getPostUrl(post);
};

export const getAbsolutePostUrl = (post) => {
  const path = getPublicPostUrl(post);

  if (!path) {
    throw new Error("Cannot generate a public URL for this post.");
  }

  return new URL(path, window.location.origin).toString();
};

/* ---------- localStorage ---------- */

export const readList = (key) => {
  if (typeof window === "undefined") return [];

  try {
    const value = JSON.parse(window.localStorage.getItem(key) || "[]");

    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
};


/* ---------- public author profile URL ---------- */

export const getPublicProfileUrl = (author) => {
  const username = String(author?.username ?? "")
    .trim()
    .toLowerCase();

  if (!username) return null;

  return `/user/${encodeURIComponent(username)}`;
};


export const writeJson = (key, value) => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore unavailable storage.
  }
};

export const readPrefs = () => {
  if (typeof window === "undefined") return {};

  try {
    return JSON.parse(window.localStorage.getItem(KEYS.prefs) || "{}") || {};
  } catch {
    return {};
  }
};

/* ---------- scoring ---------- */

// Votes may be negative, so the total is intentionally not clamped.
export const getEngagement = (post) => {
  const votes = Number(post?.voteCount ?? 0);
  const likes = Math.max(0, Number(post?.likeCount ?? 0));
  const comments = Math.max(0, Number(post?.commentCount ?? 0));

  return votes * 2 + likes + comments * 1.5;
};

// Hot: fresh + early momentum (gravity 1.3).
export const getHotScore = (post, now) => {
  const score = getEngagement(post);
  const ageHours = Math.max(
    0,
    (now - getTimestamp(post.createdAt)) / 3_600_000
  );

  return (score + 1) / Math.pow(ageHours + 2, 1.3);
};

// Rising: engagement velocity with a hard 96-hour cutoff.
export const getRisingScore = (post, now) => {
  const score = getEngagement(post);
  const ageHours = Math.max(
    1,
    (now - getTimestamp(post.createdAt)) / 3_600_000
  );

  const MAX_AGE_HOURS = 96;
  if (ageHours > MAX_AGE_HOURS) return 0;

  const velocity = score / ageHours;
  const recency = Math.sqrt(Math.max(0, 1 - ageHours / MAX_AGE_HOURS));

  return velocity * recency;
};

// Best: smoothed quality score.
export const getBestScore = (post, now = Date.now()) => {
  const score = getEngagement(post);
  const ageDays = Math.max(
    1,
    (now - getTimestamp(post?.createdAt)) / 86_400_000
  );

  return (score + 1) / Math.log2(ageDays + 2);
};

export const getAwardTier = (post) => {
  const engagement = getEngagement(post);

  if (engagement >= 250) return "gold";
  if (engagement >= 100) return "silver";
  if (engagement >= 40) return "bronze";

  return "";
};

/* ---------- misc ---------- */

export const isTyping = (target) =>
  typeof HTMLElement !== "undefined" &&
  target instanceof HTMLElement &&
  (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.isContentEditable);

const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export const readStreak = () => {
  if (typeof window === "undefined") return {};

  try {
    return JSON.parse(window.localStorage.getItem(KEYS.streak) || "{}") || {};
  } catch {
    return {};
  }
};

export const bumpStreak = () => {
  const current = readStreak();
  const todayDate = new Date();
  const today = dateKey(todayDate);

  if (current.last === today) return current;

  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);

  const yesterday = dateKey(yesterdayDate);

  const previousCount = Number(current.count) || 0;
  const previousBest = Number(current.best) || 0;

  const count = current.last === yesterday ? previousCount + 1 : 1;

  const next = {
    last: today,
    count,
    best: Math.max(previousBest, count),
  };

  writeJson(KEYS.streak, next);

  return next;
};
