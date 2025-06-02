export interface ColumnDef<T> {
  name: string;
  type: any;
  sqlType?: string;
  options?: { nullable?: boolean };
  rallyField?: keyof T;
  getValue: (obj: T, now: Date) => any;
}
