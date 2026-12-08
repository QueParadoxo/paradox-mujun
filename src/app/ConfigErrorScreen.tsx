interface Props {
  message: string;
}

/** Tela mostrada quando as variáveis do Supabase faltam ou são inválidas. */
export function ConfigErrorScreen({ message }: Props) {
  return (
    <main className="screen" role="alert">
      <div className="screen-card">
        <h1>Paradox Mujun — configuração incompleta</h1>
        <p>A conexão com o Supabase não foi configurada.</p>
        <p className="muted">{message}</p>
      </div>
    </main>
  );
}
