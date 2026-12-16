import {
  DEFAULT_EMAIL_BRANDING,
  isKnownEmailFlow,
  renderPlaceholders,
  sanitizeTemplateHtml,
  wrapResponsiveEmailHtml,
} from './email-template.policy';

describe('email template policy', () => {
  it('recognizes known email flows and rejects unknown ones', () => {
    expect(isKnownEmailFlow('WorkItemAssigned')).toBe(true);
    expect(isKnownEmailFlow('Mention')).toBe(true);
    expect(isKnownEmailFlow('NonExistentFlow')).toBe(false);
  });

  it('HTML-escapes placeholder values while preserving template tags', () => {
    const rendered = renderPlaceholders(
      '<p>{{actorName}} mentioned you: {{excerpt}}</p>',
      {
        actorName: '<script>alert(1)</script>',
        excerpt: 'Check "A & B"',
      },
      { escapeValues: true },
    );
    expect(rendered).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt; mentioned you: Check &quot;A &amp; B&quot;</p>',
    );
  });

  it('sanitizes dangerous admin HTML markup', () => {
    const cleaned = sanitizeTemplateHtml(
      '<p onclick="evil()">Hi</p><script>bad()</script><a href="javascript:alert(1)">link</a>',
    );
    expect(cleaned).not.toContain('<script');
    expect(cleaned).not.toContain('onclick');
    expect(cleaned).not.toContain('javascript:');
  });

  it('wraps email body in responsive branded HTML', () => {
    const html = wrapResponsiveEmailHtml(
      DEFAULT_EMAIL_BRANDING,
      'Assigned: CORE-1',
      '<p>Hello</p>',
    );
    expect(html).toContain('Ktask');
    expect(html).toContain('#FF4B0B');
    expect(html).toContain('Assigned: CORE-1');
  });
});
