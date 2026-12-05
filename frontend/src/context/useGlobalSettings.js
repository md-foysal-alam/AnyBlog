import { useContext } from "react";
import GlobalSettingsContext from "./GlobalSettingsContext.js";

export default function useGlobalSettings() {
  const context = useContext(GlobalSettingsContext);
  if (!context) {
    throw new Error(
      "useGlobalSettings must be used inside <GlobalSettingsProvider>"
    );
  }
  return context;
}
