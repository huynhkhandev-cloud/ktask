/** Plan gates. Phase 7 replaces the allow-all adapter with the billing module. */
export interface Entitlements {
  ensureFeature(feature: string): Promise<void>;
  hasFeature(feature: string): Promise<boolean>;
  ensureCanAdd(limit: string, count: number): Promise<void>;
  getLimit(limit: string): Promise<number | null>;
  consumeMeter(meter: string, amount?: number): Promise<void>;
}

export const ENTITLEMENTS = Symbol('Entitlements');
