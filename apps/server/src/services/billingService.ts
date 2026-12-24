import { db } from '../db/repository';
import { convertToBaseQty } from './unitConverter';
import { AuthenticatedUser } from '../middlewares/auth';

export interface InvoiceItemInput {
  itemId: string;
  enteredQty: number;
  enteredUnitId: string;
  saleRate: number; // dynamically entered at time of sales
}

export interface CreateInvoiceDTO {
  customerId?: string;
  paymentType: 'CASH' | 'ON_ACCOUNT';
  date?: string;
  notes?: string;
  items: InvoiceItemInput[];
}

export async function createCustomer(dto: { name: string; place: string }) {
  const customer = await db.createCustomer(dto.name, dto.place);
  await db.enqueueOutbox('Customer', customer.id, 'INSERT', customer);
  return customer;
}

export async function listCustomers() {
  return await db.listCustomers();
}

export async function recordCustomerPayment(
  dto: {
    customerId: string;
    amount: number;
    date?: string;
    description?: string;
  },
  user?: AuthenticatedUser
) {
  if (dto.amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const paymentDate = dto.date ? new Date(dto.date) : new Date();
  const customer = await db.findCustomerById(dto.customerId);

  if (!customer) {
    throw new Error('Customer not found');
  }

  const newBalance = Number(customer.currentBalance) - dto.amount;
  await db.updateCustomerBalance(dto.customerId, -dto.amount);

  const ledger = await db.recordCustomerLedger({
    customerId: dto.customerId,
    entryType: 'PAYMENT_CREDIT',
    amount: dto.amount,
    runningBalance: newBalance,
    date: paymentDate,
    description: dto.description || `Payment received: Rs. ${dto.amount.toLocaleString()}`,
  });

  await db.enqueueOutbox('CustomerLedger', ledger.id, 'INSERT', {
    customerId: dto.customerId,
    amount: dto.amount,
    date: paymentDate,
  });

  if (user) {
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'CUSTOMER_PAYMENT',
      entityType: 'CUSTOMER',
      entityId: dto.customerId,
      entityName: customer.name,
      description: `Collected ₹${dto.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} payment from ${customer.name}`,
      amount: dto.amount,
      details: {
        customerId: dto.customerId,
        amount: dto.amount,
        runningBalance: newBalance,
      },
    });
  }

  return ledger;
}

export async function getCustomerLedger(params: {
  customerId: string;
  startDate?: string;
  endDate?: string;
}) {
  return await db.getCustomerLedger(params.customerId, params.startDate, params.endDate);
}

export async function recordCustomerTransaction(
  dto: {
    customerId: string;
    type: 'WITHDRAW' | 'DEPOSIT';
    amount: number;
    date?: string;
    description?: string;
    underReview?: boolean;
    creditScore?: number;
  },
  user?: AuthenticatedUser
) {
  if (!dto.customerId) throw new Error('Customer ID is required');
  if (dto.amount === undefined || dto.amount <= 0) {
    throw new Error('Transaction amount must be greater than zero');
  }
  if (dto.type !== 'WITHDRAW' && dto.type !== 'DEPOSIT') {
    throw new Error('Type must be WITHDRAW or DEPOSIT');
  }

  const transaction = await db.recordCustomerTransaction(dto);

  if (user) {
    const cust = await db.findCustomerById(dto.customerId);
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'CUSTOMER_TRANSACTION',
      entityType: 'CUSTOMER',
      entityId: dto.customerId,
      entityName: cust?.name,
      description: `Recorded ${dto.type === 'WITHDRAW' ? 'Debit (Withdraw)' : 'Credit (Deposit)'} of ₹${Number(dto.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} for ${cust?.name || 'Customer'}`,
      amount: dto.amount,
      details: {
        type: dto.type,
        amount: dto.amount,
        description: dto.description,
      },
    });
  }

  return transaction;
}

export async function updateCustomerTransaction(
  id: string,
  dto: {
    amount?: number;
    type?: 'WITHDRAW' | 'DEPOSIT';
    date?: string;
    description?: string;
    underReview?: boolean;
  },
  user?: AuthenticatedUser
) {
  if (!id) throw new Error('Transaction ID is required');
  if (dto.amount !== undefined && (isNaN(dto.amount) || dto.amount < 0)) {
    throw new Error('Amount must be 0 or greater');
  }
  if (dto.amount !== undefined && Number(dto.amount) === 0) {
    if (!dto.description || !dto.description.trim()) {
      throw new Error('Description / reason is required when setting transaction amount to 0');
    }
  }
  return await db.updateCustomerTransaction(id, dto, user);
}

export async function getCustomerTransactions(params: {
  customerId: string;
  includeSettled?: boolean;
}) {
  if (!params.customerId) throw new Error('Customer ID is required');
  return await db.getCustomerTransactions(params.customerId, params.includeSettled);
}

export async function settleCustomerTransactions(
  dto: {
    customerId: string;
    transactionIds: string[];
    roundingAmount: number;
    settlementDate?: string;
  },
  user?: AuthenticatedUser
) {
  if (!dto.customerId) throw new Error('Customer ID is required');
  if (!dto.transactionIds || dto.transactionIds.length === 0) {
    throw new Error('Select at least one transaction to settle');
  }
  const result = await db.settleCustomerTransactions(dto);

  if (user) {
    const cust = await db.findCustomerById(dto.customerId);
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'CUSTOMER_SETTLEMENT',
      entityType: 'CUSTOMER',
      entityId: dto.customerId,
      entityName: cust?.name,
      description: `Settled ${dto.transactionIds.length} transactions for ${cust?.name || 'Customer'} (Rounding: ₹${Number(dto.roundingAmount || 0).toFixed(2)})`,
      amount: Math.abs(dto.roundingAmount || 0),
      details: {
        settlementId: result.settlementId,
        settledCount: result.settledCount,
        roundingAmount: dto.roundingAmount,
      },
    });
  }

  return result;
}

export async function generateInvoice(dto: CreateInvoiceDTO, user: AuthenticatedUser) {
  if (!dto.items || dto.items.length === 0) {
    throw new Error('Invoice must contain at least one item');
  }

  if (dto.paymentType === 'ON_ACCOUNT' && !dto.customerId) {
    throw new Error('Customer must be selected for On-Account credit sales');
  }

  const invoiceDate = dto.date ? new Date(dto.date) : new Date();

  // Validate items, check stock, compute base quantities
  const processedItems = await Promise.all(
    dto.items.map(async (itemInput) => {
      const item = await db.findItemById(itemInput.itemId);

      if (!item) {
        throw new Error(`Item ${itemInput.itemId} not found`);
      }

      const { baseQty } = await convertToBaseQty(item.id, itemInput.enteredUnitId, itemInput.enteredQty);

      if (Number(item.currentStockBaseQty) < baseQty) {
        throw new Error(
          `Insufficient stock for "${item.name}". Available: ${Number(item.currentStockBaseQty)} ${item.baseUnitName}, Required: ${baseQty} ${item.baseUnitName}`
        );
      }

      const lineTotal = itemInput.enteredQty * itemInput.saleRate;

      return {
        item,
        input: itemInput,
        baseQty,
        lineTotal,
      };
    })
  );

  const totalAmount = processedItems.reduce((acc, curr) => acc + curr.lineTotal, 0);

  // Generate guaranteed unique sequential invoice number
  const invoiceNumber = await db.generateUniqueInvoiceNumber(invoiceDate);

  // Create Invoice and line items
  const invoice = await db.createInvoice({
    invoiceNumber,
    customerId: dto.customerId,
    paymentType: dto.paymentType,
    totalAmount,
    date: invoiceDate,
    notes: dto.notes?.trim(),
    createdBy: user.fullName || user.username,
    items: processedItems.map((p) => ({
      itemId: p.item.id,
      enteredQty: p.input.enteredQty,
      unitId: p.input.enteredUnitId,
      baseQty: p.baseQty,
      saleRate: p.input.saleRate,
      totalAmount: p.lineTotal,
    })),
  });

  // If ON_ACCOUNT, update customer ledger
  if (dto.paymentType === 'ON_ACCOUNT' && dto.customerId) {
    const customer = await db.findCustomerById(dto.customerId);
    if (customer) {
      const newBalance = Number(customer.currentBalance) + totalAmount;
      await db.updateCustomerBalance(dto.customerId, totalAmount);
      await db.recordCustomerLedger({
        customerId: dto.customerId,
        invoiceId: invoice.id,
        entryType: 'INVOICE_DEBIT',
        amount: totalAmount,
        runningBalance: newBalance,
        date: invoiceDate,
        description: `Invoice #${invoiceNumber}`,
      });
    }
  }

  await db.enqueueOutbox('Invoice', invoice.id, 'INSERT', {
    invoiceId: invoice.id,
    invoiceNumber,
    totalAmount,
    date: invoiceDate,
  });

  const customerName = dto.customerId ? (await db.findCustomerById(dto.customerId))?.name : 'Walk-in Cash Customer';
  await db.logActivity({
    userId: user.id,
    username: user.username,
    userFullName: user.fullName,
    userRole: user.role,
    actionType: 'CREATE_INVOICE',
    entityType: 'INVOICE',
    entityId: invoice.id,
    entityName: `Invoice #${invoiceNumber}`,
    description: `Generated Invoice #${invoiceNumber} for ${customerName || 'Customer'} (${dto.paymentType === 'CASH' ? 'Cash' : 'On Account'})`,
    amount: totalAmount,
    details: {
      invoiceNumber,
      paymentType: dto.paymentType,
      itemCount: dto.items.length,
      totalAmount,
    },
  });

  return invoice;
}

export async function listInvoices(params: {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  paymentType?: string;
  search?: string;
}) {
  return await db.listInvoices(params);
}

export async function getInvoiceDetails(invoiceId: string) {
  return await db.getInvoiceById(invoiceId);
}

export interface UpdateInvoiceDTO {
  customerId?: string | null;
  paymentType: 'CASH' | 'ON_ACCOUNT';
  date?: string;
  notes?: string;
  items: InvoiceItemInput[];
}

export async function updateInvoice(
  id: string,
  dto: UpdateInvoiceDTO,
  user: AuthenticatedUser
) {
  if (!id) throw new Error('Invoice ID is required');
  if (!dto.items || dto.items.length === 0) {
    throw new Error('Invoice must contain at least one item');
  }
  if (dto.paymentType === 'ON_ACCOUNT' && !dto.customerId) {
    throw new Error('Customer must be selected for On-Account credit sales');
  }

  const existingInvoice = await db.getInvoiceById(id);
  if (!existingInvoice) {
    throw new Error('Invoice not found');
  }

  // Check if invoice's ledger transaction was already settled
  const isSettled = await db.isInvoiceSettled(id);
  if (isSettled) {
    throw new Error('Cannot edit invoice: Its linked customer transaction has already been settled in a settlement batch.');
  }

  const oldTotalAmount = Number(existingInvoice.totalAmount);
  const oldPaymentType = existingInvoice.paymentType;
  const oldCustomerId = existingInvoice.customerId;
  const newPaymentType = dto.paymentType;
  const newCustomerId = dto.customerId || null;
  const invoiceDate = dto.date ? new Date(dto.date) : new Date(existingInvoice.date);

  // Map old item quantities in this invoice
  const oldBaseQtyMap = new Map<string, number>();
  for (const oldIt of existingInvoice.items || []) {
    oldBaseQtyMap.set(oldIt.itemId, (oldBaseQtyMap.get(oldIt.itemId) || 0) + Number(oldIt.baseQty));
  }

  // Validate items and compute base quantities
  const processedItems = await Promise.all(
    dto.items.map(async (itemInput) => {
      const item = await db.findItemById(itemInput.itemId);
      if (!item) {
        throw new Error(`Item ${itemInput.itemId} not found`);
      }

      const { baseQty } = await convertToBaseQty(item.id, itemInput.enteredUnitId, itemInput.enteredQty);
      const lineTotal = itemInput.enteredQty * itemInput.saleRate;

      return {
        item,
        input: itemInput,
        baseQty,
        lineTotal,
      };
    })
  );

  // Check aggregate stock availability per item (accounting for returned old items)
  const neededBaseQtyMap = new Map<string, number>();
  for (const p of processedItems) {
    neededBaseQtyMap.set(p.item.id, (neededBaseQtyMap.get(p.item.id) || 0) + p.baseQty);
  }

  for (const p of processedItems) {
    const itemId = p.item.id;
    const needed = neededBaseQtyMap.get(itemId) || 0;
    const currentlyInStock = Number(p.item.currentStockBaseQty);
    const returnedStock = oldBaseQtyMap.get(itemId) || 0;
    const totalAvailable = currentlyInStock + returnedStock;

    if (totalAvailable < needed) {
      throw new Error(
        `Insufficient stock for "${p.item.name}". Available: ${totalAvailable} ${p.item.baseUnitName}, Required: ${needed} ${p.item.baseUnitName}`
      );
    }
  }

  const newTotalAmount = processedItems.reduce((acc, curr) => acc + curr.lineTotal, 0);

  // Update invoice records and stock in DB
  const updatedInvoice = await db.updateInvoice({
    id,
    invoiceNumber: existingInvoice.invoiceNumber,
    customerId: newCustomerId,
    paymentType: newPaymentType,
    totalAmount: newTotalAmount,
    date: invoiceDate,
    notes: dto.notes?.trim() || null,
    updatedBy: user.fullName || user.username,
    oldItems: (existingInvoice.items || []).map((i: any) => ({ itemId: i.itemId, baseQty: Number(i.baseQty) })),
    newItems: processedItems.map((p) => ({
      itemId: p.item.id,
      enteredQty: p.input.enteredQty,
      unitId: p.input.enteredUnitId,
      baseQty: p.baseQty,
      saleRate: p.input.saleRate,
      totalAmount: p.lineTotal,
    })),
  });

  // Handle Customer Ledger & Customer Balance Synchronization
  if (oldPaymentType === 'ON_ACCOUNT') {
    if (newPaymentType === 'ON_ACCOUNT') {
      if (oldCustomerId === newCustomerId && newCustomerId) {
        const delta = newTotalAmount - oldTotalAmount;
        if (delta !== 0) {
          await db.updateCustomerBalance(newCustomerId, delta);
        }
        const cust = await db.findCustomerById(newCustomerId);
        await db.updateCustomerLedgerForInvoice(id, {
          customerId: newCustomerId,
          amount: newTotalAmount,
          runningBalance: Number(cust?.currentBalance || 0),
          date: invoiceDate,
          description: `Invoice #${existingInvoice.invoiceNumber}`,
        });
      } else {
        if (oldCustomerId) {
          await db.updateCustomerBalance(oldCustomerId, -oldTotalAmount);
        }
        if (newCustomerId) {
          await db.updateCustomerBalance(newCustomerId, newTotalAmount);
          const cust = await db.findCustomerById(newCustomerId);
          await db.updateCustomerLedgerForInvoice(id, {
            customerId: newCustomerId,
            amount: newTotalAmount,
            runningBalance: Number(cust?.currentBalance || 0),
            date: invoiceDate,
            description: `Invoice #${existingInvoice.invoiceNumber}`,
          });
        }
      }
    } else {
      // Changed from ON_ACCOUNT to CASH
      if (oldCustomerId) {
        await db.updateCustomerBalance(oldCustomerId, -oldTotalAmount);
      }
      await db.deleteCustomerLedgerByInvoice(id);
    }
  } else {
    // Was CASH
    if (newPaymentType === 'ON_ACCOUNT' && newCustomerId) {
      await db.updateCustomerBalance(newCustomerId, newTotalAmount);
      const cust = await db.findCustomerById(newCustomerId);
      await db.recordCustomerLedger({
        customerId: newCustomerId,
        invoiceId: id,
        entryType: 'INVOICE_DEBIT',
        amount: newTotalAmount,
        runningBalance: Number(cust?.currentBalance || 0),
        date: invoiceDate,
        description: `Invoice #${existingInvoice.invoiceNumber}`,
      });
    }
  }

  // Outbox for offline sync
  await db.enqueueOutbox('Invoice', id, 'UPDATE', {
    invoiceId: id,
    invoiceNumber: existingInvoice.invoiceNumber,
    totalAmount: newTotalAmount,
    date: invoiceDate,
  });

  // Compile detailed audit changes
  const changes: string[] = [];
  if (Math.abs(newTotalAmount - oldTotalAmount) > 0.001) {
    changes.push(`Amount: ₹${oldTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} → ₹${newTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`);
  }
  if (oldPaymentType !== newPaymentType) {
    changes.push(`Payment: ${oldPaymentType} → ${newPaymentType}`);
  }
  if (oldCustomerId !== newCustomerId) {
    const oldCust = oldCustomerId ? await db.findCustomerById(oldCustomerId) : null;
    const newCust = newCustomerId ? await db.findCustomerById(newCustomerId) : null;
    changes.push(`Customer: ${oldCust?.name || 'Walk-in'} → ${newCust?.name || 'Walk-in'}`);
  }
  changes.push(`${processedItems.length} item(s)`);

  const customerName = newCustomerId ? (await db.findCustomerById(newCustomerId))?.name : 'Walk-in Cash Customer';
  const descText = `Edited Invoice #${existingInvoice.invoiceNumber} for ${customerName || 'Customer'}: ${changes.join(', ')}`;

  // Audit Report Logging
  await db.logActivity({
    userId: user.id,
    username: user.username,
    userFullName: user.fullName,
    userRole: user.role,
    actionType: 'EDIT_INVOICE',
    entityType: 'INVOICE',
    entityId: id,
    entityName: `Invoice #${existingInvoice.invoiceNumber}`,
    description: descText,
    amount: newTotalAmount,
    details: {
      invoiceNumber: existingInvoice.invoiceNumber,
      oldTotalAmount,
      newTotalAmount,
      oldPaymentType,
      newPaymentType,
      oldCustomerId,
      newCustomerId,
      itemCount: processedItems.length,
      changes,
    },
  });

  return updatedInvoice;
}
