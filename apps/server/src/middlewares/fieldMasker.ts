import { AuthenticatedUser } from './auth';

export function maskItemForEmployee(item: any, user?: AuthenticatedUser) {
  const hasConfiguredFreight = Boolean(
    (item.kachaFreightRate !== null && item.kachaFreightRate !== undefined && Number(item.kachaFreightRate) > 0) ||
    (item.pakkaFreightRate !== null && item.pakkaFreightRate !== undefined && Number(item.pakkaFreightRate) > 0)
  );

  if (user?.role === 'ADMIN' || user?.role === 'READ_ONLY_ADMIN') {
    return { ...item, hasConfiguredFreight };
  }

  // Clone and remove sensitive cost / transporter rate info for employees
  const { costPricePerBaseUnit, kachaFreightRate, pakkaFreightRate, ...safeItem } = item;
  return { ...safeItem, hasConfiguredFreight };
}

export function maskInventoryLedgerForEmployee(log: any, user?: AuthenticatedUser) {
  if (user?.role === 'ADMIN' || user?.role === 'READ_ONLY_ADMIN') {
    return log;
  }

  const { costPrice, totalCost, transporterAmount, transporter, transporterId, ...safeLog } = log;
  return safeLog;
}
