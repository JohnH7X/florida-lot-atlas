/** County CMBS loan layers built from SEC EDGAR loan filings (public/data/cmbs-*.geojson). One entry per county; the map and the toggles loop over this list. */
export interface CmbsCounty {
  /** Map layer prefix, e.g. 'cmbsmd' -> layers 'cmbsmd-circle' and 'cmbsmd-label'. */
  id: string;
  name: string;
  data: string;
  /** localStorage key for on/off; the due-date choice is saved under `${store}-bands`. */
  store: string;
  center: [number, number];
  zoom: number;
  /** Loans in each due-date group, keyed by band id. */
  loans: Record<string, number>;
  note: string;
}

/** Due-date groups (the `band` property of each loan). */
export const CMBS_BANDS = [
  { id: 'd12', label: 'Due within 12 months', color: '#b9533f' },
  { id: 'd24', label: 'Due in 13–24 months', color: '#e08a00' },
  { id: 'd60', label: 'Due in 25–60 months', color: '#1f4f7a' },
  { id: 'later', label: 'Due after 60 months', color: '#7a8794' },
  { id: 'verify', label: 'Due date past or unverified', color: '#7c3aed' },
];

export const CMBS_COUNTIES: CmbsCounty[] = [
  { id: 'cmbsmd', name: 'Miami-Dade', data: '/data/cmbs-miami-dade.geojson', store: 'atlas-cmbs-md', center: [-80.27, 25.77], zoom: 9.8,
    loans: { d12: 12, d24: 19, d60: 56, later: 21, verify: 1 },
    note: '109 CMBS loans in Miami-Dade (152 trust shares) from SEC EDGAR filings, Jul–Sep 2026. Months are counted from Dec 2, 2026. Circle size shows the balance; a loan with several addresses has one full-size circle and small ones for the rest. Income is not in these filings, so there is no refinance model. 118 points sit on the matched county lot, 8 on a likely lot and 5 at the street address. Not mapped: 345 NW 28 St (Museo Vault), 9401 NW 7 Ave (Value Store It) and 7 of the 8 Miami 8-Pack buildings, which the source does not list.' },
  { id: 'cmbsbw', name: 'Broward', data: '/data/cmbs-broward.geojson', store: 'atlas-cmbs-bw', center: [-80.22, 26.13], zoom: 9.8,
    loans: { d12: 8, d24: 10, d60: 56, later: 11, verify: 1 },
    note: '86 CMBS loans in Broward (109 trust shares) from SEC EDGAR filings, Jul–Sep 2026. Months are counted from Dec 2, 2026. Circle size shows the balance; a loan with several addresses has one full-size circle and small ones for the rest. Income is not in these filings, so there is no refinance model. 95 points sit on the matched county lot and 2 on a likely lot. Not mapped: 110 NW 1 Ave, Hallandale (Hallandale City Center), and the portfolio buildings the source does not list: 7 of 8 offices, 7 of 8 storage facilities and 16 of 17 storage facilities. Some of these loans are also in the Fort Lauderdale layer, so do not add the two together.' },
  { id: 'cmbspb', name: 'Palm Beach', data: '/data/cmbs-palm-beach.geojson', store: 'atlas-cmbs-pb', center: [-80.2, 26.63], zoom: 9.35,
    loans: { d12: 11, d24: 13, d60: 36, later: 14, verify: 2 },
    note: '76 CMBS loans in Palm Beach (96 trust shares) from SEC EDGAR filings, Jul–Sep 2026. Months are counted from Dec 2, 2026. Circle size shows the balance; a loan with several addresses has one full-size circle and small ones for the rest. Income is not in these filings, so there is no refinance model. 84 points sit on the matched county lot, 10 on a likely lot and 1 at the street address. Not mapped: the Old Okeechobee Rd part of one industrial loan, because the source gives no house number. A few loans also cover Broward or Miami-Dade property; their pop-ups say so, so count them once.' },
  { id: 'cmbsco', name: 'Naples (Collier)', data: '/data/cmbs-collier.geojson', store: 'atlas-cmbs-co', center: [-81.76, 26.1], zoom: 9.8,
    loans: { d12: 0, d24: 1, d60: 9, later: 2, verify: 0 },
    note: '12 CMBS loans in Naples and Marco Island (17 trust shares) from SEC EDGAR filings, Jul–Sep 2026. Months are counted from Dec 2, 2026. Circle size shows the balance. Income is not in these filings, so there is no refinance model. 11 points sit on the matched county lot and 1 on a likely lot. Some balances also cover property elsewhere: the 4747 Golden Gate Pkwy loan covers 207 properties and the Shaw Aero loan covers 20. The Walgreens and StorQuest balances are also far above the county value of their lots.' },
  { id: 'cmbshb', name: 'Hillsborough (Tampa)', data: '/data/cmbs-hillsborough.geojson', store: 'atlas-cmbs-hb', center: [-82.42, 27.95], zoom: 9.6,
    loans: { d12: 4, d24: 10, d60: 44, later: 14, verify: 1 },
    note: '73 CMBS loans with property in Hillsborough (133 trust shares) from the newest loan file each trust gave the SEC, Aug–Dec 2026. Months are counted from Dec 2, 2026. Circle size shows the balance; a loan with several addresses has one full-size circle and small ones for the rest. Many loans also cover property in other counties or states, so do not read the total as Hillsborough debt; pop-ups give the count. Loans on one property also show net income and appraised value when the filings give them. 127 points sit on the matched county lot, 4 on a likely lot and 1 at the street address. Trusts that file no loan data with the SEC are not included.' },
];
