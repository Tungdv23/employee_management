import type { Employee } from '../components/ui/EmployeePage';
import type { NewEmployeeData } from '../components/ui/AddEmployeeModal';
import type { EmployeeEditData } from '../components/ui/EditEmployeeModal';
import { apiFetch, buildApiUrl } from './api';
import { extractJoinOrderFromCode } from '../utils/employeeCode';

const STORAGE_KEY = 'employeesData';

type ApiEmployee = {
  id: number;
  code: string;
  name: string;
  department_id: number;
  position_id: number;
  department_name?: string | null;
  position_name?: string | null;
  base_salary: number;
  status: 'active' | 'inactive';
  join_order?: number | null;
  joined_at: string;
  photo_url?: string | null;
  account: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
};

const getLocal = (): Employee[] => {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Employee[];
  } catch (error) {
    console.warn('Không đọc được employeesData:', error);
    return [];
  }
};

const saveLocal = (rows: Employee[]) => {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

const toViewModel = (employee: ApiEmployee, previous?: Employee): Employee => {
  const joinOrder =
    employee.join_order ??
    extractJoinOrderFromCode(employee.code) ??
    undefined;
  return {
    id: String(employee.id),
    code: employee.code,
    name: employee.name,
    dept: employee.department_name ?? '',
    departmentId: String(employee.department_id),
    position: employee.position_name ?? '',
    positionId: String(employee.position_id),
    baseSalary: Number(employee.base_salary),
    level: previous?.level ?? "STAFF",
    status: employee.status,
    visible: true,
    photo: employee.photo_url ?? undefined,
    joinOrder,
    joinedAt: new Date(employee.joined_at).toISOString(),
    taiKhoan: employee.account,
    matKhau: employee.password_hash,
    account: employee.account,
    password: employee.password_hash,
    createdAt: employee.created_at,
    updatedAt: employee.updated_at,
  };
};

export const employeesService = {
  getLocalSnapshot: getLocal,
  saveLocalSnapshot: saveLocal,
  // Demo: frontend auth vẫn fallback local; backend chưa có endpoint auth.
  async authenticate(account: string, password: string): Promise<Employee | null> {
    const local = getLocal();
    return local.find((emp) => emp.taiKhoan === account && emp.matKhau === password) ?? null;
  },
  async list(): Promise<Employee[]> {
    try {
      const cached = getLocal();
      const data = await apiFetch<ApiEmployee[]>(buildApiUrl('/employees'));
      const mapped = (data ?? []).map((row) => {
        const previous = cached.find((item) => item.id === String(row.id));
        return toViewModel(row, previous);
      });
      saveLocal(mapped);
      return mapped;
    } catch (error) {
      console.warn('Không tải được danh sách nhân viên từ backend, dùng dữ liệu offline.', error);
      return getLocal();
    }
  },
  async create(payload: NewEmployeeData): Promise<Employee | null> {
    if (!payload.departmentId || !payload.positionId) {
      console.warn('Thiếu phòng ban hoặc chức vụ khi tạo nhân viên.');
      return null;
    }
    const body = {
      name: payload.name,
      department_id: Number(payload.departmentId),
      position_id: Number(payload.positionId),
      base_salary: payload.baseSalary,
      status: payload.status,
      account: payload.taiKhoan,
      password: payload.matKhau,
      photo_url: payload.photo ?? null,
    };
    const data = await apiFetch<ApiEmployee>(
      buildApiUrl('/employees'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    const viewModel = {
      ...toViewModel(data),
      level: payload.level,
    };
    const local = getLocal();
    saveLocal([viewModel, ...local.filter((row) => row.id !== viewModel.id)]);
    return viewModel;
  },
  async update(employeeId: string, payload: EmployeeEditData): Promise<Employee | null> {
    const updatePayload: Record<string, unknown> = {};
    if (payload.name !== undefined) updatePayload.name = payload.name;
    if (payload.baseSalary !== undefined) updatePayload.base_salary = payload.baseSalary;
    if (payload.status !== undefined) updatePayload.status = payload.status;
    if (payload.taiKhoan !== undefined) updatePayload.account = payload.taiKhoan;
    if (payload.joinedAt !== undefined) updatePayload.joined_at = payload.joinedAt;
    if (payload.photo !== undefined) updatePayload.photo_url = payload.photo ?? null;
    if (payload.code) updatePayload.code = payload.code;
    if (payload.departmentId) updatePayload.department_id = Number(payload.departmentId);
    if (payload.positionId) updatePayload.position_id = Number(payload.positionId);
    if (payload.matKhau) updatePayload.password = payload.matKhau;

    const data = await apiFetch<ApiEmployee>(
      buildApiUrl(`/employees/${employeeId}`),
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatePayload),
      }
    );
    const viewModel = {
      ...toViewModel(data),
      level: payload.level,
    };
    const local = getLocal().map((row) => (row.id === viewModel.id ? viewModel : row));
    saveLocal(local);
    return viewModel;
  },
  async remove(employeeId: string): Promise<boolean> {
    await apiFetch(buildApiUrl(`/employees/${employeeId}`), { method: 'DELETE' });
    const local = getLocal().filter((row) => row.id !== employeeId);
    saveLocal(local);
    return true;
  },
};
