// #50: Supabase applies migrations in timestamp order, so a migration added by a pull request
// must sort after every migration already on main.
const MIGRATION_NAME = /^([0-9]+)_.*\.sql$/;

function version(name: string): bigint {
  const timestamp = MIGRATION_NAME.exec(name)?.[1];
  if (timestamp === undefined) {
    throw new Error(
      `supabase/migrations/${name} is not named <timestamp>_<name>.sql, so its order is unknown.`,
    );
  }
  return BigInt(timestamp);
}

// Returns the migrations in `head` and not in `base` whose timestamp is not later than the
// latest one in `base`, in the order given.
export function findOutOfOrder(base: string[], head: string[]): string[] {
  const latest = base.map(version).reduce((max, v) => (v > max ? v : max), -1n);
  const known = new Set(base);
  return head.filter((name) => !known.has(name) && version(name) <= latest);
}
