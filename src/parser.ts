import { Claim, ChecklistItem, ExtractedField } from './types';

const monthNames = 'jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december';

function id(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeDate(value: string): string | undefined {
  const text = value.trim().replace(/,/g, '');
  const numeric = text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (numeric) {
    const month = Number(numeric[1]);
    const day = Number(numeric[2]);
    const year = Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
  }
  const named = text.match(new RegExp(`^(${monthNames})\\s+(\\d{1,2})\\s+(\\d{4})$`, 'i'));
  if (named) {
    const d = new Date(`${named[1]} ${named[2]}, ${named[3]} UTC`);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return undefined;
}

function firstMatch(text: string, patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function extractDateAfter(text: string, labels: string[]): string | undefined {
  const datePattern = `(\\d{1,2}[\\/.-]\\d{1,2}[\\/.-]\\d{2,4}|(?:${monthNames})\\s+\\d{1,2},?\\s+\\d{4})`;
  for (const label of labels) {
    const match = text.match(new RegExp(`${label}\\s*:?\\s*(?:on\\s*)?${datePattern}`, 'i'));
    if (match?.[1]) return normalizeDate(match[1]);
  }
  return undefined;
}

function addField(fields: ExtractedField[], label: string, value?: string, confidence: ExtractedField['confidence'] = 'high') {
  if (value && !fields.some((f) => f.label === label && f.value === value)) fields.push({ label, value, confidence });
}

function daysBefore(isoDate: string | undefined, days: number): string | undefined {
  if (!isoDate) return undefined;
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function detectDocuments(text: string): string[] {
  const docs = [
    ['claim form', /claim form/i],
    ['itemized receipt', /itemized receipt|itemised receipt|receipt/i],
    ['Explanation of Benefits (EOB)', /explanation of benefits|\bEOB\b/i],
    ['proof of payment', /proof of payment|paid receipt/i],
    ['policy/member ID', /member id|policy number|subscriber id/i],
    ['doctor or provider invoice', /provider invoice|doctor invoice|superbill/i]
  ];
  return docs.filter(([, re]) => re.test(text)).map(([name]) => name);
}

export function parseClaim(sourceText: string): Claim {
  const text = sourceText.replace(/\r/g, '').trim();
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const fields: ExtractedField[] = [];

  const vendor = firstMatch(text, [/(?:provider|vendor|issuer|biller|from)\s*:?\s*([^\n]+)/i]) || lines[0] || 'Unknown vendor';
  const date = extractDateAfter(text, ['statement date', 'service date', 'date of service', 'receipt date', 'date']);
  const dueDate = extractDateAfter(text, ['due date', 'deadline', 'submit by', 'file by', 'received by', 'by']);
  const amountRaw = firstMatch(text, [/(?:total amount due|amount due|total|balance|charge|paid)\s*:?\s*\$?([0-9,]+(?:\.\d{2})?)/i, /\$\s*([0-9,]+(?:\.\d{2})?)/]);
  const amount = amountRaw ? Number(amountRaw.replace(/,/g, '')) : undefined;

  addField(fields, 'Vendor / provider', vendor, lines[0] ? 'medium' : 'low');
  addField(fields, 'Statement or service date', date, date ? 'high' : 'low');
  addField(fields, 'Total amount', amount ? `$${amount.toFixed(2)}` : undefined);
  addField(fields, 'Submission deadline', dueDate, dueDate ? 'high' : 'medium');
  addField(fields, 'Claim number', firstMatch(text, [/(?:claim number|claim #|claim id)\s*:?\s*([A-Z0-9-]+)/i]));
  addField(fields, 'Policy number', firstMatch(text, [/(?:policy number|policy #)\s*:?\s*([A-Z0-9-]+)/i]));
  addField(fields, 'Member ID', firstMatch(text, [/(?:member id|subscriber id|member #)\s*:?\s*([A-Z0-9-]+)/i]));
  addField(fields, 'Contact email', firstMatch(text, [/([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i]));
  addField(fields, 'Contact phone', firstMatch(text, [/(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/]));
  addField(fields, 'Mailing address', firstMatch(text, [/(?:mail to|send to|address)\s*:?\s*([^\n]+)/i]), 'medium');

  const docs = detectDocuments(text);
  docs.forEach((doc) => addField(fields, 'Required document', doc, 'medium'));

  const checklistItems: ChecklistItem[] = [
    { id: id('item'), title: 'Review extracted claim details', detail: 'Confirm vendor, date, amount, policy/member information, and contact details before submitting.', dueDate: daysBefore(dueDate, 5) || dueDate, status: 'pending', category: 'review' }
  ];

  if (docs.length) {
    checklistItems.push({ id: id('item'), title: `Gather required documents: ${docs.join(', ')}`, detail: 'Save clear scans or photos. Make sure names, dates, provider, and totals are readable.', dueDate: daysBefore(dueDate, 3) || dueDate, status: 'pending', category: 'document' });
  } else {
    checklistItems.push({ id: id('item'), title: 'Gather supporting documents', detail: 'Attach the receipt/letter plus any claim form, EOB, proof of payment, or provider invoice requested by your insurer.', dueDate: daysBefore(dueDate, 3) || dueDate, status: 'pending', category: 'document' });
  }

  checklistItems.push({ id: id('item'), title: 'Submit the claim packet', detail: dueDate ? `Submit before ${dueDate}. Use the insurer portal, email, fax, or mailing address listed in the letter.` : 'Submit through the insurer portal, email, fax, or mailing address listed in the letter.', dueDate, status: 'pending', category: 'submit' });
  checklistItems.push({ id: id('item'), title: 'Track confirmation and follow up', detail: 'Record confirmation number. If no response arrives within 7-10 business days, contact the claim office.', dueDate, status: 'pending', category: 'follow-up' });

  if (amount) {
    checklistItems.push({ id: id('item'), title: `Reconcile expected reimbursement for $${amount.toFixed(2)}`, detail: 'When the insurer responds, compare reimbursement or denial details against this amount.', status: 'pending', category: 'payment' });
  }

  return { id: id('claim'), sourceText: text, vendor, date, amount, dueDate, extractedFields: fields, checklistItems, status: 'in-progress', createdAt: new Date().toISOString() };
}
