import { escapeRegExp } from "../utils.js";

export default function Highlight({ text, query }) {
  if (!query) return text;

  const q = String(query);
  const parts = String(text ?? "").split(
    new RegExp(`(${escapeRegExp(q)})`, "gi")
  );

  return parts.map((part, index) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={index} className="hl">
        {part}
      </mark>
    ) : (
      part
    )
  );
}