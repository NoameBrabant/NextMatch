import { Suspense } from "react";
import { TeamView } from "./TeamView";

export default function TeamPage() {
  return (
    <Suspense fallback={<p className="text-muted">Chargement…</p>}>
      <TeamView />
    </Suspense>
  );
}
