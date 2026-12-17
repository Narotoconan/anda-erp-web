import { expect, it, vi } from 'vitest';

import {
  bindSupplierSkusApi,
  createSupplierApi,
  deleteSupplierApi,
  getPurchaseOrderApi,
  getSupplierApi,
  getSupplierOptionsApi,
  getSupplierOrdersApi,
  getSupplierReviewsApi,
  getSuppliersApi,
  getSupplyOptionsApi,
  setSupplierStatusApi,
  updateSupplierApi,
} from './suppliers';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  request: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('./request', () => ({
  requestClient: client,
  nameConflictFormOptions: {},
}));

it('组合筛选与详情请求支持取消', async () => {
  const params = {
    keyword: '同名',
    source: 'other',
    status: 'enabled',
    page: 2,
    page_size: 20,
  } as const;
  const signal = new AbortController().signal;
  await getSuppliersApi(params, signal);
  expect(client.get).toHaveBeenCalledWith('/suppliers', { params, signal });
  const options = ['a', 'b'].map((id) => ({
    id,
    name: '同名',
  }));
  client.get.mockResolvedValueOnce(options);
  expect(await getSupplierOptionsApi(signal)).toEqual(options);
  expect(client.get).toHaveBeenCalledWith('/suppliers/options', { signal });
  await getSupplierApi('b', signal);
  expect(client.get).toHaveBeenCalledWith('/suppliers/b', { signal });
});
it('写入按 ID 区分档案，清空联系人和停用分别提交', async () => {
  const data = { source: 'other', name: '同名' } as const;
  await createSupplierApi(data);
  await updateSupplierApi('b', { contacts: [] });
  await setSupplierStatusApi('b', 'disabled');
  await deleteSupplierApi('b');
  expect(client.request).toHaveBeenCalledWith('/suppliers', {
    method: 'POST',
    data,
  });
  expect(client.request).toHaveBeenCalledWith('/suppliers/b', {
    method: 'PATCH',
    data: { contacts: [] },
  });
  expect(client.put).toHaveBeenCalledWith('/suppliers/b/status', {
    status: 'disabled',
  });
  expect(client.delete).toHaveBeenCalledWith('/suppliers/b');
});

it('按原供应商与采购单 ID 取数，绑定只传规格编号', async () => {
  const paging = { page: 2, page_size: 5 };
  const signal = new AbortController().signal;
  await getSupplierOrdersApi('supplier', paging, signal);
  expect(client.get).toHaveBeenCalledWith('/purchase-orders', {
    params: { ...paging, supplier_id: 'supplier' },
    signal,
  });
  await getPurchaseOrderApi('order', signal);
  expect(client.get).toHaveBeenCalledWith('/purchase-orders/order', { signal });
  const params = { ...paging, score: 4, only_commented: true };
  await getSupplierReviewsApi('supplier', params, signal);
  expect(client.get).toHaveBeenCalledWith('/suppliers/supplier/reviews', {
    params,
    signal,
  });
  await getSupplyOptionsApi('goods', signal);
  expect(client.get).toHaveBeenCalledWith('/goods/goods/skus', { signal });
  await bindSupplierSkusApi('supplier', ['SKU00001']);
  expect(client.post).toHaveBeenCalledWith('/suppliers/supplier/skus', {
    sku_codes: ['SKU00001'],
  });
});
