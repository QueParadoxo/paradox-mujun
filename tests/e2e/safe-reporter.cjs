class SafeReporter {
  onStdOut(chunk) {
    const message = String(chunk).trim();
    if (/^(ACESSO [AB]:|CENARIO (?:[1-9]|1[01]):|LIMPEZA:|LIMPEZA FALHOU:)/.test(message))
      process.stdout.write(`${message}\n`);
  }
  onTestEnd(test, result) {
    const detail = result.errors
      .map((e) => (e.message || '').match(/ETAPA: ([a-zA-Z0-9 _-]+)/)?.[1])
      .find(Boolean);
    process.stdout.write(
      `${result.status.toUpperCase()} ${test.title}${detail ? ` | etapa: ${detail}` : ''}\n`,
    );
  }
  onError() {
    process.stdout.write('Erro na execução ou preparação da suíte.\n');
  }
  onEnd(result) {
    process.stdout.write(`Suíte: ${result.status}\n`);
  }
}
module.exports = SafeReporter;
