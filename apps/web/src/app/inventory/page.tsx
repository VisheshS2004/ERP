'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  Package,
  Plus,
  ArrowDownLeft,
  Calendar,
  Search,
  Filter,
  Layers,
  Truck,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  X,
  Edit3,
  Store,
  Trash2,
} from 'lucide-react';
import SearchableProductInput from '../../components/ui/SearchableProductInput';
import AddUnitModal, { ADD_NEW_UNIT_VALUE } from '../../components/ui/AddUnitModal';
import { computeUnitTiers, getItemUnitBreakdown } from '../../lib/unitPricing';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';
import { handleEnterAsTab, focusElement, useErpShortcuts } from '../../lib/keyboardNav';

export default function InventoryPage() {
  const { user, isAdmin, isReadOnlyAdmin, canAccessAdmin } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [transporters, setTransporters] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'stock' | 'history'>('stock');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Date Filter
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [showInwardModal, setShowInwardModal] = useState(false);

  // New Item State (Configures Largest Purchase Unit and Price, with automatic breakdown to Base Unit)
  const [newItem, setNewItem] = useState({
    sku: '',
    name: '',
    description: '',
    largestUnitId: '',
    purchasePriceLargest: '',
    baseUnitId: '',
    trackTransporter: false,
    kachaFreightRate: '',
    pakkaFreightRate: '',
    costPricePerBaseUnit: '',
    conversions: [] as { unitId: string; multiplier: number; parentUnitId?: string }[],
  });

  // Inward Stock State
  const [inwardData, setInwardData] = useState({
    itemId: '',
    enteredQty: '',
    enteredUnitId: '',
    vendorId: '',
    transporterId: '',
    transporterAmount: '',
    kachaQty: '',
    pakkaQty: '',
    date: new Date().toISOString().slice(0, 10),
    remarks: '',
  });

  const [inwardError, setInwardError] = useState<string | null>(null);
  const [inwardSuccess, setInwardSuccess] = useState<string | null>(null);
  const [itemError, setItemError] = useState<string | null>(null);

  // Packaging Unit Groups (Supports Compound Units: e.g., 1 Bora = 4 Katta + 1 Set)
  const [packagingGroups, setPackagingGroups] = useState<
    { unitId: string; components: { multiplier: string | number; parentUnitId: string }[] }[]
  >([]);

  // Packaging Modal State (for editing existing items)
  const [showPackagingModal, setShowPackagingModal] = useState(false);
  const [editingPackagingItem, setEditingPackagingItem] = useState<any>(null);
  const [editPackagingGroups, setEditPackagingGroups] = useState<
    { unitId: string; components: { multiplier: string | number; parentUnitId: string }[] }[]
  >([]);
  const [packagingLoading, setPackagingLoading] = useState(false);
  const [packagingError, setPackagingError] = useState<string | null>(null);
  const [packagingSuccess, setPackagingSuccess] = useState<string | null>(null);

  // Fixed Purchase Price Modal State
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [purchasePriceInput, setPurchasePriceInput] = useState('');
  const [priceTargetUnitId, setPriceTargetUnitId] = useState('');
  const [priceUpdateLoading, setPriceUpdateLoading] = useState(false);
  const [priceUpdateError, setPriceUpdateError] = useState<string | null>(null);
  const [priceUpdateSuccess, setPriceUpdateSuccess] = useState<string | null>(null);

  // Delete Product State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingItem, setDeletingItem] = useState<any>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Add New Unit Modal State
  const [addUnitTarget, setAddUnitTarget] = useState<{
    type: 'new-largest' | 'new-base' | 'edit-largest' | 'edit-base' | 'inward' | 'group' | 'none';
    mode?: 'new' | 'packaging' | 'edit';
    index?: number;
  } | null>(null);

  const handleUnitCreated = (created: { id: string; name: string }) => {
    setUnits((prev) => {
      if (prev.some((u) => u.id === created.id)) return prev;
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
    });
    if (!addUnitTarget) return;
    if (addUnitTarget.type === 'new-largest') handleNewItemUnitChange('largest', created.id);
    else if (addUnitTarget.type === 'new-base') handleNewItemUnitChange('base', created.id);
    else if (addUnitTarget.type === 'edit-largest') handleEditItemUnitChange('largest', created.id);
    else if (addUnitTarget.type === 'edit-base') handleEditItemUnitChange('base', created.id);
    else if (addUnitTarget.type === 'inward') setInwardData((prev) => ({ ...prev, enteredUnitId: created.id }));
    else if (addUnitTarget.type === 'group' && typeof addUnitTarget.index === 'number') {
      updatePackagingGroupUnit(addUnitTarget.index, created.id, addUnitTarget.mode || 'new');
    }
  };

  useErpShortcuts({
    tabs: [
      { key: 'stock', name: 'Stock Levels' },
      { key: 'history', name: 'Movements History' },
    ],
    activeTab,
    setActiveTab,
    onSave: () => {
      if (showInwardModal) {
        document.getElementById('confirm-inward-btn')?.click();
      } else if (showAddItemModal) {
        document.getElementById('save-new-item-btn')?.click();
      }
    },
    onNew: () => {
      setShowInwardModal(true);
      setTimeout(() => focusElement('inward-product-input'), 50);
    },
    onCancel: () => {
      if (showInwardModal) setShowInwardModal(false);
      else if (showAddItemModal) setShowAddItemModal(false);
      else if (showPackagingModal) setShowPackagingModal(false);
      else if (showPriceModal) setShowPriceModal(false);
      else if (showDeleteModal) setShowDeleteModal(false);
      else if (deletingInward) setDeletingInward(null);
    },
  });

  const [deletingInward, setDeletingInward] = useState<any>(null);
  const [deleteInwardLoading, setDeleteInwardLoading] = useState(false);
  const [deleteInwardError, setDeleteInwardError] = useState<string | null>(null);

  const handleOpenDeleteInwardModal = (entry: any) => {
    setDeletingInward(entry);
    setDeleteInwardError(null);
  };

  const handleDeleteInward = async () => {
    if (!deletingInward) return;
    setDeleteInwardLoading(true);
    setDeleteInwardError(null);
    try {
      const res = await api.inventory.deleteInward(deletingInward.id);
      const itemName = deletingInward.itemName;
      setDeletingInward(null);
      await loadData();
      notifyTransactionSaved(
        'Inward Entry Deleted',
        `${itemName} stock updated to ${Number(res.newStockBaseQty).toLocaleString()} base units.`
      );
    } catch (err: any) {
      setDeleteInwardError(err.message || 'Failed to delete inward entry');
    } finally {
      setDeleteInwardLoading(false);
    }
  };

  const handleOpenDeleteModal = (item: any) => {
    setDeletingItem(item);
    setDeleteError(null);
    setShowDeleteModal(true);
  };

  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await api.inventory.deleteItem(deletingItem.id);
      setShowDeleteModal(false);
      setDeletingItem(null);
      await loadData();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete product');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Edit Entire Product Modal State
  const [showEditItemModal, setShowEditItemModal] = useState(false);
  const [editItemData, setEditItemData] = useState({
    id: '',
    sku: '',
    name: '',
    description: '',
    baseUnitId: '',
    vendorId: '',
    trackTransporter: false,
    largestUnitId: '',
    purchasePriceLargest: '',
    kachaFreightRate: '',
    pakkaFreightRate: '',
    costPricePerBaseUnit: '',
  });
  const [editItemPackagingGroups, setEditItemPackagingGroups] = useState<
    { unitId: string; components: { multiplier: string | number; parentUnitId: string }[] }[]
  >([]);
  const [editItemLoading, setEditItemLoading] = useState(false);
  const [editItemError, setEditItemError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  async function loadData() {
    try {
      setLoading(true);
      const [itemsData, unitsData] = await Promise.all([
        api.inventory.getItems(),
        api.inventory.getUnits(),
      ]);
      setItems(itemsData);
      setUnits(unitsData);

      try {
        const [transData, vendData] = await Promise.all([
          api.transporters.getTransporters(),
          api.vendors.getVendors(),
        ]);
        setTransporters(transData);
        setVendors(vendData);
      } catch (e) {}

      const historyData = await api.inventory.getHistory({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setHistory(historyData);
    } catch (err) {
      console.error('Failed to load inventory:', err);
    } finally {
      setLoading(false);
    }
  }

  const getUnitNameById = (unitId?: string, fallback: string = 'Base Unit') => {
    if (!unitId) return fallback;
    const found = units.find((u) => u.id === unitId);
    return found ? found.name : fallback;
  };

  const getTargetSetter = (mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    if (mode === 'packaging' || mode === true) return setEditPackagingGroups;
    if (mode === 'edit') return setEditItemPackagingGroups;
    return setPackagingGroups;
  };

  const getTargetBaseId = (mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    if (mode === 'packaging' || mode === true) return editingPackagingItem?.baseUnitId || '';
    if (mode === 'edit') return editItemData.baseUnitId || '';
    return newItem.baseUnitId || units[0]?.id || '';
  };

  // Packaging Group Handlers (Supports 1 Bora = 4 Katta + 1 Set across Add, Edit Packaging, and Edit Item)
  const addPackagingGroup = (mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    if (units.length === 0) return;
    const baseId = getTargetBaseId(mode);
    const availableUnit = units.find((u) => u.id !== baseId) || units[0];
    const newGroup = {
      unitId: availableUnit.id,
      components: [{ multiplier: '1', parentUnitId: baseId }],
    };
    const setter = getTargetSetter(mode);
    setter((prev) => [...prev, newGroup]);
  };

  const removePackagingGroup = (index: number, mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    const setter = getTargetSetter(mode);
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  const updatePackagingGroupUnit = (index: number, unitId: string, mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    const setter = getTargetSetter(mode);
    setter((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], unitId };
      return updated;
    });
  };

  const addInnerComponent = (groupIndex: number, mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    const setter = getTargetSetter(mode);
    const baseId = getTargetBaseId(mode);
    setter((prev) => {
      const updated = [...prev];
      const group = { ...updated[groupIndex] };
      group.components = [...group.components, { multiplier: '1', parentUnitId: baseId }];
      updated[groupIndex] = group;
      return updated;
    });
  };

  const removeInnerComponent = (groupIndex: number, compIndex: number, mode: 'new' | 'packaging' | 'edit' | boolean = 'new') => {
    const setter = getTargetSetter(mode);
    setter((prev) => {
      const updated = [...prev];
      const group = { ...updated[groupIndex] };
      group.components = group.components.filter((_, i) => i !== compIndex);
      updated[groupIndex] = group;
      return updated;
    });
  };

  const updateInnerComponent = (
    groupIndex: number,
    compIndex: number,
    field: 'multiplier' | 'parentUnitId',
    value: any,
    mode: 'new' | 'packaging' | 'edit' | boolean = 'new'
  ) => {
    const setter = getTargetSetter(mode);
    setter((prev) => {
      const updated = [...prev];
      const group = { ...updated[groupIndex] };
      const comps = [...group.components];
      comps[compIndex] = { ...comps[compIndex], [field]: value };
      group.components = comps;
      updated[groupIndex] = group;
      return updated;
    });
  };

  const handleOpenAddItemModal = () => {
    setItemError(null);
    const piece = units.find((u) => ['piece', 'packet', 'kg', 'gram'].includes(u.name.toLowerCase()));
    const defaultBase = piece ? piece.id : units[0]?.id || '';
    const bora = units.find((u) => ['bora', 'bag', 'carton', 'box', 'tin'].includes(u.name.toLowerCase()));
    const defaultLargest = bora ? bora.id : (units.find((u) => u.id !== defaultBase)?.id || defaultBase);

    setNewItem({
      sku: '',
      name: '',
      description: '',
      largestUnitId: defaultLargest,
      purchasePriceLargest: '',
      baseUnitId: defaultBase,
      trackTransporter: false,
      kachaFreightRate: '',
      pakkaFreightRate: '',
      costPricePerBaseUnit: '',
      conversions: [],
    });

    if (defaultLargest && defaultBase && defaultLargest !== defaultBase) {
      setPackagingGroups([
        {
          unitId: defaultLargest,
          components: [{ multiplier: '50', parentUnitId: defaultBase }],
        },
      ]);
    } else {
      setPackagingGroups([]);
    }
    setShowAddItemModal(true);
  };

  const handleNewItemUnitChange = (type: 'largest' | 'base', unitId: string) => {
    setNewItem((prev) => {
      const nextLargest = type === 'largest' ? unitId : prev.largestUnitId;
      const nextBase = type === 'base' ? unitId : prev.baseUnitId;

      if (nextLargest && nextBase && nextLargest !== nextBase) {
        setPackagingGroups((prevGroups) => {
          if (prevGroups.length === 0) {
            return [{ unitId: nextLargest, components: [{ multiplier: '50', parentUnitId: nextBase }] }];
          }
          if (type === 'largest' && prevGroups.length === 1 && prevGroups[0].unitId === prev.largestUnitId) {
            return [{ ...prevGroups[0], unitId: nextLargest }];
          }
          return prevGroups;
        });
      }
      return { ...prev, [type === 'largest' ? 'largestUnitId' : 'baseUnitId']: unitId };
    });
  };

  const handleEditItemUnitChange = (type: 'largest' | 'base', unitId: string) => {
    setEditItemData((prev) => {
      const nextLargest = type === 'largest' ? unitId : prev.largestUnitId;
      const nextBase = type === 'base' ? unitId : prev.baseUnitId;

      if (nextLargest && nextBase && nextLargest !== nextBase) {
        setEditItemPackagingGroups((prevGroups) => {
          if (prevGroups.length === 0) {
            return [{ unitId: nextLargest, components: [{ multiplier: '50', parentUnitId: nextBase }] }];
          }
          if (type === 'largest' && prevGroups.length === 1 && prevGroups[0].unitId === prev.largestUnitId) {
            return [{ ...prevGroups[0], unitId: nextLargest }];
          }
          return prevGroups;
        });
      }
      return { ...prev, [type === 'largest' ? 'largestUnitId' : 'baseUnitId']: unitId };
    });
  };

  const handleOpenEditItemModal = (item: any) => {
    setEditItemError(null);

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

    const breakdown = getItemUnitBreakdown(item, units);
    const largestFactor = breakdown.largestUnit.factorToBase || 1;
    const largestPrice = item.costPricePerBaseUnit
      ? (Math.round((Number(item.costPricePerBaseUnit) * largestFactor + Number.EPSILON) * 100) / 100).toFixed(2)
      : '';
    const kachaRateLargest = item.kachaFreightRate
      ? (Math.round((Number(item.kachaFreightRate) * largestFactor + Number.EPSILON) * 100) / 100).toFixed(2)
      : '';
    const pakkaRateLargest = item.pakkaFreightRate
      ? (Math.round((Number(item.pakkaFreightRate) * largestFactor + Number.EPSILON) * 100) / 100).toFixed(2)
      : '';

    setEditItemData({
      id: item.id,
      sku: item.sku,
      name: item.name,
      description: item.description || '',
      baseUnitId: item.baseUnitId,
      vendorId: item.vendorId || '',
      trackTransporter: item.trackTransporter ?? false,
      largestUnitId: breakdown.largestUnit.id || item.baseUnitId,
      purchasePriceLargest: largestPrice,
      costPricePerBaseUnit: item.costPricePerBaseUnit ? String(item.costPricePerBaseUnit) : '',
      kachaFreightRate: kachaRateLargest,
      pakkaFreightRate: pakkaRateLargest,
    });

    setEditItemPackagingGroups(groups);
    setShowEditItemModal(true);
  };

  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItemData.id) return;
    setEditItemLoading(true);
    setEditItemError(null);
    try {
      const conversions = editItemPackagingGroups.flatMap((group) =>
        group.components.map((c) => ({
          unitId: group.unitId,
          multiplier: Number(c.multiplier) || 1,
          parentUnitId: c.parentUnitId || editItemData.baseUnitId,
        }))
      );

      const computed = computeUnitTiers(
        editItemData.baseUnitId,
        editItemPackagingGroups,
        units,
        editItemData.purchasePriceLargest,
        editItemData.largestUnitId
      );

      const largestFactor = computed.tiers.find(t => t.unitId === editItemData.largestUnitId)?.factorToBase || 1;
      const kachaBase = editItemData.kachaFreightRate && largestFactor > 0
        ? Number(editItemData.kachaFreightRate) / largestFactor
        : null;
      const pakkaBase = editItemData.pakkaFreightRate && largestFactor > 0
        ? Number(editItemData.pakkaFreightRate) / largestFactor
        : null;

      await api.inventory.updateItem(editItemData.id, {
        sku: editItemData.sku,
        name: editItemData.name,
        description: editItemData.description,
        baseUnitId: editItemData.baseUnitId,
        vendorId: editItemData.vendorId || null,
        trackTransporter: editItemData.trackTransporter || Boolean((kachaBase && kachaBase > 0) || (pakkaBase && pakkaBase > 0)),
        costPricePerBaseUnit: computed.costPricePerBaseUnit > 0 ? computed.costPricePerBaseUnit : null,
        kachaFreightRate: kachaBase,
        pakkaFreightRate: pakkaBase,
        conversions,
      });

      notifyTransactionSaved('Product Updated', `Changes for "${editItemData.name}" saved in database`);
      setShowEditItemModal(false);
      await loadData();
    } catch (err: any) {
      setEditItemError(err.message || 'Failed to update item');
    } finally {
      setEditItemLoading(false);
    }
  };

  const handleOpenPackagingModal = (item: any) => {
    setEditingPackagingItem(item);
    setPackagingError(null);
    setPackagingSuccess(null);

    // Group existing conversions by unitId
    const map = new Map<string, { multiplier: string | number; parentUnitId: string }[]>();
    for (const c of item.conversions || []) {
      const list = map.get(c.unitId) || [];
      list.push({
        multiplier: c.multiplier,
        parentUnitId: c.parentUnitId || item.baseUnitId,
      });
      map.set(c.unitId, list);
    }

    const initialGroups = Array.from(map.entries()).map(([unitId, components]) => ({
      unitId,
      components,
    }));

    setEditPackagingGroups(initialGroups);
    setShowPackagingModal(true);
  };

  const handleSavePackagingUnits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPackagingItem) return;
    setPackagingLoading(true);
    setPackagingError(null);
    try {
      const conversions = editPackagingGroups.flatMap((group) =>
        group.components.map((c) => ({
          unitId: group.unitId,
          multiplier: Number(c.multiplier) || 1,
          parentUnitId: c.parentUnitId || editingPackagingItem.baseUnitId,
        }))
      );

      await api.inventory.updateConversions(editingPackagingItem.id, conversions);
      notifyTransactionSaved('Conversions Saved', 'Unit conversions saved in database');
      setPackagingSuccess('Packaging units updated successfully!');
      await loadData();
      setTimeout(() => {
        setShowPackagingModal(false);
        setPackagingSuccess(null);
      }, 1000);
    } catch (err: any) {
      setPackagingError(err.message || 'Failed to update packaging units');
    } finally {
      setPackagingLoading(false);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setItemError(null);
    try {
      const conversions = packagingGroups.flatMap((group) =>
        group.components.map((c) => ({
          unitId: group.unitId,
          multiplier: Number(c.multiplier) || 1,
          parentUnitId: c.parentUnitId || newItem.baseUnitId || undefined,
        }))
      );

      const computed = computeUnitTiers(
        newItem.baseUnitId,
        packagingGroups,
        units,
        newItem.purchasePriceLargest,
        newItem.largestUnitId
      );

      const largestFactor = computed.tiers.find(t => t.unitId === newItem.largestUnitId)?.factorToBase || 1;
      const kachaBase = newItem.kachaFreightRate && largestFactor > 0
        ? Number(newItem.kachaFreightRate) / largestFactor
        : undefined;
      const pakkaBase = newItem.pakkaFreightRate && largestFactor > 0
        ? Number(newItem.pakkaFreightRate) / largestFactor
        : undefined;

      await api.inventory.createItem({
        sku: newItem.sku,
        name: newItem.name,
        description: newItem.description,
        baseUnitId: newItem.baseUnitId,
        trackTransporter: newItem.trackTransporter || Boolean((kachaBase && kachaBase > 0) || (pakkaBase && pakkaBase > 0)),
        costPricePerBaseUnit: computed.costPricePerBaseUnit > 0 ? computed.costPricePerBaseUnit : undefined,
        kachaFreightRate: kachaBase,
        pakkaFreightRate: pakkaBase,
        conversions,
      });

      notifyTransactionSaved('Product Created', `Product "${newItem.name}" saved in database`);
      setShowAddItemModal(false);
      setNewItem({
        sku: '',
        name: '',
        description: '',
        largestUnitId: '',
        purchasePriceLargest: '',
        baseUnitId: '',
        trackTransporter: false,
        kachaFreightRate: '',
        pakkaFreightRate: '',
        costPricePerBaseUnit: '',
        conversions: [],
      });
      setPackagingGroups([]);
      loadData();
    } catch (err: any) {
      setItemError(err.message || 'Failed to create item');
    }
  };

  const handleRecordInward = async (e: React.FormEvent) => {
    e.preventDefault();
    setInwardError(null);
    setInwardSuccess(null);

    if (!inwardData.itemId) {
      setInwardError('Please search and select a product');
      return;
    }

    const enteredQtyNum = Number(inwardData.enteredQty);
    if (isNaN(enteredQtyNum) || enteredQtyNum <= 0) {
      setInwardError('Please enter a valid stock quantity');
      return;
    }

    if (inwardData.transporterId) {
      const kachaNum = Number(inwardData.kachaQty || 0);
      const pakkaNum = Number(inwardData.pakkaQty || 0);

      if (kachaNum < 0 || pakkaNum < 0) {
        setInwardError('Kacha and Pakka quantities cannot be negative');
        return;
      }

      if (Math.abs((kachaNum + pakkaNum) - enteredQtyNum) > 0.001) {
        setInwardError(
          `Kacha quantity (${kachaNum}) + Pakka quantity (${pakkaNum}) must equal the total stock quantity (${enteredQtyNum})`
        );
        return;
      }
    }

    try {
      const bd = selectedItemForInward ? getItemUnitBreakdown(selectedItemForInward, units) : null;
      const activeTier = bd?.tiers.find((t) => t.unitId === inwardData.enteredUnitId);
      const factor = activeTier ? activeTier.factorToBase : 1;
      const rawKRate = Number(selectedItemForInward?.kachaFreightRate || 0) * factor;
      const rawPRate = Number(selectedItemForInward?.pakkaFreightRate || 0) * factor;
      const kRate = Math.round((rawKRate + Number.EPSILON) * 100) / 100;
      const pRate = Math.round((rawPRate + Number.EPSILON) * 100) / 100;
      const hasConfiguredFreight = (kRate > 0 || pRate > 0 || Boolean(selectedItemForInward?.hasConfiguredFreight));

      let finalTransporterAmount: number | undefined = undefined;
      if (inwardData.transporterId) {
        if (hasConfiguredFreight) {
          const autoAmt = Math.round(((Number(inwardData.kachaQty || 0) * kRate) + (Number(inwardData.pakkaQty || 0) * pRate) + Number.EPSILON) * 100) / 100;
          finalTransporterAmount = autoAmt;
        } else if (inwardData.transporterAmount && Number(inwardData.transporterAmount) > 0) {
          finalTransporterAmount = Number(inwardData.transporterAmount);
        }
      }

      await api.inventory.recordInward({
        itemId: inwardData.itemId,
        enteredQty: enteredQtyNum,
        enteredUnitId: inwardData.enteredUnitId,
        vendorId: inwardData.vendorId || undefined,
        transporterId: inwardData.transporterId || undefined,
        transporterAmount: finalTransporterAmount,
        kachaQty: inwardData.transporterId ? Number(inwardData.kachaQty || 0) : undefined,
        pakkaQty: inwardData.transporterId ? Number(inwardData.pakkaQty || 0) : undefined,
        date: inwardData.date,
        remarks: inwardData.remarks,
      });

      notifyTransactionSaved('Stock Inward Saved', 'Inventory stock & purchase transaction saved in database');
      setInwardSuccess('Stock inward credited successfully! Ready for next entry.');
      setInwardData({
        itemId: '',
        enteredQty: '',
        enteredUnitId: '',
        vendorId: '',
        transporterId: '',
        transporterAmount: '',
        kachaQty: '',
        pakkaQty: '',
        date: new Date().toISOString().slice(0, 10),
        remarks: '',
      });
      await loadData();
      setTimeout(() => focusElement('inward-product-input'), 50);
      setTimeout(() => setInwardSuccess(null), 2500);
    } catch (err: any) {
      setInwardError(err.message || 'Failed to record inward stock');
    }
  };

  // When selecting an item in Inward Modal, update default unit and auto-fill assigned vendor
  const handleItemSelectInward = (selectedItemId: string) => {
    const selected = items.find((i) => i.id === selectedItemId);
    setInwardData((prev) => ({
      ...prev,
      itemId: selectedItemId,
      enteredUnitId: selected ? selected.baseUnitId : '',
      vendorId: selected?.vendorId || prev.vendorId || '',
    }));
  };

  const handleOpenPriceModal = (item: any) => {
    setEditingItem(item);
    const breakdown = getItemUnitBreakdown(item, units);
    const targetUnitId = breakdown.largestUnit.id || item.baseUnitId;
    setPriceTargetUnitId(targetUnitId);

    const largestFactor = breakdown.largestUnit.factorToBase || 1;
    const largestPrice = item.costPricePerBaseUnit
      ? (Math.round((Number(item.costPricePerBaseUnit) * largestFactor + Number.EPSILON) * 100) / 100).toFixed(2)
      : '';
    setPurchasePriceInput(largestPrice);
    setPriceUpdateError(null);
    setPriceUpdateSuccess(null);
    setShowPriceModal(true);
  };

  const handleSavePurchasePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setPriceUpdateLoading(true);
      setPriceUpdateError(null);
      const val = parseFloat(purchasePriceInput);
      if (isNaN(val) || val < 0) {
        setPriceUpdateError('Please enter a valid positive purchase price');
        return;
      }

      const breakdown = getItemUnitBreakdown(editingItem, units);
      const targetTier = breakdown.tiers.find((t) => t.unitId === priceTargetUnitId);
      const factor = targetTier ? targetTier.factorToBase : 1;
      const basePrice = factor > 0 ? val / factor : val;

      await api.inventory.updatePurchasePrice(editingItem.id, basePrice);
      notifyTransactionSaved('Price Updated', 'Purchase price updated in database');
      setPriceUpdateSuccess('Fixed purchase price saved successfully!');
      setTimeout(() => {
        setShowPriceModal(false);
        setEditingItem(null);
        setPriceUpdateSuccess(null);
        loadData();
      }, 1000);
    } catch (err: any) {
      setPriceUpdateError(err.message || 'Failed to update fixed purchase price');
    } finally {
      setPriceUpdateLoading(false);
    }
  };

  const selectedItemForInward = items.find((i) => i.id === inwardData.itemId);

  const filteredItems = items.filter(
    (i) =>
      i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const newItemComputed = computeUnitTiers(
    newItem.baseUnitId,
    packagingGroups,
    units,
    newItem.purchasePriceLargest,
    newItem.largestUnitId
  );

  const editItemComputed = computeUnitTiers(
    editItemData.baseUnitId,
    editItemPackagingGroups,
    units,
    editItemData.purchasePriceLargest,
    editItemData.largestUnitId
  );

  const priceModalComputed = editingItem
    ? computeUnitTiers(
        editingItem.baseUnitId,
        (editingItem.conversions || []).map((c: any) => ({
          unitId: c.unitId,
          components: [{ multiplier: c.multiplier, parentUnitId: c.parentUnitId || editingItem.baseUnitId }],
        })),
        units,
        purchasePriceInput,
        priceTargetUnitId
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <Package className="w-5 h-5 text-sky-600" />
            <span>Inventory & Stock Management</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track multi-unit conversion hierarchies, stock movements, and logistics charges.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowInwardModal(true)}
            className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>Inward Stock</span>
            <kbd className="ml-1 px-1 py-0.2 bg-sky-800 text-[10px] rounded font-mono">Alt+N</kbd>
          </button>

          {isAdmin && (
            <button
              onClick={handleOpenAddItemModal}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Item</span>
              <kbd className="ml-1 px-1 py-0.2 bg-slate-700 text-[10px] rounded font-mono">Alt+P</kbd>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-4 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('stock')}
          className={`pb-3 text-sm font-semibold border-b-2 transition flex items-center space-x-1.5 ${
            activeTab === 'stock'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Current Stock Levels</span>
          <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'stock' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-500'}`}>Alt+1</kbd>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 text-sm font-semibold border-b-2 transition flex items-center space-x-1.5 ${
            activeTab === 'history'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Stock Movements Ledger</span>
          <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'history' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-500'}`}>Alt+2</kbd>
        </button>
      </div>

      {/* Stock Tab */}
      {activeTab === 'stock' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          {/* Search bar */}
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by SKU or Item Name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">{filteredItems.length} Products configured</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading inventory data...</div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No products found. Add your first item!</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold">SKU</th>
                    <th className="py-3 px-4 font-semibold">Product Name</th>
                    <th className="py-3 px-4 font-semibold">Stock Breakdown</th>
                    <th className="py-3 px-4 font-semibold text-center">Packaging Units</th>
                    <th className="py-3 px-4 font-semibold">Base Quantity</th>
                    {canAccessAdmin && <th className="py-3 px-4 font-semibold text-right">Fixed Purchase Price</th>}
                    <th className="py-3 px-4 font-semibold text-center">Transporter</th>
                    {isAdmin && <th className="py-3 px-4 font-semibold text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{item.sku}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {item.name}
                        {item.description && <p className="text-xs text-slate-400 font-normal">{item.description}</p>}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        <span className="bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-1 rounded-md text-xs font-semibold">
                          {item.stockBreakdown}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {item.conversions && item.conversions.length > 0
                              ? `${new Set(item.conversions.map((c: any) => c.unitId)).size} units`
                              : 'Base only'}
                          </span>
                          {isAdmin && (
                            <button
                              onClick={() => handleOpenPackagingModal(item)}
                              title="Configure / Edit Packaging Units (Compound Support)"
                              className="p-1 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded transition"
                            >
                              <Layers className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">
                        {Number(item.currentStockBaseQty).toLocaleString()} {item.baseUnitName}
                      </td>
                      {canAccessAdmin && (
                        <td className="py-3 px-4 text-right">
                          {item.costPricePerBaseUnit ? (() => {
                            const bd = getItemUnitBreakdown(item, units);
                            const hasLargerUnit = bd.largestUnit.id && bd.largestUnit.id !== item.baseUnitId;
                            const largestPrice = Math.round((Number(item.costPricePerBaseUnit) * bd.largestUnit.factorToBase + Number.EPSILON) * 100) / 100;
                            return (
                              <div>
                                <div className="flex items-center justify-end space-x-1.5">
                                  <span className="font-semibold text-slate-800 font-mono">
                                    ₹ {Number(hasLargerUnit ? largestPrice : item.costPricePerBaseUnit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                  {isAdmin && (
                                    <button
                                      onClick={() => handleOpenPriceModal(item)}
                                      title="Fix or Edit Purchase Price"
                                      className="p-1 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded transition"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                                {hasLargerUnit ? (
                                  <div className="text-[11px] text-slate-600 font-medium">
                                    / {bd.largestUnit.name}{' '}
                                    <span className="text-[10px] text-slate-400 font-normal">
                                      (₹{Number(item.costPricePerBaseUnit).toFixed(2)}/{item.baseUnitName})
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400">per {item.baseUnitName}</div>
                                )}
                              </div>
                            );
                          })() : (
                            <div className="flex items-center justify-end space-x-1.5">
                              <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                                Not Fixed
                              </span>
                              {isAdmin && (
                                <button
                                  onClick={() => handleOpenPriceModal(item)}
                                  title="Fix or Edit Purchase Price"
                                  className="p-1 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded transition"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4 text-center">
                        <div className="flex flex-col items-center space-y-0.5">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                              item.trackTransporter
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.trackTransporter ? 'Tracked' : 'No'}
                          </span>
                          {(() => {
                            const bd = getItemUnitBreakdown(item, units);
                            const factor = bd?.largestUnit?.factorToBase || 1;
                            const k = Number(item.kachaFreightRate || 0) * factor;
                            const p = Number(item.pakkaFreightRate || 0) * factor;
                            if (k <= 0 && p <= 0) return null;
                            const kRounded = Math.round((k + Number.EPSILON) * 100) / 100;
                            const pRounded = Math.round((p + Number.EPSILON) * 100) / 100;
                            return (
                              <span className="text-[10px] text-amber-700 font-mono font-medium">
                                {kRounded > 0 && `K: ₹${kRounded}`}
                                {kRounded > 0 && pRounded > 0 && ' • '}
                                {pRounded > 0 && `P: ₹${pRounded}`}
                              </span>
                            );
                          })()}
                        </div>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              onClick={() => handleOpenEditItemModal(item)}
                              title="Edit Product Details"
                              className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenDeleteModal(item)}
                              title="Delete Product"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden space-y-4">
          {/* Date Filter Bar */}
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50">
            <div className="flex items-center space-x-3 text-xs">
              <span className="font-semibold text-slate-600 flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-slate-500" />
                Date Range Filter:
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1 border border-slate-300 rounded text-slate-800 bg-white focus:outline-none"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1 border border-slate-300 rounded text-slate-800 bg-white focus:outline-none"
              />
              {(startDate || endDate) && (
                <button
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="text-sky-600 hover:text-sky-800 text-xs underline font-medium"
                >
                  Clear
                </button>
              )}
            </div>
            <span className="text-xs text-slate-500">{history.length} Movements recorded</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Entered Qty</th>
                  <th className="py-3 px-4 font-semibold">Base Qty</th>
                  <th className="py-3 px-4 font-semibold">Vendor Payable</th>
                  <th className="py-3 px-4 font-semibold">Transporter Credit</th>
                  <th className="py-3 px-4 font-semibold">Remarks</th>
                  {isAdmin && <th className="py-3 px-4 font-semibold text-center">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => {
                  const matchedItem = items.find((it) => it.id === h.itemId);
                  const availableStock = Number(matchedItem?.currentStockBaseQty ?? 0);
                  const exceedsAvailableStock = Number(h.baseQty) - availableStock > 1e-6;
                  return (
                  <tr key={h.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                      {new Date(h.date).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{h.itemName}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          h.movementType === 'INWARD_PURCHASE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {h.movementType === 'INWARD_PURCHASE' ? 'Inward' : 'Outward'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {Number(h.enteredQty)} {h.enteredUnitName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-xs">
                      {Number(h.baseQty).toLocaleString()} units
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {h.vendorName ? (
                        <div>
                          <span className="font-semibold text-sky-800">{h.vendorName}</span>
                          {h.totalCost ? (
                            <div className="text-[11px] text-slate-500 font-mono">
                              ₹{Number(h.totalCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {h.transporterName ? (
                        <div>
                          <span className="font-semibold text-amber-800">{h.transporterName}</span>
                          {(Number(h.kachaQty) > 0 || Number(h.pakkaQty) > 0) ? (
                            <div className="text-[11px] text-slate-500 font-mono">
                              {Number(h.kachaQty)} Kacha • {Number(h.pakkaQty)} Pakka
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 font-mono">
                              {Number(h.enteredQty)} units
                            </div>
                          )}
                          {h.transporterAmount ? (
                            <div className="text-[11px] text-emerald-700 font-mono font-semibold">
                              ₹{Number(h.transporterAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">{h.remarks || '-'}</td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-center">
                        {h.movementType === 'INWARD_PURCHASE' ? (
                          <button
                            type="button"
                            disabled={exceedsAvailableStock}
                            onClick={() => handleOpenDeleteInwardModal(h)}
                            title={
                              exceedsAvailableStock
                                ? `Cannot delete: inward qty (${Number(h.baseQty)}) is greater than available stock (${availableStock})`
                                : 'Delete inward entry and reverse stock'
                            }
                            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition ${
                              exceedsAvailableStock
                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 cursor-pointer'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        ) : (
                          <span className="text-slate-300 text-xs">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Add New Item (Admin Only) */}
      {showAddItemModal && (
        <div className="fixed inset-y-0 inset-x-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Define New Product & Unit Hierarchy</h3>
              <button
                onClick={() => setShowAddItemModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {itemError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{itemError}</span>
              </div>
            )}

            <form onSubmit={handleCreateItem} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    SKU Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., RICE-01"
                    value={newItem.sku}
                    onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Basmati Rice Premium"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="bg-sky-50/60 p-4 rounded-xl border border-sky-200/80 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-sky-200/60">
                  <span className="text-xs font-bold text-sky-950 uppercase tracking-wider flex items-center space-x-1.5">
                    <DollarSign className="w-4 h-4 text-sky-600" />
                    <span>Purchase Unit & Price Configuration</span>
                  </span>
                  <div className="flex items-center space-x-3">
                    <span className="text-[11px] text-sky-700 font-medium hidden sm:inline">
                      Calculates smaller unit prices automatically
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddUnitTarget({ type: 'new-largest' })}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 bg-white border border-sky-300 px-2 py-0.5 rounded-md transition"
                    >
                      + New Unit
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Largest Unit (Purchase Unit) *
                    </label>
                    <select
                      value={newItem.largestUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget({ type: 'new-largest' });
                          return;
                        }
                        handleNewItemUnitChange('largest', e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="">-- Select Largest Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Unit purchased from vendor (e.g. Bora, Carton)
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Purchase Price (₹ per {getUnitNameById(newItem.largestUnitId)})
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-sm font-semibold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder={`e.g. 2400`}
                        value={newItem.purchasePriceLargest}
                        onChange={(e) => setNewItem({ ...newItem, purchasePriceLargest: e.target.value })}
                        className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Wholesale price for 1 {getUnitNameById(newItem.largestUnitId)}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Smallest Base Unit *
                    </label>
                    <select
                      value={newItem.baseUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget({ type: 'new-base' });
                          return;
                        }
                        handleNewItemUnitChange('base', e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="">-- Select Base Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} (Atomic base)
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Atomic loose unit for sales & billing
                    </p>
                  </div>
                </div>
              </div>

              {/* Transporter Tracking Toggle & Optional Freight Fare */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="trackTrans"
                    checked={newItem.trackTransporter}
                    onChange={(e) => setNewItem({ ...newItem, trackTransporter: e.target.checked })}
                    className="w-4 h-4 text-sky-600 rounded"
                  />
                  <label htmlFor="trackTrans" className="text-sm font-medium text-slate-800">
                    Manage transporter freight for this item on stock inward
                  </label>
                </div>

                {/* Optional Pre-Configured Freight Fare Section */}
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-amber-900 font-bold text-xs">
                      <Truck className="w-4 h-4 text-amber-700" />
                      <span>Transporter Freight Fare (Optional)</span>
                    </div>
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-medium border border-amber-200">
                      Auto-applied on stock inward
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    If freight fare is configured here for Kacha and/or Pakka, the system will automatically calculate freight on stock inward without asking the admin or employee.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Kacha Freight Fare (₹ per {getUnitNameById(newItem.largestUnitId)})
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-2 text-xs font-semibold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Optional (e.g. 15)"
                          value={newItem.kachaFreightRate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewItem({
                              ...newItem,
                              kachaFreightRate: val,
                              trackTransporter: true,
                            });
                          }}
                          className="w-full pl-6 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-mono font-medium focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Pakka Freight Fare (₹ per {getUnitNameById(newItem.largestUnitId)})
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-2 text-xs font-semibold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Optional (e.g. 20)"
                          value={newItem.pakkaFreightRate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewItem({
                              ...newItem,
                              pakkaFreightRate: val,
                              trackTransporter: true,
                            });
                          }}
                          className="w-full pl-6 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-mono font-medium focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Multi-Tier & Compound Packaging Unit Setup */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                      <Layers className="w-4 h-4 text-sky-600" />
                      <span>Packaging Units & Compound Bundles</span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      A bigger unit can contain multiple smaller units (e.g. 1 Bora = 4 Katta + 1 Set).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addPackagingGroup(false)}
                    className="text-xs font-semibold text-sky-600 hover:text-sky-700 border border-sky-300 bg-sky-50 px-2.5 py-1 rounded-md transition"
                  >
                    + Add Packaging Unit
                  </button>
                </div>

                {packagingGroups.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2 bg-slate-50 p-2.5 rounded-lg border border-dashed border-slate-200 text-center">
                    No packaging units added. Item will be tracked only in base unit ({getUnitNameById(newItem.baseUnitId)}).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {packagingGroups.map((group, gIdx) => (
                      <div key={gIdx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-slate-700">1 Unit of</span>
                            <select
                              value={group.unitId}
                              onChange={(e) => {
                                if (e.target.value === ADD_NEW_UNIT_VALUE) {
                                  setAddUnitTarget({ type: 'group', mode: 'new', index: gIdx });
                                  return;
                                }
                                updatePackagingGroupUnit(gIdx, e.target.value, false);
                              }}
                              className="px-2.5 py-1 border border-slate-300 bg-white font-semibold rounded text-xs text-slate-800"
                            >
                              <option value="">-- Select Unit --</option>
                              {units.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                              <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                            </select>
                            <span className="text-xs font-bold text-slate-500">contains:</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePackagingGroup(gIdx, false)}
                            className="text-rose-600 hover:text-rose-800 text-xs font-semibold px-1.5 py-0.5"
                          >
                            &times; Remove Unit
                          </button>
                        </div>

                        {/* Inner components inside this packaging unit */}
                        <div className="space-y-2 pl-3 border-l-2 border-sky-400">
                          {group.components.map((comp, cIdx) => (
                            <div key={cIdx} className="flex items-center space-x-2 text-xs">
                              <span className="text-slate-500 font-semibold w-12 text-[11px]">
                                {cIdx === 0 ? 'Inside:' : '+ AND:'}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                required
                                min="0.01"
                                value={comp.multiplier}
                                onChange={(e) => updateInnerComponent(gIdx, cIdx, 'multiplier', e.target.value, false)}
                                className="w-20 px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-900 font-mono"
                                placeholder="Qty"
                              />
                              <span className="text-slate-600 font-medium">units of</span>
                              <select
                                value={comp.parentUnitId}
                                onChange={(e) => updateInnerComponent(gIdx, cIdx, 'parentUnitId', e.target.value, false)}
                                className="px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-800"
                              >
                                <option value="">Base Unit ({getUnitNameById(newItem.baseUnitId)})</option>
                                {units
                                  .filter((u) => u.id !== group.unitId)
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.name}
                                    </option>
                                  ))}
                              </select>

                              {group.components.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeInnerComponent(gIdx, cIdx, false)}
                                  className="text-slate-400 hover:text-rose-600 text-xs font-bold p-1"
                                  title="Remove inner unit"
                                >
                                  &times;
                                </button>
                              )}
                            </div>
                          ))}

                          <div className="pt-1 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => addInnerComponent(gIdx, false)}
                              className="text-[11px] font-semibold text-sky-600 hover:text-sky-800"
                            >
                              + Add another inner unit inside (e.g. 1 Bora = 4 Katta + 1 Set)
                            </button>

                            <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                              Preview: 1 {getUnitNameById(group.unitId)} = {group.components.map(c => `${c.multiplier} ${getUnitNameById(c.parentUnitId, getUnitNameById(newItem.baseUnitId))}`).join(' + ')}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Calculated Pricing Breakdown Card */}
              {newItemComputed.tiers.length > 0 && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                      <DollarSign className="w-4 h-4 text-sky-600" />
                      <span>Calculated Proportional Unit Prices</span>
                    </span>
                    {Number(newItem.purchasePriceLargest || 0) > 0 ? (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                        Calculated from ₹{Number(newItem.purchasePriceLargest).toLocaleString('en-IN')}/{getUnitNameById(newItem.largestUnitId)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        Enter purchase price above to view calculated rates
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    {newItemComputed.tiers.map((tier) => (
                      <div
                        key={tier.unitId}
                        className={`p-2.5 rounded-lg border ${
                          tier.isLargest
                            ? 'bg-sky-50 border-sky-300'
                            : tier.isBase
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">1 {tier.unitName}</span>
                          {tier.isLargest && (
                            <span className="text-[9px] font-bold uppercase bg-sky-600 text-white px-1.5 py-0.5 rounded">
                              Purchase
                            </span>
                          )}
                          {tier.isBase && !tier.isLargest && (
                            <span className="text-[9px] font-bold uppercase bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                              Base
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            ₹ {tier.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {tier.factorToBase > 1 ? `${tier.factorToBase} ${newItemComputed.baseUnit.name}` : 'Atomic'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {newItemComputed.tiers.length > 1 && (
                    <div className="text-[11px] text-slate-500 pt-1 flex items-center space-x-1">
                      <span className="text-sky-600 font-bold">✓</span>
                      <span>
                        Automatic conversion: Base inventory cost is <b>₹{newItemComputed.costPricePerBaseUnit.toFixed(2)} / {newItemComputed.baseUnit.name}</b>.
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddItemModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="save-new-item-btn"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Save Item Master</span>
                  <kbd className="px-1.5 py-0.5 bg-sky-700 border border-sky-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Inward Stock */}
      {showInwardModal && (
        <div className="fixed inset-y-0 inset-x-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Inward Stock Receipt</h3>
              <button
                onClick={() => setShowInwardModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inwardError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inwardError}</span>
              </div>
            )}
            {inwardSuccess && (
              <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{inwardSuccess}</span>
              </div>
            )}

            <form onSubmit={handleRecordInward} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Select Product *
                </label>
                <SearchableProductInput
                  id="inward-product-input"
                  items={items}
                  selectedItemId={inwardData.itemId}
                  onSelect={(itemId) => handleItemSelectInward(itemId)}
                  placeholder="Type product name or SKU to search..."
                  onAdvanceFocus={() => focusElement('inward-qty-input')}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Quantity *
                  </label>
                  <input
                    id="inward-qty-input"
                    type="number"
                    step="0.01"
                    required
                    min="0.01"
                    placeholder="e.g., 5"
                    value={inwardData.enteredQty}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInwardData((prev) => {
                        const hasCustomKacha = prev.kachaQty !== '' && Number(prev.kachaQty) !== 0;
                        if (!hasCustomKacha) {
                          return {
                            ...prev,
                            enteredQty: val,
                            pakkaQty: val,
                            kachaQty: val ? '0' : '',
                          };
                        }
                        return { ...prev, enteredQty: val };
                      });
                    }}
                    onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'inward-unit-select' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Unit Type *
                  </label>
                  <select
                    id="inward-unit-select"
                    required
                    value={inwardData.enteredUnitId}
                    onChange={(e) => {
                      if (e.target.value === ADD_NEW_UNIT_VALUE) {
                        setAddUnitTarget({ type: 'inward' });
                        return;
                      }
                      setInwardData({ ...inwardData, enteredUnitId: e.target.value });
                    }}
                    onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'inward-date-input' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="">-- Choose Unit --</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                    <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                  </select>
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Inward Date *
                </label>
                <input
                  id="inward-date-input"
                  type="date"
                  required
                  value={inwardData.date}
                  onChange={(e) => setInwardData({ ...inwardData, date: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'inward-vendor-select' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              {/* Vendor Section */}
              <div className="p-3.5 bg-sky-50/80 border border-sky-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-sky-900 flex items-center space-x-1.5">
                    <Store className="w-4 h-4 text-sky-700" />
                    <span>Select Supplier / Vendor</span>
                  </label>
                  {selectedItemForInward && Number(selectedItemForInward.costPricePerBaseUnit || 0) > 0 ? (() => {
                    const bd = getItemUnitBreakdown(selectedItemForInward, units);
                    const activeTier = bd.tiers.find((t) => t.unitId === inwardData.enteredUnitId) || {
                      unitId: selectedItemForInward.baseUnitId,
                      price: Number(selectedItemForInward.costPricePerBaseUnit),
                      unitName: selectedItemForInward.baseUnitName || 'unit',
                    };
                    return (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                        Fixed Rate: ₹{Number(activeTier.price).toFixed(2)} / {activeTier.unitName}
                        {activeTier.unitId !== selectedItemForInward.baseUnitId && (
                          <span className="text-[10px] text-emerald-600 ml-1 font-normal">
                            (₹{Number(selectedItemForInward.costPricePerBaseUnit).toFixed(2)}/{selectedItemForInward.baseUnitName})
                          </span>
                        )}
                      </span>
                    );
                  })() : (
                    <span className="text-[11px] font-medium text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                      No fixed purchase rate set
                    </span>
                  )}
                </div>

                <select
                  id="inward-vendor-select"
                  value={inwardData.vendorId}
                  onChange={(e) => setInwardData((prev) => ({ ...prev, vendorId: e.target.value }))}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'inward-remarks-input' })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <option value="">-- None / No Vendor Payable --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Bal: ₹{Number(v.currentBalance || 0).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>

                {inwardData.vendorId && inwardData.enteredQty && selectedItemForInward && Number(selectedItemForInward.costPricePerBaseUnit || 0) > 0 && (() => {
                  const bd = getItemUnitBreakdown(selectedItemForInward, units);
                  const activeTier = bd.tiers.find((t) => t.unitId === inwardData.enteredUnitId);
                  const unitRate = activeTier ? activeTier.price : Number(selectedItemForInward.costPricePerBaseUnit);
                  const enteredQtyNum = Number(inwardData.enteredQty) || 0;
                  const totalPayable = enteredQtyNum * unitRate;
                  const unitName = units.find((u) => u.id === inwardData.enteredUnitId)?.name || 'units';
                  return (
                    <div className="text-xs font-medium text-sky-950 bg-white p-2.5 rounded-lg border border-sky-200 flex items-center justify-between shadow-2xs">
                      <div>
                        <span className="font-semibold text-slate-800">Auto-Calculated Vendor Payable:</span>
                        <div className="text-[10px] text-slate-500">
                          {inwardData.enteredQty} {unitName} &times; ₹{unitRate.toFixed(2)}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-emerald-700 text-sm">
                        ₹{totalPayable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Transporter Section */}
              {(selectedItemForInward?.trackTransporter || transporters.length > 0) && (
                <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-amber-900 font-semibold text-xs">
                      <Truck className="w-4 h-4 text-amber-700" />
                      <span>Transporter Involvement & Stock Allocation</span>
                    </div>
                    {inwardData.enteredQty && (
                      <span className="text-[11px] font-medium bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
                        Inward Total: {inwardData.enteredQty} {units.find((u) => u.id === inwardData.enteredUnitId)?.name || 'units'}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Select Transporter</label>
                    <select
                      value={inwardData.transporterId}
                      onChange={(e) => {
                        const tId = e.target.value;
                        setInwardData((prev) => {
                          const hasCustomKacha = prev.kachaQty !== '' && Number(prev.kachaQty) !== 0;
                          if (tId && !hasCustomKacha) {
                            return {
                              ...prev,
                              transporterId: tId,
                              pakkaQty: prev.enteredQty || '',
                              kachaQty: prev.enteredQty ? '0' : '',
                            };
                          }
                          return { ...prev, transporterId: tId };
                        });
                      }}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="">-- None / Direct Supplier --</option>
                      {transporters.map((t) => {
                        const b = Number(t.currentBalance || 0);
                        return (
                          <option key={t.id} value={t.id}>
                            {t.name} ({b > 0 ? `Payable: ₹${b.toLocaleString('en-IN')}` : b < 0 ? `Advance: ₹${Math.abs(b).toLocaleString('en-IN')}` : 'Settled (₹0)'})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {inwardData.transporterId && (() => {
                    const bd = selectedItemForInward ? getItemUnitBreakdown(selectedItemForInward, units) : null;
                    const activeTier = bd?.tiers.find((t) => t.unitId === inwardData.enteredUnitId);
                    const factor = activeTier ? activeTier.factorToBase : 1;
                    const rawKRate = Number(selectedItemForInward?.kachaFreightRate || 0) * factor;
                    const rawPRate = Number(selectedItemForInward?.pakkaFreightRate || 0) * factor;
                    const kRate = Math.round((rawKRate + Number.EPSILON) * 100) / 100;
                    const pRate = Math.round((rawPRate + Number.EPSILON) * 100) / 100;
                    const hasConfiguredFreight = (kRate > 0 || pRate > 0 || Boolean(selectedItemForInward?.hasConfiguredFreight));

                    const kachaNum = Number(inwardData.kachaQty || 0);
                    const pakkaNum = Number(inwardData.pakkaQty || 0);
                    const autoFreightAmt = Math.round(((kachaNum * kRate) + (pakkaNum * pRate) + Number.EPSILON) * 100) / 100;

                    return (
                      <div className="p-3 bg-white border border-amber-200/80 rounded-lg space-y-3 shadow-xs">
                        {hasConfiguredFreight ? (
                          /* Auto-Calculated Freight Fare - NO manual prompt needed! */
                          <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between">
                            <div>
                              <div className="flex items-center space-x-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="text-xs font-bold text-slate-800">
                                  Transporter Freight Fare (Auto-Calculated)
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                {isAdmin ? (
                                  <>
                                    Pre-configured: {kRate > 0 ? `₹${kRate.toFixed(2)}/Kacha` : ''} {kRate > 0 && pRate > 0 ? '• ' : ''}{pRate > 0 ? `₹${pRate.toFixed(2)}/Pakka` : ''} ({activeTier?.unitName || 'unit'})
                                  </>
                                ) : (
                                  <>Pre-configured by admin according to Kacha & Pakka breakdown.</>
                                )}
                              </p>
                            </div>
                            <div className="text-right shrink-0 ml-3">
                              <span className="text-base font-black font-mono text-emerald-800">
                                ₹{autoFreightAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <p className="text-[10px] text-slate-500 font-medium">
                                Auto-credited on submit
                              </p>
                            </div>
                          </div>
                        ) : (
                          /* Manual Freight Fare Input - only when not pre-configured by admin */
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Freight / Delivery Charges (₹)
                            </label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-semibold">₹</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="e.g., 5000 (leave blank or 0 if no freight charged)"
                                value={inwardData.transporterAmount}
                                onChange={(e) => setInwardData((prev) => ({ ...prev, transporterAmount: e.target.value }))}
                                className="w-full pl-6 pr-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-mono font-medium focus:ring-1 focus:ring-amber-500"
                              />
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Rupees amount to credit to this transporter's payable account.
                            </p>
                          </div>
                        )}

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Stock Quantity Breakdown for Transporter Credit
                        </span>
                        <div className="flex space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              const total = inwardData.enteredQty || '0';
                              setInwardData((prev) => ({ ...prev, kachaQty: '0', pakkaQty: total }));
                            }}
                            className="text-[10px] px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition"
                          >
                            All Pakka
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const total = inwardData.enteredQty || '0';
                              setInwardData((prev) => ({ ...prev, kachaQty: total, pakkaQty: '0' }));
                            }}
                            className="text-[10px] px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition"
                          >
                            All Kacha
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Kacha Quantity ({units.find((u) => u.id === inwardData.enteredUnitId)?.name || 'units'}) *
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={inwardData.kachaQty}
                            onWheel={(e) => (e.target as HTMLElement).blur()}
                            onChange={(e) => {
                              const val = e.target.value;
                              setInwardData((prev) => ({ ...prev, kachaQty: val }));
                            }}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Pakka Quantity ({units.find((u) => u.id === inwardData.enteredUnitId)?.name || 'units'}) *
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={inwardData.pakkaQty}
                            onWheel={(e) => (e.target as HTMLElement).blur()}
                            onChange={(e) => {
                              const val = e.target.value;
                              setInwardData((prev) => ({ ...prev, pakkaQty: val }));
                            }}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium focus:ring-1 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      {/* Live Allocation Validation Status */}
                      {(() => {
                        const total = Number(inwardData.enteredQty || 0);
                        const k = Number(inwardData.kachaQty || 0);
                        const p = Number(inwardData.pakkaQty || 0);
                        const allocated = Number((k + p).toFixed(2));
                        const isMatch = total > 0 && Math.abs(allocated - total) < 0.001;

                        if (isMatch) {
                          return (
                            <div className="flex items-center space-x-1.5 text-[11px] text-emerald-700 font-medium bg-emerald-50 p-2 rounded border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>
                                Perfectly allocated: <b>{k}</b> Kacha + <b>{p}</b> Pakka = <b>{total}</b> units will be credited to {transporters.find((t) => t.id === inwardData.transporterId)?.name || 'transporter'}.
                              </span>
                            </div>
                          );
                        } else {
                          const diff = Number((total - allocated).toFixed(2));
                          return (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-amber-800 font-medium bg-amber-50 p-2 rounded border border-amber-200">
                              <div className="flex items-center space-x-1.5">
                                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>
                                  {diff > 0
                                    ? `Remaining to allocate: ${diff} ${units.find((u) => u.id === inwardData.enteredUnitId)?.name || 'units'}`
                                    : `Over-allocated by ${Math.abs(diff)} units (Kacha + Pakka must equal total ${total})`}
                                </span>
                              </div>
                              {diff > 0 && (
                                <div className="flex items-center space-x-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInwardData((prev) => ({
                                        ...prev,
                                        pakkaQty: String(Number(((Number(prev.pakkaQty || 0)) + diff).toFixed(2))),
                                      }));
                                    }}
                                    className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded font-semibold text-[10px] transition border border-amber-300"
                                  >
                                    + Put {diff} in Pakka
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInwardData((prev) => ({
                                        ...prev,
                                        kachaQty: String(Number(((Number(prev.kachaQty || 0)) + diff).toFixed(2))),
                                      }));
                                    }}
                                    className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded font-semibold text-[10px] transition border border-amber-300"
                                  >
                                    + Put {diff} in Kacha
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        }
                      })()}
                    </div>
                  );
                })()}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Remarks / Reference
                </label>
                <input
                  id="inward-remarks-input"
                  type="text"
                  placeholder="e.g., Received from supplier, Batch #A12"
                  value={inwardData.remarks}
                  onChange={(e) => setInwardData({ ...inwardData, remarks: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      focusElement('confirm-inward-btn');
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowInwardModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="confirm-inward-btn"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Confirm Inward Receipt</span>
                  <kbd className="px-1.5 py-0.5 bg-sky-700 border border-sky-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fix Purchase Price Modal */}
      {showPriceModal && editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Fix Purchase Price</h2>
                <p className="text-xs text-slate-500">
                  Fixed admin purchase price for <span className="font-semibold text-slate-700">{editingItem.name}</span> ({editingItem.sku})
                </p>
              </div>
              <button
                onClick={() => setShowPriceModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {priceUpdateError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{priceUpdateError}</span>
              </div>
            )}

            {priceUpdateSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{priceUpdateSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSavePurchasePrice} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Select Pricing Unit *
                  </label>
                  <select
                    value={priceTargetUnitId}
                    onChange={(e) => {
                      const newUnitId = e.target.value;
                      setPriceTargetUnitId(newUnitId);
                      if (priceModalComputed && priceModalComputed.costPricePerBaseUnit > 0) {
                        const targetTier = priceModalComputed.tiers.find((t) => t.unitId === newUnitId);
                        if (targetTier) {
                          setPurchasePriceInput(String(targetTier.price));
                        }
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium"
                  >
                    <option value="">-- Select Unit --</option>
                    {priceModalComputed?.tiers.map((t) => (
                      <option key={t.unitId} value={t.unitId}>
                        {t.unitName} {t.isLargest ? '(Largest Unit)' : t.isBase ? '(Atomic Base)' : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Select the wholesale or packaging unit you are pricing
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Purchase Price (₹ per {units.find((u) => u.id === priceTargetUnitId)?.name || 'unit'}) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-sm font-semibold text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="e.g., 2400.00"
                      value={purchasePriceInput}
                      onChange={(e) => setPurchasePriceInput(e.target.value)}
                      required
                      className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 font-semibold font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Enter purchase rate for 1 {units.find((u) => u.id === priceTargetUnitId)?.name || 'unit'}
                  </p>
                </div>
              </div>

              {/* Live Proportional Pricing Breakdown Card */}
              {priceModalComputed && priceModalComputed.tiers.length > 0 && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center space-x-1.5">
                      <DollarSign className="w-4 h-4 text-sky-600" />
                      <span>Calculated Proportional Unit Prices</span>
                    </span>
                    <span className="text-[10px] text-slate-500 font-normal">
                      Atomic base: ₹{priceModalComputed.costPricePerBaseUnit.toFixed(2)} / {priceModalComputed.baseUnit.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1">
                    {priceModalComputed.tiers.map((t) => (
                      <div
                        key={t.unitId}
                        className={`p-2 rounded-lg border ${
                          t.unitId === priceTargetUnitId
                            ? 'bg-sky-50 border-sky-300 text-sky-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>1 {t.unitName}</span>
                          {t.isLargest && <span className="text-[9px] bg-sky-100 text-sky-700 px-1 rounded font-bold">Largest</span>}
                        </div>
                        <div className="text-sm font-mono font-bold mt-0.5">
                          ₹{t.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPriceModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={priceUpdateLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5"
                >
                  <span>{priceUpdateLoading ? 'Saving...' : 'Save Fixed Price'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Packaging Units & Compound Bundles Modal */}
      {showPackagingModal && editingPackagingItem && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                  <Layers className="w-5 h-5 text-sky-600" />
                  <span>Configure Packaging Units</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Product: <strong className="text-slate-800">{editingPackagingItem.name}</strong> (Base Unit: <span className="font-semibold text-sky-700">{editingPackagingItem.baseUnitName}</span>)
                </p>
              </div>
              <button
                onClick={() => setShowPackagingModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {packagingError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{packagingError}</span>
              </div>
            )}

            {packagingSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{packagingSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSavePackagingUnits} className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-600">
                  Configure one or more packaging units. A bigger unit can contain multiple smaller units inside (e.g. 1 Bora = 4 Katta + 1 Set).
                </p>
                <button
                  type="button"
                  onClick={() => addPackagingGroup(true)}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 border border-sky-300 bg-sky-50 px-2.5 py-1 rounded-md transition shrink-0"
                >
                  + Add Packaging Unit
                </button>
              </div>

              {editPackagingGroups.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                  No custom packaging units configured. This item will only be tracked in its base unit ({editingPackagingItem.baseUnitName}).
                </div>
              ) : (
                <div className="space-y-3">
                  {editPackagingGroups.map((group, gIdx) => (
                    <div key={gIdx} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-slate-700">1 Unit of</span>
                          <select
                            value={group.unitId}
                            onChange={(e) => {
                              if (e.target.value === ADD_NEW_UNIT_VALUE) {
                                setAddUnitTarget({ type: 'group', mode: 'packaging', index: gIdx });
                                return;
                              }
                              updatePackagingGroupUnit(gIdx, e.target.value, true);
                            }}
                            className="px-2.5 py-1 border border-slate-300 bg-white font-semibold rounded text-xs text-slate-800"
                          >
                            <option value="">-- Select Unit --</option>
                            {units.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                            <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                          </select>
                          <span className="text-xs font-bold text-slate-500">contains:</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePackagingGroup(gIdx, true)}
                          className="text-rose-600 hover:text-rose-800 text-xs font-semibold px-1.5 py-0.5"
                        >
                          &times; Remove Unit
                        </button>
                      </div>

                      <div className="space-y-2 pl-3 border-l-2 border-sky-400">
                        {group.components.map((comp, cIdx) => (
                          <div key={cIdx} className="flex items-center space-x-2 text-xs">
                            <span className="text-slate-500 font-semibold w-12 text-[11px]">
                              {cIdx === 0 ? 'Inside:' : '+ AND:'}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              required
                              min="0.01"
                              value={comp.multiplier}
                              onChange={(e) => updateInnerComponent(gIdx, cIdx, 'multiplier', e.target.value, true)}
                              className="w-20 px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-900 font-mono"
                              placeholder="Qty"
                            />
                            <span className="text-slate-600 font-medium">units of</span>
                            <select
                              value={comp.parentUnitId}
                              onChange={(e) => updateInnerComponent(gIdx, cIdx, 'parentUnitId', e.target.value, true)}
                              className="px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-800"
                            >
                              <option value="">Base Unit ({editingPackagingItem.baseUnitName})</option>
                              {units
                                .filter((u) => u.id !== group.unitId)
                                .map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.name}
                                  </option>
                                ))}
                            </select>

                            {group.components.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeInnerComponent(gIdx, cIdx, true)}
                                className="text-slate-400 hover:text-rose-600 text-xs font-bold p-1"
                                title="Remove inner unit"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        ))}

                        <div className="pt-1 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => addInnerComponent(gIdx, true)}
                            className="text-[11px] font-semibold text-sky-600 hover:text-sky-800"
                          >
                            + Add another inner unit inside (e.g. 1 Bora = 4 Katta + 1 Set)
                          </button>

                          <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                            Preview: 1 {getUnitNameById(group.unitId)} = {group.components.map(c => `${c.multiplier} ${getUnitNameById(c.parentUnitId, editingPackagingItem.baseUnitName)}`).join(' + ')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPackagingModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={packagingLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5"
                >
                  <span>{packagingLoading ? 'Saving...' : 'Save Packaging Units'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {showDeleteModal && deletingItem && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600 pb-2 border-b border-slate-200">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Product</h3>
                <p className="text-xs text-slate-500">Permanent action</p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-2">
              <p>
                Are you sure you want to delete product{' '}
                <strong className="text-slate-900">{deletingItem.name}</strong> ({deletingItem.sku})?
              </p>
              <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-lg text-amber-800 text-[11px]">
                <strong>Warning:</strong> Deleting this product will remove all its packaging units, stock ledgers, DND claims, and coupon associations permanently.
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleteLoading}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteItem}
                disabled={deleteLoading}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5"
              >
                <span>{deleteLoading ? 'Deleting...' : 'Yes, Delete Product'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {showEditItemModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                  <Edit3 className="w-5 h-5 text-sky-600" />
                  <span>Edit Product Master</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update product information, default vendor, purchase pricing, and packaging units.
                </p>
              </div>
              <button
                onClick={() => setShowEditItemModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editItemError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editItemError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditItem} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    SKU / Item Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={editItemData.sku}
                    onChange={(e) => setEditItemData({ ...editItemData, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editItemData.name}
                    onChange={(e) => setEditItemData({ ...editItemData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={editItemData.description}
                  onChange={(e) => setEditItemData({ ...editItemData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="bg-sky-50/60 p-4 rounded-xl border border-sky-200/80 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-sky-200/60">
                  <span className="text-xs font-bold text-sky-950 uppercase tracking-wider flex items-center space-x-1.5">
                    <DollarSign className="w-4 h-4 text-sky-600" />
                    <span>Purchase Unit & Price Configuration</span>
                  </span>
                  <div className="flex items-center space-x-3">
                    <span className="text-[11px] text-sky-700 font-medium hidden sm:inline">
                      Calculates smaller unit prices automatically
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddUnitTarget({ type: 'edit-largest' })}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 bg-white border border-sky-300 px-2 py-0.5 rounded-md transition"
                    >
                      + New Unit
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Largest Unit (Purchase Unit) *
                    </label>
                    <select
                      value={editItemData.largestUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget({ type: 'edit-largest' });
                          return;
                        }
                        handleEditItemUnitChange('largest', e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="">-- Select Largest Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Wholesale purchase packaging unit
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Purchase Price (₹ per {getUnitNameById(editItemData.largestUnitId)})
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-sm font-semibold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="e.g. 2400.00"
                        value={editItemData.purchasePriceLargest}
                        onChange={(e) => setEditItemData({ ...editItemData, purchasePriceLargest: e.target.value })}
                        className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Cost for 1 {getUnitNameById(editItemData.largestUnitId)}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Smallest Base Unit *
                    </label>
                    <select
                      value={editItemData.baseUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget({ type: 'edit-base' });
                          return;
                        }
                        handleEditItemUnitChange('base', e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="">-- Select Base Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} (Atomic base)
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Atomic loose unit for sales & billing
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-sky-200/60">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Default Assigned Supplier / Vendor
                  </label>
                  <select
                    value={editItemData.vendorId}
                    onChange={(e) => setEditItemData({ ...editItemData, vendorId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="">No vendor assigned</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Transporter Tracking Toggle & Optional Freight Fare */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="editTrackTrans"
                    checked={editItemData.trackTransporter}
                    onChange={(e) => setEditItemData({ ...editItemData, trackTransporter: e.target.checked })}
                    className="w-4 h-4 text-sky-600 rounded"
                  />
                  <label htmlFor="editTrackTrans" className="text-sm font-medium text-slate-800">
                    Manage transporter freight for this item on stock inward
                  </label>
                </div>

                {/* Optional Pre-Configured Freight Fare Section */}
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-amber-900 font-bold text-xs">
                      <Truck className="w-4 h-4 text-amber-700" />
                      <span>Transporter Freight Fare (Optional)</span>
                    </div>
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-medium border border-amber-200">
                      Auto-applied on stock inward
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    If freight fare is configured here for Kacha and/or Pakka, the system will automatically calculate freight on stock inward without asking the admin or employee.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Kacha Freight Fare (₹ per {getUnitNameById(editItemData.largestUnitId)})
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-2 text-xs font-semibold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Optional (e.g. 15)"
                          value={editItemData.kachaFreightRate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditItemData({
                              ...editItemData,
                              kachaFreightRate: val,
                              trackTransporter: true,
                            });
                          }}
                          className="w-full pl-6 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-mono font-medium focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Pakka Freight Fare (₹ per {getUnitNameById(editItemData.largestUnitId)})
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-2 text-xs font-semibold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Optional (e.g. 20)"
                          value={editItemData.pakkaFreightRate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditItemData({
                              ...editItemData,
                              pakkaFreightRate: val,
                              trackTransporter: true,
                            });
                          }}
                          className="w-full pl-6 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-mono font-medium focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Multi-Tier & Compound Packaging Unit Setup */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                      <Layers className="w-4 h-4 text-sky-600" />
                      <span>Packaging Units & Compound Bundles</span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      Configure packaging units (e.g. 1 Bora = 4 Katta + 1 Set).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addPackagingGroup('edit')}
                    className="text-xs font-semibold text-sky-600 hover:text-sky-700 border border-sky-300 bg-sky-50 px-2.5 py-1 rounded-md transition"
                  >
                    + Add Packaging Unit
                  </button>
                </div>

                {editItemPackagingGroups.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2 bg-slate-50 p-2.5 rounded-lg border border-dashed border-slate-200 text-center">
                    No packaging units configured. Item will be tracked only in base unit.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {editItemPackagingGroups.map((group, gIdx) => (
                      <div key={gIdx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-slate-700">1 Unit of</span>
                            <select
                              value={group.unitId}
                              onChange={(e) => {
                                if (e.target.value === ADD_NEW_UNIT_VALUE) {
                                  setAddUnitTarget({ type: 'group', mode: 'edit', index: gIdx });
                                  return;
                                }
                                updatePackagingGroupUnit(gIdx, e.target.value, 'edit');
                              }}
                              className="px-2.5 py-1 border border-slate-300 bg-white font-semibold rounded text-xs text-slate-800"
                            >
                              <option value="">-- Select Unit --</option>
                              {units.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                              <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                            </select>
                            <span className="text-xs font-bold text-slate-500">contains:</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePackagingGroup(gIdx, 'edit')}
                            className="text-rose-600 hover:text-rose-800 text-xs font-semibold px-1.5 py-0.5"
                          >
                            &times; Remove Unit
                          </button>
                        </div>

                        <div className="space-y-2 pl-3 border-l-2 border-sky-400">
                          {group.components.map((comp, cIdx) => (
                            <div key={cIdx} className="flex items-center space-x-2 text-xs">
                              <span className="text-slate-500 font-semibold w-12 text-[11px]">
                                {cIdx === 0 ? 'Inside:' : '+ AND:'}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                required
                                min="0.01"
                                value={comp.multiplier}
                                onChange={(e) => updateInnerComponent(gIdx, cIdx, 'multiplier', e.target.value, 'edit')}
                                className="w-20 px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-900 font-mono"
                                placeholder="Qty"
                              />
                              <span className="text-slate-600 font-medium">units of</span>
                              <select
                                value={comp.parentUnitId}
                                onChange={(e) => updateInnerComponent(gIdx, cIdx, 'parentUnitId', e.target.value, 'edit')}
                                className="px-2 py-1 border border-slate-300 bg-white rounded text-xs text-slate-800"
                              >
                                <option value="">Base Unit ({getUnitNameById(editItemData.baseUnitId)})</option>
                                {units
                                  .filter((u) => u.id !== group.unitId)
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.name}
                                    </option>
                                  ))}
                              </select>

                              {group.components.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeInnerComponent(gIdx, cIdx, 'edit')}
                                  className="text-slate-400 hover:text-rose-600 text-xs font-bold p-1"
                                  title="Remove inner unit"
                                >
                                  &times;
                                </button>
                              )}
                            </div>
                          ))}

                          <div className="pt-1 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => addInnerComponent(gIdx, 'edit')}
                              className="text-[11px] font-semibold text-sky-600 hover:text-sky-800"
                            >
                              + Add another inner unit inside
                            </button>

                            <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                              Preview: 1 {getUnitNameById(group.unitId)} = {group.components.map(c => `${c.multiplier} ${getUnitNameById(c.parentUnitId, getUnitNameById(editItemData.baseUnitId))}`).join(' + ')}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Calculated Pricing Breakdown Card */}
              {editItemComputed.tiers.length > 0 && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                      <DollarSign className="w-4 h-4 text-sky-600" />
                      <span>Calculated Proportional Unit Prices</span>
                    </span>
                    {Number(editItemData.purchasePriceLargest || 0) > 0 ? (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                        Calculated from ₹{Number(editItemData.purchasePriceLargest).toLocaleString('en-IN')}/{getUnitNameById(editItemData.largestUnitId)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        Enter purchase price above to view calculated rates
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    {editItemComputed.tiers.map((tier) => (
                      <div
                        key={tier.unitId}
                        className={`p-2.5 rounded-lg border ${
                          tier.isLargest
                            ? 'bg-sky-50 border-sky-300'
                            : tier.isBase
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">1 {tier.unitName}</span>
                          {tier.isLargest && (
                            <span className="text-[9px] font-bold uppercase bg-sky-600 text-white px-1.5 py-0.5 rounded">
                              Purchase
                            </span>
                          )}
                          {tier.isBase && !tier.isLargest && (
                            <span className="text-[9px] font-bold uppercase bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                              Base
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            ₹ {tier.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {tier.factorToBase > 1 ? `${tier.factorToBase} ${editItemComputed.baseUnit.name}` : 'Atomic'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {editItemComputed.tiers.length > 1 && (
                    <div className="text-[11px] text-slate-500 pt-1 flex items-center space-x-1">
                      <span className="text-sky-600 font-bold">✓</span>
                      <span>
                        Automatic conversion: Base inventory cost is <b>₹{editItemComputed.costPricePerBaseUnit.toFixed(2)} / {editItemComputed.baseUnit.name}</b>.
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEditItemModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editItemLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5"
                >
                  <span>{editItemLoading ? 'Saving...' : 'Update Product Master'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AddUnitModal
        isOpen={Boolean(addUnitTarget)}
        onClose={() => setAddUnitTarget(null)}
        onCreated={handleUnitCreated}
      />

      {/* MODAL: Confirm Delete Inward Stock Entry */}
      {deletingInward && (() => {
        const matchedItem = items.find((it) => it.id === deletingInward.itemId);
        const availableStock = Number(matchedItem?.currentStockBaseQty ?? 0);
        const entryBaseQty = Number(deletingInward.baseQty || 0);
        const exceedsStock = entryBaseQty - availableStock > 1e-6;
        return (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => !deleteInwardLoading && setDeletingInward(null)}
          >
            <div
              className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 bg-rose-50/70 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-rose-800">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                  <h3 className="text-sm font-bold">Delete Inward Stock Entry</h3>
                </div>
                <button
                  type="button"
                  disabled={deleteInwardLoading}
                  onClick={() => setDeletingInward(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-sm text-slate-700">
                {deleteInwardError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                    {deleteInwardError}
                  </div>
                )}

                <p className="text-xs text-slate-600">
                  Are you sure you want to delete this inward entry for{' '}
                  <strong className="text-slate-900">{deletingInward.itemName}</strong>?
                </p>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Inward Quantity:</span>
                    <span className="font-semibold text-slate-900">
                      {Number(deletingInward.enteredQty)} {deletingInward.enteredUnitName} ({entryBaseQty.toLocaleString()} base)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Available Stock:</span>
                    <span className="font-semibold text-slate-900">
                      {availableStock.toLocaleString()} base
                    </span>
                  </div>
                  {!exceedsStock && (
                    <div className="flex justify-between pt-1 border-t border-slate-200">
                      <span className="text-slate-500">Stock After Deletion:</span>
                      <span className="font-bold text-emerald-700">
                        {(availableStock - entryBaseQty).toLocaleString()} base
                      </span>
                    </div>
                  )}
                </div>

                {exceedsStock ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    This entry ({entryBaseQty} base) is greater than current available stock ({availableStock} base) and cannot be deleted.
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    This will subtract {entryBaseQty.toLocaleString()} base units from stock and reverse any linked vendor payable or transporter freight entry.
                  </p>
                )}

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={deleteInwardLoading}
                    onClick={() => setDeletingInward(null)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteInwardLoading || exceedsStock}
                    onClick={handleDeleteInward}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm"
                  >
                    {deleteInwardLoading ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
