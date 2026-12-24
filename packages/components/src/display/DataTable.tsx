import type { Key, ReactNode } from "react";
import styles from "./DataTable.module.css";

export interface TableColumn<Row> {
  id: string;
  label: string;
  render: (row: Row) => ReactNode;
}

export interface DataTableProps<Row> {
  caption: string;
  hideCaption?: boolean;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  rowState?: (row: Row) => "standard" | "warning" | "muted";
  renderDetail?: (row: Row) => ReactNode;
  layout?: "summary" | "detailed" | "distribution";
  empty?: ReactNode;
}

type RowProps<Row> = Pick<DataTableProps<Row>, "columns" | "rowState" | "renderDetail"> & {
  row: Row;
};

function TableRow<Row>({ row, columns, rowState, renderDetail }: RowProps<Row>) {
  const detail = renderDetail?.(row);
  return (
    <>
      <tr data-state={rowState?.(row)}>
        {columns.map(({ id, label, render }, index) =>
          index === 0 ? (
            <th scope="row" key={id}>
              {render(row)}
            </th>
          ) : (
            <td key={id}>
              <span aria-hidden="true" className={styles.label}>
                {label}
              </span>
              <div>{render(row)}</div>
            </td>
          ),
        )}
      </tr>
      {detail != null && typeof detail !== "boolean" && (
        <tr className={styles.detail}>
          <td colSpan={columns.length}>{detail}</td>
        </tr>
      )}
    </>
  );
}

export function DataTable<Row>({
  caption,
  hideCaption,
  columns,
  rows,
  rowKey,
  rowState,
  renderDetail,
  layout = "summary",
  empty = "No results",
}: DataTableProps<Row>) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table} data-layout={layout}>
        <caption className={hideCaption ? styles.visuallyHidden : undefined}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow
              key={rowKey(row)}
              row={row}
              columns={columns}
              rowState={rowState}
              renderDetail={renderDetail}
            />
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
