import { ElMessage } from 'element-plus';
import { read } from '@/local/queries';
import { change, ApiError } from '@/local/changes';
import { serialize } from '@/local/session';
export { ApiError };
type Options = { quiet?: boolean; params?: object; headers?: object };
export async function get<T>(url: string, params?: object, config?: Options): Promise<T> {
  try {
    return read(url, params);
  } catch (e) {
    if (!config?.quiet) ElMessage.error((e as Error).message);
    throw e;
  }
}
function write<T>(method: string, url: string, body?: unknown, config?: Options): Promise<T> {
  const [path, query] = url.split('?');
  return serialize(() =>
    change(
      method,
      path,
      body,
      { ...Object.fromEntries(new URLSearchParams(query)), ...config?.params },
      config,
    ),
  ).catch((err: Error) => {
    if (!config?.quiet) ElMessage.error(err.message);
    throw err;
  });
}
export function post<T>(url: string, data?: unknown, config?: Options) {
  return write<T>('post', url, data, config);
}
export function put<T>(url: string, data?: unknown, config?: Options) {
  return write<T>('put', url, data, config);
}
export function del<T>(url: string, config?: Options) {
  return write<T>('delete', url, undefined, config);
}
export function postForId(url: string, data: unknown, config?: Options) {
  return post<string>(url, data, config).then((id) => ({ id }));
}
