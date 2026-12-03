import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, Copy, Eye, FileText, MapPin, X } from 'lucide-react';
import type { LotSnapshot } from '../lib/files';
import { useDrag } from '../lib/useDrag';
import { territoryAt, territoryLinks, type Territory, type TerritoryLinks } from '../lib/territory';
import { cocoaBeachUtilitiesAt, type CocoaBeachUtilities } from '../lib/cocoaBeach';
import { leeUtilitiesAt, type LeeUtilities } from '../lib/leeCounty';
import { northPortUtilitiesAt, type NorthPortUtilities } from '../lib/northPort';
import { flwmiAt, type Flwmi } from '../lib/flwmi';
import { palmCoastUtilitiesAt, type PalmCoastUtilities } from '../lib/palmCoast';
import { hernandoUtilitiesAt, type HernandoUtilities } from '../lib/hernando';
import { marionUtilitiesAt, type MarionUtilities } from '../lib/marion';
import { collierUtilitiesAt, type CollierUtilities } from '../lib/collier';
import { highlandsUtilitiesAt, type HighlandsUtilities } from '../lib/highlands';
import { lakeUtilitiesAt, type LakeUtilities } from '../lib/lakeCounty';
import { ruralUtilitiesAt, type RuralUtilities } from '../lib/ruralFl';
import { manateeUtilitiesAt, type ManateeUtilities } from '../lib/manatee';
import { volusiaMartinUtilitiesAt, VO_TYPE_LABEL, type VolusiaMartinUtilities } from '../lib/volusiaMartin';
import { panhandleUtilitiesAt, type PanhandleUtilities } from '../lib/panhandle';
import { stJohnsClayUtilitiesAt, type StJohnsClayUtilities } from '../lib/stJohnsClay';
import { sarasotaUtilitiesAt, type SarasotaUtilities } from '../lib/sarasota';
import { polkOsceolaUtilitiesAt, type PolkOsceolaUtilities } from '../lib/polkOsceola';
import { tampaBayUtilitiesAt, type TampaBayUtilities } from '../lib/tampaBay';
import { citrusUtilitiesAt, type CitrusUtilities } from '../lib/citrus';
import { charlotteUtilitiesAt, type CharlotteUtilities } from '../lib/charlotte';
import { portStLucieUtilitiesAt, type PortStLucieUtilities } from '../lib/portStLucie';
import { brevardCityAt } from '../lib/brevardCities';
import { inSatelliteBeach } from '../lib/satelliteBeach';
import { brevardUtilitiesAt, type BrevardUtilities } from '../lib/brevardUtilities';
import { rockledgeUtilitiesAt, type RockledgeUtilities } from '../lib/rockledge';
import { melbourneUtilitiesAt, type MelbourneUtilities } from '../lib/melbourne';
import { titusvilleUtilitiesAt, type TitusvilleUtilities } from '../lib/titusville';
import { cocoaUtilitiesAt, type CocoaUtilities } from '../lib/cocoa';
import { palmBayUtilitiesAt, type PalmBayUtilities } from '../lib/palmBayUtilities';
import { countySales, SALES_COUNTIES, type Sale, FT_PER_M, infrastructureAt, isCountyOutline, type Infra, lotArea, lotCenter, lotEdges, SQFT_PER_M2, streetViewUrl, unitsInLot, type LotFeature, type Unit } from '../lib/lots';

const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (v: number | null | undefined) => v == null ? '—' : dollars.format(v);
const len = (m: number) => <>{(m * FT_PER_M).toFixed(1)} ft<small>{m.toFixed(1)} m</small></>;
const sqft = (m2: number | null, land = false) => m2 === null ? '—' : <>{n.format(m2 * SQFT_PER_M2)} ft²<small>{land && m2 > 4046 ? `${(m2 / 4046.86).toFixed(2)} acres` : `${n.format(m2)} m²`}</small></>;

interface Props {
  lot: LotFeature;
  address?: string;
  preferPoint?: [number, number] | null;
  /** One-line zone summary shown under the title, and its full details (collapsed). */
  /** The loan DRE sent with this property. */
  loan?: ReactNode;
  zoneLine?: ReactNode;
  zoneDetails?: ReactNode;
  /** Plain-text zone summary and grid link, for reports. */
  zoneText?: string;
  zoneGrid?: string;
  onReport?: (snapshot: LotSnapshot) => void;
  onClose: () => void;
}

/** Everything about one selected parcel, in a single card. */
const realMaterial = (m: string) => (m && !/^(\d+|unk|unknown|other|oth)$/i.test(m) ? m : '');
const fmtLine = (l: { feet: number; size: number | null; material: string; kind?: string }) => `${l.feet < 1 ? 'Touches the lot' : `${Math.round(l.feet)} ft`}${l.size ? ` · ${l.size} in` : ''}${realMaterial(l.material) ? ` ${realMaterial(l.material)}` : ''}${l.kind ? ` · ${l.kind}` : ''}`;
export default function LotPanel({ lot, address, preferPoint, zoneLine, zoneDetails, zoneText, zoneGrid, loan, onReport, onClose }: Props) {
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [copied, setCopied] = useState(false);
  // The chosen tab stays open as you move from parcel to parcel; the map reads it to tailor the hover label.
  const [showOlder, setShowOlder] = useState(false);
  const [tab, setTabState] = useState<'overview' | 'owner' | 'sales' | 'infra' | 'lot'>(() => (document.body.dataset.lotTab as 'sales') || 'overview');
  const setTab = (t: typeof tab) => { document.body.dataset.lotTab = t; setTabState(t); };
  useEffect(() => () => { delete document.body.dataset.lotTab; }, []);
  const [infra, setInfra] = useState<Infra | null | 'loading'>('loading');
  const [palmBay, setPalmBay] = useState<PalmBayUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setPalmBay('loading');
    void palmBayUtilitiesAt(lot).then(r => { if (active) setPalmBay(r); }).catch(() => { if (active) setPalmBay(null); });
    return () => { active = false; };
  }, [lot]);
  const [cocoa, setCocoa] = useState<CocoaUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setCocoa('loading');
    void cocoaUtilitiesAt(lot).then(r => { if (active) setCocoa(r); }).catch(() => { if (active) setCocoa(null); });
    return () => { active = false; };
  }, [lot]);
  const [tv, setTv] = useState<TitusvilleUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setTv('loading');
    void titusvilleUtilitiesAt(lot).then(r => { if (active) setTv(r); }).catch(() => { if (active) setTv(null); });
    return () => { active = false; };
  }, [lot]);
  const [mb, setMb] = useState<MelbourneUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setMb('loading');
    void melbourneUtilitiesAt(lot).then(r => { if (active) setMb(r); }).catch(() => { if (active) setMb(null); });
    return () => { active = false; };
  }, [lot]);
  const [rl, setRl] = useState<RockledgeUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setRl('loading');
    void rockledgeUtilitiesAt(lot).then(r => { if (active) setRl(r); }).catch(() => { if (active) setRl(null); });
    return () => { active = false; };
  }, [lot]);
  const [bu, setBu] = useState<BrevardUtilities | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setBu('loading');
    void brevardUtilitiesAt(lot).then(r => { if (active) setBu(r); }).catch(() => { if (active) setBu(null); });
    return () => { active = false; };
  }, [lot]);
  const [sb, setSb] = useState(false);
  useEffect(() => {
    let active = true; setSb(false);
    void inSatelliteBeach(lot).then(r => { if (active) setSb(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [cb, setCb] = useState<CocoaBeachUtilities | null | 'loading'>(null);
  const [sr, setSr] = useState<SarasotaUtilities | null>(null);
  const [po, setPo] = useState<PolkOsceolaUtilities | null>(null);
  const [tb, setTb] = useState<TampaBayUtilities | null>(null);
  useEffect(() => {
    let active = true; setSr(null); setPo(null); setTb(null);
    void sarasotaUtilitiesAt(lot).then(r => { if (active) setSr(r); }).catch(() => undefined);
    void polkOsceolaUtilitiesAt(lot).then(r => { if (active) setPo(r); }).catch(() => undefined);
    void tampaBayUtilitiesAt(lot).then(r => { if (active) setTb(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [co, setCo] = useState<CollierUtilities | null>(null);
  const [hi, setHi] = useState<HighlandsUtilities | null>(null);
  const [lk, setLk] = useState<LakeUtilities | null>(null);
  const [rf, setRf] = useState<RuralUtilities | null>(null);
  const [mte, setMte] = useState<ManateeUtilities | null>(null);
  const [vm, setVm] = useState<VolusiaMartinUtilities | null>(null);
  const [ph, setPh] = useState<PanhandleUtilities | null>(null);
  const [sjc, setSjc] = useState<StJohnsClayUtilities | null>(null);
  useEffect(() => {
    let active = true; setCo(null); setHi(null); setLk(null); setRf(null); setMte(null); setVm(null); setPh(null); setSjc(null);
    void panhandleUtilitiesAt(lot).then(r => { if (active) setPh(r); }).catch(() => undefined);
    void stJohnsClayUtilitiesAt(lot).then(r => { if (active) setSjc(r); }).catch(() => undefined);
    void manateeUtilitiesAt(lot).then(r => { if (active) setMte(r); }).catch(() => undefined);
    void volusiaMartinUtilitiesAt(lot).then(r => { if (active) setVm(r); }).catch(() => undefined);
    void ruralUtilitiesAt(lot).then(r => { if (active) setRf(r); }).catch(() => undefined);
    void collierUtilitiesAt(lot).then(r => { if (active) setCo(r); }).catch(() => undefined);
    void highlandsUtilitiesAt(lot).then(r => { if (active) setHi(r); }).catch(() => undefined);
    void lakeUtilitiesAt(lot).then(r => { if (active) setLk(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [hn, setHn] = useState<HernandoUtilities | null>(null);
  const [mn, setMn] = useState<MarionUtilities | null>(null);
  useEffect(() => {
    let active = true; setHn(null); setMn(null);
    void hernandoUtilitiesAt(lot).then(r => { if (active) setHn(r); }).catch(() => undefined);
    void marionUtilitiesAt(lot).then(r => { if (active) setMn(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [pc, setPc] = useState<PalmCoastUtilities | null>(null);
  useEffect(() => {
    let active = true; setPc(null);
    void palmCoastUtilitiesAt(lot).then(r => { if (active) setPc(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [fw, setFw] = useState<Flwmi | null>(null);
  const [cit, setCit] = useState<CitrusUtilities | null>(null);
  useEffect(() => {
    let active = true; setFw(null); setCit(null);
    void flwmiAt(lot).then(r => { if (active) setFw(r); }).catch(() => undefined);
    void citrusUtilitiesAt(lot).then(r => { if (active) setCit(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [np, setNp] = useState<NorthPortUtilities | null>(null);
  const [chc, setChc] = useState<CharlotteUtilities | null>(null);
  const [psl, setPsl] = useState<PortStLucieUtilities | null>(null);
  useEffect(() => {
    let active = true; setNp(null); setChc(null); setPsl(null);
    void northPortUtilitiesAt(lot).then(r => { if (active) setNp(r); }).catch(() => undefined);
    void charlotteUtilitiesAt(lot).then(r => { if (active) setChc(r); }).catch(() => undefined);
    void portStLucieUtilitiesAt(lot).then(r => { if (active) setPsl(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [lee, setLee] = useState<LeeUtilities | null>(null);
  useEffect(() => {
    let active = true; setLee(null);
    void leeUtilitiesAt(lot).then(r => { if (active) setLee(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [bcity, setBcity] = useState<string | null>(null);
  useEffect(() => {
    let active = true; setCb('loading'); setBcity(null);
    void cocoaBeachUtilitiesAt(lot).then(r => { if (active) setCb(r); }).catch(() => { if (active) setCb(null); });
    void brevardCityAt(lot).then(r => { if (active) setBcity(r); }).catch(() => undefined);
    return () => { active = false; };
  }, [lot]);
  const [history, setHistory] = useState<Sale[] | null | 'loading'>(null);
  useEffect(() => {
    let active = true; setInfra('loading');
    const c = lotCenter(lot);
    if (!c) { setInfra(null); return; }
    void infrastructureAt(c).then(r => { if (active) setInfra(r); }).catch(() => { if (active) setInfra(null); });
    return () => { active = false; };
  }, [lot]);
  const [territory, setTerritory] = useState<{ place: Territory; links: TerritoryLinks | null } | null | 'none'>(null);
  const drag = useDrag('detail');
  useEffect(() => {
    let active = true;
    setTerritory(null);
    const center = lotCenter(lot);
    if (!center) { setTerritory('none'); return; }
    void territoryAt(center).then(async place => {
      if (active) setTerritory(place ? { place, links: await territoryLinks(place.code) } : 'none');
    }).catch(() => { if (active) setTerritory('none'); });
    return () => { active = false; };
  }, [lot]);
  useEffect(() => {
    let active = true;
    setUnits(null);
    void unitsInLot(lot).then(found => { if (active) setUnits(found); }).catch(() => { if (active) setUnits([]); });
    return () => { active = false; };
  }, [lot]);

  useEffect(() => {
    const u = units?.[0];
    if (!u || !u.county || !SALES_COUNTIES[u.county]) { setHistory(null); return; }
    let active = true; setHistory('loading');
    void countySales(u, lotCenter(lot)).then(r => { if (active) setHistory(r); }).catch(() => { if (active) setHistory(null); });
    return () => { active = false; };
  }, [units, lot]);
  const area = lotArea(lot);
  const edges = lotEdges(lot);
  const perimeter = edges.reduce((t, e) => t + e.length, 0);
  const unit0 = units?.[0];
  const unit = unit0 && Array.isArray(history) && history.length ? { ...unit0, sales: history } : unit0;
  const countySource = unit0?.county && Array.isArray(history) && history.length ? SALES_COUNTIES[unit0.county] : '';
  const viewPoint = preferPoint || lotCenter(lot);
  const place = territory && territory !== 'none' ? territory.place : null;
  const links = territory && territory !== 'none' ? territory.links : null;
  const nyc = place?.type === 'borough';
  const muni = unit?.muni && unit.muni !== place?.name ? unit.muni : '';
  const placeLabel = !place ? '' : nyc ? `${place.name} · New York City` : [muni, place.name].filter(Boolean).join(' · ');
  const key = unit?.sbl || lot.properties.LABEL;
  const bbl = unit?.bbl && unit.bbl.length === 10 ? unit.bbl : '';
  const acris = bbl ? `https://a836-acris.nyc.gov/bblsearch/bblsearch.asp?borough=${bbl[0]}&block=${Number(bbl.slice(1, 6))}&lot=${Number(bbl.slice(6))}` : '';
  const zola = bbl ? `https://zola.planning.nyc.gov/l/lot/${bbl[0]}/${Number(bbl.slice(1, 6))}/${Number(bbl.slice(6))}` : '';
  const bis = bbl ? `https://a810-bisweb.nyc.gov/bisweb/PropertyProfileOverviewServlet?boro=${bbl[0]}&block=${Number(bbl.slice(1, 6))}&lot=${Number(bbl.slice(6))}` : '';
  const rollUrl = nyc ? links?.roll || undefined : links?.site;
  const title = address || unit?.label;

  async function copy() {
    try { await navigator.clipboard.writeText(key); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  }

  function report() {
    const g = lot.geometry;
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    onReport?.({
      lot: key, address: title || '', place: placeLabel, zone: zoneText || (unit?.zoning ? `Zoning ${unit.zoning}${unit.overlays ? ` · overlays ${unit.overlays}` : ''}${unit.special ? ` · special district ${unit.special}` : ''}` : ''),
      zoneGrid: zola || zoneGrid, zoningUrl: links?.zoning, rollUrl: acris || rollUrl,
      center: viewPoint, rings: polys.map(p => p[0].map(([x, y]) => [x, y] as [number, number])), area, perimeter, sides: edges.map(e => e.length),
      unit: unit ? { ...unit, infra: infra === 'loading' ? null : infra } : null, capturedAt: new Date().toISOString()
    });
  }

  return <section className="detail-card" aria-label="Selected parcel" style={drag.style}>
    <header className="detail-head drag-handle" {...drag.handle}><span className="grip" aria-hidden="true"/>
      <div>
        <div className="eyebrow">{placeLabel ? placeLabel.toUpperCase() : 'TAX PARCEL'}</div>
        <h2>{`Parcel ${key}`}</h2>
        {title && <p className="detail-address"><MapPin size={13}/>{title}</p>}
      </div>
      <button className="icon-button" onClick={onClose} aria-label="Close parcel details"><X size={18}/></button>
    </header>

    {loan}
    {zoneLine && <details className="zone-line"><summary>{zoneLine}<ChevronDown size={14}/></summary><div className="zone-line-body">{zoneDetails}</div></details>}

    {units === null && <p className="detail-note" role="status">{isCountyOutline(lot)
      ? <>Outline from the {String(lot.properties.source)} — the state parcel server is slow. Loading owner, values and sales from the state tax roll…</>
      : 'Loading assessment…'}</p>}
    {units?.length === 0 && <p className="detail-note">{isCountyOutline(lot)
      ? <>Outline from the {String(lot.properties.source)}. The state tax roll didn’t answer, so owner, values and sales aren’t shown — open the parcel on the county property appraiser’s site, or click the lot again later.</>
      : 'No assessment record on this parcel. Check the county’s real property office.'}</p>}

    {unit && <div className="tabs" role="tablist">{(['overview', 'owner', 'sales', 'infra', 'lot'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
      {t === 'overview' ? 'Overview' : t === 'owner' ? 'Owner' : t === 'sales' ? `Sales${unit.sales?.length ? ` (${unit.sales.length})` : ''}` : t === 'infra' ? 'Utilities' : 'Lot'}</button>)}</div>}

    {unit && tab === 'overview' && <>
      <div className="value-hero"><span>Just (market) value · appraisal</span><strong>{money(unit.marketValue ?? unit.totalValue)}</strong>
        <small>{unit.marketDate || 'Tax roll'} · {unit.county || 'county'} property appraiser</small></div>
      <button className="owner-line as-link" onClick={() => setTab('owner')}><span>Owner of record</span><b>{unit.owner || 'Not published — see property appraiser'}</b><small>Owner details →</small></button>
      <table className="appraisal"><tbody>
        <tr><th>Land value</th><td>{money(unit.landValue)}</td></tr>
        <tr><th>Building & improvements</th><td>{money(unit.buildingValue)}</td></tr>
        <tr className="sum"><th>Just (market) value</th><td>{money(unit.marketValue)}</td></tr>
        <tr><th>Assessed value{unit.homestead ? ' (capped)' : ''}</th><td>{money(unit.totalValue)}</td></tr>
        <tr><th>Taxable value</th><td>{money(unit.taxableValue)}</td></tr>
      </tbody></table>
      <dl className="fact-grid">
        <div><dt>Lot area</dt><dd>{sqft(unit.landArea ?? area, true)}</dd></div>
        <div><dt>Living area</dt><dd>{sqft(unit.floorArea)}</dd></div>
        <div><dt>Year built</dt><dd>{unit.builtYear ?? '—'}</dd></div>
        <div><dt>Residential units</dt><dd>{unit.dwellings ?? '—'}</dd></div>
        <div><dt>Homestead</dt><dd>{unit.homestead ? 'Yes — cap resets on sale' : 'No'}</dd></div>
        <div><dt>Property class</dt><dd>{unit.use || '—'}</dd></div>
        {unit.effYear && unit.effYear !== unit.builtYear && <div><dt>Effective year</dt><dd>{unit.effYear}</dd></div>}
        {unit.zoning && <div><dt>Zoning</dt><dd>{unit.zoning}{unit.overlays && <small>Overlay {unit.overlays}</small>}{unit.special && <small>Special district {unit.special}</small>}</dd></div>}
        {unit.far && <div><dt>FAR</dt><dd><small>{unit.far}</small></dd></div>}
        {(unit.landmark || unit.histDistrict) && <div><dt>Landmark</dt><dd>{[unit.landmark, unit.histDistrict].filter(Boolean).join(' · ')}</dd></div>}
        {unit.agDistrict && <div><dt>Agricultural district</dt><dd>{unit.agDistrict}</dd></div>}
      </dl>
      {unit.sales?.[0] && <button className="owner-line as-link" onClick={() => setTab('sales')}><span>Last sale</span><b>{unit.sales[0].nominal ? 'Nominal transfer' : money(unit.sales[0].price)} · {unit.sales[0].date}</b><small>Full sales history →</small></button>}
    </>}

    {unit && tab === 'owner' && <div className="tab-body">
      <div className="owner-line"><span>Owner of record</span><b>{unit.owner || 'Not published — see property appraiser'}</b></div>
      <dl className="fact-grid">
        <div><dt>Mailing address</dt><dd>{unit.ownerMail || '—'}</dd></div>
        <div><dt>Homestead</dt><dd>{unit.homestead ? 'Yes — owner-occupied' : 'No'}</dd></div>
        <div><dt>Parcel ID</dt><dd>{key}</dd></div>
        <div><dt>County</dt><dd>{unit.county || '—'}</dd></div>
        {unit.sales?.[0]?.buyer && <div><dt>Acquired</dt><dd>{unit.sales[0].date}<small>{unit.sales[0].nominal ? 'nominal transfer' : money(unit.sales[0].price)}</small></dd></div>}
      </dl>
      {unit.legal && <p className="detail-foot">Legal description: {unit.legal}</p>}
      <ol className="owner-links">
        {links?.roll && <li><a href={links.roll} target="_blank" rel="noreferrer">{unit.county || 'County'} property appraiser <ArrowUpRight size={11}/></a> — parcel {key}, exemptions, permits.</li>}
        <li><a href={`https://www.google.com/search?q=${encodeURIComponent(`${unit.county || ''} Florida clerk of court official records search`)}`} target="_blank" rel="noreferrer">Clerk official records <ArrowUpRight size={11}/></a> — vesting deed, mortgages, liens.</li>
        <li><a href={`https://search.sunbiz.org/Inquiry/CorporationSearch/ByName`} target="_blank" rel="noreferrer">Sunbiz <ArrowUpRight size={11}/></a> — officers and agent if the owner is a company.</li>
      </ol>
      <p className="detail-foot">Owner on the county tax roll (Florida DOR statewide parcels). Confirm the vesting deed in the clerk’s official records.</p>
    </div>}

    {unit && tab === 'sales' && <div className="tab-body">
      {(() => {
        const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 5);
        const recent = (unit.sales || []).filter(x => x.year > cutoff.getFullYear() || (x.year === cutoff.getFullYear() && (x.month || 12) >= cutoff.getMonth() + 1));
        const older = (unit.sales || []).filter(x => !recent.includes(x));
        const row = (x: Sale, i: number) => <div key={i}><span>{x.date}</span><strong>{x.nominal ? 'Nominal' : money(x.price)}</strong>
          <small>{[x.deed, x.nominal ? 'non-cash transfer' : x.qualified ? 'arm’s-length sale' : x.code ? 'not qualified' : '', x.vacant ? 'vacant' : '',
            x.book && x.page ? `OR ${x.book}/${x.page}` : x.instrument ? `Instr. ${x.instrument}` : ''].filter(Boolean).join(' · ')}
            {(x.seller || x.buyer) && <><br/>{x.seller && <>From {x.seller}</>}{x.seller && x.buyer && ' → '}{x.buyer && <>to {x.buyer}</>}</>}</small></div>;
        return <div className="sales"><b>Sales history · last 5 years{recent.length ? ` · ${recent.length} sale${recent.length > 1 ? 's' : ''}` : ''}</b>
          {history === 'loading' && <p className="detail-foot">Loading the county’s sales history…</p>}
          {recent.map(row)}
          {history !== 'loading' && !recent.length && <p className="detail-foot">No sale in the last 5 years in the data this atlas can read{older.length ? ' (older sales below).' : '.'}</p>}
          {older.length > 0 && <button className="text-button" style={{ margin: '8px 0' }} onClick={() => setShowOlder(v => !v)}>{showOlder ? 'Hide' : 'Show'} {older.length} older sale{older.length > 1 ? 's' : ''}</button>}
          {showOlder && older.map(row)}
          <p className="detail-foot">{countySource ? <>Source: {countySource}. </> : <>The state roll carries only the two most recent sales{unit0?.county ? `, and ${unit0.county} does not publish a longer history as open data` : ''}. </>}Every older sale and deed is on the {links?.roll ? <a href={links.roll} target="_blank" rel="noreferrer">property appraiser’s sales tab <ArrowUpRight size={10}/></a> : 'property appraiser’s sales tab'} and in the clerk’s official records.</p>
        </div>;
      })()}
    </div>}

    {unit && tab === 'infra' && <div className="tab-body infra">
        {infra === 'loading' ? <p className="detail-note">Checking water and sewer…</p> : <ul>
          <li className={infra?.waterKind === 'public' ? 'ok' : infra?.waterKind === 'well' ? 'warn' : 'q'}><span>Drinking water</span><b>{infra?.water || 'No data'}</b></li>
          <li className={infra?.sewerKind === 'sewer' ? 'ok' : infra?.sewerKind === 'septic' ? 'warn' : 'q'}><span>Wastewater</span><b>{infra?.sewer || 'No data'}</b></li>
          <li className="q"><span>Electric</span><b><a href="https://www.floridapsc.com/electric-utility-service-territory" target="_blank" rel="noreferrer">Find the provider <ArrowUpRight size={10}/></a></b></li>
          <li className="q"><span>Internet</span><b>{viewPoint && <a href={`https://broadbandmap.fcc.gov/location-summary/fixed?lat=${viewPoint[1]}&lon=${viewPoint[0]}&zoom=17`} target="_blank" rel="noreferrer">FCC broadband map <ArrowUpRight size={10}/></a>}</b></li>
          <li className="q"><span>Gas · road · drainage · fees</span><b>Confirm with utilities and the county</b></li>
        </ul>}
        {cit && <div className="pb-util">
          <b>Citrus County utilities</b>
          <ul>
            {cit.water.map(a => <li key={`w${a.area}`} className="q"><span>Water</span><b>{a.utility}{a.area && a.area !== a.utility ? ` · ${a.area}` : ''}{a.contact ? ` · ${a.contact}` : ''}</b></li>)}
            {!cit.water.length && <li className="q"><span>Water</span><b>Not in a mapped operational area</b></li>}
            {cit.sewer.map(a => <li key={`s${a.area}`} className="q"><span>Sewer</span><b>{a.utility}{a.area && a.area !== a.utility ? ` · ${a.area}` : ''}{a.contact ? ` · ${a.contact}` : ''}</b></li>)}
            {!cit.sewer.length && <li className="q"><span>Sewer</span><b>Not in a mapped operational area</b></li>}
          </ul>
          <p className="detail-foot">Operational areas show which utility is responsible for an area, not where pipes run or whether a line reaches the lot. Citrus County does not publish water or sewer pipe maps. Many Citrus Springs lots are on septic even inside a sewer operational area, so check the Health Department block as well and confirm with the utility. Source: Citrus County GIS.</p>
        </div>}
        {sr && <div className="pb-util">
          <b>Sarasota County area utilities</b>
          <ul>
            {sr.franchise && <>
              <li className="q"><span>Utility franchise</span><b>{sr.franchise.name}{sr.franchise.phone ? ` · ${sr.franchise.phone}` : ''}</b></li>
              <li className="q"><span>Water · sewer · reclaimed provider</span><b>{[sr.franchise.water, sr.franchise.sanitary, sr.franchise.reuse].map(x => x || '—').join(' · ')}</b></li>
            </>}
            {sr.ewd && <li className="q"><span>Englewood Water District, this parcel</span><b>Water {sr.ewd.water || '—'} · sewer {sr.ewd.sewer || '—'}{sr.ewd.phase ? ` · vacuum sewer phase ${sr.ewd.phase}` : ''}</b></li>}
            {([['Water main', sr.waterMain], ['Sewer main', sr.sewerMain]] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`}${m.size ? ` · ${m.size} in` : ''} · ${m.kind}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Nearest fire hydrant</span><b>{sr.hydrant ? `${sr.hydrant.feet < 1 ? 'On the lot' : `${Math.round(sr.hydrant.feet)} ft`}${sr.hydrant.owner ? ` · ${sr.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>
            {sr.septic && <li className="q"><span>County septic list</span><b>Listed as a likely or known septic parcel (Sarasota County)</b></li>}
          </ul>
          <p className="detail-foot">Lines come from Sarasota County Utilities’ public network, the City of Venice and the City of Sarasota (sewer only). Englewood Water District, South Gate, Longboat Key and FGUA main lines are not public, so “none mapped” there does not mean no pipe. A main nearby does not guarantee a connection is allowed or paid for. Confirm with the utility. The septic list is the county’s estimate from utility billing, Englewood Water District availability and Health Department records; vacant lots are usually not on it. Sources: Sarasota County GIS, City of Venice GIS, City of Sarasota GIS, Englewood Water District.</p>
        </div>}
        {po && <div className="pb-util">
          <b>Polk / Osceola utilities</b>
          <ul>
            {po.toho && <>
              <li className="q"><span>Toho Water Authority</span><b>{po.toho.service || 'Operating area'}{po.toho.district ? ` · district ${po.toho.district}${po.toho.district === 'FGUA' ? ' (legacy Poinciana system)' : ''}` : ''}</b></li>
              {po.toho.sewerPlant && <li className="q"><span>Toho sewer collection area</span><b>{po.toho.sewerPlant}</b></li>}
              {po.toho.reclaimed && <li className="q"><span>Toho reclaimed water area</span><b>{po.toho.reclaimed}</b></li>}
            </>}
            {po.polk && <>
              <li className="q"><span>Polk County Utilities water area</span><b>{po.polk.water || 'Not in a Polk water area'}</b></li>
              <li className="q"><span>Polk County Utilities sewer area</span><b>{po.polk.sewer || 'Not in a Polk sewer area'}</b></li>
            </>}
            {po.davenport && <>
              <li className="q"><span>Davenport sewer main</span><b>{po.davenport.sewer ? `${po.davenport.sewer.feet < 1 ? 'Touches the lot' : `${Math.round(po.davenport.sewer.feet)} ft from the lot`}${po.davenport.sewer.size ? ` · ${po.davenport.sewer.size} in` : ''} · ${po.davenport.sewer.kind}` : 'None mapped within about 500 ft'}</b></li>
              {po.davenport.central && <li className="q"><span>Davenport</span><b>Inside a known central-sewer area</b></li>}
              {po.davenport.septic && <li className="q"><span>Davenport</span><b>Parcel flagged known or suspected septic</b></li>}
            </>}
            {po.hydrant && <li className="q"><span>Nearest Toho hydrant</span><b>{po.hydrant.feet < 1 ? 'On the lot' : `${Math.round(po.hydrant.feet)} ft`}{po.hydrant.id ? ` · ${po.hydrant.id}` : ''}</b></li>}
            {po.polkHydrant && <li className="q"><span>Fire hydrant (Polk County GIS)</span><b>Within about {po.polkHydrant.within} ft of the lot centre</b></li>}
            {po.lineExt && <li className="q"><span>Toho Poinciana line extension</span><b>{[po.lineExt.project ? `Project ${po.lineExt.project}${po.lineExt.assigned ? '' : ' (related)'}` : po.lineExt.assigned ? 'Assigned to a project' : 'Not yet assigned to a project', po.lineExt.status, po.lineExt.ciac && po.lineExt.ciac !== 'Neither' ? `extension fees (CIAC) for ${po.lineExt.ciac === 'Both Water and Sewer' ? 'water and sewer' : po.lineExt.ciac.toLowerCase()}` : po.lineExt.ciac === 'Neither' ? 'no extension fees listed' : '', po.lineExt.metersReleased ? 'meters released' : 'meters not yet released'].filter(Boolean).join(' · ')}</b></li>}
          </ul>
          <p className="detail-foot">Neither Toho Water Authority nor Polk County Utilities publishes pipe maps (their network folders ask for a login), so no water or sewer mains are shown except in Davenport. Polk-side Poinciana and Haines City have no public provider layer, so a missing block is not proof of no service. Service areas do not guarantee a line reaches the lot. Confirm availability and any connection or assessment charges with the utility, and see the Health Department block for sewer or septic status. Polk County GIS’s hydrant layer (all owners) answers location queries but returns no coordinates, so that row is a distance band from the lot centre, not an exact distance. The Poinciana line-extension rows come from Toho’s public program map (published by its consultant, Stantec): a lot in a project may owe contribution-in-aid-of-construction (CIAC) fees before it can connect. Sources: Toho Water Authority GIS, Polk County GIS, City of Davenport, Toho line-extension program.</p>
        </div>}
        {tb && <div className="pb-util">
          <b>{tb.pasco ? 'Pasco County utilities' : 'Hillsborough County / Tampa utilities'}</b>
          <ul>
            {tb.pasco && <>
              <li className="q"><span>Water provider</span><b>{tb.pasco.water || 'Not in a mapped water service area'}{tb.pasco.phone ? ` · ${tb.pasco.phone}` : ''}</b></li>
              <li className="q"><span>Nearest fire hydrant</span><b>{tb.pasco.hydrant ? `${tb.pasco.hydrant.feet < 1 ? 'On the lot' : `${Math.round(tb.pasco.hydrant.feet)} ft`}${tb.pasco.hydrant.id ? ` · ${tb.pasco.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
              {tb.pasco.septicProgram && <li className="q"><span>Septic-to-sewer program</span><b>Parcel listed as eligible (Pasco County Utilities)</b></li>}
            </>}
            {tb.hillsborough && <>
              <li className="q"><span>Water service area</span><b>{tb.hillsborough.tampaWater || 'Not mapped'}{tb.hillsborough.countyWater ? ` · ${tb.hillsborough.countyWater}` : ''}</b></li>
              <li className="q"><span>Sewer service area</span><b>{tb.hillsborough.tampaSewer || 'Not mapped'}</b></li>
              <li className="q"><span>City of Tampa sewer main</span><b>{tb.hillsborough.sewerMain ? `${tb.hillsborough.sewerMain.feet < 1 ? 'Touches the lot' : `${Math.round(tb.hillsborough.sewerMain.feet)} ft from the lot`}${tb.hillsborough.sewerMain.size ? ` · ${tb.hillsborough.sewerMain.size} in` : ''}${tb.hillsborough.sewerMain.material ? ` ${tb.hillsborough.sewerMain.material}` : ''} · ${tb.hillsborough.sewerMain.kind}` : 'None mapped within about 500 ft'}</b></li>
              <li className="q"><span>Nearest fire hydrant</span><b>{tb.hillsborough.hydrant ? `${tb.hillsborough.hydrant.feet < 1 ? 'On the lot' : `${Math.round(tb.hillsborough.hydrant.feet)} ft`}${tb.hillsborough.hydrant.owner ? ` · ${tb.hillsborough.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>
            </>}
          </ul>
          <p className="detail-foot">Pasco publishes water service areas and hydrants but no sewer areas or pipe maps. Hillsborough County’s own pipe maps are not reachable, so sewer mains shown are the City of Tampa’s only; “none mapped” in county areas does not mean no pipe. Water service areas are not proof a line reaches the lot. Confirm availability and any charges with the utility, and see the Health Department block for sewer or septic status. Sources: Pasco County Utilities GIS, Hillsborough County GIS, City of Tampa GIS.</p>
        </div>}
        {co && <div className="pb-util">
          <b>Collier County utilities</b>
          <ul>
            <li className="q"><span>County water-sewer district</span><b>{co.countyWater ? 'Inside the Collier County Water-Sewer District' : 'Outside the county district (wells and septic are common)'}</b></li>
            <li className="q"><span>County wastewater service area</span><b>{co.wastewater ? `${co.wastewater[0] + co.wastewater.slice(1).toLowerCase()} service area` : 'Not in a county wastewater service area'}</b></li>
            {co.city && <li className="q"><span>City utility</span><b>{co.city.name}{co.city.phone ? ` · ${co.city.phone}` : ''}</b></li>}
            {co.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{co.epa.name}{co.epa.population ? ` · serves about ${co.epa.population.toLocaleString()}` : ''}</b></li>}
            <li className="q"><span>Nearest fire hydrant</span><b>{co.hydrant ? `${co.hydrant.feet < 1 ? 'On the lot' : `${Math.round(co.hydrant.feet)} ft`}${co.hydrant.id ? ` · ${co.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Collier County does not publish water or sewer pipe maps, so no mains are shown. Being inside a service area does not mean a pipe reaches the lot; most of Golden Gate Estates is outside the district and relies on wells and septic. Confirm availability and any connection charges with Collier County Public Utilities or the city utility. Sources: Collier County Public Utilities GIS, Collier Sheriff’s Office hydrants, EPA water system areas.</p>
        </div>}
        {hi && <div className="pb-util">
          <b>Highlands County utilities</b>
          <ul>
            <li className="q"><span>Sewer service area</span><b>{hi.sewer || 'Not in a mapped sewer service area (many Highlands subdivisions are on septic)'}</b></li>
            {hi.district && <li className="q"><span>Special taxing district</span><b>{hi.district} · extra assessments may apply</b></li>}
            {hi.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{hi.epa.name}</b></li>}
            <li className="q"><span>Nearest fire hydrant</span><b>{hi.hydrant ? `${hi.hydrant.feet < 1 ? 'On the lot' : `${Math.round(hi.hydrant.feet)} ft`}${hi.hydrant.utility ? ` · ${hi.hydrant.utility}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Highlands County publishes no water pipe or service-area maps, and the state’s water layer misplaces Sebring’s system, so the water-system row can be missing in Sebring (the hydrant’s utility name is a better hint there). Hydrant records are a compiled 2018-era layer. A service area does not mean a line reaches the lot. Confirm availability and charges with the utility; check the Health Department block for sewer or septic status. Sources: Highlands County GIS, EPA water system areas.</p>
        </div>}
        {mte && <div className="pb-util">
          <b>Manatee County utilities</b>
          <ul>
            <li className="q"><span>Water main</span><b>{mte.waterMain ? fmtLine(mte.waterMain) : 'None mapped within about 500 ft'}</b></li>
            <li className="q"><span>{mte.sewerMain?.force ? 'Sewer force main' : 'Sewer main'}</span><b>{mte.sewerMain ? fmtLine(mte.sewerMain) : 'None mapped within about 500 ft'}</b></li>
            {mte.reclaimMain && <li className="q"><span>Reclaimed water main</span><b>{fmtLine(mte.reclaimMain)}</b></li>}
            <li className="q"><span>Nearest fire hydrant</span><b>{mte.hydrant ? `${mte.hydrant.feet < 1 ? 'On the lot' : `${Math.round(mte.hydrant.feet)} ft`}` : 'None within about 500 ft'}</b></li>
            {mte.sewerDistrict && <li className="q"><span>Sewer district</span><b>{mte.sewerDistrict}</b></li>}
            {mte.bradentonWaterOnly && <li className="q"><span>City of Bradenton</span><b>Inside the city’s water-only service area</b></li>}
            {mte.bradenRiver && <li className="q"><span>Braden River service area</span><b>Inside</b></li>}
            {mte.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{mte.epa.name}</b></li>}
          </ul>
          <p className="detail-foot">Mains are the County’s own; city-owned and private systems (Bradenton, Palmetto, Longboat Key, private developments) are not all mapped, so “none mapped” does not mean no pipe. A main near the lot does not guarantee a connection; confirm availability and charges with Manatee County Utilities. See the Health Department block for sewer or septic status. Sources: Manatee County GIS, City of Bradenton, EPA water system areas.</p>
        </div>}
        {vm && <div className="pb-util">
          <b>{vm.region === 'volusia' ? 'Volusia County utilities' : 'Martin County utilities'}</b>
          <ul>
            {vm.areas.map((a, i) => <li key={i} className="q"><span>Service area</span><b>{a.provider}{a.area && a.area !== a.provider ? ` · ${a.area}` : ''} · {VO_TYPE_LABEL[a.type]}</b></li>)}
            {vm.region === 'volusia' && !vm.areas.length && <li className="q"><span>Service area</span><b>Not in a mapped water or sewer service area (wells and septic are common)</b></li>}
            {vm.portOrange && <>
              <li className="q"><span>Port Orange water main</span><b>{vm.portOrange.waterMain && vm.portOrange.waterMain.feet <= 500 ? fmtLine(vm.portOrange.waterMain) : 'None mapped within about 500 ft'}</b></li>
              <li className="q"><span>Port Orange {vm.portOrange.sewerMain?.force ? 'sewer force main' : 'sewer main'}</span><b>{vm.portOrange.sewerMain && vm.portOrange.sewerMain.feet <= 500 ? fmtLine(vm.portOrange.sewerMain) : 'None mapped within about 500 ft'}</b></li>
              <li className="q"><span>Port Orange hydrant</span><b>{vm.portOrange.hydrant ? `${vm.portOrange.hydrant.feet < 1 ? 'On the lot' : `${Math.round(vm.portOrange.hydrant.feet)} ft`}` : 'None within about 500 ft'}</b></li>
            </>}
            {vm.region === 'martin' && <li className="q"><span>City of Stuart utilities</span><b>{vm.stuart ? 'Inside the city’s utility boundary' : 'Outside the City of Stuart’s utility boundary'}</b></li>}
            {vm.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{vm.epa.name}{vm.epa.population ? ` · serves about ${vm.epa.population.toLocaleString()}` : ''}</b></li>}
          </ul>
          <p className="detail-foot">{vm.region === 'volusia' ? 'Volusia County publishes service areas by provider (some from 2016 maps) and, apart from the City of Port Orange, no pipe maps, so a service area does not mean a line reaches the lot.' : 'Martin County Utilities’ maps are not available outside its network and the South Florida Water Management District’s layers block browser access, so only the City of Stuart’s boundary and the EPA water system are shown; “outside” does not mean no service.'} See the Health Department block for sewer or septic status, and confirm availability and charges with the utility. Sources: {vm.region === 'volusia' ? 'Volusia County GIS, City of Port Orange, EPA water system areas.' : 'City of Stuart, EPA water system areas.'}</p>
        </div>}
        {rf && <div className="pb-util">
          <b>{rf.region.label} utilities</b>
          <ul>
            {rf.sjrwmd.map((w, i) => <li key={i} className="q"><span>Water supply area (SJRWMD)</span><b>{w.name}{w.category ? ` · ${w.category.toLowerCase()} utility` : ''}</b></li>)}
            {rf.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{rf.epa.name}{rf.epa.population ? ` · serves about ${rf.epa.population.toLocaleString()}` : ''}</b></li>}
            {!rf.epa && !rf.sjrwmd.length && <li className="q"><span>Public water system</span><b>None mapped here (wells are likely)</b></li>}
            {rf.veroWater && <li className="q"><span>City of Vero Beach water</span><b>Inside the city’s water service area</b></li>}
            {rf.vero && <li className="q"><span>{rf.vero.city || 'City'} sewer record</span><b>{rf.vero.citySewer === 'Yes' ? 'City sewer: yes' : rf.vero.citySewer === 'No' ? 'City sewer: no' : 'City sewer: not applicable'}{rf.vero.stepInstalled ? ' · STEP system installed' : rf.vero.stepEligible ? ' · eligible for a STEP system' : ''}</b></li>}
            {rf.sewerProject && <li className="q"><span>Septic-to-sewer project</span><b>{rf.sewerProject.name} · {rf.sewerProject.status}{rf.sewerProject.year ? ` ${rf.sewerProject.year}` : ''}</b></li>}
            {rf.sewerProgram && <li className="q"><span>Sewer connection program</span><b>Sewer may be available (Indian River County Sewer Connection Assistance Program)</b></li>}
            {rf.region.id === 'pu' && <li className="q"><span>Water main (Palatka area)</span><b>{rf.putnamMain ? `${rf.putnamMain.feet < 1 ? 'On the lot' : `${Math.round(rf.putnamMain.feet)} ft`}${rf.putnamMain.size ? ` · ${rf.putnamMain.size} in` : ''}${rf.putnamMain.material ? ` ${rf.putnamMain.material}` : ''}` : 'None mapped within about 500 ft'}</b></li>}
            {rf.msbu && <li className="q"><span>Assessment district</span><b>{rf.msbu} · extra assessments may apply</b></li>}
          </ul>
          <p className="detail-foot">{rf.region.label} publishes {rf.region.id === 'ir' ? 'septic-to-sewer projects and, for the City of Vero Beach, sewer-service parcels and STEP sewer mains, but no county water or sewer pipe maps' : rf.region.id === 'pu' ? 'water mains only for the Palatka area, and no sewer maps' : rf.region.id === 'hg' ? 'assessment districts only, and no utility maps' : 'no utility maps that a browser can use'}. Water system areas come from the EPA and water-district datasets and are approximate; an area does not mean a line reaches the lot. Where nothing is mapped, wells and septic are common. See the Health Department block for sewer or septic status, and confirm availability and charges with the utility. Sources: EPA water system areas, St. Johns River WMD, Indian River County, City of Vero Beach, Putnam County GIS, Hendry County GIS.</p>
        </div>}
        {ph && <div className="pb-util">
          <b>{ph.region.label} utilities</b>
          <ul>
            {ph.waterProvider && <li className="q"><span>{ph.region.id === 'bay' ? 'Exclusive utility service area' : ph.region.id === 'escambia' ? 'Water franchise (ECUA map)' : 'Water franchise (nearest hydrant)'}</span><b>{ph.waterProvider}</b></li>}
            {ph.sewerProvider && <li className="q"><span>Sewer franchise</span><b>{ph.sewerProvider.name}{ph.sewerProvider.phone ? ` · ${ph.sewerProvider.phone}` : ''}</b></li>}
            {ph.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{ph.epa.name}{ph.epa.population ? ` · serves about ${ph.epa.population.toLocaleString()}` : ''}</b></li>}
            {!ph.epa && !ph.waterProvider && <li className="q"><span>Public water system</span><b>None mapped here (wells are likely)</b></li>}
            {ph.region.id === 'bay' && <li className={ph.waterMain && ph.waterMain.feet <= 30 ? 'ok' : 'q'}><span>Water main</span><b>{ph.waterMain ? fmtLine(ph.waterMain) : 'None mapped within about 500 ft'}</b></li>}
            {(ph.region.id === 'bay' || ph.sewerMain) && <li className={ph.sewerMain && ph.sewerMain.feet <= 30 ? 'ok' : 'q'}><span>Sewer main</span><b>{ph.sewerMain ? fmtLine(ph.sewerMain) : 'None mapped within about 500 ft'}</b></li>}
            {['bay', 'escambia', 'santarosa'].includes(ph.region.id) && <li className="q"><span>Nearest fire hydrant</span><b>{ph.hydrant ? `${ph.hydrant.feet < 1 ? 'On the lot' : `${Math.round(ph.hydrant.feet)} ft`}${ph.hydrant.owner ? ` · ${ph.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>}
            {ph.sewerProject && <li className="q"><span>ECUA sewer expansion project</span><b>{ph.sewerProject.name} · {ph.sewerProject.status}{ph.sewerProject.year ? ` · ${ph.sewerProject.year}` : ''}</b></li>}
            {ph.septicPermit && <li className="q"><span>Septic permit on record</span><b>Health Department septic permit at this spot · sewer available when permitted: {ph.septicPermit.sewerAvailable.toLowerCase()}</b></li>}
          </ul>
          <p className="detail-foot">{ph.region.id === 'bay' ? 'Bay County GIS publishes the county, Callaway, Lynn Haven, Parker, Springfield and Panama City Beach water and sewer lines, each tagged with its owner; the City of Panama City’s own mains are not in it, so “none mapped” there does not mean no pipe. The service area is the county’s exclusive-provider map. Septic permits come from the Health Department’s watershed septic list.' : ph.region.id === 'escambia' ? 'Emerald Coast Utilities Authority publishes water franchise areas, its sewer expansion projects and hydrants, but no pipe maps. “No service” franchise areas rely on wells.' : ph.region.id === 'santarosa' ? 'Santa Rosa County publishes sewer franchise areas and county-wide hydrants tagged with the water franchise; sewer mains come from Pace Water System and the City of Gulf Breeze only. Holley-Navarre, Milton and other utilities’ lines are not usable.' : `${ph.region.label} publishes no utility layers this atlas can use${ph.region.id === 'okaloosa' ? ' (Okaloosa’s water network and service-area services were down or not started when tested)' : ''}, so only the EPA water system is shown.`} A main or franchise nearby does not mean a connection is allowed or paid for. See the Health Department block for sewer or septic status, and confirm availability and charges with the utility. Sources: {ph.region.id === 'bay' ? 'Bay County GIS, ' : ph.region.id === 'escambia' ? 'ECUA, ' : ph.region.id === 'santarosa' ? 'Santa Rosa County GIS, ' : ''}EPA water system areas.</p>
        </div>}
        {sjc && <div className="pb-util">
          <b>{sjc.county === 'stjohns' ? 'St. Johns County utilities' : 'Clay County utilities'}</b>
          <ul>
            {sjc.zone && <li className="q"><span>Utility zone</span><b>{sjc.zone.name}{sjc.zone.phone ? ` · ${sjc.zone.phone}` : ''}</b></li>}
            {sjc.county === 'stjohns' && !sjc.zone && <li className="q"><span>Utility zone</span><b>Not in a mapped utility zone (wells and septic are common)</b></li>}
            {sjc.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{sjc.epa.name}{sjc.epa.population ? ` · serves about ${sjc.epa.population.toLocaleString()}` : ''}</b></li>}
            {sjc.county === 'clay' && !sjc.epa && <li className="q"><span>Public water system</span><b>None mapped here (wells are likely)</b></li>}
            {sjc.staugustine && <>
              <li className="q"><span>City of St. Augustine</span><b>{sjc.staugustine.inArea ? 'Inside the city’s utility service area' : 'Outside the city’s utility service area'}</b></li>
              <li className={sjc.staugustine.sewerMain && sjc.staugustine.sewerMain.feet <= 30 ? 'ok' : 'q'}><span>City sewer main</span><b>{sjc.staugustine.sewerMain ? fmtLine(sjc.staugustine.sewerMain) : 'None mapped within about 500 ft'}</b></li>
            </>}
            {sjc.county === 'stjohns' && <li className="q"><span>Nearest fire hydrant</span><b>{sjc.hydrant ? `${sjc.hydrant.feet < 1 ? 'On the lot' : `${Math.round(sjc.hydrant.feet)} ft`}${sjc.hydrant.owner ? ` · ${sjc.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>}
          </ul>
          <p className="detail-foot">{sjc.county === 'stjohns' ? 'St. Johns County GIS publishes the utility zones (which utility serves where) and fire hydrants, but the county Utility Department’s pipe network is not public; the City of St. Augustine publishes its sewer mains. A zone does not mean a line reaches the lot.' : 'Clay County Utility Authority publishes no maps a browser can use, so only the EPA water system is shown; it is approximate and does not mean a line reaches the lot.'} See the Health Department block for sewer or septic status, and confirm availability and charges with the utility. Sources: {sjc.county === 'stjohns' ? 'St. Johns County GIS, City of St. Augustine, ' : ''}EPA water system areas.</p>
        </div>}
        {lk && <div className="pb-util">
          <b>Lake County utilities</b>
          <ul>
            {lk.water.map((w, i) => <li key={i} className="q"><span>Water service area</span><b>{w.name}{w.agency && w.agency !== w.name ? ` · ${w.agency}` : ''}{w.phone ? ` · ${w.phone}` : ''}</b></li>)}
            {!lk.water.length && <li className="q"><span>Water service area</span><b>Not in a mapped water service area</b></li>}
            {lk.epa && <li className="q"><span>Public water system (EPA, approximate)</span><b>{lk.epa.name}</b></li>}
            <li className="q"><span>Nearest fire hydrant</span><b>{lk.hydrant ? `${lk.hydrant.feet < 1 ? 'On the lot' : `${Math.round(lk.hydrant.feet)} ft`}${lk.hydrant.owner ? ` · ${lk.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Lake County publishes water service areas and hydrants, but no sewer areas or pipe maps, and Leesburg’s own maps are not available to browsers or are login-protected. A service area does not mean a line reaches the lot. See the Health Department block for sewer or septic status, and confirm availability and charges with the utility. Sources: Lake County GIS, EPA water system areas.</p>
        </div>}
        {hn && <div className="pb-util">
          <b>Hernando County utilities</b>
          <ul>
            <li className="q"><span>County utility service area</span><b>{hn.service || 'Not in a county service area'}</b></li>
            {hn.brooksville && <li className="q"><span>City of Brooksville</span><b>Inside the City of Brooksville’s first right to serve</b></li>}
            {hn.electric && <li className="q"><span>Electric provider</span><b>{hn.electric}</b></li>}
          </ul>
          <p className="detail-foot">Service areas show where Hernando County Utilities (or the City of Brooksville) provides or plans service, not where pipes run. “Water service only” means no county sewer; those lots are usually on septic (see the Health Department block). The county’s pipe maps are not available to this atlas, so no mains or hydrants are shown. Confirm availability and any connection or assessment charges with the utility. Source: Hernando County Property Appraiser GIS.</p>
        </div>}
        {mn && <div className="pb-util">
          <b>Marion County utilities</b>
          <ul>
            {mn.areas.map((a, i) => <li key={i} className="q"><span>Serving utility</span><b>{a.utility}{a.area ? ` · ${a.area}` : ''}{a.water || a.sewer ? ` · water ${a.water || 'not listed'}, sewer ${a.sewer || 'not listed'}` : ''}{a.electric ? ` · electric ${a.electric}` : ''}</b></li>)}
            <li className={mn.nearWater ? 'ok' : 'q'}><span>Water infrastructure</span><b>{mn.nearWater ? 'Within about 500 ft of mapped water utility infrastructure' : 'Not within the county’s 500-ft water infrastructure buffer'}</b></li>
            {mn.hydrant && <li className="q"><span>Ocala Fire Rescue hydrant</span><b>{mn.hydrant.feet < 1 ? 'On the lot' : `${Math.round(mn.hydrant.feet)} ft`}{mn.hydrant.address ? ` · ${mn.hydrant.address}` : ''}</b></li>}
          </ul>
          <p className="detail-foot">From Marion County GIS’s utility service areas: the utility mapped for the area and whether the county lists water and sewer there. It does not show pipes or prove a line reaches the lot, and the county’s pipe maps are not available to this atlas. Many Marion Oaks lots are on septic even where sewer is listed (see the Health Department block), so confirm availability and any charges with the utility. The 500-ft buffer is Marion County GIS’s own layer around water infrastructure. It does not appear to include the City of Ocala’s system (downtown Ocala tested outside it), so “not within” is not proof of no water. Hydrants are Ocala Fire Rescue’s (Ocala area only).</p>
        </div>}
        {pc && <div className="pb-util">
          <b>City of Palm Coast utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{pc.inCity ? 'Inside the City of Palm Coast' : 'Outside the City of Palm Coast'}</b></li>
            <li className="q"><span>Nearest fire hydrant</span><b>{pc.hydrant ? `${pc.hydrant.feet < 1 ? 'On the lot' : `${Math.round(pc.hydrant.feet)} ft`}${pc.hydrant.id ? ` · ${pc.hydrant.id}` : ''}${pc.hydrant.owner ? ` · ${pc.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Palm Coast Utility serves water, wastewater and reclaimed water inside the city. The city’s water and sewer pipe maps are not public (its utility map services ask for a login), so no mains are shown; hydrants are the only public utility layer. A hydrant nearby is not proof of a sewer or reclaimed-water line, so confirm service and any connection charges with Palm Coast Utility (see the Health Department block for the sewer or septic status of neighbouring homes). Source: City of Palm Coast GIS.</p>
        </div>}
        {fw && <div className="pb-util">
          <b>Sewer or septic · public water or well</b>
          <ul>
            {fw.own && fw.own.built && <>
              <li className="q"><span>This parcel · wastewater</span><b>{fw.own.sewer}{fw.own.sewerSource ? ` · ${fw.own.sewerSource}` : ''}</b></li>
              <li className="q"><span>This parcel · drinking water</span><b>{fw.own.water}{fw.own.waterSource && fw.own.waterSource !== fw.own.sewerSource ? ` · ${fw.own.waterSource}` : ''}</b></li>
            </>}
            {fw.own && !fw.own.built && <li className="q"><span>This parcel</span><b>Not built, so the state has no sewer or water record for it</b></li>}
            {fw.nearby.built > 0 && <>
              <li className="q"><span>Built parcels nearby ({fw.nearby.built})</span><b>{fw.nearby.sewer} on central sewer · {fw.nearby.septic} on septic</b></li>
              <li className="q"><span>Nearby drinking water</span><b>{fw.nearby.publicWater} public · {fw.nearby.well} private well</b></li>
            </>}
            {fw.nearby.built === 0 && <li className="q"><span>Built parcels nearby</span><b>None within about 450 ft</b></li>}
          </ul>
          <p className="detail-foot">Estimates from the Florida Department of Health’s Water Management Inventory, built from utility, local-government and health-department records. “Known” comes from a record for that parcel; “likely” is inferred. Vacant lots carry no value, so the nearby count is the best guide to what a vacant lot would face, and it is not proof that service reaches it.{fw.city === 'PALM COAST' ? ' Palm Coast Utility serves water, wastewater and reclaimed water; the city publishes a reclaimed-water map (PDF) but no pipe maps, so confirm availability with Palm Coast Utility.' : ''}{fw.city === 'DELTONA' ? ' Deltona’s Maps page offers a Water Service Map as a PDF, but no water or sewer line maps are published. Much of Deltona is on septic, so confirm availability with the City of Deltona.' : ''}</p>
        </div>}
        {np && <div className="pb-util">
          <b>North Port utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{np.inCity ? 'Inside the City of North Port' : 'Outside the City of North Port'}</b></li>
            {np.serviceArea && <li className="q"><span>Utility service area</span><b>{np.serviceArea}</b></li>}
            <li className="q"><span>Water availability zone</span><b>{np.waterZone ? 'Inside' : 'Outside'}</b></li>
            <li className="q"><span>Sewer availability zone</span><b>{np.sewerZone ? 'Inside' : 'Outside'}</b></li>
            {([['Water main', np.waterMain], ['Sewer main', np.sewerMain]] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`}${m.size ? ` · ${m.size} in` : ''}${m.kind ? ` · ${m.kind.toLowerCase()}` : ''}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Nearest fire hydrant</span><b>{np.hydrant ? `${np.hydrant.feet < 1 ? 'On the lot' : `${Math.round(np.hydrant.feet)} ft`}${np.hydrant.id ? ` · ${np.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Distances run from the lot outline to the lines North Port Utilities has mapped. Much of North Port still has no city water or sewer (wells and septic), so “none mapped” is common. A main nearby does not guarantee a connection is allowed or paid for. Confirm availability and any assessments with North Port Utilities. Source: City of North Port GIS.</p>
        </div>}
        {chc && <div className="pb-util">
          <b>Charlotte County utilities</b>
          <ul>
            {chc.puntaGorda && <li className="q"><span>City limits</span><b>Inside the City of Punta Gorda (its own utility)</b></li>}
            <li className="q"><span>Water service area</span><b>{chc.waterArea || 'Not in a mapped service area'}</b></li>
            <li className="q"><span>Sewer service area</span><b>{chc.sewerArea || 'Not in a mapped service area'}</b></li>
            {([['Water main', chc.waterMain], ['Sewer main', chc.sewerMain], ['Reclaimed water main', chc.reclaimMain]] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`}${m.size ? ` · ${m.size} in` : ''}${m.material && m.material !== 'Unknown' ? ` ${m.material}` : ''}${label === 'Sewer main' && m.kind ? ` · ${m.kind.toLowerCase()}` : ''}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Nearest fire hydrant</span><b>{chc.hydrant ? `${chc.hydrant.feet < 1 ? 'On the lot' : `${Math.round(chc.hydrant.feet)} ft`}${chc.hydrant.id ? ` · ${chc.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
            {chc.otherHydrant && <li className="q"><span>Closer hydrant (other utility)</span><b>{chc.otherHydrant.feet < 1 ? 'On the lot' : `${Math.round(chc.otherHydrant.feet)} ft`} · {chc.otherHydrant.utility}</b></li>}
            {chc.msbu && <li className="q"><span>Water / wastewater MSBU</span><b>{chc.msbu} (assessment area)</b></li>}
          </ul>
          <p className="detail-foot">Distances run from the lot outline to Charlotte County Utilities lines. The county says the sewer type (gravity, low-pressure or vacuum) depends on where the lot is and cannot be chosen, and its map does not include projects under construction or design. A main nearby does not guarantee a connection is allowed or paid for. A water or wastewater MSBU means the lot is in an expansion area that carries (or carried) a utility assessment on the tax bill. Confirm with Charlotte County Utilities. Sources: Charlotte County GIS, Charlotte County Utilities.</p>
        </div>}
        {psl && <div className="pb-util">
          <b>{psl.city === 'Port St. Lucie' ? 'Port St. Lucie utilities' : 'St. Lucie County utilities'}</b>
          <ul>
            {psl.city && <li className="q"><span>City limits</span><b>Inside {psl.city}</b></li>}
            <li className="q"><span>Utility serving this area</span><b>{psl.areas.length ? psl.areas.join(' · ') : 'No county utility area mapped'}</b></li>
            {psl.serviceAreas.length > 0 && <li className="q"><span>Utility service-area boundary</span><b>{psl.serviceAreas.join(' · ')}</b></li>}
            <li className="q"><span>Urban Service Boundary</span><b>{psl.urbanService ? 'Inside (where the county plans central water and sewer)' : 'Outside (rural area: wells and septic are typical)'}</b></li>
            <li className="q"><span>Nearest fire hydrant</span><b>{psl.hydrant ? `${psl.hydrant.feet < 1 ? 'On the lot' : `${Math.round(psl.hydrant.feet)} ft`}${psl.hydrant.id ? ` · ${psl.hydrant.id}` : ''}${psl.hydrant.owner ? ` · ${psl.hydrant.owner}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Neither the City of Port St. Lucie nor St. Lucie County publishes water or sewer pipe maps, so no mains are shown. This lists which utility the county maps as serving the area, plus the nearest hydrant. “Serving this area” is not proof that a line reaches the lot. Confirm water and sewer availability, and any connection or assessment charges, with Port St. Lucie Utility Systems (772-873-6400) or the serving utility. Source: St. Lucie County GIS.</p>
        </div>}
        {lee && (lee.franchise.water || lee.franchise.sewer) && <div className="pb-util">
          <b>Water and sewer provider (Lee County)</b>
          <ul>
            {lee.franchise.lamsid && <li className="q"><span>Lehigh Acres</span><b>Inside the Lehigh Acres Municipal Services Improvement District</b></li>}
            <li className="q"><span>Water franchise</span><b>{lee.franchise.water ? `${lee.franchise.water.name}${lee.franchise.water.phone ? ` · ${lee.franchise.water.phone}` : ''}` : 'None mapped'}</b></li>
            <li className="q"><span>Wastewater franchise</span><b>{lee.franchise.sewer ? `${lee.franchise.sewer.name}${lee.franchise.sewer.phone ? ` · ${lee.franchise.sewer.phone}` : ''}` : 'None mapped'}</b></li>
          </ul>
          <p className="detail-foot">The utility holding the franchise for the area, from Lee County GIS. A franchise does not mean a pipe reaches the lot: much of Lehigh Acres has no sewer yet, and some lots have assessments or connection charges. Only Lee County Utilities lines are mapped in this atlas, so for other providers call the number above to confirm service, availability and any amounts owed.</p>
        </div>}
        {lee?.city && <div className="pb-util">
          <b>{lee.city} utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>Inside the {lee.city}</b></li>
          </ul>
          <p className="detail-foot">{lee.city === 'City of Cape Coral' ? 'Cape Coral runs its own water, sewer and irrigation (reclaimed water) utility, and its utility maps are not public, so no pipe lines are shown here. Many Cape Coral lots carry utility assessments and connection charges that depend on the lot’s service area, and the city’s Utilities Extension Project (North 1, 3, 5 and 6 areas, in construction, design or study) will assess more. Use the city’s “Find Your Future Utilities Extension Area” tool, and confirm availability and any amounts owed with Cape Coral Utilities (the extension project line is 833-227-3837) before buying.' : 'This city may run its own water and sewer utility, or buy from Lee County Utilities. Confirm with the city before buying.'} Source: Lee County GIS (city limits).</p>
        </div>}
        {lee?.lcu && <div className="pb-util">
          <b>Lee County Utilities</b>
          <ul>
            <li className="q"><span>Water service area</span><b>{lee.lcu.waterArea ? 'Inside the LCU water service area' : 'Outside the LCU water service area'}</b></li>
            <li className="q"><span>Sewer service area</span><b>{lee.lcu.sewerArea ? 'Inside the LCU sewer service area' : 'Outside the LCU sewer service area'}</b></li>
            {([['Water main', lee.lcu.waterMain], ['Sewer main', lee.lcu.sewerMain], ['Reclaimed water main', lee.lcu.reclaimMain]] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`}${[m.size ? ` · ${m.size} in` : '', m.material && m.material !== 'UNK' ? ` ${m.material}` : '', 'force' in m && m.force ? ' · force main' : ''].join('')}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Nearest fire hydrant</span><b>{lee.lcu.hydrant ? `${lee.lcu.hydrant.feet < 1 ? 'On the lot' : `${Math.round(lee.lcu.hydrant.feet)} ft`}${lee.lcu.hydrant.id ? ` · ${lee.lcu.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Distances run from the lot outline to Lee County Utilities lines. Cape Coral, Fort Myers and other cities and private systems run their own utilities, so LCU lines are mostly outside city limits. A main nearby does not guarantee a connection is allowed or paid for. Sewer laterals and lines shared with neighbours may be counted. Confirm with Lee County Utilities. Source: Lee County GIS.</p>
        </div>}
        {cb && cb !== 'loading' && <div className="pb-util">
          <b>City of Cocoa Beach utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{cb.inCity ? 'Inside the City of Cocoa Beach' : 'Outside the City of Cocoa Beach'}</b></li>
            {([['Water main', cb.waterMain, 'water main'], ['Sewer main', cb.sewerMain, 'sewer main'], ['Reclaimed water line', cb.reclaimMain, 'reclaimed line']] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`}${[m.size ? ` · ${m.size} in` : '', m.material && m.material !== 'UNK' ? ` ${m.material}` : ''].join('')}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Water meter on the lot</span><b>{cb.meters ? `Yes${cb.meters.count > 1 ? ` (${cb.meters.count})` : ''}${cb.meters.size ? ` · ${cb.meters.size / 100} in` : ''}` : 'None on record'}</b></li>
            <li className="q"><span>Reclaimed water zone</span><b>{cb.reclaimZone ? 'Inside a reclaimed water phase area' : 'Not in a mapped phase area'}</b></li>
            <li className="q"><span>Nearest fire hydrant</span><b>{cb.hydrant ? `${cb.hydrant.feet < 1 ? 'On the lot' : `${Math.round(cb.hydrant.feet)} ft`}${cb.hydrant.id ? ` · ${cb.hydrant.id}` : ''}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Distances run from the lot outline to the lines the City of Cocoa Beach has mapped. A main nearby does not guarantee a connection is allowed or paid for. Cocoa Beach buys its drinking water from the City of Cocoa, so the Cocoa block below may also show a customer record. Confirm with Cocoa Beach Public Works. Source: City of Cocoa Beach GIS.</p>
        </div>}
        {(bcity === 'WEST MELBOURNE' || bcity === 'CAPE CANAVERAL') && <div className="pb-util">
          <b>{bcity === 'WEST MELBOURNE' ? 'City of West Melbourne' : 'City of Cape Canaveral'} utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>Inside the {bcity === 'WEST MELBOURNE' ? 'City of West Melbourne' : 'City of Cape Canaveral'}</b></li>
            <li className="q"><span>Water and sewer lines</span><b>Not published by the city</b></li>
          </ul>
          <p className="detail-foot">{bcity === 'WEST MELBOURNE' ? 'West Melbourne does not publish water, sewer or hydrant maps publicly. County maps put it inside the City of Melbourne’s water service area (see the Melbourne block). It is not inside a Melbourne or county sewer service area, so confirm sewer with West Melbourne Public Works.' : 'Cape Canaveral does not publish water, sewer or hydrant maps publicly. County maps put it inside the City of Cocoa’s water service area (see the Cocoa block when a customer record exists). No county sewer area covers it, so confirm sewer with Cape Canaveral Public Works.'} Source: Brevard County GIS (city boundaries).</p>
        </div>}
        {sb && <div className="pb-util">
          <b>City of Satellite Beach utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>Inside the City of Satellite Beach</b></li>
            <li className="q"><span>Water and sewer lines</span><b>Not published by the city</b></li>
          </ul>
          <p className="detail-foot">Satellite Beach does not run its own water or sewer maps publicly. The county’s service-area maps put the city inside the City of Melbourne’s water service area and Brevard County’s South Beaches sewer area; those blocks appear on this tab when they cover the parcel. Confirm with Satellite Beach Public Works. Source: City of Satellite Beach GIS (city boundary).</p>
        </div>}
        {bu && bu !== 'loading' && <div className="pb-util">
          <b>Brevard County Utility Services</b>
          <ul>
            {bu.areas.map(a => <li key={a.label} className="ok"><span>{a.kind === 'sewer' ? 'Sewer service area' : 'Water service area'}</span><b>{a.label}</b></li>)}
          </ul>
          <p className="detail-foot">The parcel is inside this Brevard County Utility Services service area. That means the county is the utility for the area, not that a line reaches the lot. Confirm with Brevard County Utility Services. Source: Brevard County GIS.</p>
        </div>}
        {rl && rl !== 'loading' && <div className="pb-util">
          <b>City of Rockledge utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{rl.inCity ? 'Inside the City of Rockledge' : 'Outside the City of Rockledge'}</b></li>
            {rl.schedule && <li className="q"><span>Trash</span><b>{rl.schedule.trash || '—'}</b></li>}
            {rl.schedule && <li className="q"><span>Recycling · yard</span><b>{[rl.schedule.recycle, rl.schedule.yard].map(v => v || '—').join(' · ')}</b></li>}
            <li className="q"><span>Water and sewer lines</span><b>Not published by the city</b></li>
          </ul>
          <p className="detail-foot">Rockledge does not publish water, sewer or hydrant maps publicly. Many Rockledge parcels are on the City of Cocoa’s water customer list; when a parcel is, its Cocoa record appears in the Cocoa block. Confirm sewer and water with the City of Rockledge Public Works. Source: City of Rockledge GIS (city boundary, residential pickup schedule).</p>
        </div>}
        {mb && mb !== 'loading' && <div className="pb-util">
          <b>City of Melbourne utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{mb.inCity ? 'Inside the City of Melbourne' : 'Outside the City of Melbourne'}</b></li>
            <li className={mb.waterArea ? 'ok' : 'q'}><span>Water service area</span><b>{mb.waterArea ? 'Inside the Melbourne water service area' : 'Outside the Melbourne water service area'}</b></li>
            <li className={mb.sewerArea ? 'ok' : 'q'}><span>Sewer service area</span><b>{mb.sewerArea ? 'Inside the Melbourne sewer service area' : 'Outside the Melbourne sewer service area'}</b></li>
            {mb.waste && <li className="q"><span>Trash (zone {mb.waste.zone})</span><b>{mb.waste.trash}</b></li>}
            {mb.waste && <li className="q"><span>Recycling · yard · bulk</span><b>{[mb.waste.recycle, mb.waste.yard, mb.waste.bulk].join(' · ')}</b></li>}
          </ul>
          <p className="detail-foot">A service area means Melbourne is the utility that serves the area, not that a line reaches the lot. Melbourne does not publish its water and sewer line maps publicly, so mains and hydrants are not shown. Confirm with Melbourne Public Works &amp; Utilities. Sources: Brevard County GIS utility service areas; City of Melbourne GIS (solid waste zones, city boundary).</p>
        </div>}
        {tv && tv !== 'loading' && <div className="pb-util">
          <b>City of Titusville utilities</b>
          <ul>
            <li className="q"><span>City limits</span><b>{tv.inCity ? 'Inside the City of Titusville' : 'Outside the City of Titusville'}</b></li>
            {([['Water main', tv.waterMain], ['Sewer main', tv.sewerMain], ['Reclaimed water main', tv.reclaimMain]] as const).map(([label, m]) => <li key={label} className={m ? (m.feet <= 30 ? 'ok' : 'q') : 'q'}><span>{label}</span><b>{m ? `${m.feet < 1 ? 'Touches the lot' : `${Math.round(m.feet)} ft from the lot`} · ${[m.diameter ? `${m.diameter} in` : '', m.material, m.kind].filter(Boolean).join(' ')}` : 'None mapped within about 500 ft'}</b></li>)}
            <li className="q"><span>Water service line</span><b>{tv.waterLateral ? `Recorded on or touching the lot${tv.waterLateral.material ? ` (${tv.waterLateral.material})` : ''}` : 'None recorded on the lot'}</b></li>
            <li className="q"><span>Sewer lateral</span><b>{tv.sewerLateral ? `Recorded on or touching the lot${tv.sewerLateral.material ? ` (${tv.sewerLateral.material})` : ''}` : 'None recorded on the lot'}</b></li>
            <li className="q"><span>Nearest fire hydrant</span><b>{tv.hydrant ? `${tv.hydrant.feet < 1 ? 'On the lot' : `${Math.round(tv.hydrant.feet)} ft`} · ${tv.hydrant.id}` : 'None within about 500 ft'}</b></li>
          </ul>
          <p className="detail-foot">Distances run from the lot outline to the lines the City of Titusville has mapped. A main nearby does not guarantee a connection is allowed or paid for. Confirm with Titusville Utilities. Source: City of Titusville GIS (gis.titusville.com).</p>
        </div>}
        {cocoa && cocoa !== 'loading' && <div className="pb-util">
          <b>City of Cocoa utilities</b>
          <ul>
            <li className={cocoa.water.access ? 'ok' : 'q'}><span>Cocoa water</span><b>{cocoa.water.access ? `Customer record on file (${cocoa.water.where})` : cocoa.water.area ? 'Inside the water service area, no customer record' : 'Not on the city’s water list'}</b></li>
            <li className={cocoa.sewer.access ? 'ok' : cocoa.sewer.area ? 'q' : 'warn'}><span>Cocoa sewer</span><b>{cocoa.sewer.access ? `Customer record on file (${cocoa.sewer.where})` : cocoa.sewer.area ? 'Inside the sewer service area, no customer record' : 'Not on the city’s sewer list'}</b></li>
            <li className="q"><span>City limits</span><b>{cocoa.inCity ? 'Inside the City of Cocoa' : 'Outside the City of Cocoa'}</b></li>
            {cocoa.serviceLine && <li className={/lead|galvan/i.test(cocoa.serviceLine.customer) && !/non-lead/i.test(cocoa.serviceLine.customer) ? 'warn' : 'q'}><span>Water service line</span><b>Customer side: {cocoa.serviceLine.customer || 'Unknown'} · utility side: {cocoa.serviceLine.utility || 'Unknown'}</b></li>}
            {cocoa.waste && <li className="q"><span>Trash</span><b>{cocoa.waste.trash || '—'}</b></li>}
            {cocoa.waste && <li className="q"><span>Recycling · yard · bulk</span><b>{[cocoa.waste.recycle, cocoa.waste.yard, cocoa.waste.bulk].map(v => v || '—').join(' · ')}</b></li>}
          </ul>
          <p className="detail-foot">A “customer record” means the parcel is on the City of Cocoa’s water or sewer account list, not that a line is guaranteed at the lot. Confirm with Cocoa Utilities. Sources: City of Cocoa GIS (water and sewer access, waste collection, lead and copper service line inventory) and Brevard County GIS utility service areas.</p>
        </div>}
        {palmBay === 'loading' && <p className="detail-note">Checking the City of Palm Bay utilities map…</p>}
        {palmBay && palmBay !== 'loading' && <div className="pb-util">
          <b>City of Palm Bay utilities</b>
          <ul>
            {palmBay.unit && <li className={palmBay.unit.water === 'Yes' ? 'ok' : 'q'}><span>Water (city unit)</span><b>{palmBay.unit.water || 'No data'}</b></li>}
            {palmBay.unit && <li className={palmBay.unit.sewer === 'Yes' ? 'ok' : palmBay.unit.sewer === 'No' ? 'warn' : 'q'}><span>Sewer (city unit)</span><b>{palmBay.unit.sewer || 'No data'}</b></li>}
            {palmBay.unit && <li className="q"><span>Reclaimed water</span><b>{palmBay.unit.reclaimed || 'No data'}</b></li>}
            {palmBay.water && <li className={palmBay.water === 'Yes' ? 'ok' : 'warn'}><span>Water available</span><b>{palmBay.water}</b></li>}
            {palmBay.sewer && <li className={palmBay.sewer === 'Yes' ? 'ok' : 'warn'}><span>Sewer available</span><b>{palmBay.sewer}</b></li>}
            {palmBay.reclaimed && <li className="q"><span>Reclaimed available</span><b>{palmBay.reclaimed}</b></li>}
            {palmBay.unit && <li className="q"><span>Unit</span><b>{palmBay.unit.description || palmBay.unit.name}</b></li>}
            {palmBay.hydrant && <li className="q"><span>Nearest fire hydrant</span><b>{Math.round(palmBay.hydrant.feet)} ft{palmBay.hydrant.address ? ` · ${palmBay.hydrant.address}` : ''}{palmBay.hydrant.owner ? ` · ${palmBay.hydrant.owner}` : ''}{palmBay.hydrant.status ? ` (${palmBay.hydrant.status})` : ''}</b></li>}
            {!palmBay.hydrant && <li className="q"><span>Nearest fire hydrant</span><b>None within 800 ft</b></li>}
            {palmBay.trash && <li className="q"><span>Trash</span><b>{palmBay.trash.trash}</b></li>}
            {palmBay.trash && <li className="q"><span>Recycling · yard · bulk</span><b>{palmBay.trash.recycle} · {palmBay.trash.yard} · {palmBay.trash.bulk}</b></li>}
          </ul>
          {palmBay.availNote && <p className="detail-foot">{palmBay.availNote}</p>}
          {palmBay.lines.length > 0 && <div className="pb-hookup">
            <b>Estimated hookup cost by lot line</b>
            {palmBay.lines.map((l, i) => <div key={i}><span>{l.feet.toFixed(0)} ft</span><span>Water ${l.water?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? '—'}</span><span>Sewer ${l.sewer?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? '—'}</span>{l.note && <small>{l.note}</small>}</div>)}
            <small>Estimates only: water $18.80/ft + $2,561 capital charge + $812.42 meter + $100 deposit; sewer $29.63/ft + $3,300 capital charge + $100 deposit. Call Palm Bay Utilities, (321) 952-3400, for a quote. Lot lines shared with a neighbour are listed too.</small>
          </div>}
          <p className="detail-foot">Source: City of Palm Bay public map (gis.palmbayflorida.org). <a href="https://gis.palmbayflorida.org/portal/apps/webappviewer/index.html?id=71ec29150c0b469ea3e70abeb332944c" target="_blank" rel="noreferrer">Open it <ArrowUpRight size={10}/></a></p>
        </div>}
        <p className="detail-foot">Water and sewer: Florida Department of Health, Florida Water Management Inventory{infra && infra !== 'loading' && infra.year ? ` (updated ${infra.year})` : ''}. “Likely” means estimated, not confirmed. The full checklist is in the property file.</p>
    </div>}

    {(tab === 'lot' || !unit) && <div className="tab-body">
      {!unit && area !== null && <dl className="fact-grid"><div><dt>Lot area (drawing)</dt><dd>{sqft(area, true)}</dd></div></dl>}
      {edges.length > 0 && <>
      <dl className="fact-grid">
        {unit?.frontage != null && <div><dt>Frontage (roll)</dt><dd>{len(unit.frontage)}</dd></div>}
        {unit?.depth != null && <div><dt>Depth (roll)</dt><dd>{len(unit.depth)}</dd></div>}
        <div><dt>Perimeter</dt><dd>{len(perimeter)}</dd></div>
        <div><dt>Sides</dt><dd>{edges.length}</dd></div>
      </dl>
      <ol className="side-list">{edges.map((e, i) => <li key={i}><span>Side {i + 1}</span><strong>{(e.length * FT_PER_M).toFixed(1)} ft</strong><small>{e.length.toFixed(1)} m</small></li>)}</ol>
      <p className="detail-foot">Sides are measured on the county parcel map drawing, not a survey.</p>
      </>}
    </div>}


    {onReport && <button className="report-button" onClick={report} disabled={units === null}><FileText size={15}/> Create report</button>}
    {viewPoint && <a className="street-view-button" href={streetViewUrl(viewPoint)} target="_blank" rel="noreferrer"><Eye size={15}/> Street View <ArrowUpRight size={13}/></a>}

    <div className="link-row">
      {zola ? <a href={zola} target="_blank" rel="noreferrer">ZoLa zoning <ArrowUpRight size={11}/></a> : links && <a href={links.zoning} target="_blank" rel="noreferrer">Zoning <ArrowUpRight size={11}/></a>}
      {bis && <a href={bis} target="_blank" rel="noreferrer">DOB permits & C of O <ArrowUpRight size={11}/></a>}
      {acris && <a href={acris} target="_blank" rel="noreferrer">ACRIS <ArrowUpRight size={11}/></a>}
      {links?.roll && <a href={links.roll} target="_blank" rel="noreferrer">Property appraiser <ArrowUpRight size={11}/></a>}
      <a href="https://msc.fema.gov/portal/search" target="_blank" rel="noreferrer">FEMA flood <ArrowUpRight size={11}/></a>
      <button onClick={copy}><Copy size={11}/>{copied ? 'Copied' : key}</button>
    </div>

    <p className="detail-foot">Tax roll: Florida Department of Revenue statewide parcels ({unit?.county || 'county'}). Just value is the appraiser’s market value; assessed value is capped for homesteads (Save Our Homes).</p>
  </section>;
}
