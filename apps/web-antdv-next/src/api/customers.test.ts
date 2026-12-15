import { expect, it, vi } from 'vitest';

import {
  createCustomerApi,
  deleteCustomerApi,
  getCustomerApi,
  getCustomerOptionsApi,
  getCustomersApi,
  setCustomerStatusApi,
  updateCustomerApi,
} from './customers';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  request: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('./request', () => ({
  requestClient: client,
  nameConflictFormOptions: {},
}));

it('保留同名客户的独立 ID，组合筛选与详情请求支持取消', async () => {
  const params = {
    keyword: '同名',
    customer_type: 'individual',
    status: 'enabled',
    page: 2,
    page_size: 20,
  } as const;
  const signal = new AbortController().signal;
  await getCustomersApi(params, signal);
  expect(client.get).toHaveBeenCalledWith('/customers', { params, signal });
  const options = ['a', 'b'].map((id) => ({
    id,
    name: '同名',
    customer_type: 'individual',
  }));
  client.get.mockResolvedValueOnce(options);
  expect(await getCustomerOptionsApi(signal)).toEqual(options);
  expect(client.get).toHaveBeenCalledWith('/customers/options', { signal });
  await getCustomerApi('b', signal);
  expect(client.get).toHaveBeenCalledWith('/customers/b', { signal });
});
it('写入按 ID 区分同名档案，清空联系人和停用分别提交', async () => {
  const data = { customer_type: 'individual', name: '同名' } as const;
  await createCustomerApi(data);
  await updateCustomerApi('b', { contacts: [] });
  await setCustomerStatusApi('b', 'disabled');
  await deleteCustomerApi('b');
  expect(client.request).toHaveBeenCalledWith('/customers', {
    method: 'POST',
    data,
  });
  expect(client.request).toHaveBeenCalledWith('/customers/b', {
    method: 'PATCH',
    data: { contacts: [] },
  });
  expect(client.put).toHaveBeenCalledWith('/customers/b/status', {
    status: 'disabled',
  });
  expect(client.delete).toHaveBeenCalledWith('/customers/b');
});
