/** MySQL driver error numbers we translate into API responses. */
function driverErrno(error: unknown): number | undefined {
  for (let current = error as { errno?: number; cause?: unknown } | undefined; current; ) {
    if (typeof current.errno === 'number') return current.errno;
    current = current.cause as typeof current;
  }
  return undefined;
}

/** 1062: a UNIQUE column already holds the value being written. */
export const isDuplicateEntry = (error: unknown): boolean => driverErrno(error) === 1062;

/** 1451: a parent row cannot be deleted while children still reference it. */
export const isForeignKeyViolation = (error: unknown): boolean => driverErrno(error) === 1451;

/** 1452: a written foreign key points at a row that does not exist. */
export const isMissingReference = (error: unknown): boolean => driverErrno(error) === 1452;
