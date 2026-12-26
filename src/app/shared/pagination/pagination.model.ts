export interface IPage<T> {
  data?: T[]; // The actual page content (list of elements)
  page?: number;
  pageSize?: number;
  sorts?: string[]; // Sorting information
}
