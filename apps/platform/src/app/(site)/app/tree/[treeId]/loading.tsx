export default function TreeLoading() {
  return (
    <main className="workspace" aria-busy="true">
      <h1 className="sr-only" role="status">
        Loading your tree…
      </h1>
      <div className="tile-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="skeleton" key={index} />
        ))}
      </div>
    </main>
  );
}
