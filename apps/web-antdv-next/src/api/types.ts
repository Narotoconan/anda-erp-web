export type EntityStatus = 'disabled' | 'enabled';

export type CrudAction =
  | 'create'
  | 'delete'
  | 'disable'
  | 'edit'
  | 'enable'
  | 'view';

export interface PageParams {
  page: number;
  page_size: number;
}

export interface PageResult<T> {
  has_next: boolean;
  has_prev: boolean;
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}
