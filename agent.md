# Chart of Accounts — `chartofaccount.xls`

Reference notes for the accounting chart supplied in `chartofaccount.xls` (root of the repo) and the
database table/API that hold it. The table and its create/list endpoints are implemented in
`backend/src/accounts/`; seeding the 95 rows is still pending. The `.xls` itself is source data and
is not read by the application.

## 1. Source file

- Format: real Excel 97–2003 binary workbook (BIFF8 / OLE compound file), **not** HTML or CSV.
  Parse with a binary XLS reader (SheetJS `xlsx`, POI, `xlrd`), not a text splitter.
- One worksheet: **`ChartofAccount.rpt`**, used range `A2:L99` (98 rows; data rows 4–98).
- Column A row 2 holds the title `Chart of Accounts`; the chart starts at row 4.
- Only columns A–E are populated. F–L are empty leftover columns.
- Code page 1256, written by Windows Excel; English account names only.
- Total **95 accounts**.

### Column layout is the level indicator

The same table is visually indented by shifting the code and name one column to the right per level:

| Level | Code in | Name in | Example row |
|-------|---------|---------|-------------|
| 1 — class   | A | B | `1` / `Assets` |
| 2 — group   | A | C | `11` / `Current Assets` |
| 3 — subgroup| B | C | `1101` / `Cash Accounts` |
| 4 — ledger  | D | E | `1101001` / `Cash In Hand` |

A row is a level 2 if A and C are non-empty (B is blank); a level 3 if B and C are non-empty
(A and D blank). That is how the workbook encodes parent/child without a parent column.
One row breaks the pattern positionally (`22 / Long Tern Liabilities` puts both in A/C, same as a
level-2 row), so trust the code length, not the column alone.

## 2. Code scheme

Codes are hierarchical concatenations, right-padded from the left. Lengths are fixed per level:

| Level | Meaning | Code length | Range in file | Count |
|-------|---------|-------------|---------------|-------|
| 1 | Class: Assets, Liabilities, Owner Equity, Income, Expenses | 1 digit | `1`–`5` | 5 |
| 2 | Group: Current/Fixed Assets, Current/Long Term Liabilities, Capital, Direct/Indirect Income, Direct/Indirect Expenses | 2 digits | `11`,`12`,`21`,`22`,`31`,`41`,`42`,`51`,`52` | 9 |
| 3 | Subgroup / control account | 4 digits | `1101`–`5202` | 20 |
| 4 | Postable ledger account | 7 digits | `1101001`–`5202001` | 61 |

Rules verified against the file:

- Every code is unique (95/95).
- **Parent code = code with the last level's segment removed**: level 2 `11` → parent `1`;
  level 3 `1101` → parent `11`; level 4 `1101001` → parent `1101`.
  Equivalently `parent = code.slice(0, PARENT_LENGTH[level])` with lengths `{2:1, 3:2, 4:4}`.
- All 90 non-root accounts resolve to an existing parent — **0 orphans**.
- Every level-3 account has at least one level-4 child, so only level-4 rows are postable
  (61 leaves, 34 non-postable parents).
- Digits are not zero-padded in this dataset, but **store the code as a string**: future charts may
  use leading zeros, and codes are identifiers, never arithmetic values.

## 3. Account classes (level 1)

| Code | Class |
|------|-------|
| `1` | Assets |
| `2` | Liabilities |
| `3` | Owner Equity |
| `4` | Income |
| `5` | Expenses |

Levels 2–4 belong to the class of their level-1 root: first digit of the code. The class is not
stored; it is implied by the code and by the root account.


## 4. Complete chart extracted from the workbook

Indentation below mirrors `parent → child`. Codes are exact; names are trimmed (the source has stray
double/trailing spaces).

```
1    Assets
  11   Current Assets
    1101   Cash Accounts
      1101001  Cash In Hand
      1101002  Flat Rent Cas In Hand
    1102   Bank Accounts
      1102001  NCB
      1102002  Bank No. 2
    1103   Accounts Receivable
      1103001  Receivable control A/C
    1104   Stock
      1104001  Stock control A/C
      1104002  Stock Reconciliation
    1199   VAT Receivable
      1199001  VAT Receivable
  12   Fixed Assets
    1201   Furniture & Fixure
      1201001  Furniture & Fixture
      1201002  Accumulated Dep Furniture & Fix
    1202   Vehicle
      1202001  Vehicle No. 1
      1202002  Accumulated Dep Vehicle no.1
      1202003  Vehicle No. 2
      1202004  Accumulated Dep Vehicle No.2
    1203   Computer
      1203001  Computer no.1
      1203002  Accumulated Dep Computer No.1
      1203003  Computer No. 2
      1203004  Accumulated Dep Computer No.2
    1204   Equipments
      1204001  Equipment No. 1
      1204002  Accumulated Dep Equipment No.1

2    Liabilities
  21   Current Liabilities
    2101   Accounts Payable
      2101001  Payable control A/C
    2102   Supplier- CNF
      2102001  CNF-01
      2102002  CNF-02
    2199   VAT Payable
      2199001  VAT Payable
  22   Long Tern Liabilities          (sic: "Term")
    2201   Employee Salary
      2201001  Maskat

3    Owner Equity
  31   Capital
    3101   Capital
      3101001  Capital

4    Income
  41   Direct Income
    4101   Sales
      4101001  Cash Sales
      4101002  Credit Sales
      4101003  Cash Sales Return
      4101004  Credit Sales Return
  42   Indirect Income
    4201   Rent Income
      4201001  Madina Fashion (Babul) F-03
      4201002  Al Rayan Fashion (Karim) F-5/9
      4201003  KU Fashion Shop(Kamrul) S-3/4
      4201004  Ali Sudani Shop-5
      4201005  F.R.Fashion Shop-1/2

5    Expenses
  51   Direct Expenses
    5101   Cost of Sales
      5101001  Cost of Sales
    5102   Damage
      5102001  Damage
  52   Indirect Expenses
    5201   General Administration Expenses
      5201001  Salaries and Wages
      5201002  Housing
      5201003  Office Rent
      5201004  Telephone Bills
      5201005  Electricity Bills
      5201006  Entertainment
      5201007  Travelling
      5201008  Oil  Expenses
      5201009  Bonus
      5201010  Transportation Expenses
      5201011  Food  Expenses
      5201012  Commission
      5201013  Kopil Expenses
      5201014  Postal Services
      5201015  Car Maintenance
      5201016  Iqama Renewal
      5201017  Exit -Re Enrty Fees
      5201018  Stationeries
      5201019  Customer Discount
      5201020  New Shop Expenses
      5201021  Sultana Est.
      5201022  Goods Purchase From Riyadh
      5201023  Goods Purchase From BD
    5202   Depreciation
      5202001  Depreciation Expenses
```

### Data quirks to handle when seeding

- **Names are not globally unique** (5 duplicates, all across different parents): `VAT Receivable`
  1199/1199001, `VAT Payable` 2199/2199001, `Capital` 3/3101/3101001, `Cost of Sales`
  5101/5101001, `Damage` 5102/5102001. Uniqueness must be on `code` (or `parent_id + name`),
  never `name` alone.
- Typos preserved in the source: `Fixure` (1201), `Long Tern Liabilities` (22), `Exit -Re Enrty Fees`
  (5201017), stray spaces (`Oil  Expenses`, `Food  Expenses`, `Stock Reconciliation `,
  `Stationeries `, `Entertainment `, `Commission `, `Car Maintenance `, `Iqama Renewal `,
  `Customer Discount`, `Travelling`). Trim names on import; optionally correct spelling at import
  while keeping codes unchanged.
- Business names appear as ledger accounts (rent shops `4201001`–`4201005`, `Sultana Est.`,
  `Maskat`, `CNF-01/02`, `NCB`, `Bank No. 2`). They are legitimate children, not parsing errors.
- Two level-3 groups have a single child (`Accounts Receivable`, `Accounts Payable`, `VAT Payable`,
  `VAT Receivable`, `Employee Salary`, `Capital`, `Cost of Sales`, `Damage`, `Depreciation`).
  That is expected structure, not a missing row.

## 5. Database table (implemented)

Self-referencing tree in the `accounts` table. It is created by TypeORM `synchronize` from
`backend/src/accounts/account.entity.ts`; the SQL below is the same schema. MySQL 8 / InnoDB,
matching the rest of the schema (`snake_case` columns).

```sql
CREATE TABLE accounts (
  id         INT             NOT NULL AUTO_INCREMENT,

  -- Hierarchical identifier: 1 / 2 / 4 / 7 digits depending on level.
  -- VARCHAR, never numeric: identifiers, possible leading zeros, no arithmetic.
  code       VARCHAR(16)     NOT NULL,

  name       VARCHAR(150)    NOT NULL,

  -- Self reference; NULL only for the five level-1 classes.
  parent_id  INT             NULL,

  -- Denormalised depth for queries/UI: 1 = class ... 4 = ledger.
  level      TINYINT UNSIGNED NOT NULL,

  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                              ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_accounts_code (code),
  KEY idx_accounts_parent (parent_id),
  KEY idx_accounts_level (level),
  CONSTRAINT fk_accounts_parent
    FOREIGN KEY (parent_id) REFERENCES accounts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
```

Notes:

- `code` is the natural key the business quotes; `id` is the FK target. Keeping both avoids
  cascading code renames through journal lines.
- `ON DELETE RESTRICT` protects accounts that have children (and later journal entries); an account
  with children or references cannot be deleted.
- `level` is derived server-side on create: no `parent_id` -> 1, otherwise `parent.level + 1`.
  Storing it keeps list queries single-table and avoids walking the tree per row.
- Optional DB checks (MySQL 8.0.16+):
  `CHECK (level BETWEEN 1 AND 4)`,
  `CHECK ((level = 1 AND parent_id IS NULL) OR (level > 1 AND parent_id IS NOT NULL))`.
- Application-level invariants validated on create: a child's `code` starts with the parent's `code`
  and is longer, and depth cannot exceed level 4.

### TypeORM entity (`backend/src/accounts/account.entity.ts`)

```ts
@Entity('accounts')
export class Account {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 16 })
  code: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Index()
  @Column({ type: 'int', nullable: true })
  parent_id: number | null;

  @ManyToOne(() => Account, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parent_id' })
  parent?: Account;

  @Column({ type: 'tinyint', unsigned: true })
  level: number;

  @CreateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)' })
  created_at: Date;

  @UpdateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)' })
  updated_at: Date;
}
```

### API

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/accounts` | — | `[{ id, code, account, level }]`, ordered by `code` |
| `POST` | `/api/accounts` | `{ code, name, parent_id? }` | `{ id, code, account, level }` (201) |

`account` is the stored `name`. `level` is never sent by the client. A duplicate `code` returns
409, an unknown `parent_id` 404, and a code that does not extend its parent, or a 5th level, 400.
Ordering by `code` as a string already gives class -> group -> subgroup -> ledger order.

### Seed expectations

95 rows, inserted parents before children (`1, 11, 1101, 1101001, …`). Expected counts:
5 level-1, 9 level-2, 20 level-3, 61 level-4. Codes and `parent_id` relationships as listed in
section 4.

## 6. Relation to the POS (later use, not part of this task)

The current POS stores cash/card totals on the invoice; there is no journal yet. When posting to this
chart is added, the natural ledger accounts are: `1101001` Cash In Hand, `1102001` NCB (card),
`4101001`/`4101002` Cash/Credit Sales, `4101003`/`4101004` returns, `2199001` VAT Payable,
`1199001` VAT Receivable, `5101001` Cost of Sales, `1104001` Stock control A/C, and `5201019`
Customer Discount. That mapping is a later decision, not implied by the spreadsheet.
