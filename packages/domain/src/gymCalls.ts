import type {Expense, ExpenseInput, Income} from './accounts';
import type {Backup} from './backup';
import type {ISODate} from './dates';
import type {FeeRate, Gender, NewFeeInput} from './fees';
import type {Member, Membership, Payment, PaymentMode} from './members';
import type {GymPackage, NewPackageInput, PackageUpdate} from './packages';

/**
 * What the app can ask the Gym server to do with the gym's data, and what comes back.
 * The app calls these with `callGym` (src/api/gymApi.ts); the server implements them in
 * apps/server/src/gym/rpc.ts, which fails its type check if it stops matching this list.
 */
export type NewMemberInput = {
  name: string;
  mobile: string;
  address: string | null;
  gender: Gender;
  packageId: number;
  startDate: ISODate;
  paidNow: number;
  mode: PaymentMode;
  today: ISODate;
};
export type MemberUpdate = {id: number; name: string; mobile: string; address: string | null; gender: Gender};
export type MemberWithMemberships = {member: Member; memberships: Membership[]};
export type MemberDetail = {member: Member; memberships: Membership[]; payments: Payment[]};

export type RenewInput = {
  memberId: number;
  packageId: number;
  /** Rupees received now; 0 leaves the whole amount as due. */
  received: number;
  mode: PaymentMode;
  today: ISODate;
};
export type RenewResult = {
  membershipId: number;
  startDate: ISODate;
  endDate: ISODate;
  feeAmount: number;
  /** Everything still owed by the member after this payment. */
  dueAfter: number;
};
export type CollectInput = {memberId: number; amount: number; mode: PaymentMode; today: ISODate};
export type FreezeInput = {memberId: number; days: number; today: ISODate};
export type ResumeInput = {memberId: number; today: ISODate};

export type GymCalls = {
  listMembersWithMemberships: () => MemberWithMemberships[];
  getMemberDetail: (memberId: number) => MemberDetail | null;
  /** The new member's id. */
  createMember: (input: NewMemberInput) => number;
  updateMember: (input: MemberUpdate) => void;
  renewMembership: (input: RenewInput) => RenewResult;
  /** What the member still owes afterwards. */
  collectPayment: (input: CollectInput) => number;
  /** The new end date. */
  freezeMembership: (input: FreezeInput) => ISODate;
  resumeMembership: (input: ResumeInput) => ISODate;

  listFeeRates: () => FeeRate[];
  insertFeeRate: (input: NewFeeInput) => number;
  listPackages: () => GymPackage[];
  createPackage: (input: NewPackageInput, effectiveFrom: ISODate) => number;
  updatePackage: (input: PackageUpdate) => void;
  deletePackage: (id: number) => void;

  listIncome: (month: ISODate) => Income[];
  listExpenses: (month: ISODate) => Expense[];
  insertExpense: (input: ExpenseInput) => number;
  updateExpense: (id: number, input: ExpenseInput) => void;
  deleteExpense: (id: number) => void;
  /** [month "YYYY-MM", total] pairs (a Map does not survive JSON). */
  collectionByMonth: (from: ISODate) => Array<[string, number]>;

  exportBackup: (createdOn: ISODate) => Backup;
  /** The server checks the file again before replacing anything. */
  importBackup: (backup: Backup) => void;
  schemaVersion: () => number;
};

export type GymCall = keyof GymCalls;
export type CallArgs<F extends GymCall> = Parameters<GymCalls[F]>;
export type CallResult<F extends GymCall> = ReturnType<GymCalls[F]>;
