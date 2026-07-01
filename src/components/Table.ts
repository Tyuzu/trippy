import { createElement } from '../dom';

export interface Column<T> {
  header: string;
  cell: (row: T) => Node | string | number | null | undefined;
  className?: string;
}

export function Table<T>(columns: Column<T>[], rows: T[], emptyLabel = 'No records found'): HTMLTableElement {
  const table = createElement('table', { className: 'table' });
  const thead = createElement('thead');
  const headRow = createElement('tr');
  for (const column of columns) {
    headRow.append(createElement('th', { className: column.className ?? '' }, column.header));
  }
  thead.append(headRow);

  const tbody = createElement('tbody');
  if (rows.length === 0) {
    tbody.append(
      createElement('tr', {},
        createElement('td', { colSpan: String(columns.length), className: 'table-empty' }, emptyLabel)
      )
    );
  } else {
    for (const row of rows) {
      const tr = createElement('tr');
      for (const column of columns) {
        const td = createElement('td', { className: column.className ?? '' });
        const value = column.cell(row);
        if (value instanceof Node) {
          td.append(value);
        } else if (value !== null && value !== undefined) {
          td.textContent = String(value);
        }
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  table.append(thead, tbody);
  return table;
}
