import { localApi } from '../storage/api';
import { createPageReader } from './publicPage';
export { publicAddress, pageURL, fetchPage } from './publicPage';
export function pageApi(hosts: string[] | null, ...args: Parameters<typeof createPageReader>) {
  return localApi(createPageReader(...args), hosts);
}
