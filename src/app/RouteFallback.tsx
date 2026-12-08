/** Enquanto uma tela carregada sob demanda baixa. */
export function RouteFallback() {
  return (
    <main className="screen" aria-busy="true">
      <span className="muted">Carregando…</span>
    </main>
  );
}
