import sql from "mssql";

export interface ColumnDef<T> {
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  rallyField?: keyof T;
  getValue: (obj: T, now: Date) => any;
}
