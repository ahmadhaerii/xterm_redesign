/**
 * Reservation Control action registry — DATA-DRIVEN like ssr-types.ts. To add an operation, add one entry here;
 * the action panel builds its form from `fields`. `cmd` is the terminal command the action will send (STUB: wire in ControlService.run).
 */
export type CtlKind = 'text' | 'textarea' | 'select' | 'radio' | 'time' | 'date' | 'check';
export interface CtlOpt { value: string; en: string; fa: string; }
export interface CtlField {
  key: string; en: string; fa: string; kind: CtlKind; req?: boolean;
  hint?: string;                 // example shown under the label (kept Latin, it is a command sample)
  options?: CtlOpt[]; ltr?: boolean; upper?: boolean;
}
export interface CtlAction { id: string; cmd: string; en: string; fa: string; fields: CtlField[]; danger?: boolean; }
export interface CtlGroup { id: string; en: string; fa: string; icon: string; actions: CtlAction[]; }

const o = (value: string, en = value, fa = en): CtlOpt => ({ value, en, fa });
const f = (key: string, en: string, fa: string, kind: CtlKind = 'text', extra: Partial<CtlField> = {}): CtlField => ({ key, en, fa, kind, ...extra });
const a = (id: string, cmd: string, en: string, fa: string, fields: CtlField[] = [], danger = false): CtlAction => ({ id, cmd, en, fa, fields, danger });

const dayOpts = [o('-1', 'Yesterday', 'دیروز'), o('0', 'Today', 'امروز'), o('1', 'Tomorrow', 'فردا')];

export const CTL_GROUPS: CtlGroup[] = [
  { id: 'schedule', en: 'Schedule', fa: 'برنامه پرواز', icon: 'clock', actions: [
    a('open', 'OPEN', 'Open flight', 'باز کردن پرواز'),
    a('close', 'CLOSE', 'Close flight', 'بستن پرواز'),
    a('cancel', 'CNLF', 'Cancel flight', 'کنسل کردن پرواز', [], true),
    a('remove', 'RMVF', 'Remove flight', 'حذف پرواز', [], true),
    a('config', 'CFG', 'Configuration', 'کانفیگ', [f('cfg', 'Configuration', 'کانفیگ', 'text', { req: true, ltr: true })]),
    a('time', 'CHGT', 'Change time', 'تغییر ساعت', [
      f('dep', 'New departure time', 'ساعت حرکت جدید', 'time'), f('arr', 'New arrival time', 'ساعت رسیدن جدید', 'time'),
      f('day', 'New date', 'تاریخ جدید', 'radio', { options: dayOpts })]),
    a('register', 'CHGR', 'Change register', 'تغییر رجیستر', [f('reg', 'Register', 'رجیستر', 'select', { req: true, options: [o('Common', 'Common', 'عمومی'), o('EP-AAA'), o('EP-BBB')] })]),
    a('meal', 'CHGM', 'Change meal', 'تغییر غذا', [f('meal', 'Meal', 'غذا', 'select', { req: true, options: [o('BREAKFAST', 'Breakfast', 'صبحانه'), o('LUNCH', 'Lunch', 'ناهار'), o('DINNER', 'Dinner', 'شام'), o('NOSERVICE', 'No service', 'بدون سرویس')] })]),
    a('terminal', 'CHGL', 'Change terminal', 'تغییر ترمینال', [
      f('side', 'Applies to', 'مربوط به', 'radio', { req: true, options: [o('D', 'Departure', 'مبدا'), o('A', 'Arrival', 'مقصد')] }),
      f('term', 'Terminal', 'ترمینال', 'text', { req: true, ltr: true, upper: true })]),
  ] },
  { id: 'reservation', en: 'Reservation', fa: 'رزرو', icon: 'ticket', actions: [
    a('max', 'MAX', 'Change max', 'تغییر ماکزیمم', [f('max', 'Max', 'ماکزیمم', 'textarea', { req: true, hint: 'A-2B+100C50', ltr: true, upper: true })]),
    a('openRbd', 'ORBD', 'Open RBD', 'باز کردن RBD', [f('rbd', 'Classes', 'کلاس‌ها', 'text', { req: true, hint: 'A,Y,R', ltr: true, upper: true })]),
    a('closeRbd', 'CRBD', 'Close RBD', 'بستن RBD', [f('rbd', 'Classes', 'کلاس‌ها', 'text', { req: true, hint: 'A,Y,R', ltr: true, upper: true })]),
    a('pos', 'POS', 'Change POS', 'تغییر POS', [
      f('cls', 'Class', 'کلاس', 'text', { req: true, hint: 'A', ltr: true, upper: true }), f('pos', 'POS code', 'کد POS', 'text', { req: true, ltr: true, upper: true })]),
    a('parent', 'PRNT', 'Set parent', 'تعیین پدر کلاس', [
      f('children', 'Child classes', 'کلاس‌های فرزند', 'text', { req: true, ltr: true, upper: true }), f('parent', 'Parent', 'کلاس پدر', 'text', { req: true, ltr: true, upper: true })]),
    a('addClass', 'ADDC', 'Add class', 'افزودن کلاس', [f('rbd', 'Classes', 'کلاس‌ها', 'text', { req: true, hint: 'A,Y,R', ltr: true, upper: true })]),
    a('capacity', 'CAPM', 'Capacity management', 'مدیریت ظرفیت', [f('mode', 'Mode', 'حالت', 'radio', { req: true, options: [o('NESTING-2'), o('NESTING'), o('NORMAL', 'Normal', 'عادی')] })]),
  ] },
  { id: 'charter', en: 'Charter', fa: 'چارتر', icon: 'plane', actions: [a('sync', 'SYNC', 'Sync charter contract', 'همگام‌سازی قرارداد چارتر')] },
  { id: 'post', en: 'Post departure', fa: 'پس از پرواز', icon: 'check', actions: [a('pdok', 'PDOK', 'PDOK', 'PDOK')] },
  { id: 'ticket', en: 'Ticket', fa: 'بلیت', icon: 'tag', actions: [
    a('nopen', 'NOPN', 'No penalty', 'بدون جریمه', [
      f('fromOn', 'Use from date', 'استفاده از تاریخ شروع', 'check'), f('from', 'From date', 'از تاریخ', 'date'), f('fromTime', 'From time', 'از ساعت', 'time'),
      f('toOn', 'Use to date', 'استفاده از تاریخ پایان', 'check'), f('to', 'To date', 'تا تاریخ', 'date'), f('toTime', 'To time', 'تا ساعت', 'time'),
      f('value', 'Value', 'مقدار', 'radio', { req: true, options: [o('0'), o('1')] })]),
    a('tstatus', 'TSTS', 'Change ticket status', 'تغییر وضعیت بلیت', [
      f('old', 'Old status', 'وضعیت قبلی', 'text', { req: true, ltr: true, upper: true }), f('new', 'New status', 'وضعیت جدید', 'text', { req: true, ltr: true, upper: true }), f('remark', 'Remark', 'توضیح', 'text')]),
  ] },
  { id: 'queue', en: 'Queue', fa: 'صف', icon: 'users', actions: [
    a('advise', 'QADV', 'Advise', 'اطلاع‌رسانی به صف', [f('queue', 'Queue code', 'کد صف', 'text', { req: true, ltr: true, upper: true }), f('comment', 'Comment', 'توضیح', 'text')])] },
  { id: 'notes', en: 'Notes', fa: 'یادداشت‌ها', icon: 'info', actions: [
    a('history', 'NHST', 'Add history', 'افزودن تاریخچه', [f('line', 'History line', 'خط تاریخچه', 'text', { req: true })]),
    a('remarks', 'NRMK', 'Airline remarks', 'ریمارک ایرلاین', [f('comment', 'Comment', 'توضیح', 'text', { req: true })]),
    a('comments', 'NCMT', 'Add comments', 'افزودن توضیحات', [f('comment', 'Comment', 'توضیح', 'text', { req: true })]),
  ] },
  { id: 'reports', en: 'Reports', fa: 'گزارش‌ها', icon: 'file-plus', actions: [
    a('ml', 'ML', 'Manifest list', 'لیست مانیفست'),
    a('ro', 'RO', 'Reservation overview', 'نمای رزرو'),
    a('rop', 'ROP', 'Reservation overview (passengers)', 'نمای رزرو (مسافران)'),
    a('rh', 'RH', 'Reservation history', 'تاریخچه رزرو'),
  ] },
];
