/**
 * SSR registry. The Add-SSR page is DATA-DRIVEN: to add a new SSR type, add one entry here (code, names, fields) —
 * no component changes needed. Types with no fields get one optional free-text message.
 * STUB: replace/extend from your API when its shape is known.
 */
export type SsrFieldKind = 'name' | 'text' | 'textarea' | 'date' | 'country' | 'choice' | 'docno';

export interface SsrField {
  key: string;
  label: string;                       // i18n key
  kind: SsrFieldKind;
  required?: boolean;
  dateRule?: 'past' | 'future';        // kind 'date': birth dates ≤ today, expiry dates ≥ today
  options?: { value: string; label: string }[];   // kind 'choice' (label = i18n key)
  default?: string;
  showIf?: { key: string; value: string };        // only shown (and validated) when another field has this value
}
export interface SsrType { code: string; en: string; fa: string; fields: SsrField[]; }

const msg: SsrField[] = [{ key: 'message', label: 'ssr.message', kind: 'textarea' }];
const text = (code: string, en: string, fa: string): SsrType => ({ code, en, fa, fields: msg });

export const SSR_TYPES: SsrType[] = [
  { code: 'DOCS', en: 'Travel document', fa: 'مدرک سفر', fields: [
    { key: 'docType', label: 'ssr.docType', kind: 'choice', default: 'NID', options: [{ value: 'NID', label: 'ssr.NID' }, { value: 'PSPT', label: 'ssr.PSPT' }] },
    { key: 'number', label: 'ssr.number', kind: 'docno', required: true },
    { key: 'nationality', label: 'ssr.nationality', kind: 'country', required: true, default: 'IRN' },
    { key: 'issuer', label: 'ssr.issuer', kind: 'country', required: true, default: 'IRN', showIf: { key: 'docType', value: 'PSPT' } },
    { key: 'gender', label: 'ssr.gender', kind: 'choice', default: 'M', options: [{ value: 'M', label: 'ssr.M' }, { value: 'F', label: 'ssr.F' }] },
    { key: 'birth', label: 'ssr.birth', kind: 'date', dateRule: 'past', required: true },
    { key: 'expiry', label: 'ssr.expiry', kind: 'date', dateRule: 'future', required: true, showIf: { key: 'docType', value: 'PSPT' } },
  ] },
  { code: 'INFT', en: 'Infant', fa: 'نوزاد', fields: [
    { key: 'first', label: 'pax.first', kind: 'name', required: true },
    { key: 'last', label: 'pax.last', kind: 'name', required: true },
    { key: 'birth', label: 'ssr.birth', kind: 'date', dateRule: 'past', required: true },
  ] },
  text('WCHS', 'Wheelchair — steps', 'ویلچر — پله'),
  text('WCHR', 'Wheelchair — ramp', 'ویلچر — رمپ'),
  text('WCHC', 'Wheelchair — cabin seat', 'ویلچر — تا صندلی'),
  text('BLND', 'Blind passenger', 'مسافر نابینا'),
  text('DEAF', 'Deaf passenger', 'مسافر ناشنوا'),
  text('UMNR', 'Unaccompanied minor', 'کودک بدون همراه'),
  text('PETC', 'Pet in cabin', 'حیوان خانگی در کابین'),
  text('VGML', 'Vegetarian meal', 'غذای گیاهی'),
  text('OTHS', 'Other service', 'سایر خدمات'),
];
