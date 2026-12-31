/** Soft fade-and-rise on every route change. CSS alone, so a page shows even before its scripts have loaded. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="rise-in">{children}</div>;
}
