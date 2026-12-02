import { escapeRegExp } from "../utils.js";

// Wraps search matches in <mark>.
export default function Highlight({ text, query }) {
  if (!query) return text;

  const parts = String(text).split(new RegExp(`(${escapeRegExp(query)})`, "gi"));

  return parts.map((part, index) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={index} className="hl">
        {part}
      </mark>
    ) : (
      part
    )
  );
}
