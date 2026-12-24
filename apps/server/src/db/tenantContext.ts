import { AsyncLocalStorage } from 'async_hooks';

const tenantStorage = new AsyncLocalStorage<string>();

export function runWithTenant<T>(tenantId: string, fn: () => T): T {
  return tenantStorage.run(tenantId, fn);
}

export function getTenantId(): string | undefined {
  return tenantStorage.getStore();
}

export function getRequiredTenantId(): string {
  const tenantId = tenantStorage.getStore();
  if (!tenantId) {
    throw new Error('Tenant context missing: authenticated company scope is required');
  }
  return tenantId;
}
