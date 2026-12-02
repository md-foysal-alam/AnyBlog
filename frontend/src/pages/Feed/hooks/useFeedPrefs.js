import { useCallback, useEffect, useState } from "react";
import { KEYS } from "../constants.js";
import { readPrefs, writeJson } from "../utils.js";

// Sort / layout / advanced-filter preferences, persisted to localStorage.
export default function useFeedPrefs() {
  const [prefs] = useState(readPrefs);

  const [sortBy, setSortBy] = useState(prefs.sortBy || "hot");
  const [range, setRange] = useState(prefs.range || "week");
  const [view, setView] = useState(prefs.view || "card");
  const [language, setLanguage] = useState(prefs.language || "");
  const [minRead, setMinRead] = useState(prefs.minRead || 0);
  const [hideRead, setHideRead] = useState(Boolean(prefs.hideRead));
  const [onlyCovers, setOnlyCovers] = useState(Boolean(prefs.onlyCovers));

  useEffect(() => {
    writeJson(KEYS.prefs, {
      sortBy,
      range,
      view,
      language,
      minRead,
      hideRead,
      onlyCovers,
    });
  }, [sortBy, range, view, language, minRead, hideRead, onlyCovers]);

  const resetAdvanced = useCallback(() => {
    setLanguage("");
    setMinRead(0);
    setHideRead(false);
    setOnlyCovers(false);
  }, []);

  return {
    sortBy,
    setSortBy,
    range,
    setRange,
    view,
    setView,
    language,
    setLanguage,
    minRead,
    setMinRead,
    hideRead,
    setHideRead,
    onlyCovers,
    setOnlyCovers,
    resetAdvanced,
  };
}
