import { useEffect } from "react";
import { getPublicPostUrl, isTyping } from "../utils.js";

// j/k move, o open, s save, h hide/unhide, r refresh, n/t sort, ? help.
export default function useFeedShortcuts({
  shownPosts,
  activeId,
  setActiveId,
  filter,
  dialogsOpen,
  closeDialogs,
  toggleShortcuts,
  onRefresh,
  setSortBy,
  navigate,
  toggleSaved,
  hidePost,
  unhidePost,
  markRead,
}) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "Escape") {
        closeDialogs();
        return;
      }

      // No shortcuts behind an open dialog, or while typing.
      if (dialogsOpen || isTyping(event.target)) return;

      if (event.key === "?") {
        toggleShortcuts();
        return;
      }

      // These work even when the list is empty.
      if (event.key === "r") {
        onRefresh();
        return;
      }
      if (event.key === "n") {
        setSortBy("new");
        return;
      }
      if (event.key === "t") {
        setSortBy("top");
        return;
      }

      const ids = shownPosts.map((post) => String(post.id));
      if (!ids.length) return;

      const index = ids.indexOf(String(activeId));

      if (event.key === "j" || event.key === "k") {
        const nextIndex =
          event.key === "j"
            ? Math.min(ids.length - 1, index + 1)
            : Math.max(0, index <= 0 ? 0 : index - 1);

        const nextId = ids[nextIndex];

        setActiveId(nextId);
        document
          .getElementById(`post-${nextId}`)
          ?.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }

      if (index < 0) return;

      if (event.key === "o") {
        const selectedPost = shownPosts[index];
        const url = getPublicPostUrl(selectedPost);

        if (!url) return;

        markRead(selectedPost.id);
        navigate(url);
      } else if (event.key === "s") {
        toggleSaved(ids[index]);
      } else if (event.key === "h") {
        if (filter === "hidden") unhidePost(ids[index]);
        else hidePost(ids[index]);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    shownPosts,
    activeId,
    setActiveId,
    filter,
    dialogsOpen,
    closeDialogs,
    toggleShortcuts,
    onRefresh,
    setSortBy,
    navigate,
    toggleSaved,
    hidePost,
    unhidePost,
    markRead,
  ]);
}
