import { markdownToHtml } from './markdown.util';

describe('markdownToHtml', () => {
  it('met en forme titres, listes, gras et code', () => {
    const html = markdownToHtml('# Titre\n\nUn **mot** et `code`.\n\n- un\n- deux\n\n1. premier\n2. second');
    expect(html).toContain('<h1>Titre</h1>');
    expect(html).toContain('<p>Un <strong>mot</strong> et <code>code</code>.</p>');
    expect(html).toContain('<ul>\n<li>un</li>\n<li>deux</li>\n</ul>');
    expect(html).toContain('<ol>\n<li>premier</li>\n<li>second</li>\n</ol>');
  });

  it("échappe tout HTML d'un guide : aucune balise ne peut être injectée", () => {
    const html = markdownToHtml('<script>alert(1)</script> et <img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });
});
