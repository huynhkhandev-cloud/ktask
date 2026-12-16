import { escapeHtml } from '../../../shared/html/escape-html';

export { escapeHtml };

import {
  EMAIL_FLOW_TYPES,
  type EmailBrandingDto,
  type EmailFlowType,
} from '@ktask/contracts';

export const UNKNOWN_EMAIL_FLOW_ERROR = 'Unknown email flow.';

export interface DefaultEmailFlow {
  readonly eventType: EmailFlowType;
  readonly label: string;
  readonly defaultEnabled: boolean;
  readonly subjectTemplate: string;
  readonly bodyTemplate: string;
  readonly placeholders: readonly string[];
}

export const DEFAULT_EMAIL_BRANDING: EmailBrandingDto = {
  brandName: 'Ktask',
  accentColor: '#FF4B0B',
  logoUrl: null,
  footerText: 'Sent by Ktask delivery workspace.',
};

export const EMAIL_FLOW_CATALOG: Record<EmailFlowType, DefaultEmailFlow> = {
  WorkItemAssigned: {
    eventType: 'WorkItemAssigned',
    label: 'Work item assigned',
    defaultEnabled: true,
    subjectTemplate: '[{{workItemKey}}] Assigned to you: {{workItemTitle}}',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> assigned <strong>{{workItemKey}}</strong> ({{workItemTitle}}) to you.</p><p><a href="{{linkUrl}}">Open work item</a></p>',
    placeholders: ['actorName', 'workItemKey', 'workItemTitle', 'linkUrl'],
  },
  WorkItemStatusChanged: {
    eventType: 'WorkItemStatusChanged',
    label: 'Work item status changed',
    defaultEnabled: true,
    subjectTemplate: '[{{workItemKey}}] Moved to {{toStatus}}',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> moved <strong>{{workItemKey}}</strong> ({{workItemTitle}}) from {{fromStatus}} to <strong>{{toStatus}}</strong>.</p><p><a href="{{linkUrl}}">View update</a></p>',
    placeholders: [
      'actorName',
      'workItemKey',
      'workItemTitle',
      'fromStatus',
      'toStatus',
      'linkUrl',
    ],
  },
  Mention: {
    eventType: 'Mention',
    label: 'Mentioned in a comment',
    defaultEnabled: true,
    subjectTemplate: '{{actorName}} mentioned you on {{workItemKey}}',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> mentioned you on <strong>{{workItemKey}}</strong>:</p><blockquote>{{excerpt}}</blockquote><p><a href="{{linkUrl}}">Reply in Ktask</a></p>',
    placeholders: ['actorName', 'workItemKey', 'workItemTitle', 'excerpt', 'linkUrl'],
  },
  ProjectMemberAdded: {
    eventType: 'ProjectMemberAdded',
    label: 'Added to a project',
    defaultEnabled: true,
    subjectTemplate: 'You were added to {{projectName}}',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> added you to project <strong>{{projectName}}</strong> as <strong>{{role}}</strong>.</p><p><a href="{{linkUrl}}">Open project</a></p>',
    placeholders: ['actorName', 'projectName', 'role', 'linkUrl'],
  },
  ProjectMemberRoleChanged: {
    eventType: 'ProjectMemberRoleChanged',
    label: 'Project role updated',
    defaultEnabled: true,
    subjectTemplate: 'Your role in {{projectName}} changed to {{role}}',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> updated your role in <strong>{{projectName}}</strong> to <strong>{{role}}</strong>.</p><p><a href="{{linkUrl}}">Open project</a></p>',
    placeholders: ['actorName', 'projectName', 'role', 'linkUrl'],
  },
  WorkItemOverdue: {
    eventType: 'WorkItemOverdue',
    label: 'Daily overdue digest',
    defaultEnabled: true,
    subjectTemplate: 'You have {{overdueCount}} overdue work item(s)',
    bodyTemplate:
      '<p>The following assigned items are past due:</p><p>{{overdueSummary}}</p><p><a href="{{linkUrl}}">Review My Tasks</a></p>',
    placeholders: ['overdueCount', 'overdueSummary', 'linkUrl'],
  },
  StakeholderInvited: {
    eventType: 'StakeholderInvited',
    label: 'Workspace invitation',
    defaultEnabled: true,
    subjectTemplate: 'You are invited to join {{workspaceName}} on Ktask',
    bodyTemplate:
      '<p><strong>{{actorName}}</strong> invited you to join <strong>{{workspaceName}}</strong> as <strong>{{role}}</strong>.</p><p><a href="{{linkUrl}}">Accept invitation</a></p>',
    placeholders: ['actorName', 'workspaceName', 'role', 'linkUrl'],
  },
  AutomationTriggered: {
    eventType: 'AutomationTriggered',
    label: 'Automation notification',
    defaultEnabled: true,
    subjectTemplate: 'Automation alert: {{ruleName}}',
    bodyTemplate:
      '<p>{{message}}</p><p><a href="{{linkUrl}}">Open Ktask</a></p>',
    placeholders: ['ruleName', 'message', 'linkUrl'],
  },
  Escalation: {
    eventType: 'Escalation',
    label: 'Manager escalation',
    defaultEnabled: true,
    subjectTemplate: 'Escalation: {{title}}',
    bodyTemplate:
      '<p>{{message}}</p><p><a href="{{linkUrl}}">Review item</a></p>',
    placeholders: ['title', 'message', 'linkUrl'],
  },
  PerformanceAlert: {
    eventType: 'PerformanceAlert',
    label: 'KPI & overload alert',
    defaultEnabled: true,
    subjectTemplate: 'Delivery alert: {{title}}',
    bodyTemplate:
      '<p>{{message}}</p><p><a href="{{linkUrl}}">Inspect metrics</a></p>',
    placeholders: ['title', 'message', 'linkUrl'],
  },
};

export function isKnownEmailFlow(value: string): value is EmailFlowType {
  return (EMAIL_FLOW_TYPES as readonly string[]).includes(value);
}

/** Strips dangerous tags/attributes from admin-authored template HTML on save. */
export function sanitizeTemplateHtml(html: string): string {
  return html
    .replace(/<\s*(script|iframe|object|embed|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export function renderPlaceholders(
  template: string,
  variables: Record<string, string>,
  options: { escapeValues: boolean },
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const raw = variables[key] ?? '';
    return options.escapeValues ? escapeHtml(raw) : raw;
  });
}

export function wrapResponsiveEmailHtml(
  branding: EmailBrandingDto,
  subject: string,
  renderedBodyHtml: string,
): string {
  const safeBrand = escapeHtml(branding.brandName);
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(branding.accentColor)
    ? branding.accentColor
    : '#FF4B0B';
  const safeFooter = escapeHtml(branding.footerText ?? '');
  const logoHtml = branding.logoUrl
    ? `<img src="${escapeHtml(branding.logoUrl)}" alt="${safeBrand}" style="height:28px;margin-right:10px;vertical-align:middle;" />`
    : '';

  return [
    '<!doctype html><html><body style="margin:0;padding:24px;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#111827;">',
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;">',
    `<div style="height:4px;background:${safeColor};"></div>`,
    `<div style="padding:20px 24px;border-bottom:1px solid #e5e7eb;">${logoHtml}<strong style="font-size:16px;">${safeBrand}</strong></div>`,
    `<div style="padding:24px;font-size:14px;line-height:1.6;"><h2 style="margin:0 0 12px;font-size:18px;">${escapeHtml(subject)}</h2>${renderedBodyHtml}</div>`,
    `<div style="padding:14px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">${safeFooter}</div>`,
    '</div></body></html>',
  ].join('');
}

export function buildAppLink(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}
