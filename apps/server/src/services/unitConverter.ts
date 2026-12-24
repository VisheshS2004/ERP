import { db, ItemRecord } from '../db/repository';

export interface UnitComponent {
  multiplier: number;
  parentUnitId: string | null;
  parentUnitName?: string | null;
}

export interface UnitConversionFactor {
  unitId: string;
  unitName: string;
  factorToBase: number; // e.g. 42 for Bora
  components?: UnitComponent[];
}

export interface ItemUnitFactorsResult {
  baseUnitId: string;
  baseUnitName: string;
  factors: Map<string, UnitConversionFactor>;
}

// In-memory cache for resolved unit factors to avoid repeated database hits
const factorsCache = new Map<string, ItemUnitFactorsResult>();

export function invalidateUnitFactorsCache(itemId?: string) {
  if (itemId) {
    factorsCache.delete(itemId);
  } else {
    factorsCache.clear();
  }
}

export function computeFactorsFromItem(item: ItemRecord): ItemUnitFactorsResult {
  const factors = new Map<string, UnitConversionFactor>();

  // Base unit factor is always 1
  factors.set(item.baseUnitId, {
    unitId: item.baseUnitId,
    unitName: item.baseUnitName,
    factorToBase: 1,
    components: [],
  });

  // Group conversions by unitId (to support multi-component compound units)
  const unitComponentsMap = new Map<
    string,
    { unitName: string; components: UnitComponent[] }
  >();

  if (item.conversions) {
    for (const conv of item.conversions) {
      const comp: UnitComponent = {
        multiplier: Number(conv.multiplier),
        parentUnitId: conv.parentUnitId,
        parentUnitName: conv.parentUnitName || null,
      };

      const existing = unitComponentsMap.get(conv.unitId);
      if (existing) {
        existing.components.push(comp);
      } else {
        unitComponentsMap.set(conv.unitId, {
          unitName: conv.unitName,
          components: [comp],
        });
      }
    }
  }

  // Recursive resolver to resolve compound factor to base unit
  function resolveFactor(unitId: string, visited: Set<string> = new Set()): number {
    if (unitId === item.baseUnitId) return 1;
    if (visited.has(unitId)) return 1; // cycle safety
    visited.add(unitId);

    const unitDef = unitComponentsMap.get(unitId);
    if (!unitDef || unitDef.components.length === 0) {
      return 1;
    }

    let totalFactor = 0;
    for (const comp of unitDef.components) {
      const childId = comp.parentUnitId || item.baseUnitId;
      const childFactor = resolveFactor(childId, new Set(visited));
      totalFactor += comp.multiplier * childFactor;
    }

    return totalFactor > 0 ? totalFactor : 1;
  }

  for (const [unitId, def] of unitComponentsMap.entries()) {
    const factor = resolveFactor(unitId);
    factors.set(unitId, {
      unitId,
      unitName: def.unitName,
      factorToBase: factor,
      components: def.components,
    });
  }

  const result: ItemUnitFactorsResult = {
    baseUnitId: item.baseUnitId,
    baseUnitName: item.baseUnitName,
    factors,
  };

  factorsCache.set(item.id, result);
  return result;
}

export async function getItemUnitFactors(itemOrId: string | ItemRecord): Promise<ItemUnitFactorsResult> {
  if (typeof itemOrId === 'object' && itemOrId !== null) {
    return computeFactorsFromItem(itemOrId);
  }

  const cached = factorsCache.get(itemOrId);
  if (cached) {
    return cached;
  }

  const item = await db.findItemById(itemOrId);
  if (!item) {
    throw new Error(`Item not found: ${itemOrId}`);
  }

  return computeFactorsFromItem(item);
}

export async function convertToBaseQty(
  itemOrId: string | ItemRecord,
  enteredUnitId: string,
  enteredQty: number
): Promise<{ baseQty: number; factor: number }> {
  const { factors } = await getItemUnitFactors(itemOrId);
  const unitInfo = factors.get(enteredUnitId);

  if (!unitInfo) {
    return { baseQty: enteredQty, factor: 1 };
  }

  const baseQty = enteredQty * unitInfo.factorToBase;
  return { baseQty, factor: unitInfo.factorToBase };
}

export async function formatBreakdown(itemOrId: string | ItemRecord, totalBaseQty: number): Promise<string> {
  const { factors, baseUnitName } = await getItemUnitFactors(itemOrId);

  const sorted = Array.from(factors.values()).sort((a, b) => b.factorToBase - a.factorToBase);

  let remaining = Math.floor(totalBaseQty);
  const parts: string[] = [];

  for (const item of sorted) {
    if (item.factorToBase <= 1) continue;
    const count = Math.floor(remaining / item.factorToBase);
    if (count > 0) {
      parts.push(`${count} ${item.unitName}`);
      remaining %= item.factorToBase;
    }
  }

  if (remaining > 0 || parts.length === 0) {
    parts.push(`${remaining} ${baseUnitName}`);
  }

  return parts.join(', ');
}
