// The loan DRE sent with a property: balance, due date and funding gap. Figures are DRE's; the map does not recalculate them.
export interface Loan { bal: number; due: string; gap: number | null; noi: number | null; cap: number | null; count: number; late: boolean; rate: number; years: number; dscr: number; dy: number; ltv: number; limit: string }
const num = (s: string | undefined) => { const n = Number(s); return s && Number.isFinite(n) ? n : null; };
/** "balance~due~gap~income~new loan~properties~late~rate~years~dscr~debt yield~ltv~limit"; empty means not known. */
export function readLoan(raw: string | undefined): Loan | null {
  const a = (raw || '').split('~');
  const bal = num(a[0]);
  if (a.length < 13 || !bal || !/^\d{4}-\d\d-\d\d$/.test(a[1])) return null;
  return { bal, due: a[1], gap: num(a[2]), noi: num(a[3]), cap: num(a[4]), count: num(a[5]) || 1, late: a[6] === '1', rate: num(a[7]) ?? 0, years: num(a[8]) ?? 0, dscr: num(a[9]) ?? 0, dy: num(a[10]) ?? 0, ltv: num(a[11]) ?? 0, limit: a[12] };
}
const usd = (n: number | null) => n === null ? '—' : '$' + Math.round(n).toLocaleString('en-US');
/** $3.1M, $382k */
export const shortMoney = (n: number) => n >= 999_500 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.max(1, Math.round(n / 1000))}k`;
const day = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function LoanBox({ loan: l }: { loan: Loan }) {
  const rule = l.limit === 'LTV' ? `Loan can be up to ${l.ltv}% of the value` : l.limit === 'Debt yield' ? `Income must be ${l.dy}% of the loan` : `Income must be ${l.dscr} times the payments`;
  return <section className="loan-box" aria-label="Loan from DRE">
    <div className="loan-head"><span>FUNDING GAP</span><strong className={l.gap ? 'short' : ''}>{l.gap === null ? 'Needs income' : l.gap > 0 ? `${usd(l.gap)} (${(l.gap / l.bal * 100).toFixed(1)}%)` : 'None'}</strong></div>
    <dl>
      <div><dt>Loan balance</dt><dd>{usd(l.bal)}</dd></div>
      <div><dt>Due</dt><dd>{day(l.due)}</dd></div>
      {l.gap !== null && <><div><dt>Yearly income</dt><dd>{usd(l.noi)}</dd></div>
        <div><dt>New loan it supports</dt><dd>{usd(l.cap)}</dd></div>
        <div><dt>What limits it</dt><dd>{rule}</dd></div></>}
    </dl>
    {l.gap !== null ? <p>DRE settings: {l.rate}%, {l.years ? `${l.years} years` : 'interest-only'}.</p> : <p>DRE has no yearly income for this loan.</p>}
    {l.count > 1 && <p className="warn">Covers {l.count} properties. These numbers are for the whole loan.</p>}
    {l.late && <p className="warn">The loan is late or with a special servicer.</p>}
  </section>;
}
