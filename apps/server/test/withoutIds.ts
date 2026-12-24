type Tables = Record<string, Array<Record<string, unknown>>>;

const LINKS: Record<string, Record<string, string>> = {
  fee_rates: {package_id: 'packages'},
  memberships: {member_id: 'members', package_id: 'packages', fee_rate_id: 'fee_rates'},
  payments: {member_id: 'members', membership_id: 'memberships'},
};

/**
 * A backup's rows without ids, each link replaced by the row it points at. A restore gives rows new ids
 * (other gyms share the tables), so two copies of the same data compare equal only this way.
 */
export function withoutIds(tables: Tables): Record<string, string[]> {
  const byId = (table: string, id: unknown) => tables[table]?.find(row => row.id === id);
  const plain = (table: string, row: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(row)
        .filter(([column]) => column !== 'id')
        .map(([column, value]) => {
          const target = LINKS[table]?.[column];
          const linked = target && value !== null ? byId(target, value) : undefined;
          return [column, target && linked ? plain(target, linked) : value];
        }),
    );
  return Object.fromEntries(
    Object.entries(tables).map(([table, rows]) => [table, rows.map(row => JSON.stringify(plain(table, row))).sort()]),
  );
}
