import { RefreshCw } from "lucide-react";

export default function NewStoriesBanner({ count, onShow }) {
  return (
    <button type="button" className="new-banner" onClick={onShow}>
      <RefreshCw />
      {count} new {count === 1 ? "story" : "stories"} · Show
    </button>
  );
}
