import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MessageContent } from './MessageContent';

describe('markdown seguro', () => {
  it('formata texto e esconde spoiler sem executar HTML ou links perigosos', () => {
    const html = renderToStaticMarkup(
      <MessageContent
        roles={[]}
        segments={[
          {
            type: 'text',
            text: '**forte** __sublinhado__ ||segredo|| <img src=x onerror=alert(1)> [ataque](javascript:alert(1)) [seguro](https://example.com)',
          },
        ]}
      />,
    );
    expect(html).toContain('<strong>forte</strong>');
    expect(html).toContain('<u>sublinhado</u>');
    expect(html).toContain('Spoiler oculto');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
