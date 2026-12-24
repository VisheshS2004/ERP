function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:5001/api`;
  }
  return 'http://localhost:5001/api';
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('erp_token');
}

export function setAuthToken(token: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('erp_token', token);
  }
}

export function clearAuthToken() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('erp_token');
  }
}

function toQueryString(params?: Record<string, any>): string {
  if (!params) return '';
  const filtered: Record<string, string> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '' && val !== 'undefined' && val !== 'null') {
      filtered[key] = String(val);
    }
  }
  const qs = new URLSearchParams(filtered).toString();
  return qs ? `?${qs}` : '';
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${getApiBase()}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const api = {
  auth: {
    getStatus: () => request<{ initialized: boolean; companyName: string | null }>('/auth/status'),
    registerInitial: (data: any) => request<any>('/auth/register-initial', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    getMe: () => request<any>('/auth/me'),
    getEmployees: () => request<any[]>('/auth/employees'),
    createEmployee: (data: any) => request<any>('/auth/employees', { method: 'POST', body: JSON.stringify(data) }),
    updateEmployee: (id: string, data: any) => request<any>(`/auth/employees/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    updateProfile: (data: { username?: string; fullName?: string; newPassword?: string; currentPassword?: string }) =>
      request<any>('/auth/profile', { method: 'PATCH', body: JSON.stringify(data) }),
  },
  inventory: {
    getUnits: () => request<any[]>('/inventory/units'),
    createUnit: (name: string) => request<any>('/inventory/units', { method: 'POST', body: JSON.stringify({ name }) }),
    getItems: () => request<any[]>('/inventory/items'),
    createItem: (data: any) => request<any>('/inventory/items', { method: 'POST', body: JSON.stringify(data) }),
    updateItem: (id: string, data: any) => request<any>(`/inventory/items/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    updatePurchasePrice: (id: string, purchasePrice: number) =>
      request<any>(`/inventory/items/${id}/purchase-price`, {
        method: 'PATCH',
        body: JSON.stringify({ purchasePrice }),
      }),
    updateConversions: (id: string, conversions: any[]) =>
      request<any>(`/inventory/items/${id}/conversions`, {
        method: 'PUT',
        body: JSON.stringify({ conversions }),
      }),
    deleteItem: (id: string) =>
      request<{ message: string }>(`/inventory/items/${id}`, {
        method: 'DELETE',
      }),
    recordInward: (data: any) => request<any>('/inventory/inward', { method: 'POST', body: JSON.stringify(data) }),
    deleteInward: (id: string) =>
      request<{ message: string; newStockBaseQty: number }>(`/inventory/inward/${id}`, {
        method: 'DELETE',
      }),
    getHistory: (params?: { itemId?: string; startDate?: string; endDate?: string }) => {
      return request<any[]>(`/inventory/history${toQueryString(params)}`);
    },
  },
  billing: {
    getCustomers: () => request<any[]>('/billing/customers'),
    createCustomer: (data: { name: string; place: string }) => request<any>('/billing/customers', { method: 'POST', body: JSON.stringify(data) }),
    recordPayment: (data: { customerId: string; amount: number; date?: string; description?: string }) =>
      request<any>('/billing/customers/payment', { method: 'POST', body: JSON.stringify(data) }),
    getCustomerLedger: (id: string, params?: { startDate?: string; endDate?: string }) => {
      return request<any>(`/billing/customers/${id}/ledger${toQueryString(params)}`);
    },
    getCustomerTransactions: (id: string, includeSettled?: boolean) => {
      return request<any>(`/billing/customers/${id}/transactions?includeSettled=${includeSettled ? 'true' : 'false'}`);
    },
    createCustomerTransaction: (data: {
      customerId: string;
      type: 'WITHDRAW' | 'DEPOSIT';
      amount: number;
      date?: string;
      description?: string;
      underReview?: boolean;
      creditScore?: number;
    }) => request<any>('/billing/customers/transaction', { method: 'POST', body: JSON.stringify(data) }),
    updateCustomerTransaction: (
      id: string,
      data: {
        amount?: number;
        type?: 'WITHDRAW' | 'DEPOSIT';
        date?: string;
        description?: string;
        underReview?: boolean;
      }
    ) => request<any>(`/billing/customers/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    settleCustomerTransactions: (data: {
      customerId: string;
      transactionIds: string[];
      roundingAmount: number;
      settlementDate?: string;
    }) => request<any>('/billing/customers/settle', { method: 'POST', body: JSON.stringify(data) }),
    createInvoice: (data: any) => request<any>('/billing/invoices', { method: 'POST', body: JSON.stringify(data) }),
    updateInvoice: (id: string, data: any) => request<any>(`/billing/invoices/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    getInvoices: (params?: { startDate?: string; endDate?: string; customerId?: string; paymentType?: string; search?: string }) => {
      return request<any[]>(`/billing/invoices${toQueryString(params)}`);
    },
    getInvoice: (id: string) => request<any>(`/billing/invoices/${id}`),
    getBusinessDashboard: (params?: { startDate?: string; endDate?: string }) => {
      return request<any>(`/billing/business-dashboard${toQueryString(params)}`);
    },
    getEmployeeActivity: (params?: { startDate?: string; endDate?: string; userId?: string }) => {
      return request<any>(`/billing/employee-activity${toQueryString(params)}`);
    },
  },
  transporters: {
    getTransporters: () => request<any[]>('/transporters'),
    createTransporter: (name: string) => request<any>('/transporters', { method: 'POST', body: JSON.stringify({ name }) }),
    recordPayment: (data: { transporterId: string; amount: number; notes?: string; date?: string }) =>
      request<any>('/transporters/payment', { method: 'POST', body: JSON.stringify(data) }),
    getLedger: (id: string, params?: { startDate?: string; endDate?: string }) => {
      return request<any>(`/transporters/${id}/ledger${toQueryString(params)}`);
    },
  },
  salary: {
    getCompanies: () => request<any[]>('/salaries/companies'),
    createCompany: (data: { name: string; contactPerson?: string; notes?: string }) =>
      request<any>('/salaries/companies', { method: 'POST', body: JSON.stringify(data) }),
    deleteCompany: (id: string) =>
      request<any>(`/salaries/companies/${id}`, { method: 'DELETE' }),

    getEmployees: (companyId?: string) => {
      const q = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
      return request<any[]>(`/salaries/employees${q}`);
    },
    createEmployee: (data: { companyId: string; name: string; designation?: string; monthlySalary: number }) =>
      request<any>('/salaries/employees', { method: 'POST', body: JSON.stringify(data) }),
    updateEmployee: (id: string, data: { name?: string; designation?: string; monthlySalary?: number; isActive?: boolean }) =>
      request<any>(`/salaries/employees/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    deleteEmployee: (id: string) =>
      request<any>(`/salaries/employees/${id}`, { method: 'DELETE' }),

    generateDues: (data: { month: number; year: number; companyId?: string }) =>
      request<any>('/salaries/generate-dues', { method: 'POST', body: JSON.stringify(data) }),
    settleDues: (data: { companyId?: string; companyName?: string; month: number; year: number; creditedDate?: string; remarks?: string }) =>
      request<any>('/salaries/settle-dues', { method: 'POST', body: JSON.stringify(data) }),

    getSalaries: (params?: {
      companyId?: string;
      companyName?: string;
      month?: number;
      year?: number;
      isCredited?: boolean;
      onlyOverdue?: boolean;
      startDate?: string;
      endDate?: string;
    }) => {
      return request<any[]>(`/salaries${toQueryString(params)}`);
    },
    createSalary: (data: any) => request<any>('/salaries', { method: 'POST', body: JSON.stringify(data) }),
    updateStatus: (id: string, data: { isCredited: boolean; creditedDate?: string; remarks?: string }) =>
      request<any>(`/salaries/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  },
  vendors: {
    getVendors: () => request<any[]>('/vendors'),
    getVendor: (id: string) => request<any>(`/vendors/${id}`),
    createVendor: (data: { name: string; phone?: string; place?: string }) =>
      request<any>('/vendors', { method: 'POST', body: JSON.stringify(data) }),
    deleteVendor: (id: string) =>
      request<any>(`/vendors/${id}`, { method: 'DELETE' }),
    recordPayment: (data: { vendorId: string; amount: number; notes?: string; date?: string }) =>
      request<any>('/vendors/payment', { method: 'POST', body: JSON.stringify(data) }),
    recordAdjustment: (data: {
      vendorId: string;
      amount: number;
      type: 'ADD' | 'SUBTRACT';
      description: string;
      date?: string;
    }) =>
      request<any>('/vendors/adjustment', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getLedger: (id: string, params?: { startDate?: string; endDate?: string }) => {
      return request<any>(`/vendors/${id}/ledger${toQueryString(params)}`);
    },
    createItem: (data: any) =>
      request<any>('/vendors/items', { method: 'POST', body: JSON.stringify(data) }),
    updateItemPrice: (id: string, purchasePrice: number, vendorId?: string | null) =>
      request<any>(`/vendors/items/${id}/price`, {
        method: 'PATCH',
        body: JSON.stringify({ purchasePrice, vendorId }),
      }),
    getVendorTransactions: (id: string, includeSettled?: boolean) => {
      return request<any>(`/vendors/${id}/transactions?includeSettled=${includeSettled ? 'true' : 'false'}`);
    },
    createVendorTransaction: (data: {
      vendorId: string;
      type: 'WITHDRAW' | 'DEPOSIT';
      amount: number;
      date?: string;
      description?: string;
      underReview?: boolean;
    }) => request<any>('/vendors/transaction', { method: 'POST', body: JSON.stringify(data) }),
    updateVendorTransaction: (
      id: string,
      data: {
        amount?: number;
        type?: 'WITHDRAW' | 'DEPOSIT';
        date?: string;
        description?: string;
        underReview?: boolean;
      }
    ) => request<any>(`/vendors/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    settleVendorTransactions: (data: {
      vendorId: string;
      transactionIds: string[];
      roundingAmount: number;
      settlementDate?: string;
    }) => request<any>('/vendors/settle', { method: 'POST', body: JSON.stringify(data) }),
  },
  dndCoupons: {
    getDndRecords: (params?: { status?: string; itemId?: string; all?: boolean }) =>
      request<any[]>(`/dnd-coupons/dnd${toQueryString(params)}`),
    getDndSummary: () => request<any[]>('/dnd-coupons/dnd/summary'),
    recordDnd: (data: { itemId: string; enteredQty: number; enteredUnitId?: string }) =>
      request<any>('/dnd-coupons/dnd', { method: 'POST', body: JSON.stringify(data) }),
    equalizeDnd: (id: string) =>
      request<any>(`/dnd-coupons/dnd/${id}/equalize`, { method: 'POST' }),
    equalizeProductDnd: (itemId: string) =>
      request<any>('/dnd-coupons/dnd/equalize-product', { method: 'POST', body: JSON.stringify({ itemId }) }),
    getCoupons: (params?: { status?: string; itemId?: string; all?: boolean }) =>
      request<any[]>(`/dnd-coupons/coupons${toQueryString(params)}`),
    getCouponsSummary: () => request<any[]>('/dnd-coupons/coupons/summary'),
    recordCoupon: (data: { itemId: string; amount: number; date: string; vendorId?: string }) =>
      request<any>('/dnd-coupons/coupons', { method: 'POST', body: JSON.stringify(data) }),
    markCouponCollected: (id: string, vendorId?: string) =>
      request<any>(`/dnd-coupons/coupons/${id}/collect`, { method: 'POST', body: JSON.stringify({ vendorId }) }),
    markProductCouponsCollected: (itemId: string, vendorId?: string) =>
      request<any>('/dnd-coupons/coupons/collect-product', { method: 'POST', body: JSON.stringify({ itemId, vendorId }) }),
  },
  sync: {
    getStatus: () => request<any>('/sync/status'),
    triggerSync: () => request<any>('/sync/trigger', { method: 'POST' }),
  },
  reports: {
    getSummary: (params?: { startDate?: string; endDate?: string }) =>
      request<any>(`/reports/summary${toQueryString(params)}`),
    getDailySales: (params?: { startDate?: string; endDate?: string }) =>
      request<any[]>(`/reports/sales-daily${toQueryString(params)}`),
    getDailyInvoices: (date: string) =>
      request<any[]>(`/reports/sales-daily/invoices?date=${encodeURIComponent(date)}`),
    getItemWisePurchases: (params?: { startDate?: string; endDate?: string; search?: string }) =>
      request<any[]>(`/reports/purchases/item-wise${toQueryString(params)}`),
    getItemPurchaseDetails: (itemId: string, params?: { startDate?: string; endDate?: string }) =>
      request<any[]>(`/reports/purchases/item/${itemId}${toQueryString(params)}`),
    getCustomerDues: (params?: { place?: string; search?: string; onlyWithDue?: boolean }) =>
      request<any[]>(`/reports/customer-dues${toQueryString(params)}`),
    getVendorReport: (params?: { startDate?: string; endDate?: string; search?: string }) =>
      request<any[]>(`/reports/vendors${toQueryString(params)}`),
    getTransporterReport: (params?: { startDate?: string; endDate?: string; search?: string }) =>
      request<any[]>(`/reports/transporters${toQueryString(params)}`),
    getAuditTrail: (params?: { startDate?: string; endDate?: string; userId?: string; actionType?: string; limit?: number; offset?: number }) =>
      request<any>(`/reports/audit-trail${toQueryString(params)}`),
  },
};
