import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import GlobalSettingsContext from "./GlobalSettingsContext.js";

const SETTINGS_KEY = "anyblog:global-settings";

const DEFAULT_SETTINGS = {
  theme: "dark",
  readerFontSize: "19px",
  readerFontFamily: "serif",
  reduceMotion: false,
};

const validFontSizes = ["17px", "19px", "22px"];

const readStoredValue = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const normalizeSettings = (value = {}) => ({
  theme: value.theme === "light" ? "light" : "dark",
  readerFontSize: validFontSizes.includes(value.readerFontSize)
    ? value.readerFontSize
    : DEFAULT_SETTINGS.readerFontSize,
  readerFontFamily:
    value.readerFontFamily === "sans" ||
    value.readerFontFamily === "var(--font-sans)"
      ? "sans"
      : "serif",
  reduceMotion:
    typeof value.reduceMotion === "boolean"
      ? value.reduceMotion
      : DEFAULT_SETTINGS.reduceMotion,
});

const readInitialSettings = () => {
  let saved = {};
  const rawSettings = readStoredValue(SETTINGS_KEY);

  if (rawSettings) {
    try {
      const parsed = JSON.parse(rawSettings);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        saved = parsed;
      }
    } catch {
      saved = {};
    }
  }

  return normalizeSettings({
    theme: saved.theme || readStoredValue("reader-theme"),
    readerFontSize:
      saved.readerFontSize || readStoredValue("reader-fontSize"),
    readerFontFamily:
      saved.readerFontFamily || readStoredValue("reader-fontFamily"),
    reduceMotion: saved.reduceMotion,
  });
};

export default function GlobalSettingsProvider({ children }) {
  const [settings, setSettings] = useState(readInitialSettings);
  const settingsRef = useRef(settings);
  const [persistenceError, setPersistenceError] = useState("");

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", settings.theme);
    root.setAttribute("data-reduce-motion", String(settings.reduceMotion));
    root.style.setProperty("--reader-font-size", settings.readerFontSize);
    root.style.setProperty(
      "--reader-font-family",
      settings.readerFontFamily === "sans"
        ? "var(--font-sans)"
        : "var(--font-serif)"
    );
  }, [settings]);

  const updateSettings = useCallback((patch) => {
    const next = normalizeSettings({ ...settingsRef.current, ...patch });
    settingsRef.current = next;
    setSettings(next);

    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      setPersistenceError("");
    } catch {
      setPersistenceError(
        "Your preferences are active for this session but could not be saved."
      );
    }
  }, []);

  const resetSettings = useCallback(
    () => updateSettings(DEFAULT_SETTINGS),
    [updateSettings]
  );

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      resetSettings,
      persistenceError,
    }),
    [settings, updateSettings, resetSettings, persistenceError]
  );

  return (
    <GlobalSettingsContext.Provider value={value}>
      {children}
    </GlobalSettingsContext.Provider>
  );
}
