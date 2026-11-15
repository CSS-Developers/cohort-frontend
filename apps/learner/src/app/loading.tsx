export default function Loading() {
  return (
    <main className="route-loading shell" aria-busy="true" aria-live="polite">
      <span className="ui-skeleton route-loading-line is-short" />
      <span className="ui-skeleton route-loading-line is-title" />
      <span className="ui-skeleton route-loading-line" />
      <span className="ui-skeleton route-loading-line" />
      <span className="mono-label">LOADING</span>
    </main>
  );
}
