/** 金额和数量列。编码、日期及普通数字字段保持原有对齐。 */
export const numericColumn = {
  align: 'right',
  className: 'erp-numeric',
} as const;

interface GridColumn {
  align?: null | string;
  children?: (GridColumn | undefined)[];
  field?: string;
}

export function alignNumericColumns<T extends GridColumn | undefined>(
  columns: T[],
): T[] {
  return columns.map((column) => {
    if (!column) return column;
    if (column.children) {
      return { ...column, children: alignNumericColumns(column.children) };
    }
    if (
      column.align ||
      !/(?:^|[_.])(amount|price|subtotal|quantity|qty)$/.test(
        column.field ?? '',
      )
    ) {
      return column;
    }
    return { ...column, align: 'right' };
  });
}
