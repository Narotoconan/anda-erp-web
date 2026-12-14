import { expect, it } from 'vitest';

import { alignNumericColumns } from './numeric-column';

it('数量和金额列默认右对齐，保留分组、显式对齐及其他字段', () => {
  const columns = [
    { field: 'sku_code' },
    { field: 'created_at' },
    { field: 'quantity', align: 'left' },
    { children: [{ field: 'unit_price' }, { field: 'quantity' }] },
    { field: 'line_amount' },
    { field: 'priced_subtotal' },
  ];
  expect(alignNumericColumns(columns)).toEqual([
    ...columns.slice(0, 3),
    {
      children: [
        { field: 'unit_price', align: 'right' },
        { field: 'quantity', align: 'right' },
      ],
    },
    { field: 'line_amount', align: 'right' },
    { field: 'priced_subtotal', align: 'right' },
  ]);
  expect(columns[4]).toEqual({ field: 'line_amount' });
});
