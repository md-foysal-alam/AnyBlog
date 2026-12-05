import "./PageLoader.css";

export default function PageLoader({
  label = "Loading page…",
  fullScreen = false,
}) {
  return (
    <div
      className={`page-loader${fullScreen ? " page-loader-fullscreen" : ""}`}
      role="status"
      aria-live="polite"
    >
      <span className="page-loader-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
