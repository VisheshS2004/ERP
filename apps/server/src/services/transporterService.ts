import { db } from '../db/repository';

export async function createTransporter(name: string) {
  return await db.createTransporter(name);
}

export async function listTransporters() {
  return await db.listTransporters();
}

export async function recordTransporterPayment(dto: {
  transporterId: string;
  amount: number;
  notes?: string;
  date?: string;
}) {
  if (dto.amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const paymentDate = dto.date ? new Date(dto.date) : new Date();
  const transporter = await db.findTransporterById(dto.transporterId);

  if (!transporter) {
    throw new Error('Transporter not found');
  }

  // Payment reduces payable (currentBalance decreases)
  const newBalance = Number(transporter.currentBalance) - dto.amount;
  await db.updateTransporterBalance(dto.transporterId, -dto.amount);

  const entry = await db.recordTransporterLedger({
    transporterId: dto.transporterId,
    entryType: 'PAYMENT_MADE',
    amount: dto.amount,
    runningBalance: newBalance,
    date: paymentDate,
    notes: dto.notes?.trim() || `Payment made of Rs. ${dto.amount.toLocaleString()}`,
  });

  await db.enqueueOutbox('TransporterLedger', entry.id, 'INSERT', {
    transporterId: dto.transporterId,
    amount: dto.amount,
    date: paymentDate,
  });

  return entry;
}

export async function getTransporterLedger(params: {
  transporterId: string;
  startDate?: string;
  endDate?: string;
}) {
  return await db.getTransporterLedger(params.transporterId, params.startDate, params.endDate);
}
