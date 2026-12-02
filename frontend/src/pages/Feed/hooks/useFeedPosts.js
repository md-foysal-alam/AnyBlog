import { useCallback, useEffect, useState } from "react";
import { postApi } from "../../../api/posts.js";
import { POLL_MS } from "../constants.js";
import { extractPosts } from "../utils.js";

// Loads the feed, and polls in the background for new stories.
export default function useFeedPosts(token) {
  const [posts, setPosts] = useState([]);
  const [pending, setPending] = useState(null); // { posts, count }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");
    setPending(null);

    postApi
      .getFeed(token)
      .then((response) => {
        if (!cancelled) setPosts(extractPosts(response));
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Failed to load feed.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // Background refresh: show a banner instead of shifting the list.
  useEffect(() => {
    if (loading || error) return undefined;

    const timer = window.setInterval(async () => {
      if (document.hidden) return;

      try {
        const fresh = extractPosts(await postApi.getFeed(token));
        const known = new Set(posts.map((post) => String(post.id)));
        const count = fresh.filter((post) => !known.has(String(post.id))).length;

        if (count > 0) setPending({ posts: fresh, count });
      } catch {
        // Ignore background refresh failures.
      }
    }, POLL_MS);

    return () => window.clearInterval(timer);
  }, [token, posts, loading, error]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  const applyPending = useCallback(() => {
    if (!pending) return;
    setPosts(pending.posts);
    setPending(null);
  }, [pending]);

  return { posts, loading, error, pending, reload, applyPending };
}
