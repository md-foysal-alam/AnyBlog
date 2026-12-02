export default function SkeletonCard() {
  return (
    <div className="feed-card skeleton" aria-hidden="true">
      <div className="feed-card-layout">
        <div className="vote-rail vote-rail-skeleton" />

        <div className="feed-card-main">
          <div className="feed-card-body">
            <div className="sk-line sk-short" />
            <div className="sk-line sk-title" />
            <div className="sk-line" />
            <div className="sk-line sk-mid" />
          </div>
        </div>
      </div>
    </div>
  );
}
