import { LANGUAGES, MIN_READ_OPTIONS } from "../constants.js";

export default function AdvancedFilters({
  language,
  onLanguageChange,
  minRead,
  onMinReadChange,
  hideRead,
  onHideReadChange,
  onlyCovers,
  onOnlyCoversChange,
  onReset,
}) {
  return (
    <div className="feed-advanced">
      <label>
        <span>Language</span>
        <select
          value={language}
          onChange={(event) => onLanguageChange(event.target.value)}
        >
          {LANGUAGES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Min read</span>
        <select
          value={minRead}
          onChange={(event) => onMinReadChange(Number(event.target.value))}
        >
          {MIN_READ_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={hideRead}
          onChange={(event) => onHideReadChange(event.target.checked)}
        />
        <span>Hide read stories</span>
      </label>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={onlyCovers}
          onChange={(event) => onOnlyCoversChange(event.target.checked)}
        />
        <span>Only with covers</span>
      </label>

      <button type="button" className="link-btn" onClick={onReset}>
        Reset filters
      </button>
    </div>
  );
}
