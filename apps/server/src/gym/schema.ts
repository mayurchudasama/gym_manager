/**
 * The gym data tables. Every gym's rows live in the same tables of the main database, told apart by `gym_id`.
 *
 * - Links between gym rows are composite foreign keys, (gym_id, member_id) → members(gym_id, id) and so on,
 *   so the database itself refuses a row that points at another gym's member, package or fee.
 * - The same statements build the tables on MySQL (migration 3 in src/db.ts) and on node:sqlite in tests.
 * - Never edit a migration here once it has run on the server: add a new one, and add it to src/db.ts too.
 */

/** Layout of the gym data as it appears in a backup file (no gym_id). Raise it when a gym table or column changes. */
export const GYM_DATA_VERSION = 3;

export type Dialect = 'mysql' | 'sqlite';

/** The time format the app uses everywhere (`2026-12-23T10:33:34.506Z`), made by MySQL. */
export const NOW_SQL = "(CONCAT(LEFT(DATE_FORMAT(UTC_TIMESTAMP(3), '%Y-%m-%dT%H:%i:%s.%f'), 23), 'Z'))";
const NOW_SQLITE = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))";

export const GYM_MIGRATIONS: ReadonlyArray<(dialect: Dialect) => string[]> = [
  dialect => {
    const id = dialect === 'mysql' ? 'id INT AUTO_INCREMENT PRIMARY KEY' : 'id INTEGER PRIMARY KEY AUTOINCREMENT';
    const now = dialect === 'mysql' ? NOW_SQL : NOW_SQLITE;
    return [
      `CREATE TABLE packages (
        ${id},
        gym_id INT NOT NULL,
        name VARCHAR(100),
        months INT NOT NULL CHECK (months BETWEEN 1 AND 36),
        is_active TINYINT NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
        created_at VARCHAR(30) NOT NULL DEFAULT ${now},
        FOREIGN KEY (gym_id) REFERENCES gyms(id)
      )`,
      'CREATE UNIQUE INDEX ux_packages_gym ON packages (gym_id, id)',
      `CREATE TABLE fee_rates (
        ${id},
        gym_id INT NOT NULL,
        package_id INT NOT NULL,
        gender CHAR(1) NOT NULL CHECK (gender IN ('M','F')),
        amount INT NOT NULL CHECK (amount > 0),
        effective_from VARCHAR(10) NOT NULL,
        reason VARCHAR(255),
        created_at VARCHAR(30) NOT NULL DEFAULT ${now},
        FOREIGN KEY (gym_id, package_id) REFERENCES packages(gym_id, id)
      )`,
      'CREATE UNIQUE INDEX ux_fee_rates_gym ON fee_rates (gym_id, id)',
      'CREATE INDEX idx_fee_rates_lookup ON fee_rates (gym_id, package_id, gender, effective_from)',
      `CREATE TABLE members (
        ${id},
        gym_id INT NOT NULL,
        name VARCHAR(200) NOT NULL,
        mobile VARCHAR(20) NOT NULL,
        address TEXT,
        gender CHAR(1) NOT NULL CHECK (gender IN ('M','F')),
        dob VARCHAR(10),
        photo_uri TEXT,
        emergency_contact VARCHAR(100),
        health_note TEXT,
        joined_on VARCHAR(10) NOT NULL,
        is_archived TINYINT NOT NULL DEFAULT 0,
        created_at VARCHAR(30) NOT NULL DEFAULT ${now},
        updated_at VARCHAR(30) NOT NULL DEFAULT ${now},
        FOREIGN KEY (gym_id) REFERENCES gyms(id)
      )`,
      'CREATE UNIQUE INDEX ux_members_gym ON members (gym_id, id)',
      // A mobile number is unique within a gym; two gyms may have the same person.
      'CREATE UNIQUE INDEX ux_members_mobile ON members (gym_id, mobile)',
      `CREATE TABLE memberships (
        ${id},
        gym_id INT NOT NULL,
        member_id INT NOT NULL,
        package_id INT NOT NULL,
        package_name VARCHAR(100),
        months INT NOT NULL CHECK (months BETWEEN 1 AND 36),
        fee_amount INT NOT NULL CHECK (fee_amount >= 0),
        fee_rate_id INT,
        start_date VARCHAR(10) NOT NULL,
        end_date VARCHAR(10) NOT NULL,
        freeze_days INT NOT NULL DEFAULT 0,
        status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','frozen','ended')),
        created_at VARCHAR(30) NOT NULL DEFAULT ${now},
        frozen_from VARCHAR(10),
        frozen_until VARCHAR(10),
        FOREIGN KEY (gym_id, member_id) REFERENCES members(gym_id, id),
        FOREIGN KEY (gym_id, package_id) REFERENCES packages(gym_id, id),
        FOREIGN KEY (gym_id, fee_rate_id) REFERENCES fee_rates(gym_id, id)
      )`,
      'CREATE UNIQUE INDEX ux_memberships_gym ON memberships (gym_id, id)',
      'CREATE INDEX idx_memberships_member ON memberships (gym_id, member_id, start_date)',
      `CREATE TABLE payments (
        ${id},
        gym_id INT NOT NULL,
        member_id INT NOT NULL,
        membership_id INT NOT NULL,
        amount INT NOT NULL CHECK (amount > 0),
        mode VARCHAR(10) NOT NULL CHECK (mode IN ('cash','upi')),
        paid_on VARCHAR(10) NOT NULL,
        note TEXT,
        FOREIGN KEY (gym_id, member_id) REFERENCES members(gym_id, id),
        FOREIGN KEY (gym_id, membership_id) REFERENCES memberships(gym_id, id)
      )`,
      'CREATE INDEX idx_payments_membership ON payments (gym_id, membership_id)',
      'CREATE INDEX idx_payments_paid_on ON payments (gym_id, paid_on)',
      `CREATE TABLE expenses (
        ${id},
        gym_id INT NOT NULL,
        category VARCHAR(30) NOT NULL,
        title VARCHAR(200) NOT NULL,
        amount INT NOT NULL CHECK (amount > 0),
        mode VARCHAR(10) NOT NULL CHECK (mode IN ('cash','upi','bank')),
        spent_on VARCHAR(10) NOT NULL,
        note TEXT,
        FOREIGN KEY (gym_id) REFERENCES gyms(id)
      )`,
      'CREATE INDEX idx_expenses_spent_on ON expenses (gym_id, spent_on)',
      `CREATE TABLE settings (
        gym_id INT NOT NULL,
        \`key\` VARCHAR(50) NOT NULL,
        value TEXT,
        PRIMARY KEY (gym_id, \`key\`),
        FOREIGN KEY (gym_id) REFERENCES gyms(id)
      )`,
    ];
  },
];

/** Gym tables, children first: the order to delete a gym's rows in. */
export const GYM_TABLES_CHILDREN_FIRST = ['payments', 'memberships', 'fee_rates', 'packages', 'members', 'expenses', 'settings'] as const;
