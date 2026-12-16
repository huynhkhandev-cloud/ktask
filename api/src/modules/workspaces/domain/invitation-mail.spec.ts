import { buildInvitationMail } from './invitation-mail';

describe('buildInvitationMail', () => {
  const mail = buildInvitationMail({
    to: 'a@x.test',
    inviterName: '<a href="http://evil.test">Click</a>',
    workspaceName: 'R&D <b>',
    url: 'http://localhost:5180/invite/abc',
  });

  it('escapes names typed by users', () => {
    expect(mail.html).not.toContain('<a href="http://evil.test">');
    expect(mail.html).toContain('R&amp;D &lt;b&gt;');
  });

  it('carries the invitation link in both bodies', () => {
    expect(mail.text).toContain('/invite/abc');
    expect(mail.html).toContain('href="http://localhost:5180/invite/abc"');
  });
});
