import { apiFetch, buildApiUrl } from './api';

const STORAGE_KEY = 'positionsData';

type ApiPositionRow = {
  id: number;
  code: string;
  name: string;
  description?: string | null;
};

export type PositionViewModel = {
  id: string;
  maChucVu: string;
  tenChucVu: string;
  moTa?: string;
  visible: boolean;
};

const getLocal = (): PositionViewModel[] => {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as PositionViewModel[];
  } catch (error) {
    console.warn('Không đọc được positionsData:', error);
    return [];
  }
};

const saveLocal = (rows: PositionViewModel[]) => {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

const ensureSeed = (seed: PositionViewModel[] = []) => {
  const existing = getLocal();
  if (existing.length) return existing;
  saveLocal(seed);
  return seed;
};

const toViewModel = (pos: ApiPositionRow): PositionViewModel => ({
  id: String(pos.id),
  maChucVu: pos.code,
  tenChucVu: pos.name,
  moTa: pos.description ?? '',
  visible: true,
});

const mergeVisibility = (
  remote: PositionViewModel[],
  cached: PositionViewModel[]
) => {
  const visibilityById = cached.reduce<Record<string, boolean>>((acc, row) => {
    acc[row.id] = row.visible;
    acc[row.maChucVu] = row.visible;
    return acc;
  }, {});
  return remote.map((row) => ({
    ...row,
    visible: visibilityById[row.id] ?? visibilityById[row.maChucVu] ?? true,
  }));
};

export const positionsService = {
  loadLocal(seed?: PositionViewModel[]) {
    return ensureSeed(seed);
  },
  saveLocal,
  async list(seed?: PositionViewModel[]): Promise<PositionViewModel[]> {
    const cached = ensureSeed(seed);
    try {
      const data = await apiFetch<ApiPositionRow[]>(buildApiUrl('/positions'));
      const mapped = mergeVisibility((data ?? []).map(toViewModel), cached);
      saveLocal(mapped);
      return mapped;
    } catch (error) {
      console.warn('Không thể tải danh sách chức vụ từ backend, dùng dữ liệu cache.', error);
      return cached;
    }
  },
  async create(payload: { maChucVu: string; tenChucVu: string; moTa?: string }): Promise<PositionViewModel> {
    const data = await apiFetch<ApiPositionRow>(buildApiUrl('/positions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: payload.maChucVu,
        name: payload.tenChucVu,
        description: payload.moTa ?? null,
      }),
    });
    return toViewModel(data);
  },
  async update(
    positionId: string,
    payload: Partial<{ maChucVu: string; tenChucVu: string; moTa?: string }>
  ): Promise<PositionViewModel> {
    const body: Record<string, unknown> = {};
    if (payload.maChucVu !== undefined) body.code = payload.maChucVu;
    if (payload.tenChucVu !== undefined) body.name = payload.tenChucVu;
    if (payload.moTa !== undefined) body.description = payload.moTa;
    const data = await apiFetch<ApiPositionRow>(buildApiUrl(`/positions/${positionId}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return toViewModel(data);
  },
  async remove(positionId: string): Promise<void> {
    await apiFetch(buildApiUrl(`/positions/${positionId}`), { method: 'DELETE' });
  },
};
