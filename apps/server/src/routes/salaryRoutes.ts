import { Router } from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/auth';
import {
  createSalaryCompany,
  listSalaryCompanies,
  deleteSalaryCompany,
  createCompanyEmployee,
  listCompanyEmployees,
  updateCompanyEmployee,
  deleteCompanyEmployee,
  generateMonthlySalaryCredits,
  settleCompanyMonthlyDues,
  createSalaryCredit,
  updateSalaryCreditStatus,
  listSalaryCredits,
} from '../services/salaryCreditService';

const router = Router();

// Strictly Admin Only
router.use(authenticateToken);
router.use(requireAdmin);

// ==========================================
// COMPANIES (Contract Companies / Manpower)
// ==========================================
router.get('/companies', async (_req, res) => {
  try {
    const list = await listSalaryCompanies();
    res.json(list);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/companies', async (req, res) => {
  try {
    const { name, contactPerson, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Company name is required' });
    }
    const company = await createSalaryCompany({
      name: name.trim(),
      contactPerson,
      notes,
    });
    res.status(201).json(company);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/companies/:id', async (req, res) => {
  try {
    const result = await deleteSalaryCompany(req.params.id);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// EMPLOYEES UNDER COMPANY
// ==========================================
router.get('/employees', async (req, res) => {
  try {
    const { companyId } = req.query;
    const list = await listCompanyEmployees(companyId as string);
    res.json(list);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/employees', async (req, res) => {
  try {
    const { companyId, name, designation, monthlySalary } = req.body;
    if (!companyId || !name || monthlySalary === undefined) {
      return res.status(400).json({ error: 'Company ID, employee name, and monthly salary are required' });
    }
    const employee = await createCompanyEmployee({
      companyId,
      name: name.trim(),
      designation,
      monthlySalary: Number(monthlySalary),
    });
    res.status(201).json(employee);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/employees/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, designation, monthlySalary, isActive } = req.body;
    const updated = await updateCompanyEmployee(id, {
      name,
      designation,
      monthlySalary: monthlySalary !== undefined ? Number(monthlySalary) : undefined,
      isActive,
    });
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/employees/:id', async (req, res) => {
  try {
    const result = await deleteCompanyEmployee(req.params.id);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// DUES GENERATION & BULK SETTLEMENT
// ==========================================
router.post('/generate-dues', async (req, res) => {
  try {
    const { month, year, companyId } = req.body;
    if (!month || !year) {
      return res.status(400).json({ error: 'Month and year are required' });
    }
    const result = await generateMonthlySalaryCredits({
      month: parseInt(month, 10),
      year: parseInt(year, 10),
      companyId,
    });
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/settle-dues', async (req, res) => {
  try {
    const { companyId, companyName, month, year, creditedDate, remarks } = req.body;
    if (!month || !year) {
      return res.status(400).json({ error: 'Month and year are required' });
    }
    const result = await settleCompanyMonthlyDues({
      companyId,
      companyName,
      month: parseInt(month, 10),
      year: parseInt(year, 10),
      creditedDate,
      remarks,
    });
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// SALARY CREDITS MONTHLY LEDGER
// ==========================================
// List salary credits with filters
router.get('/', async (req, res) => {
  try {
    const { companyId, companyName, month, year, isCredited, onlyOverdue, startDate, endDate } = req.query;

    const list = await listSalaryCredits({
      companyId: companyId as string,
      companyName: companyName as string,
      month: month ? parseInt(month as string, 10) : undefined,
      year: year ? parseInt(year as string, 10) : undefined,
      isCredited: isCredited === 'true' ? true : isCredited === 'false' ? false : undefined,
      onlyOverdue: onlyOverdue === 'true',
      startDate: startDate as string,
      endDate: endDate as string,
    });

    res.json(list);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create new individual salary credit tracking entry
router.post('/', async (req, res) => {
  try {
    const { employeeName, companyName, companyId, companyEmployeeId, month, year, salaryAmount, isCredited, creditedDate, remarks } = req.body;

    if (!employeeName || !companyName || !month || !year || !salaryAmount) {
      return res.status(400).json({ error: 'Employee name, company name, month, year, and salary amount are required' });
    }

    const record = await createSalaryCredit({
      employeeName,
      companyName,
      companyId,
      companyEmployeeId,
      month: parseInt(month, 10),
      year: parseInt(year, 10),
      salaryAmount: Number(salaryAmount),
      isCredited: Boolean(isCredited),
      creditedDate,
      remarks,
    });

    res.status(201).json(record);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle or update whether salary credited from company
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { isCredited, creditedDate, remarks } = req.body;

    const updated = await updateSalaryCreditStatus(id, Boolean(isCredited), creditedDate, remarks);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
