import type { BaselineContent, CustomerContent, CustomerSummary } from '../core';

/**
 * Where content comes from. The browser bundle, the Node script and a future database
 * all implement this; components never know which one is in use.
 */
export interface ContentRepository {
  getBaseline(): Promise<BaselineContent>;
  listCustomers(): Promise<CustomerSummary[]>;
  getCustomer(id: string): Promise<CustomerContent>;
}
