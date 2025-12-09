import { apiFetch, buildApiUrl } from './api';

export type MonthlyPayrollRow = {
  id: number;
  employee_id: number;
  year: number;
  month: number;
  total_hours: number;
  overtime_hours: number;
  base_salary: number;
  overtime_salary: number;
  total_salary: number;
  created_at?: string;
  updated_at?: string;
  status: 'draft' | 'approved' | 'paid';
};

export type MonthlyPayrollUpsert = {
  employeeId: number;
  year: number;
  month: number;
  totalHours: number;
  overtimeHours: number;
  baseSalary: number;
  overtimePay: number;
  totalPay: number;
  status?: 'draft' | 'approved' | 'paid';
};

export const payrollService = {
  async upsertMonthlySummary(payload: MonthlyPayrollUpsert) {
    const body = {
      employee_id: payload.employeeId,
      year: payload.year,
      month: payload.month,
      total_hours: payload.totalHours,
      overtime_hours: payload.overtimeHours,
      base_salary: payload.baseSalary,
      overtime_salary: payload.overtimePay,
      total_salary: payload.totalPay,
      status: payload.status ?? (payload.totalHours >= 40 ? 'approved' : 'draft'),
    };
    await apiFetch(
      buildApiUrl(`/salaries?year=${payload.year}&month=${payload.month}&employee_id=${payload.employeeId}`),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    ).catch((err) => {
      console.warn('Không thể cập nhật monthly_salaries trên backend.', err);
    });
  },
  async fetchMonthlyPayrolls(employeeId: string, year: number) {
    try {
      const data = await apiFetch<MonthlyPayrollRow[]>(
        buildApiUrl(`/salaries?employee_id=${employeeId}&year=${year}`)
      );
      return data ?? [];
    } catch (error) {
      console.warn('Không lấy được monthly_salaries.', error);
      return [];
    }
  },
  async removeFuturePayrolls(cutoffYear: number, cutoffMonth?: number) {
    console.warn('removeFuturePayrolls chưa được hỗ trợ trên backend.');
  },
  async fetchYearOverview(year: number, month?: number) {
    const params = new URLSearchParams({ year: String(year) });
    if (typeof month === 'number') params.append('month', String(month));
    try {
      const data = await apiFetch<MonthlyPayrollRow[]>(buildApiUrl(`/salaries?${params.toString()}`));
      return data ?? [];
    } catch (error) {
      console.warn('Không lấy được báo cáo lương từ backend.', error);
      return [];
    }
  },
};
