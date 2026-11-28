import { listCustomerSummaries, parseBaseline, parseCustomer, type FileMap } from '../core';
import type { ContentRepository } from './types';

/** Build a repository from a map of content-relative paths to file text. */
export function createRepositoryFromFiles(files: FileMap): ContentRepository {
  return {
    getBaseline: async () => parseBaseline(files),
    listCustomers: async () => listCustomerSummaries(files),
    getCustomer: async (id) => parseCustomer(id, files),
  };
}
