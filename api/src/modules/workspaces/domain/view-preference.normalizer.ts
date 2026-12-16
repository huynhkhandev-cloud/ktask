import {
  VIEW_PREF_KNOWN_PRIORITIES,
  VIEW_PREF_KNOWN_TABS,
  VIEW_PREF_KNOWN_TYPES,
  type ViewPreferencesDto,
} from '@ktask/contracts';

function matchVocabulary(value: string, vocabulary: readonly string[]): string {
  const lower = value.toLowerCase();
  return vocabulary.find((item) => item.toLowerCase() === lower) ?? value;
}

function canonicalizeList(
  values: readonly string[],
  vocabulary: readonly string[],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const canonical = matchVocabulary(trimmed, vocabulary);
    if (!seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
  }
  return out;
}

function distinctStrings(
  values: readonly string[],
  caseInsensitive: boolean,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = caseInsensitive ? trimmed.toLowerCase() : trimmed;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

export function normalizeViewPreferences(
  input: ViewPreferencesDto,
): ViewPreferencesDto {
  return {
    hideDoneItems: Boolean(input.hideDoneItems),
    assignedToMe: Boolean(input.assignedToMe),
    types: canonicalizeList(input.types ?? [], VIEW_PREF_KNOWN_TYPES),
    priorities: canonicalizeList(
      input.priorities ?? [],
      VIEW_PREF_KNOWN_PRIORITIES,
    ),
    assigneeIds: distinctStrings(input.assigneeIds ?? [], true),
    sprint: input.sprint?.trim() || null,
    hiddenStatusIds: distinctStrings(input.hiddenStatusIds ?? [], false),
    defaultTab: input.defaultTab?.trim()
      ? matchVocabulary(input.defaultTab.trim(), VIEW_PREF_KNOWN_TABS)
      : null,
  };
}
