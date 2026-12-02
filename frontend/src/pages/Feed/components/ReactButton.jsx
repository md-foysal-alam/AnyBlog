import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { userApi } from "../../../api/users.js";

/* =============================================================
   Relationship cache
   - Stores RESOLVED state only (never promises) to keep listeners
     consistent and avoid re-entrant notifications.
   - Keyed by viewerId:username — cleared when the viewer changes.
   ============================================================= */

const relationshipCache = new Map(); // key -> { isFollowing, followersCount }
const relationshipListeners = new Map(); // key -> Set<listener>

const cacheKey = (viewerId, username) => `${viewerId}:${username}`;

const notify = (key, state) => {
  relationshipListeners.get(key)?.forEach((listener) => {
    try {
      listener(state);
    } catch {
      /* a listener must never break the others */
    }
  });
};

const storeRelationship = (key, state) => {
  relationshipCache.set(key, state);
  notify(key, state);
};

const clearCacheForViewer = (previousViewerId, nextViewerId) => {
  if (previousViewerId === nextViewerId) return;
  if (!previousViewerId) return;

  const prefix = `${previousViewerId}:`;
  for (const key of [...relationshipCache.keys()]) {
    if (key.startsWith(prefix)) relationshipCache.delete(key);
  }
};

const unwrapResponse = (response) => {
  const body = response?.data ?? response;
  return body?.data ?? body;
};

// De-duplicated profile lookup: one in-flight request per key at a time,
// but we do NOT cache the promise (avoids races with optimistic updates).
const inflightProfileRequests = new Map(); // key -> Promise

const fetchProfileRelationship = (username, token, key) => {
  const inflight = inflightProfileRequests.get(key);
  if (inflight) return inflight;

  const request = userApi
    .getProfile(username, token)
    .then((response) => {
      const profile = unwrapResponse(response);
      const relationship = profile?.relationship ?? {};
      const stats = profile?.stats ?? {};

      return {
        isFollowing: Boolean(relationship.isFollowing),
        followersCount: Number.isFinite(Number(stats.followersCount))
          ? Number(stats.followersCount)
          : null,
      };
    })
    .finally(() => {
      inflightProfileRequests.delete(key);
    });

  inflightProfileRequests.set(key, request);
  return request;
};

/* =============================================================
   Component
   ============================================================= */

export default function FollowButton({
  username,
  account,
  token,
  onNeedAuth,
  initialIsFollowing,
  initialFollowersCount,
  className = "",
}) {
  /* ---------- stable derived identity ---------- */
  const normalizedUsername = String(username ?? "").trim().toLowerCase();

  const viewerId = useMemo(
    () =>
      account?.id ??
      account?._id ??
      account?.username ??
      "guest",
    [account?.id, account?._id, account?.username]
  );

  const isSelf = Boolean(
    account?.username &&
      account.username.trim().toLowerCase() === normalizedUsername
  );

  const key = cacheKey(viewerId, normalizedUsername);

  const hasInitialRelationship = typeof initialIsFollowing === "boolean";

  const normalizedInitialCount = useMemo(() => {
    if (initialFollowersCount == null) return null;
    const n = Number(initialFollowersCount);
    return Number.isFinite(n) ? n : null;
  }, [initialFollowersCount]);

  /* ---------- clear cache when the viewer changes ---------- */
  const previousViewerRef = useRef(viewerId);
  useEffect(() => {
    clearCacheForViewer(previousViewerRef.current, viewerId);
    previousViewerRef.current = viewerId;
  }, [viewerId]);

  /* ---------- local state ---------- */
  const [isFollowing, setIsFollowing] = useState(
    hasInitialRelationship ? Boolean(initialIsFollowing) : false
  );
  const [followersCount, setFollowersCount] = useState(
    normalizedInitialCount
  );

  // Loading is only true when we must fetch from the server AND
  // no initial relationship is provided.
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Guard against prop-driven effect re-runs overriding an in-flight action.
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  /* ---------- listener: keep repeated cards in sync ---------- */
  useEffect(() => {
    if (!normalizedUsername || !account || !token || isSelf) {
      return undefined;
    }

    let listeners = relationshipListeners.get(key);
    if (!listeners) {
      listeners = new Set();
      relationshipListeners.set(key, listeners);
    }

    const syncState = (state) => {
      if (busyRef.current) return; // Don't clobber in-flight optimism
      setIsFollowing(Boolean(state.isFollowing));
      setFollowersCount(
        state.followersCount == null ? null : Number(state.followersCount)
      );
    };

    listeners.add(syncState);

    // If a cached state already exists, sync immediately (no flicker).
    const cached = relationshipCache.get(key);
    if (cached) syncState(cached);

    return () => {
      listeners.delete(syncState);
      if (listeners.size === 0) relationshipListeners.delete(key);
    };
  }, [account, token, isSelf, key, normalizedUsername]);

  /* ---------- load from server (or seed from initial props) ---------- */
  useEffect(() => {
    if (!normalizedUsername || isSelf) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    // Guests: no relationship to load.
    if (!account || !token) {
      setIsFollowing(false);
      setFollowersCount(null);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    // If parent already provided a relationship, seed the cache and use it.
    // We STILL seed the cache so other cards can pick it up.
    if (hasInitialRelationship) {
      const seeded = {
        isFollowing: Boolean(initialIsFollowing),
        followersCount: normalizedInitialCount,
      };

      const cached = relationshipCache.get(key);
      if (!cached) {
        // First write — store without spamming listeners unnecessarily.
        relationshipCache.set(key, seeded);
      }

      // Only overwrite local state if we're not mid-action.
      if (!busyRef.current) {
        setIsFollowing(seeded.isFollowing);
        setFollowersCount(seeded.followersCount);
      }
      setLoading(false);
      return () => {
        active = false;
      };
    }

    // No initial relationship → fetch from server.
    setLoading(true);

    fetchProfileRelationship(normalizedUsername, token, key)
      .then((state) => {
        if (!active) return;

        // Store only if nothing newer has been written meanwhile.
        if (!relationshipCache.has(key)) {
          relationshipCache.set(key, state);
        }

        if (!busyRef.current) {
          const resolved = relationshipCache.get(key) ?? state;
          setIsFollowing(Boolean(resolved.isFollowing));
          setFollowersCount(
            resolved.followersCount == null
              ? null
              : Number(resolved.followersCount)
          );
        }
      })
      .catch((error) => {
        // Never break the UI on a lookup failure.
        if (active && !busyRef.current) {
          setIsFollowing(false);
          setFollowersCount(null);
        }
        if (import.meta?.env?.DEV) {
          console.warn("Could not load follow state:", error);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    normalizedUsername,
    account?.id,
    account?._id,
    account?.username,
    token,
    isSelf,
    hasInitialRelationship,
    initialIsFollowing,
    normalizedInitialCount,
    key,
  ]);

  /* ---------- toggle follow ---------- */
  const handleClick = useCallback(
    async (event) => {
      // Prevent the card's onClick from also selecting the post.
      if (event?.stopPropagation) event.stopPropagation();
      if (event?.preventDefault) event.preventDefault();

      if (!account || !token) {
        onNeedAuth?.();
        return;
      }
      if (busy || loading) return;

      const previousFollowing = isFollowing;
      const previousCount = followersCount;
      const nextFollowing = !previousFollowing;

      const optimisticCount =
        previousCount == null
          ? null
          : Math.max(0, previousCount + (nextFollowing ? 1 : -1));

      const optimisticState = {
        isFollowing: nextFollowing,
        followersCount: optimisticCount,
      };

      // Optimistic
      setIsFollowing(nextFollowing);
      setFollowersCount(optimisticCount);
      storeRelationship(key, optimisticState);
      setBusy(true);

      try {
        const response = nextFollowing
          ? await userApi.follow(normalizedUsername, token)
          : await userApi.unfollow(normalizedUsername, token);

        const result = unwrapResponse(response);

        const serverIsFollowing =
          typeof result?.isFollowing === "boolean"
            ? result.isFollowing
            : typeof result?.following === "boolean"
              ? result.following
              : nextFollowing;

        const serverFollowersCount = (() => {
          const c =
            result?.followersCount ??
            result?.stats?.followersCount ??
            result?.followers;
          if (c == null) return optimisticCount;
          const n = Number(c);
          return Number.isFinite(n) ? n : optimisticCount;
        })();

        const finalState = {
          isFollowing: serverIsFollowing,
          followersCount: serverFollowersCount,
        };

        setIsFollowing(finalState.isFollowing);
        setFollowersCount(finalState.followersCount);
        storeRelationship(key, finalState);
      } catch (error) {
        // Roll back
        setIsFollowing(previousFollowing);
        setFollowersCount(previousCount);
        storeRelationship(key, {
          isFollowing: previousFollowing,
          followersCount: previousCount,
        });
        if (import.meta?.env?.DEV) {
          console.error("Follow action failed:", error);
        }
      } finally {
        setBusy(false);
      }
    },
    [
      account,
      token,
      onNeedAuth,
      busy,
      loading,
      isFollowing,
      followersCount,
      key,
      normalizedUsername,
    ]
  );

  /* ---------- render ---------- */
  if (!normalizedUsername || isSelf) return null;

  const disabled = loading || busy;

  const label = loading
    ? "Loading…"
    : busy
      ? "Saving…"
      : isFollowing
        ? "Following"
        : "Follow";

  return (
    <button
      type="button"
      className={`follow-btn ${isFollowing ? "following" : ""} ${
        busy ? "is-busy" : ""
      } ${className}`.trim()}
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={isFollowing}
      aria-busy={busy}
      aria-label={
        isFollowing ? `Unfollow ${username}` : `Follow ${username}`
      }
      title={
        followersCount == null
          ? label
          : `${label} · ${followersCount} ${
              followersCount === 1 ? "follower" : "followers"
            }`
      }
    >
      {isFollowing ? (
        <UserCheck size={14} className="follow-icon" aria-hidden="true" />
      ) : (
        <UserPlus size={14} className="follow-icon" aria-hidden="true" />
      )}
      {label}
    </button>
  );
}