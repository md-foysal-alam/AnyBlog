import { Link } from "react-router-dom";
import { getPostUrl } from "../../../api/postUrl.js";
import { formatDate } from "./helpers.js";

export default function PostRow({ post, username, isOwner, onEdit, onDelete }) {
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