import { escapeHtml } from '../../../shared/html/escape-html';

interface InvitationMailInput {
  to: string;
  inviterName: string;
  workspaceName: string;
  url: string;
}

export function buildInvitationMail(input: InvitationMailInput) {
  const { to, inviterName, workspaceName, url } = input;
  const inviter = escapeHtml(inviterName);
  const workspace = escapeHtml(workspaceName);
  return {
    to,
    subject: `You're invited to join ${workspaceName} on Ktask`,
    text: `${inviterName} invited you to join ${workspaceName} on Ktask. Open this link to accept: ${url}`,
    html: `<p>${inviter} invited you to join <strong>${workspace}</strong> on Ktask.</p><p><a href="${escapeHtml(url)}">Accept invitation</a></p>`,
  };
}
