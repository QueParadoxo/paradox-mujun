# Paradox Mujun — Identidade Visual e Sistema de Temas (Etapa 3)

> **Identidade oficial escolhida:** **Proposta D — Obsidiana Nocturne** *(adicionada na Etapa 3.2; as propostas A, B e C abaixo permanecem preservadas como histórico)*  
> **Nome público:** Paradox Mujun  
> **Símbolo:** **盾** (*tate*, escudo) — par complementar do **矛** (*hoko*, lança) do ParadoxBoost; juntos formam **矛盾** (*mujun*, paradoxo).  
> **Licença de fontes:** Todas as fontes sugeridas são de licença livre (**SIL Open Font License — OFL**, disponíveis no Google Fonts) e possuem fallbacks nativos do sistema para funcionar offline.  
> **Originalidade:** Zero assets, ícones, sons ou cores proprietárias do Discord. Ícones vetoriais via `lucide-react` + SVG próprio para o emblema **盾**.

---

## Parte 1 — Sistema de Temas (Comum às 3 Propostas)

Independentemente da proposta escolhida (A, B ou C), o **Paradox Mujun** usa uma arquitetura única de temas baseada 100% em variáveis CSS (*design tokens*). **Nenhuma cor fixa (hex/rgb literal) deve existir nos componentes.**

### 1.1 Contrato completo de tokens CSS

| Categoria | Token CSS | Função |
|---|---|---|
| **Superfícies** | `--bg-rail` | Fundo do rail de servidores (coluna 1) |
| | `--bg-sidebar` | Fundo da sidebar de canais/DMs e painel de membros (colunas 2 e 4) |
| | `--bg-base` | Fundo principal da área de chat (coluna 3) |
| | `--bg-elevated` | Cartões, modais, popovers, menus contextuais e barra do usuário |
| | `--bg-input` | Fundo de inputs, barra de digitação e campos de busca |
| | `--bg-hover` | Realce sutil em hover de itens de lista, mensagens e botões secundários |
| | `--bg-active` | Item selecionado (canal ativo, DM ativa, aba ativa) |
| | `--bg-backdrop` | Fundo translúcido atrás de modais |
| **Texto** | `--text-primary` | Texto principal, mensagens e títulos |
| | `--text-secondary` | Nomes de canais inativos, subtítulos e descrições |
| | `--text-muted` | Timestamps, placeholders, categorias e metadados |
| **Bordas e Sombra** | `--border` | Divisores padrão entre colunas e seções |
| | `--border-subtle` | Linhas internas suaves (cartões, separadores de data) |
| | `--border-strong` | Borda de foco, inputs ativos e modais |
| | `--shadow-sm` / `--shadow-md` / `--shadow-lg` | Elevação de botões, popovers e modais |
| **Destaque (dinâmico)** | `--accent` | Cor de destaque ativa (botão primário, switch ligado, aba ativa) |
| | `--accent-hover` | Estado hover do `--accent` |
| | `--accent-contrast` | Cor do texto **sobre** `--accent` (calculada automaticamente para WCAG AA `>= 4.5:1`) |
| | `--accent-text` | Versão legível do `--accent` para textos/links sobre `--bg-base` (`>= 4.5:1`) |
| | `--accent-soft` | Fundo suave (14% de opacidade) para badges, seleções e citações |
| | `--mention-bg` | Fundo de menções `@usuário`, `@cargo`, `@everyone` (18% de opacidade) |
| | `--mention-border` | Borda esquerda de mensagem que menciona o usuário atual |
| **Semânticas** | `--danger` / `--danger-soft` | Banir, excluir, sair do servidor, microfone mutado, erro |
| | `--success` / `--success-soft` | Status online, voz ativa, ação concluída |
| | `--warning` / `--warning-soft` | Status ausente, castigo (timeout), aviso de conexão |
| | `--status-dnd` | Status não perturbe |
| | `--status-offline` | Status offline / invisível |
| **Forma e Movimento** | `--radius-sm` / `--radius-md` / `--radius-lg` / `--radius-full` | Escala de cantos arredondados da proposta |
| | `--font-sans` / `--font-display` / `--font-mono` | Famílias tipográficas da proposta |
| | `--transition-fast` / `--transition-base` | Duração e curva de animação da proposta |

### 1.2 Modos de tema
- **`dark` (padrão):** superfícies escuras com hierarquia tonal clara entre rail, sidebar, chat e modais.
- **`light`:** superfícies claras com alto conforto diurno e sombras/bordas suaves.
- **`oled`:** fundo principal preto puro (`#000000`) com elevação minimalista (`#090B0E` a `#0D0B0A`) e separação por bordas nítidas para telas OLED.

### 1.3 Cor de destaque: 8 presets + seletor livre
Além da cor padrão da proposta (`accent_color = null` no banco), o usuário pode escolher entre **8 presets curados** ou qualquer cor no **seletor livre (`<input type="color">` + campo `#RRGGBB`)**:

| # | Nome do preset | Hex base | Personalidade |
|---:|---|---|---|
| 1 | **Jade** | `#10B981` | Verde esmeralda técnico (padrão da Proposta A) |
| 2 | **Ciano** | `#38BDF8` | Azul celeste limpo (padrão da Proposta B) |
| 3 | **Terracota** | `#E06D3B` | Laca japonesa quente (padrão da Proposta C) |
| 4 | **Índigo** | `#6366F1` | Azul-violeta clássico equilibrado |
| 5 | **Rubi** | `#F43F5E` | Carmesim vibrante de alto destaque |
| 6 | **Âmbar** | `#F59E0B` | Dourado quente energético |
| 7 | **Ametista** | `#A855F7` | Roxo expressivo contemporâneo |
| 8 | **Prata / Grafite** | `#64748B` | Neutro monocromático discreto |

### 1.4 Proteção automática de contraste (WCAG AA `>= 4.5:1`)
Toda vez que o usuário troca o modo (`dark` / `light` / `oled`) ou a cor de destaque, a função `resolveAccentTokens(hex, mode, surfaceHex)` em `src/lib/theme.ts` executa:

1. **Validação:** garante formato `#RRGGBB`; caso contrário usa a cor padrão da proposta.
2. **Legibilidade da cor de destaque contra o fundo (`--bg-elevated` / `--bg-base`):**
   - Calcula luminância relativa WCAG 2.1: $L = 0.2126 R + 0.7152 G + 0.0722 B$ e razão de contraste $C = \frac{L_{\max} + 0.05}{L_{\min} + 0.05}$.
   - Se o usuário escolher um tom quase invisível no modo atual (ex.: azul muito escuro `#0D1126` no modo OLED, ou amarelo claríssimo `#FEF9C3` no modo claro):
     - No modo `dark` / `oled`, aumenta a luminosidade (HSL `L`) em passos de `2%` até que `--accent` atinja contraste `>= 3.5:1` contra `--bg-elevated` (botões/bordas visíveis) e `--accent-text` atinja `>= 4.5:1` contra `--bg-base` (links e menções legíveis).
     - No modo `light`, reduz a luminosidade (HSL `L`) em passos de `2%` até cumprir os mesmos pisos (`>= 3.5:1` para superfície de botão e `>= 4.5:1` para `--accent-text`).
   - Sempre que houver ajuste automático, a tela **Aparência** exibe uma nota discreta informando que o tom foi calibrado para manter legibilidade WCAG AA.
3. **Cálculo de `--accent-contrast` (texto sobre botão preenchido com `--accent`):**
   - Testa `#FFFFFF` contra o `--accent` ajustado e `#090B0E` contra o `--accent` ajustado.
   - Escolhe o de maior contraste. Se, em algum tom intermediário raro, o melhor resultado ficar abaixo de `4.5:1`, testa `#000000` ou ajusta levemente a luminosidade de `--accent` (±3%) até garantir **`>= 4.5:1` estrito**.
4. **Derivados automáticos:** gera `--accent-hover` (+6% luminosidade em `dark`/`oled`; -6% em `light`), `--accent-soft` (`rgba(..., 0.14)`) e `--mention-bg` (`rgba(..., 0.18)`).

### 1.5 Carregamento sem "piscada" (anti-FOUC)
1. **No `index.html` (script síncrono mínimo dentro do `<head>`, antes do bundle React):**
   - Lê `localStorage.getItem('mujun:last-theme')` (JSON leve contendo apenas `{ mode, accent }`, sem dados privados do usuário).
   - Aplica `document.documentElement.dataset.theme = mode` e, se houver `accent`, injeta imediatamente as variáveis `--accent*` já calculadas no `documentElement.style`.
   - Assim o primeiro paint do navegador já nasce na cor correta, sem flash branco ou troca brusca.
2. **Após login / boot do React:**
   - Busca `public.user_settings` do usuário autenticado no Supabase.
   - Aplica o tema salvo no banco, grava em `mujun:{userId}:theme` e atualiza o espelho leve `mujun:last-theme` para o próximo carregamento.
   - Ao salvar alterações em **Configurações do usuário → Aparência**, o app aplica imediatamente na UI e faz `upsert` em `public.user_settings` (com `onConflict: 'user_id'`).

### 1.6 Tela de Configurações do Usuário (especificação)
- **Abertura e fechamento:** abre em **tela inteira por cima do app** ao clicar no ícone de engrenagem **⚙** do painel do usuário (canto inferior esquerdo); fecha no botão `X` (canto superior direito com rótulo `ESC`) ou pela tecla `Esc`.
- **Sem monetização:** nada de Nitro, loja, planos ou recursos pagos — todas as opções de personalização são liberadas.
- **Estrutura do menu lateral esquerdo:**
  - **CONFIGURAÇÕES DE USUÁRIO:** `Minha conta`, `Perfil`
  - **CONFIGURAÇÕES DO APP:** `Aparência`, `Notificações`, `Voz e áudio` *(marcada como disponível no Lote 6)*
  - Rodapé (após separador): `Sair` (em vermelho `--danger`)
- **Conteúdo de cada seção:**
  1. **Minha conta:** exibe `@usuário`, e-mail parcialmente oculto (com opção de revelar), botão `"Alterar senha"` e botão `"Sair da conta"`.
  2. **Perfil** *(campos da tabela `public.profiles`)*: edição de `avatar` (até 2 MB), `banner` (até 2 MB), `nome de exibição`, `cor do cartão`, `bio`, `status` e `status personalizado`, com **prévia ao vivo do cartão de perfil ao lado**.
  3. **Aparência** *(tabela `public.user_settings`, aplicação imediata via `upsert`, sem botão de salvar)*:
     - **Prévia ao vivo** de 2 mensagens de chat (com menção, código, spoiler e reação).
     - **Tema:** exatamente **3 quadrados clicáveis** (`Escuro`, `Claro`, `OLED`) com check no selecionado — **não existe** opção *"Mesmo tema do dispositivo"*.
     - **Cor de destaque:** 8 presets (com **D2 Violeta `#7C3AED`** como padrão e **D1 Índigo `#5A52E8`** como preset), seletor livre de cor, botão `"Padrão"` (volta a `#7C3AED` / `accent_color = null`) e indicador de proteção WCAG AA (`>= 4.5:1`).
  4. **Notificações:** interruptor `"Silenciar sons"` (`sounds_muted` em `public.user_settings`, aplicado imediatamente).
  5. **Voz e áudio:** layout de entrada/saída de microfone, fone e volumes — habilitado apenas no **Lote 6** (LiveKit).
- **Responsividade (celular / telas `<= 768px`):** o menu lateral vira uma lista em tela cheia; ao tocar em qualquer seção, o conteúdo abre em tela própria com botão `"← Voltar"` no topo.

---

## Parte 2 — As 3 Propostas de Identidade Visual

---

### Proposta A — **Kurogane (黒鉄 — Aço Forjado / Tático Minimalista)**

#### Conceito
Inspirada em aço temperado japonês e interfaces de ferramentas profissionais de engenharia. Superfícies foscas em grafite frio, bordas finas e nítidas de `1px` e cantos técnicos contidos criam um ambiente silencioso, preciso e confiável — a sensação direta de um escudo sólido feito para uso diário prolongado.

#### Logo (`盾`)
- **Desenho do `盾`:** Traço geométrico uniforme e firme (`Noto Sans JP` / `Space Grotesk` peso `700`), centralizado em uma **moldura de escudo octogonal/chanfrado** (cantos cortados em 45°, borda metálica fina de `1.5px` na cor de destaque).
- **Wordmark:** `PARADOX` em `Space Grotesk 500` discreto + `MUJUN` em `Space Grotesk 700` com leve `letter-spacing: 0.04em`.
- **Versões pequenas (favicon):**
  - `32×32 px`: contorno chanfrado preenchido em `#0F1216`, borda `--accent` de `2px` e `盾` centralizado em branco/contraste alto.
  - `16×16 px`: escudo chanfrado sólido em `--accent` com o `盾` simplificado em `--accent-contrast` para máxima leitura na aba do navegador.

#### Tipografia (OFL)
- **Interface:** `Plus Jakarta Sans` (pesos `400, 500, 600, 700`), fallback `'Segoe UI', system-ui, sans-serif`.
- **Títulos e Logo:** `Space Grotesk` (`600, 700`) + `Noto Sans JP` (`700`) para o kanji `盾`.
- **Código:** `JetBrains Mono` (`400, 500`), fallback `'Cascadia Code', Consolas, monospace`.

#### Paleta completa em tokens (Proposta A)

| Token | Modo Escuro (padrão) | Modo Claro | Modo OLED |
|---|---|---|---|
| `--bg-rail` | `#090B0E` | `#E6EBF1` | `#000000` |
| `--bg-sidebar` | `#0F1216` | `#EFF3F7` | `#050608` |
| `--bg-base` | `#13171D` | `#F8FAFC` | `#000000` |
| `--bg-elevated` | `#1A2028` | `#FFFFFF` | `#0B0E12` |
| `--bg-input` | `#0D1015` | `#FFFFFF` | `#090C10` |
| `--bg-hover` | `#1F2732` | `#E8EEF5` | `#12171E` |
| `--bg-active` | `#252F3D` | `#DCE5F0` | `#19202A` |
| `--bg-backdrop` | `rgba(5, 7, 10, 0.72)` | `rgba(15, 23, 42, 0.45)` | `rgba(0, 0, 0, 0.84)` |
| `--text-primary` | `#EEF2F7` | `#0F172A` | `#F5F7FA` |
| `--text-secondary` | `#A9B4C4` | `#475569` | `#A8B3C2` |
| `--text-muted` | `#6E7B8F` | `#64748B` | `#748194` |
| `--border` | `#242C37` | `#D5DEE8` | `#1D242E` |
| `--border-subtle` | `#1C222B` | `#E6ECF2` | `#141920` |
| `--border-strong` | `#364252` | `#94A3B8` | `#2D3746` |
| `--accent` (padrão: Jade) | `#10B981` | `#059669` *(ajustado AA)* | `#10B981` |
| `--accent-hover` | `#34D399` | `#047857` | `#34D399` |
| `--accent-contrast` | `#06130E` | `#FFFFFF` | `#06130E` |
| `--accent-text` | `#34D399` | `#047857` | `#34D399` |
| `--danger` | `#EF4444` | `#DC2626` | `#F87171` |
| `--success` | `#22C55E` | `#16A34A` | `#4ADE80` |
| `--warning` | `#F59E0B` | `#D97706` | `#FBBF24` |
| `--status-dnd` | `#EF4444` | `#DC2626` | `#F87171` |
| `--status-offline` | `#64748B` | `#94A3B8` | `#64748B` |

#### Estilo dos componentes (Proposta A)
- **Cantos arredondados:** `--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 10px` (preciso e compacto).
- **Botões:** altura `34–38px`, borda limpa, sem gradiente; primário sólido `--accent` + `--accent-contrast`, secundário com fundo `--bg-elevated` e borda `--border`.
- **Inputs:** borda `1px solid var(--border)` que ganha `1px solid var(--accent)` + anel de `2px var(--accent-soft)` no foco.
- **Mensagens:** densidade limpa com linha vertical fina `--mention-border` nas menções e barra de ações no hover com borda nítida.
- **Barra lateral, modais e menus:** separação rigorosa por linhas `1px`, sombras discretas (`0 8px 24px rgba(0,0,0,0.35)` em modais).
- **Badges:** etiquetas retangulares compactas (`4px`) com texto em caixa alta `10–11px`.
- **Animações:** rápidas e secas (`120ms cubic-bezier(0.2, 0, 0, 1)`), sem bounce.

---

### Proposta B — **Aegis Glass (Escudo Translúcido / Profundidade Atmosférica)**

#### Conceito
Combina profundidade atmosférica em tons de ardósia azulada noturna com superfícies em camadas suaves e cantos generosos. A sensação é acolhedora, moderna e leve — um refúgio confortável para conversas entre amigos, com destaque luminoso em ciano glacial e transições fluidas.

#### Logo (`盾`)
- **Desenho do `盾`:** Kanji **盾** com traço equilibrado (`Noto Sans JP 700`) sobre uma **silhueta arredondada de escudo heráldico moderno** (base suavemente apontada e topo curvado) com leve brilho diagonal no preenchimento.
- **Wordmark:** `Paradox Mujun` em `Outfit 600`, espaçamento natural, visual contemporâneo e amigável.
- **Versões pequenas (favicon):**
  - `32×32 px`: escudo heráldico preenchido com `--accent` e `盾` centralizado em `--accent-contrast`.
  - `16×16 px`: escudo compacto em `--accent` com `盾` em peso forte para manter silhueta reconhecível.

#### Tipografia (OFL)
- **Interface:** `Inter` (pesos `400, 500, 600, 700`), fallback `'Segoe UI', system-ui, sans-serif`.
- **Títulos e Logo:** `Outfit` (`600, 700`) + `Noto Sans JP` (`700`).
- **Código:** `Fira Code` (`400, 500`), fallback `Consolas, monospace`.

#### Paleta completa em tokens (Proposta B)

| Token | Modo Escuro (padrão) | Modo Claro | Modo OLED |
|---|---|---|---|
| `--bg-rail` | `#0C0E16` | `#E4E9F4` | `#000000` |
| `--bg-sidebar` | `#121521` | `#EEF2FA` | `#06080E` |
| `--bg-base` | `#161A28` | `#F7F9FD` | `#000000` |
| `--bg-elevated` | `#1E2336` | `#FFFFFF` | `#0D101A` |
| `--bg-input` | `#10131E` | `#FFFFFF` | `#090B12` |
| `--bg-hover` | `#252B42` | `#E6ECF8` | `#151A2B` |
| `--bg-active` | `#2C3450` | `#DAE3F5` | `#1D243B` |
| `--bg-backdrop` | `rgba(7, 9, 18, 0.68)` | `rgba(15, 23, 42, 0.40)` | `rgba(0, 0, 0, 0.82)` |
| `--text-primary` | `#F1F5FF` | `#0F172A` | `#F4F7FF` |
| `--text-secondary` | `#B2BCD6` | `#475569` | `#AEBAD6` |
| `--text-muted` | `#7480A1` | `#64748B` | `#7A86A8` |
| `--border` | `#283049` | `#D7E0F0` | `#1E253B` |
| `--border-subtle` | `#20263B` | `#E8EEF8` | `#151A2A` |
| `--border-strong` | `#3C486B` | `#94A3B8` | `#303B5E` |
| `--accent` (padrão: Ciano) | `#38BDF8` | `#0284C7` *(ajustado AA)* | `#38BDF8` |
| `--accent-hover` | `#7DD3FC` | `#0369A1` | `#7DD3FC` |
| `--accent-contrast` | `#06131C` | `#FFFFFF` | `#06131C` |
| `--accent-text` | `#7DD3FC` | `#0369A1` | `#7DD3FC` |
| `--danger` | `#FB7185` | `#E11D48` | `#FB7185` |
| `--success` | `#34D399` | `#059669` | `#34D399` |
| `--warning` | `#FBBF24` | `#D97706` | `#FCD34D` |
| `--status-dnd` | `#FB7185` | `#E11D48` | `#FB7185` |
| `--status-offline` | `#64748B` | `#94A3B8` | `#64748B` |

#### Estilo dos componentes (Proposta B)
- **Cantos arredondados:** `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 18px` (fluido e macio).
- **Botões:** cantos `10–12px` (ou pílula em ações rápidas), sombra sutil no botão primário e leve elevação no hover.
- **Inputs:** campo acolchoado com borda translúcida suave e brilho discreto de foco (`0 0 0 3px var(--accent-soft)`).
- **Mensagens:** itens com hover em cartão arredondado (`10px`), barra de digitação flutuante arredondada (`14px`) separada por margem generosa.
- **Barra lateral, modais e menus:** sensação de profundidade em camadas com `backdrop-filter: blur(12px)` em popovers/menus e sombras difusas (`0 18px 40px rgba(0,0,0,0.45)`).
- **Badges:** pílulas totalmente arredondadas (`999px`) com fundo `--accent-soft` e texto `--accent-text`.
- **Animações:** suaves (`180ms cubic-bezier(0.22, 1, 0.36, 1)`) com micro-escala em popovers (`0.97 → 1`).

---

### Proposta C — **Washi & Urushi (和紙・漆 — Editorial Japonês Quente)**

#### Conceito
Foge totalmente do visual genérico de apps de chat ao combinar laca negra quente (*urushi*) no escuro e papel artesanal marfim (*washi*) no claro, pontuados pelo vermelhão-terracota de um selo japonês (*hanko*). Entrega personalidade autoral forte, leitura editorial confortável e conexão direta com a origem japonesa do nome *Mujun*.

#### Logo (`盾`)
- **Desenho do `盾`:** Kanji **盾** com contraste de traço editorial (`Shippori Mincho` / `Noto Serif JP` peso `700`) gravado dentro de um **selo quadrado com cantos levemente arredondados (`6px`) e moldura dupla fina**, evocando um carimbo *hanko* tradicional reinterpretado para UI digital.
- **Wordmark:** `Paradox` em `DM Sans 500` + `Mujun` em `Shippori Mincho 700` (ou `Georgia` no fallback), acompanhado do selo vermelho-terracota `盾`.
- **Versões pequenas (favicon):**
  - `32×32 px`: selo quadrado `--accent` com borda interna sutil e `盾` centralizado em `--accent-contrast`.
  - `16×16 px`: quadrado arredondado sólido `--accent` com `盾` nítido de alto contraste.

#### Tipografia (OFL)
- **Interface:** `DM Sans` (pesos `400, 500, 600, 700`), fallback `'Segoe UI', system-ui, sans-serif`.
- **Títulos e Logo:** `Shippori Mincho` (`600, 700`), fallback `Georgia, serif`.
- **Código:** `IBM Plex Mono` (`400, 500`), fallback `Consolas, monospace`.

#### Paleta completa em tokens (Proposta C)

| Token | Modo Escuro (padrão) | Modo Claro (*Washi*) | Modo OLED |
|---|---|---|---|
| `--bg-rail` | `#0F0D0C` | `#EAE2D6` | `#000000` |
| `--bg-sidebar` | `#161311` | `#F2ECE2` | `#080706` |
| `--bg-base` | `#1B1815` | `#FAF6F0` | `#000000` |
| `--bg-elevated` | `#24201C` | `#FFFDF9` | `#0F0D0B` |
| `--bg-input` | `#14110F` | `#FFFDF9` | `#0B0908` |
| `--bg-hover` | `#2C2722` | `#EAE1D4` | `#1A1613` |
| `--bg-active` | `#352E28` | `#E0D4C3` | `#231E1A` |
| `--bg-backdrop` | `rgba(10, 8, 6, 0.74)` | `rgba(28, 22, 16, 0.42)` | `rgba(0, 0, 0, 0.85)` |
| `--text-primary` | `#F5EFE6` | `#1F1A17` | `#F7F2EB` |
| `--text-secondary` | `#C0B5A8` | `#574D44` | `#BEB3A6` |
| `--text-muted` | `#877B6E` | `#786B5E` | `#8A7E71` |
| `--border` | `#332C26` | `#DDD3C5` | `#26201B` |
| `--border-subtle` | `#28221D` | `#ECE4D8` | `#1B1714` |
| `--border-strong` | `#4D433A` | `#B5A695` | `#3D342C` |
| `--accent` (padrão: Terracota) | `#E06D3B` | `#C2410C` *(ajustado AA)* | `#E06D3B` |
| `--accent-hover` | `#EC8658` | `#9A3412` | `#EC8658` |
| `--accent-contrast` | `#140904` | `#FFFFFF` | `#140904` |
| `--accent-text` | `#F08A5D` | `#B83B0A` | `#F08A5D` |
| `--danger` | `#E15252` | `#B91C1C` | `#F87171` |
| `--success` | `#52B788` | `#2D6A4F` | `#6EE7B7` |
| `--warning` | `#E9B44C` | `#B45309` | `#FCD34D` |
| `--status-dnd` | `#E15252` | `#B91C1C` | `#F87171` |
| `--status-offline` | `#7A7066` | `#9C8F82` | `#7A7066` |

#### Estilo dos componentes (Proposta C)
- **Cantos arredondados:** `--radius-sm: 5px`, `--radius-md: 8px`, `--radius-lg: 12px` (equilibrado e artesanal).
- **Botões:** estilo firme de selo, bordas sutis quentes, estado ativo com toque tátil discreto.
- **Inputs:** superfície limpa com foco em linha terracota sem brilho neon exagerado.
- **Mensagens:** ritmo editorial com respiro vertical generoso (`line-height: 1.5`), separadores de data com traço fino e tipografia legível.
- **Barra lateral, modais e menus:** cartões com borda quente `1px` e sombra seca contida (`0 10px 28px rgba(0,0,0,0.40)`).
- **Badges:** estilo carimbo/etiqueta com borda fina na cor do cargo ou do destaque.
- **Animações:** serenas e controladas (`160ms ease`), sem efeitos chamativos.

---

### Proposta D — **Obsidiana Nocturne** ✅ **(ESCOLHIDA — Identidade Oficial)**

#### Conceito
Fiel à estética ultraprofundada e minimalista do MiniCord original, trazida para o **Paradox Mujun** com cores de destaque e estados 100% próprios. O chat em preto puro (`#000000`) contrasta com colunas quase-negras (`#060608`, `#09090b`, `#070709`) separadas por linhas finíssimas de `1px` (`#16161a`), coroado pelo cartão de usuário com brilho roxo→fúcsia e ícones Lucide de traço limpo.

#### Logo (`盾`)
- **Desenho do `盾`:** Kanji **盾** limpo e centralizado (`Noto Sans JP` / `Inter` peso `700`) dentro de um **ícone de servidor quadrado arredondado de `14px` (`48×48 px`)**, preenchido com a cor de destaque (`--accent`), texto em alto contraste (`--accent-contrast`) e brilho suave da mesma cor (`0 8px 20px rgba(accent, 0.28)`).
- **Wordmark:** `Paradox Mujun` em `Inter` peso `600–700`, `letter-spacing: -0.02em`, direto e limpo sem ornamentos excessivos.
- **Versões pequenas (favicon):**
  - `32×32 px`: quadrado arredondado (`rx="9"` em `viewBox="0 0 32 32"`, equivalente proporcional a `14px` em `48px`) preenchido com `--accent`, brilho interno sutil no topo (`rgba(255,255,255,0.14)`) e `盾` centralizado em `#FFFFFF`.
  - `16×16 px`: mesmo quadrado arredondado sólido em `--accent` com `盾` em peso forte (`font-size="20"` no `viewBox 32`) para leitura imediata na aba do navegador.

#### Tipografia e Ícones (OFL / MIT)
- **Interface, títulos e logo:** `Inter` (`400, 500, 600, 700`, OFL) + `Noto Sans JP` (`700`) para o kanji `盾`; fallback `system-ui, -apple-system, 'Segoe UI', sans-serif`.
- **Código:** `JetBrains Mono` / `ui-monospace` (`400, 500`, OFL), fallback `Consolas, monospace`.
- **Ícones:** `lucide-react` em traço fino (`stroke-width: 1.75`).

#### Cor de destaque padrão e presets (substituindo `#5865f2`)
O padrão oficial aprovado é **D2 Violeta Mujun (`#7C3AED`)**, que se funde diretamente ao degradê roxo→fúcsia do painel do usuário e atinge contraste **WCAG AA `5.71:1`** com texto branco `#FFFFFF`. A opção **D1 Índigo Nocturne (`#5A52E8`)** entra como um dos 8 presets selecionáveis em **Aparência**:

| Papel | Nome | Hex base (`--accent`) | Hover (`--accent-hover`) | Texto no fundo escuro (`--accent-text`) | Contraste botão (`#FFFFFF`) |
|---|---|---:|---:|---:|---:|
| **Padrão oficial (D2)** | **Violeta Mujun** | **`#7C3AED`** | `#6D28D9` | `#B794FF` (`8.2:1` no `#000`) | `5.71:1 ✓ AA` |
| **Preset (D1)** | **Índigo Nocturne** | `#5A52E8` | `#4A42D4` | `#8E89FF` (`7.3:1` no `#000`) | `5.52:1 ✓ AA` |

Os 8 presets da Proposta D são: **Violeta Mujun (`#7C3AED`, padrão)**, **Índigo Nocturne (`#5A52E8`)**, **Fúcsia (`#C026D3`)**, **Esmeralda (`#10B981`)**, **Ciano (`#0EA5E9`)**, **Rubi (`#F43F5E`)**, **Âmbar (`#F59E0B`)** e **Grafite (`#64748B`)**.

#### Cores de estado próprias (substituindo as cores do Discord)

| Estado / Semântica | Token | Escuro / OLED | Claro |
|---|---|---|---|
| **Online / Sucesso** | `--success` | `#10B981` | `#059669` |
| **Ausente / Aviso** | `--warning` | `#F59E0B` | `#D97706` |
| **Não perturbe (DND)** | `--status-dnd` | `#F43F5E` | `#E11D48` |
| **Erro / Destrutivo** | `--danger` | `#E11D48` | `#BE123C` |
| **Offline / Invisível** | `--status-offline` | `#71717A` | `#94A3B8` |

#### Paleta completa em tokens (Proposta D — Escolhida)

| Token | Modo Escuro (padrão — App Antigo) | Modo Claro | Modo OLED (Preto Total) |
|---|---|---|---|
| `--bg-rail` | `#060608` | `#ECECF2` | `#000000` |
| `--bg-sidebar` | `#09090B` | `#F4F4F8` | `#000000` |
| `--bg-right` | `#070709` | `#F7F7FA` | `#000000` |
| `--bg-header` | `#050507` | `#FAFAFC` | `#000000` |
| `--bg-base` | `#000000` | `#FFFFFF` | `#000000` |
| `--bg-elevated` | `#0D0D11` | `#FFFFFF` | `#08080B` |
| `--bg-surface` | `#111115` | `#F4F4F8` | `#0C0C10` |
| `--bg-input` | `#101014` | `#F4F4F8` | `#09090D` |
| `--bg-hover` | `#141418` | `#EAEAF2` | `#111116` |
| `--bg-active` | `#1C1C24` | `#E1E1EC` | `#181820` |
| `--bg-backdrop` | `rgba(0, 0, 0, 0.80)` | `rgba(17, 17, 24, 0.45)` | `rgba(0, 0, 0, 0.88)` |
| `--text-primary` | `#F2F3F5` | `#111118` | `#F5F6F8` |
| `--text-normal` | `#DBDEE1` | `#27272A` | `#E4E6EA` |
| `--text-secondary` | `#A1A1AA` (`zinc-400`) | `#52525B` (`zinc-600`) | `#A1A1AA` |
| `--text-muted` | `#71717A` (`zinc-500`) | `#71717A` (`zinc-500`) | `#71717A` |
| `--border` | `#16161A` | `#E4E4EC` | `#16161A` |
| `--border-subtle` | `#1D1D24` | `#EDEDF4` | `#1B1B22` |
| `--border-strong` | `#262630` | `#CFCFDA` | `#262630` |
| `--spoiler-bg` / `--spoiler-hover` | `#27272F` / `#32323D` | `#D4D4DF` / `#C4C4D2` | `#1E1E26` / `#292934` |
| `--user-card-bg` | `linear-gradient(125deg, rgba(16,16,20,.96) 0%, rgba(46,16,60,.72) 65%, rgba(124,34,145,.55) 100%)` | `linear-gradient(125deg, rgba(255,255,255,.98) 0%, rgba(243,232,255,.92) 65%, rgba(233,213,255,.85) 100%)` | `linear-gradient(125deg, rgba(0,0,0,.98) 0%, rgba(46,16,60,.62) 68%, rgba(124,34,145,.42) 100%)` |
| `--user-card-border` | `rgba(168, 85, 247, 0.25)` | `rgba(168, 85, 247, 0.30)` | `rgba(168, 85, 247, 0.25)` |
| `--user-card-shadow` | `0 8px 24px rgba(0, 0, 0, 0.80), inset 0 1px 0 rgba(255, 255, 255, 0.06)` | `0 6px 20px rgba(88, 28, 135, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.9)` | `0 8px 24px rgba(0, 0, 0, 0.90), inset 0 1px 0 rgba(255, 255, 255, 0.05)` |
| `--avatar-gradient` | `linear-gradient(135deg, #A855F7 0%, #C026D3 100%)` | `linear-gradient(135deg, #A855F7 0%, #C026D3 100%)` | `linear-gradient(135deg, #A855F7 0%, #C026D3 100%)` |
| `--accent` (padrão D2) | `#7C3AED` | `#7C3AED` | `#7C3AED` |
| `--accent-hover` | `#6D28D9` | `#6D28D9` | `#6D28D9` |
| `--accent-contrast` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `--accent-text` | `#B794FF` | `#6D28D9` | `#B794FF` |
| `--danger` | `#E11D48` | `#BE123C` | `#F43F5E` |
| `--success` | `#10B981` | `#059669` | `#10B981` |
| `--warning` | `#F59E0B` | `#D97706` | `#F59E0B` |
| `--status-dnd` | `#F43F5E` | `#E11D48` | `#F43F5E` |
| `--status-offline` | `#71717A` | `#94A3B8` | `#71717A` |

#### Estilo dos componentes (Proposta D)
- **Cantos arredondados:** `6px` (itens de lista de canais/membros), `8px` (botões e inputs), `12px` (cards, barra de digitação e painel do usuário), `14px` (ícone de servidor ativo/hover), `16px` (modais).
- **Ícones de servidor:** `48×48 px`, círculo (`50%`) em repouso → quadrado arredondado `14px` no hover/ativo (`transition: border-radius 0.2s ease, background-color 0.2s ease`); o ativo usa `--accent` + sombra suave da mesma cor (`0 8px 20px rgba(accent, 0.28)`).
- **Painel do usuário:** card flutuante (`rounded-xl`, margem `8px`) com `.user-card-glow` (degradê escuro→roxo→fúcsia, borda `rgba(168,85,247,.25)`, sombra profunda e brilho interno `1px` no topo).
- **Avatares sem foto:** degradê `purple-500 → fuchsia-600` (`#A855F7 → #C026D3`) com iniciais brancas em negrito.
- **Cabeçalhos de seção e badges:** títulos de categoria em `11px`, caixa alta, `tracking-wider`, `zinc-500` (`CANAIS DE TEXTO`, `CANAIS DE VOZ`, `DONO — 1`); etiquetas pequenas (`10px`, `4px` de raio) com fundo suave (`--accent-soft`) e texto `--accent-text` (ex.: `VOCÊ`, `MOD`).
- **Modais e menus:** fundo `#0d0d11`, borda `1px solid #22222b`, `16px` de raio, backdrop `rgba(0,0,0,.80)` com `backdrop-filter: blur(4px)`.
- **Scrollbar:** `6px` de largura, trilho transparente, thumb `#1e1e24` (`999px`) escurecendo/clareando discretamente no hover (`#2e2e38`).

---

## Parte 3 — Comparativo Rápido das 4 Propostas

| Aspecto | Proposta A — Kurogane | Proposta B — Aegis Glass | Proposta C — Washi & Urushi | **Proposta D — Obsidiana Nocturne (ESCOLHIDA)** |
|---|---|---|---|---|
| **Clima visual** | Técnico, preciso, silencioso | Moderno, fluido, acolhedor | Autoral, editorial, quente | **Preto puro minimalista + brilho roxo/fúcsia** |
| **Fundo escuro base** | `#13171D` (grafite aço) | `#161A28` (ardósia azulada) | `#1B1815` (laca carvão quente) | **`#000000` (chat preto puro)** |
| **Fundo claro base** | `#F8FAFC` (gelo limpo) | `#F7F9FD` (branco azulado) | `#FAF6F0` (papel *washi* marfim) | **`#FFFFFF` + colunas `#F4F4F8`** |
| **Destaque padrão** | `#10B981` (Jade) | `#38BDF8` (Ciano) | `#E06D3B` (Terracota) | **`#7C3AED` (Violeta Mujun · D2)** |
| **Moldura do `盾`** | Escudo chanfrado (45°) | Escudo heráldico curvado | Selo quadrado *hanko* | **Ícone de servidor `14px` com glow** |
| **Cantos** | Compactos (`4 / 6 / 10px`) | Amplos (`8 / 12 / 18px`) | Equilibrados (`5 / 8 / 12px`) | **`6 / 8 / 12 / 16px` (`14px` servidor)** |
| **Tipografia** | Plus Jakarta + Space Grotesk + JetBrains Mono | Inter + Outfit + Fira Code | DM Sans + Shippori Mincho + IBM Plex Mono | **`Inter` + `Noto Sans JP` (`盾`) + Lucide** |
| **Prévia interativa** | `docs/previas/proposta-a.html` | `docs/previas/proposta-b.html` | `docs/previas/proposta-c.html` | **`docs/previas/proposta-d.html`** |
