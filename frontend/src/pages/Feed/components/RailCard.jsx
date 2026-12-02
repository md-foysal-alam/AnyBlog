export default function RailCard({ title, action, children }) {
  return (
    <div className="rail-card">
      <div className="rail-card-head">
        <h3>{title}</h3>
        {action}
      </div>

      {children}
    </div>
  );
}
