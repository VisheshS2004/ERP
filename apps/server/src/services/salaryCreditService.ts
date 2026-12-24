import { db } from '../db/repository';

export interface CreateSalaryCompanyDTO {
  name: string;
  contactPerson?: string;
  notes?: string;
}

export interface CreateCompanyEmployeeDTO {
  companyId: string;
  name: string;
  designation?: string;
  monthlySalary: number;
}

export interface UpdateCompanyEmployeeDTO {
  name?: string;
  designation?: string;
  monthlySalary?: number;
  isActive?: boolean;
}

export interface CreateSalaryCreditDTO {
  employeeName: string;
  companyName: string;
  companyId?: string;
  companyEmployeeId?: string;
  month: number;
  year: number;
  salaryAmount: number;
  isCredited?: boolean;
  creditedDate?: string;
  remarks?: string;
}

export interface GenerateMonthlyDuesDTO {
  month: number;
  year: number;
  companyId?: string;
}

export interface SettleMonthlyDuesDTO {
  companyId?: string;
  companyName?: string;
  month: number;
  year: number;
  creditedDate?: string;
  remarks?: string;
}

// Companies
export async function listSalaryCompanies() {
  return await db.listSalaryCompanies();
}

export async function createSalaryCompany(dto: CreateSalaryCompanyDTO) {
  return await db.createSalaryCompany(dto);
}

export async function deleteSalaryCompany(id: string) {
  return await db.deleteSalaryCompany(id);
}

// Employees
export async function listCompanyEmployees(companyId?: string) {
  return await db.listCompanyEmployees(companyId);
}

export async function createCompanyEmployee(dto: CreateCompanyEmployeeDTO) {
  return await db.createCompanyEmployee(dto);
}

export async function updateCompanyEmployee(id: string, dto: UpdateCompanyEmployeeDTO) {
  return await db.updateCompanyEmployee(id, dto);
}

export async function deleteCompanyEmployee(id: string) {
  return await db.deleteCompanyEmployee(id);
}

// Dues Generation & Bulk Settlement
export async function generateMonthlySalaryCredits(dto: GenerateMonthlyDuesDTO) {
  return await db.generateMonthlySalaryCredits(dto);
}

export async function settleCompanyMonthlyDues(dto: SettleMonthlyDuesDTO) {
  return await db.settleCompanyMonthlyDues(dto);
}

// Salary Credits Ledger
export async function createSalaryCredit(dto: CreateSalaryCreditDTO) {
  return await db.createSalaryCredit({
    employeeName: dto.employeeName,
    companyName: dto.companyName,
    companyId: dto.companyId,
    companyEmployeeId: dto.companyEmployeeId,
    month: dto.month,
    year: dto.year,
    salaryAmount: dto.salaryAmount,
    isCredited: dto.isCredited,
    creditedDate: dto.creditedDate,
    remarks: dto.remarks,
  });
}

export async function updateSalaryCreditStatus(id: string, isCredited: boolean, creditedDate?: string, remarks?: string) {
  return await db.updateSalaryCreditStatus(id, isCredited, creditedDate, remarks);
}

export async function listSalaryCredits(params: {
  companyId?: string;
  companyName?: string;
  month?: number;
  year?: number;
  isCredited?: boolean;
  onlyOverdue?: boolean;
  startDate?: string;
  endDate?: string;
}) {
  return await db.listSalaryCredits(params);
}
