const MAX_WINDOW_DAYS = 365;
const MAX_PAGE_SIZE = 100;

export interface ParsedPublicApiQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly from: Date | undefined;
  readonly to: Date | undefined;
}

export function parsePublicApiQuery(query: {
  page?: string;
  pageSize?: string;
  from?: string;
  to?: string;
}): { ok: true; value: ParsedPublicApiQuery } | { ok: false; error: string } {
  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const n = Number(query.page);
    if (!Number.isInteger(n) || n < 1) {
      return { ok: false, error: 'page must be an integer >= 1.' };
    }
    page = n;
  }

  let pageSize = 20;
  if (query.pageSize !== undefined && query.pageSize !== '') {
    const n = Number(query.pageSize);
    if (!Number.isInteger(n) || n < 1 || n > MAX_PAGE_SIZE) {
      return {
        ok: false,
        error: `pageSize must be an integer between 1 and ${MAX_PAGE_SIZE}.`,
      };
    }
    pageSize = n;
  }

  let from: Date | undefined;
  let to: Date | undefined;
  if ((query.from && !query.to) || (!query.from && query.to)) {
    return {
      ok: false,
      error: 'Provide both from and to date parameters, or neither.',
    };
  }
  if (query.from && query.to) {
    from = new Date(query.from);
    to = new Date(query.to);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return { ok: false, error: 'from and to must be valid ISO date strings.' };
    }
    if (from.getTime() >= to.getTime()) {
      return { ok: false, error: 'from must be before to.' };
    }
    const diffDays = (to.getTime() - from.getTime()) / 86_400_000;
    if (diffDays > MAX_WINDOW_DAYS) {
      return {
        ok: false,
        error: `Date window cannot exceed ${MAX_WINDOW_DAYS} days.`,
      };
    }
  }

  return { ok: true, value: { page, pageSize, from, to } };
}
