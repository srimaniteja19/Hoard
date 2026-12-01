export default function StrongLoading() {
  return (
    <div className="strong-wrap">
      <div className="strong-skeleton-grid" aria-busy="true" aria-label="Loading Strong workspace">
        <div className="strong-skeleton-card is-tall" />
        <div className="strong-skeleton-card is-tall" />
      </div>
    </div>
  );
}
