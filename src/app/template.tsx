/** Rejoue un léger fondu à chaque changement de page (un template est remonté à chaque navigation). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-in">{children}</div>;
}
