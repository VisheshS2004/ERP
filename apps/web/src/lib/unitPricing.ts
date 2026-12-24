export interface UnitTier {
  unitId: string;
  unitName: string;
  factorToBase: number; // e.g. 50 for Bora, 10 for Katta, 1 for Packet
  price: number;        // e.g. 2400 for Bora, 480 for Katta, 48 for Packet
  isLargest: boolean;
  isBase: boolean;
}

export interface UnitPackagingGroup {
  unitId: string;
  components: { multiplier: string | number; parentUnitId: string }[];
}

/**
 * Computes the factorToBase for each unit and the proportional pricing for each unit tier.
 * Given a purchase price for a target unit (which defaults to the largest unit),
 * calculates the price of all smaller units down to the atomic base unit.
 */
export function computeUnitTiers(
  baseUnitId: string,
  packagingGroups: UnitPackagingGroup[],
  allUnits: { id: string; name: string }[],
  purchasePriceForTargetUnit: number | string = 0,
  targetUnitId?: string
): {
  tiers: UnitTier[];
  largestUnit: { id: string; name: string; factorToBase: number };
  baseUnit: { id: string; name: string };
  costPricePerBaseUnit: number;
} {
  const getUnitName = (id: string) => allUnits.find((u) => u.id === id)?.name || 'unit';

  // Build map of unitId -> components
  const groupMap = new Map<string, { multiplier: number; parentUnitId: string }[]>();
  for (const g of packagingGroups || []) {
    if (!g.unitId) continue;
    const comps = (g.components || []).map((c) => ({
      multiplier: Math.max(0, Number(c.multiplier) || 0),
      parentUnitId: c.parentUnitId || baseUnitId,
    }));
    groupMap.set(g.unitId, comps);
  }

  // Recursive resolver with cycle protection
  const factorCache = new Map<string, number>();
  function resolveFactor(unitId: string, visited = new Set<string>()): number {
    if (unitId === baseUnitId) return 1;
    if (factorCache.has(unitId)) return factorCache.get(unitId)!;
    if (visited.has(unitId)) return 1;
    visited.add(unitId);

    const comps = groupMap.get(unitId);
    if (!comps || comps.length === 0) return 1;

    let total = 0;
    for (const comp of comps) {
      const childFactor = resolveFactor(comp.parentUnitId || baseUnitId, new Set(visited));
      total += comp.multiplier * childFactor;
    }
    const result = total > 0 ? total : 1;
    factorCache.set(unitId, result);
    return result;
  }

  // Collect all unitIds
  const unitIds = new Set<string>();
  if (baseUnitId) unitIds.add(baseUnitId);
  for (const g of packagingGroups || []) {
    if (g.unitId) unitIds.add(g.unitId);
    for (const c of g.components || []) {
      if (c.parentUnitId) unitIds.add(c.parentUnitId);
    }
  }

  // Calculate factor for each
  const factorMap = new Map<string, number>();
  unitIds.forEach((uid) => {
    factorMap.set(uid, resolveFactor(uid));
  });

  // Find largest unit
  let largestUid = baseUnitId;
  let maxFactor = 1;
  factorMap.forEach((factor, uid) => {
    if (factor > maxFactor) {
      maxFactor = factor;
      largestUid = uid;
    }
  });

  const selectedTargetId = targetUnitId || largestUid || baseUnitId;
  const targetFactor = factorMap.get(selectedTargetId) || 1;
  const numPrice = Math.max(0, Number(purchasePriceForTargetUnit) || 0);

  // If price is for target unit, costPricePerBaseUnit = numPrice / targetFactor
  const costPricePerBaseUnit = targetFactor > 0 ? numPrice / targetFactor : 0;

  // Build tiers array
  const tiers: UnitTier[] = Array.from(unitIds).map((uid) => {
    const factor = factorMap.get(uid) || 1;
    return {
      unitId: uid,
      unitName: getUnitName(uid),
      factorToBase: factor,
      price: Math.round((costPricePerBaseUnit * factor + Number.EPSILON) * 100) / 100,
      isLargest: uid === largestUid,
      isBase: uid === baseUnitId,
    };
  });

  // Sort descending by factorToBase (largest unit first down to base unit)
  tiers.sort((a, b) => b.factorToBase - a.factorToBase);

  return {
    tiers,
    largestUnit: {
      id: largestUid,
      name: getUnitName(largestUid),
      factorToBase: maxFactor,
    },
    baseUnit: {
      id: baseUnitId,
      name: getUnitName(baseUnitId),
    },
    costPricePerBaseUnit,
  };
}

/**
 * Helper to compute unit breakdown and pricing tiers for an existing item record
 */
export function getItemUnitBreakdown(item: any, allUnits: { id: string; name: string }[]) {
  if (!item) {
    return {
      tiers: [],
      largestUnit: { id: '', name: '', factorToBase: 1 },
      baseUnit: { id: '', name: '' },
      costPricePerBaseUnit: 0,
    };
  }

  const map = new Map<string, { multiplier: string | number; parentUnitId: string }[]>();
  for (const c of item.conversions || []) {
    const list = map.get(c.unitId) || [];
    list.push({
      multiplier: c.multiplier,
      parentUnitId: c.parentUnitId || item.baseUnitId,
    });
    map.set(c.unitId, list);
  }
  const groups = Array.from(map.entries()).map(([unitId, components]) => ({
    unitId,
    components,
  }));

  const basePrice = Number(item.costPricePerBaseUnit || 0);
  return computeUnitTiers(item.baseUnitId, groups, allUnits, basePrice, item.baseUnitId);
}
