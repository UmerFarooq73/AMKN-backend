export interface IService {
  serviceId: number;
  name: string;
  level?: number;
  parentId?: number;
  icon?: string;
}

export interface IQueryService {
  page: number;
  pageSize: number;
}
