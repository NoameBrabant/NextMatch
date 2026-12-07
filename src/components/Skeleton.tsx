/** Blocs fantômes animés affichés pendant le chargement des données. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-surface-3 ${className}`} />;
}

export function MatchCardSkeleton() {
  return (
    <div className="ticket-wrap">
      <div className="ticket">
        <div className="flex-1 px-5 py-4">
          <Skeleton className="mb-3 h-4 w-28" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-3 w-1/2" />
        </div>
        <div className="ticket-stub flex flex-col items-center justify-center gap-2 py-4">
          <Skeleton className="h-8 w-10" />
          <Skeleton className="h-5 w-14" />
        </div>
      </div>
    </div>
  );
}

export function MatchListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Chargement">
      <Skeleton className="mb-1 h-4 w-40" />
      {Array.from({ length: count }, (_, i) => (
        <MatchCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function TeamGridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="tile flex items-center gap-3 p-3.5">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}
