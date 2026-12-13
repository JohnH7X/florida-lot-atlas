import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import LoanBox, { readLoan } from './LoanBox';
import maplibregl, { type Map as LibreMap, type ExpressionSpecification, type FilterSpecification, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CMBS_COUNTIES } from '../lib/cmbsCounties';
import { FAMILIES, type MapPosition, type Pin, type ViewState, type Zone } from '../lib/types';
import { getJSON } from '../lib/data';
import type { FeatureCollection, Polygon } from 'geojson';
import { FT_PER_M, LOT_MIN_ZOOM, bandOfSale, lotEdges, lotsInBounds, saleBandOf, streetViewUrl, type LotFeature } from '../lib/lots';
import { MY_PIN_STATUS, type MyPin } from '../lib/myPins';
import { CB_BOUNDS, CB_LAYERS, CB_MIN_ZOOM, fetchCbLayer } from '../lib/cocoaBeach';
import { BREVARD_UTIL_BOUNDS, BREVARD_UTIL_LAYERS, brevardUtilTiles } from '../lib/brevardUtilities';
import { LEE_BOUNDS, LEE_LAYERS, leeTiles } from '../lib/leeCounty';
import { NP_BOUNDS, NP_LAYERS, NP_MIN_ZOOM } from '../lib/northPort';
import { CH_BOUNDS, CH_LAYERS, chTiles } from '../lib/charlotte';
import { PSL_BOUNDS, PSL_LAYERS, pslTiles } from '../lib/portStLucie';
import { fetchVectorLayer } from '../lib/utilGeo';
import { CIT_BOUNDS, CIT_LAYERS, citTiles } from '../lib/citrus';
import { FL_BOUNDS, FLWMI_LAYERS, flwmiTiles } from '../lib/flwmi';
import { PC_BOUNDS, PC_LAYERS, pcTiles } from '../lib/palmCoast';
import { HN_AREAS, HN_BOUNDS, HN_COLORS, hnCategory } from '../lib/hernando';
import { MN_BOUNDS, MN_COLORS, MN_URL, mnCategory } from '../lib/marion';
import { fetchPolygons } from '../lib/utilGeo';
import { POLY_SETS, RASTER_SETS, VECTOR_SETS } from '../lib/polySets';
import { MELBOURNE_BOUNDS, MELBOURNE_LAYERS, melbourneTiles } from '../lib/melbourne';
import { TITUSVILLE_BOUNDS, TITUSVILLE_LAYERS, titusvilleTiles } from '../lib/titusville';
import { COCOA_BOUNDS, COCOA_LAYERS, cocoaTiles } from '../lib/cocoa';
import { PALM_BAY_BOUNDS, PALM_BAY_LAYERS, palmBayTiles } from '../lib/palmBay';
import { countySalesForLots } from '../lib/countySalesBulk';

interface Props {
  initial: ViewState;
  selected: Zone | null;
  milieu: string;
  zoneFilter: string;
  activityTypes: string[] | null;
  addressCoordinates: [number, number] | null;
  visible: boolean;
  opacity: number;
  focus: { coordinates: [number, number]; zoom: number; serial: number } | null;
  lotsVisible: boolean;
  hideTransfers?: boolean;
  /** Palm Bay city-map layers that are switched on (ids from PALM_BAY_LAYERS). */
  palmBay?: string[];
  /** Cocoa utility-area layers that are switched on (ids from COCOA_LAYERS). */
  cocoa?: string[];
  /** Titusville utility layers that are switched on (ids from TITUSVILLE_LAYERS). */
  titusville?: string[];
  /** Melbourne utility-area layers that are switched on (ids from MELBOURNE_LAYERS). */
  melbourne?: string[];
  /** Brevard County Utility Services layers that are switched on (ids from BREVARD_UTIL_LAYERS). */
  brevardUtil?: string[];
  /** Lee County Utilities and Cape Coral layers that are switched on (ids from LEE_LAYERS). */
  lee?: string[];
  /** North Port, Charlotte County and Port St. Lucie utility layers that are switched on (ids from NP_LAYERS, CH_LAYERS, PSL_LAYERS). */
  northPort?: string[];
  charlotte?: string[];
  stLucie?: string[];
  /** Citrus County utility areas and Florida Department of Health sewer/septic layers that are switched on. */
  citrus?: string[];
  flwmi?: string[];
  palmCoast?: string[];
  /** Hernando and Marion County utility-area polygons switched on (the id `areas`). */
  hernando?: string[];
  marion?: string[];
  /** Fort Lauderdale CMBS loan maturities (public/data/cmbs-fort-lauderdale.geojson). */
  cmbs?: boolean;
  /** Florida-wide CMBS loans maturing 2026–2028 with a modeled funding gap (public/data/cmbs-florida-gaps.geojson). */
  cmbsFl?: boolean;
  /** Due-date groups (`due` property, CMBS_BANDS ids) shown on the Fort Lauderdale and Florida-gaps CMBS layers. */
  cmbsBands?: string[];
  cmbsFlBands?: string[];
  /** County CMBS layers from CMBS_COUNTIES: on/off and the due-date groups (`band` values) to show, keyed by county id. */
  cmbsCounties?: Record<string, { on: boolean; bands: string[] }>;
  /** Ids from POLY_SETS (Collier, Highlands, Lake overlays) that are switched on. */
  polys?: string[];
  /** Cocoa Beach utility layers that are switched on (ids from CB_LAYERS). */
  cocoaBeach?: string[];
  selectedLot: LotFeature | null;
  pins?: Pin[];
  activePin?: number | null;
  onPinClick?: (pin: Pin) => void;
  myPins?: MyPin[];
  activeMyPin?: string | null;
  placing?: boolean;
  onPlace?: (lng: number, lat: number) => void;
  onMyPinClick?: (id: string) => void;
  onMyPinMove?: (id: string, lng: number, lat: number) => void;
  placePins?: { id: string; title: string; coordinates: [number, number] }[];
  placeFit?: number;
  onPlacePinClick?: (id: string) => void;
  onLotClick: (lot: string) => void;
  onPointClick?: (coordinates: [number, number]) => void;
  onSelect: (code: string) => void;
  onMove: (position: MapPosition) => void;
}

/** Label points along each side of the given lots, rotated with the side and kept upright. */
function edgeLabels(lots: LotFeature[], label: (e: ReturnType<typeof lotEdges>[number]) => string): FeatureCollection {
  return { type: 'FeatureCollection', features: lots.flatMap(lot => lotEdges(lot).map(e => {
    const lat = (e.from[1] + e.to[1]) / 2 * Math.PI / 180;
    let angle = -Math.atan2(e.to[1] - e.from[1], (e.to[0] - e.from[0]) * Math.cos(lat)) * 180 / Math.PI;
    if (angle > 90) angle -= 180; if (angle < -90) angle += 180; // keep text upright
    return { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: e.mid }, properties: { angle, label: label(e) } };
  })) };
}

export default function MapView(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<LibreMap | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Loading Florida map…');
  const marker = useRef<maplibregl.Marker | null>(null);
  const geo = useRef<maplibregl.GeolocateControl | null>(null);
  const [hereStatus, setHereStatus] = useState('');
  const lotRequest = useRef<AbortController | null>(null);
  const [lotStatus, setLotStatus] = useState('');
  const [satellite, setSatellite] = useState(() => { if (/(^|[#&?])map=satellite/.test(window.location.hash + window.location.search)) return true; try { return localStorage.getItem('atlas-basemap') === 'satellite'; } catch { return false; } });
  const refreshLotsRef = useRef<() => void>(() => {});
  const refreshCbRef = useRef<() => void>(() => {});
  const refreshNpRef = useRef<() => void>(() => {});
  const refreshPolyRef = useRef<() => void>(() => {});
  const refreshVsRef = useRef<() => void>(() => {});
  const pinMarkers = useRef<maplibregl.Marker[]>([]);
  // The loan card beside a pin sent from DRE.
  const loanPop = useRef<{ popup: maplibregl.Popup; root: Root } | null>(null);
  function closeLoanPop() {
    const p = loanPop.current; if (!p) return;
    loanPop.current = null; p.popup.remove(); setTimeout(() => p.root.unmount());
  }
  function openLoanPop(m: LibreMap, p: Pin) {
    closeLoanPop();
    const loan = readLoan(p.loan); if (!loan) return false;
    const box = document.createElement('div'), root = createRoot(box);
    const [title, ...rest] = (p.addr || 'Property').split(' · ');
    root.render(<div className="loan-pop-body"><b>{title}</b>{rest.length > 0 && <div className="cmbs-sub">{rest[0]}</div>}<LoanBox loan={loan}/>
      <button className="loan-pop-more" onClick={() => { closeLoanPop(); callbacks.current.onPinClick?.(p); }}>Open lot details</button></div>);
    const popup = new maplibregl.Popup({ maxWidth: '320px', className: 'cmbs-pop loan-pop', focusAfterOpen: false, offset: { center: [0, 0], top: [0, 6], 'top-left': [0, 6], 'top-right': [0, 6], bottom: [0, -33], 'bottom-left': [0, -33], 'bottom-right': [0, -33], left: [17, -20], right: [-17, -20] } as maplibregl.Offset })
      .setLngLat([p.lng, p.lat]).setDOMContent(box).addTo(m);
    loanPop.current = { popup, root };
    // Slide the map so the whole card is visible (on phones the card sits at the bottom of the screen instead).
    if (window.innerWidth >= 760) setTimeout(() => {
      if (loanPop.current?.popup !== popup) return;
      const c = m.getContainer().getBoundingClientRect(), r = box.parentElement!.getBoundingClientRect();
      const rail = document.querySelector('.explorer, [aria-label="Map explorer"]')?.getBoundingClientRect();
      const left = rail && rail.left < c.left + 60 && rail.right > c.left ? rail.right + 50 : c.left + 12;
      const dx = r.left < left ? r.left - left : r.right > c.right - 12 ? r.right - c.right + 12 : 0;
      const dy = r.top < c.top + 12 ? r.top - c.top - 12 : r.bottom > c.bottom - 12 ? r.bottom - c.bottom + 12 : 0;
      if (dx || dy) m.panBy([dx, dy], { duration: 300 });
    }, 60);
    popup.on('close', () => { if (loanPop.current?.popup === popup) closeLoanPop(); });
    return true;
  }
  // A new list, a cleared list or a pin opened from the side list replaces the card.
  useEffect(() => { closeLoanPop(); }, [props.pins, props.activePin]);
  const [saleColors, setSaleColors] = useState(() => { try { return localStorage.getItem('atlas-sale-colors') !== '0'; } catch { return true; } });
  const [saleCounts, setSaleCounts] = useState<{ s2026: number; s2025: number; sOlder: number; none: number } | null>(null);

  // Properties sent from another app: numbered pins (pink when rated), and zoom to fit them all.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    pinMarkers.current.forEach(x => x.remove()); pinMarkers.current = [];
    const pins = props.pins || [];
    for (const p of pins) {
      // A teardrop pin pointing down; MapLibre moves the outer element, so the tilt lives on the inner shape.
      const el = document.createElement('div');
      el.className = 'dre-tear-wrap';
      const shape = document.createElement('button');
      shape.className = `dre-tear${p.stars ? ' rated' : ''}${props.activePin === p.n ? ' active' : ''}`;
      const num = document.createElement('span'); num.textContent = String(p.n); shape.appendChild(num);
      el.appendChild(shape);
      el.title = `${p.n}. ${p.addr || 'Property'}${p.stars ? ' ' + '★'.repeat(p.stars) : ''}`;
      el.addEventListener('click', ev => { ev.stopPropagation(); if (!openLoanPop(m, p)) callbacks.current.onPinClick?.(p); });
      pinMarkers.current.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m));
    }
  }, [props.pins, props.activePin, ready]);
  // The user's own research pins: coloured by status, labelled, and draggable.
  const myMarkers = useRef<maplibregl.Marker[]>([]);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    myMarkers.current.forEach(x => x.remove()); myMarkers.current = [];
    for (const p of props.myPins || []) {
      const el = document.createElement('div');
      el.className = 'my-tear-wrap';
      const shape = document.createElement('div');
      shape.className = `my-tear${props.activeMyPin === p.id ? ' active' : ''}`;
      shape.style.background = MY_PIN_STATUS[p.status].color;
      const dot = document.createElement('span'); shape.appendChild(dot);
      const label = document.createElement('div'); label.className = 'my-tear-label'; label.textContent = p.label;
      el.append(shape, label);
      el.title = p.note ? `${p.label}\n${p.note}` : p.label;
      el.addEventListener('click', ev => { ev.stopPropagation(); callbacks.current.onMyPinClick?.(p.id); });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true }).setLngLat([p.lng, p.lat]).addTo(m);
      marker.on('dragend', () => { const ll = marker.getLngLat(); callbacks.current.onMyPinMove?.(p.id, ll.lng, ll.lat); });
      myMarkers.current.push(marker);
    }
  }, [props.myPins, props.activeMyPin, ready]);
  const pinKey = (props.pins || []).map(p => `${p.lng},${p.lat}`).join('|');
  useEffect(() => {
    const m = map.current, pins = props.pins || [];
    if (!m || !ready || !pins.length) return;
    if (pins.length === 1) { m.flyTo({ center: [pins[0].lng, pins[0].lat], zoom: 17 }); return; }
    const b = new maplibregl.LngLatBounds([pins[0].lng, pins[0].lat], [pins[0].lng, pins[0].lat]);
    pins.forEach(p => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: { top: 90, bottom: 90, left: window.innerWidth > 760 ? 420 : 40, right: 50 }, maxZoom: 16, duration: 800 });
  }, [pinKey, ready]);

  useEffect(() => {
    let active = true;
    let instance: LibreMap | null = null;
    async function boot() {
      try {
        const geometry = await getJSON<FeatureCollection<Polygon>>('/data/zones.geojson');
        let style: StyleSpecification;
        try {
          const response = await fetch('https://tiles.openfreemap.org/styles/positron', { signal: AbortSignal.timeout(12000) });
          if (!response.ok) throw new Error('Basemap unavailable');
          style = await response.json();
        } catch {
          style = { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e8ece5' } }] };
          if (active) setMessage('Basemap unavailable. Land-use areas remain visible.');
        }
        if (!active || !host.current) return;
        instance = new maplibregl.Map({ container: host.current, style,
          center: [props.initial.lng, props.initial.lat], zoom: props.initial.zoom, minZoom: 6, maxZoom: 19,
          attributionControl: false, maxBounds: [[-88.5, 23.8], [-79.0, 31.6]],
          canvasContextAttributes: { preserveDrawingBuffer: true } });
        map.current = instance;
        instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
        // "Here I am": the browser's location as a blue dot, followed while the user moves.
        const g = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showAccuracyCircle: true, fitBoundsOptions: { maxZoom: 17.5 } });
        instance.addControl(g, 'bottom-right'); geo.current = g;
        g.on('geolocate', (e: GeolocationPosition) => {
          const { longitude: x, latitude: y } = e.coords;
          setHereStatus(x < -87.7 || x > -79.8 || y < 24.4 || y > 31.1 ? 'You are outside the area this atlas covers.' : '');
        });
        g.on('error', (e: GeolocationPositionError) => setHereStatus(e.code === 1 ? 'Location blocked. Allow location for this site in your browser settings.' : 'Your location is unavailable right now.'));
        g.on('outofmaxbounds', () => setHereStatus('You are outside the area this atlas covers.'));
        instance.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
        instance.addControl(new maplibregl.AttributionControl({ compact: true,
          customAttribution: 'Parcels: Florida Department of Revenue via <a href="https://geodata.floridagio.gov/" target="_blank">Florida GIO</a> · Geocoding: Esri' }), 'bottom-right');
        instance.on('load', () => {
          if (!instance || !active) return;
          instance.addSource('zones', { type: 'geojson', data: geometry, tolerance: 0, generateId: false });
          const colors: (string | ExpressionSpecification)[] = [];
          Object.entries(FAMILIES).forEach(([key, value]) => colors.push(key, value.color));
          const color = ['match', ['get', 'family'], ...colors, '#c8c5bb'] as unknown as ExpressionSpecification;
          // Draw beneath street/place labels when the basemap provides symbols.
          const before = instance.getStyle().layers.find(l => l.type === 'symbol')?.id;
          // Satellite imagery sits under zoning and lots; toggled from the map.
          instance.addSource('satellite', { type: 'raster', tileSize: 256, maxzoom: 19,
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' });
          instance.addLayer({ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }, before);
          // Cocoa Beach's own network layers, fetched as vectors for the map view while switched on.
          for (const l of CB_LAYERS) {
            instance.addSource(`cbv-${l.id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            if (l.kind === 'line') instance.addLayer({ id: `cbv-${l.id}`, type: 'line', source: `cbv-${l.id}`, paint: { 'line-color': l.color, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1.2, 19, 3] } });
            else instance.addLayer({ id: `cbv-${l.id}`, type: 'circle', source: `cbv-${l.id}`, paint: { 'circle-color': l.color, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2.5, 19, 6], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
          }
          let cbAbort: AbortController | null = null;
          const refreshCb = () => {
            if (!instance) return;
            cbAbort?.abort(); cbAbort = new AbortController();
            const signal = cbAbort.signal, on = callbacks.current.cocoaBeach || [], b = instance.getBounds();
            const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
            const near = instance.getZoom() >= CB_MIN_ZOOM && view[0] < CB_BOUNDS[2] && view[2] > CB_BOUNDS[0] && view[1] < CB_BOUNDS[3] && view[3] > CB_BOUNDS[1];
            for (const l of CB_LAYERS) {
              const src = instance.getSource(`cbv-${l.id}`) as maplibregl.GeoJSONSource | undefined; if (!src) continue;
              if (!on.includes(l.id) || !near) { src.setData({ type: 'FeatureCollection', features: [] }); continue; }
              void fetchCbLayer(l, view, signal).then(d => { if (!signal.aborted) src.setData(d as FeatureCollection); }).catch(() => undefined);
            }
          };
          refreshCbRef.current = refreshCb;
          instance.on('moveend', refreshCb);
          // North Port's network layers are hosted feature layers, fetched as vectors for the map view while switched on.
          for (const l of NP_LAYERS) {
            instance.addSource(`npv-${l.id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            if (l.kind === 'line') instance.addLayer({ id: `npv-${l.id}`, type: 'line', source: `npv-${l.id}`, paint: { 'line-color': l.color, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1.2, 19, 3] } });
            else instance.addLayer({ id: `npv-${l.id}`, type: 'circle', source: `npv-${l.id}`, paint: { 'circle-color': l.color, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2.5, 19, 6], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
          }
          let npAbort: AbortController | null = null;
          const refreshNp = () => {
            if (!instance) return;
            npAbort?.abort(); npAbort = new AbortController();
            const signal = npAbort.signal, on = callbacks.current.northPort || [], b = instance.getBounds();
            const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
            const near = instance.getZoom() >= NP_MIN_ZOOM && view[0] < NP_BOUNDS[2] && view[2] > NP_BOUNDS[0] && view[1] < NP_BOUNDS[3] && view[3] > NP_BOUNDS[1];
            for (const l of NP_LAYERS) {
              const src = instance.getSource(`npv-${l.id}`) as maplibregl.GeoJSONSource | undefined; if (!src) continue;
              if (!on.includes(l.id) || !near) { src.setData({ type: 'FeatureCollection', features: [] }); continue; }
              void fetchVectorLayer(l, view, signal).then(d => { if (!signal.aborted) src.setData(d as FeatureCollection); }).catch(() => undefined);
            }
          };
          refreshNpRef.current = refreshNp;
          instance.on('moveend', refreshNp);
          // Hernando and Marion County service-area polygons, fetched as vectors for the map view while switched on.
          const polySets = [
            { p: 'hn', url: HN_AREAS, bounds: HN_BOUNDS, colors: HN_COLORS, cat: hnCategory, on: () => callbacks.current.hernando },
            { p: 'mn', url: MN_URL, bounds: MN_BOUNDS, colors: MN_COLORS, cat: mnCategory, on: () => callbacks.current.marion },
            ...POLY_SETS.map(ps => ({ p: ps.id, url: ps.url, bounds: ps.bounds, colors: ps.colors, cat: ps.cat, on: () => callbacks.current.polys?.includes(ps.id) ? ['areas'] : [] })),
          ];
          let polyAbort: AbortController | null = null;
          for (const s of polySets) {
            instance.addSource(`${s.p}v`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            instance.addLayer({ id: `${s.p}v-fill`, type: 'fill', source: `${s.p}v`, paint: { 'fill-opacity': 0.4, 'fill-color': ['match', ['get', 'cat'], ...Object.entries(s.colors).flat(), '#9aa39a'] as unknown as ExpressionSpecification } }, before);
            instance.addLayer({ id: `${s.p}v-line`, type: 'line', source: `${s.p}v`, paint: { 'line-color': '#4f5e4a', 'line-width': 0.8, 'line-opacity': 0.6 } }, before);
          }
          const refreshPoly = () => {
            if (!instance) return;
            polyAbort?.abort(); polyAbort = new AbortController();
            const signal = polyAbort.signal, b = instance.getBounds();
            const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
            for (const s of polySets) {
              const src = instance.getSource(`${s.p}v`) as maplibregl.GeoJSONSource | undefined; if (!src) continue;
              const near = instance.getZoom() >= 10 && view[0] < s.bounds[2] && view[2] > s.bounds[0] && view[1] < s.bounds[3] && view[3] > s.bounds[1];
              if (!s.on()?.includes('areas') || !near) { src.setData({ type: 'FeatureCollection', features: [] }); continue; }
              void fetchPolygons(s.url, view, signal, s.cat).then(d => { if (!signal.aborted) src.setData(d as FeatureCollection); }).catch(() => undefined);
            }
          };
          refreshPolyRef.current = refreshPoly;
          instance.on('moveend', refreshPoly);
          for (const r of RASTER_SETS) {
            instance.addSource(`rs-${r.id}`, { type: 'raster', tileSize: 512, bounds: r.bounds, tiles: [r.tiles], attribution: r.attribution });
            instance.addLayer({ id: `rs-${r.id}`, type: 'raster', source: `rs-${r.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': r.opacity } }, before);
          }
          for (const v of VECTOR_SETS) {
            instance.addSource(`vs-${v.id}`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            instance.addLayer({ id: `vs-${v.id}`, type: 'line', source: `vs-${v.id}`, paint: { 'line-color': v.layer.color, 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.2, 19, 3] } });
          }
          let vsAbort: AbortController | null = null;
          const refreshVs = () => {
            if (!instance) return;
            vsAbort?.abort(); vsAbort = new AbortController();
            const signal = vsAbort.signal, b = instance.getBounds();
            const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
            for (const v of VECTOR_SETS) {
              const src = instance.getSource(`vs-${v.id}`) as maplibregl.GeoJSONSource | undefined; if (!src) continue;
              const near = instance.getZoom() >= v.minZoom && view[0] < v.bounds[2] && view[2] > v.bounds[0] && view[1] < v.bounds[3] && view[3] > v.bounds[1];
              if (!callbacks.current.polys?.includes(v.id) || !near) { src.setData({ type: 'FeatureCollection', features: [] }); continue; }
              void fetchVectorLayer(v.layer, view, signal).then(d => { if (!signal.aborted) src.setData(d as FeatureCollection); }).catch(() => undefined);
            }
          };
          refreshVsRef.current = refreshVs;
          instance.on('moveend', refreshVs);
          for (const l of CH_LAYERS) {
            instance.addSource(`ch-${l.id}`, { type: 'raster', tileSize: 512, bounds: CH_BOUNDS, tiles: [chTiles(l)], attribution: 'Charlotte County GIS (Utilities)' });
            instance.addLayer({ id: `ch-${l.id}`, type: 'raster', source: `ch-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': l.id.endsWith('area') ? 0.45 : 0.95 } }, before);
          }
          for (const l of CIT_LAYERS) {
            instance.addSource(`cit-${l.id}`, { type: 'raster', tileSize: 512, bounds: CIT_BOUNDS, tiles: [citTiles(l)], attribution: 'Citrus County GIS (utility operational areas)' });
            instance.addLayer({ id: `cit-${l.id}`, type: 'raster', source: `cit-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.45 } }, before);
          }
          for (const l of PC_LAYERS) {
            instance.addSource(`pc-${l.id}`, { type: 'raster', tileSize: 512, bounds: PC_BOUNDS, tiles: [pcTiles()], attribution: 'City of Palm Coast GIS (hydrants)' });
            instance.addLayer({ id: `pc-${l.id}`, type: 'raster', source: `pc-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.95 } }, before);
          }
          for (const l of FLWMI_LAYERS) {
            instance.addSource(`fw-${l.id}`, { type: 'raster', tileSize: 512, bounds: FL_BOUNDS, minzoom: 12, tiles: [flwmiTiles(l)], attribution: 'Florida Department of Health (Water Management Inventory)' });
            instance.addLayer({ id: `fw-${l.id}`, type: 'raster', source: `fw-${l.id}`, minzoom: 12, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.6 } }, before);
          }
          for (const l of PSL_LAYERS) {
            instance.addSource(`psl-${l.id}`, { type: 'raster', tileSize: 512, bounds: PSL_BOUNDS, tiles: [pslTiles(l)], attribution: 'St. Lucie County GIS (Utility Services)' });
            instance.addLayer({ id: `psl-${l.id}`, type: 'raster', source: `psl-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': l.opacity } }, before);
          }
          for (const l of LEE_LAYERS) {
            instance.addSource(`lee-${l.id}`, { type: 'raster', tileSize: 512, bounds: LEE_BOUNDS, tiles: [leeTiles(l)], attribution: l.source });
            instance.addLayer({ id: `lee-${l.id}`, type: 'raster', source: `lee-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': l.opacity } }, before);
          }
          for (const l of BREVARD_UTIL_LAYERS) {
            instance.addSource(`bu-${l.id}`, { type: 'raster', tileSize: 512, bounds: BREVARD_UTIL_BOUNDS, tiles: [brevardUtilTiles(l.layer)], attribution: 'Brevard County GIS (Utility Services service areas)' });
            instance.addLayer({ id: `bu-${l.id}`, type: 'raster', source: `bu-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.55 } }, before);
          }
          for (const l of MELBOURNE_LAYERS) {
            instance.addSource(`mb-${l.id}`, { type: 'raster', tileSize: 512, bounds: MELBOURNE_BOUNDS, tiles: [melbourneTiles(l.layer)], attribution: 'Brevard County GIS (Melbourne utility service areas)' });
            instance.addLayer({ id: `mb-${l.id}`, type: 'raster', source: `mb-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.55 } }, before);
          }
          for (const l of TITUSVILLE_LAYERS) {
            instance.addSource(`tv-${l.id}`, { type: 'raster', tileSize: 512, bounds: TITUSVILLE_BOUNDS, tiles: [titusvilleTiles(l)], attribution: 'City of Titusville GIS' });
            instance.addLayer({ id: `tv-${l.id}`, type: 'raster', source: `tv-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.9 } }, before);
          }
          for (const l of COCOA_LAYERS) {
            instance.addSource(`cc-${l.id}`, { type: 'raster', tileSize: 512, bounds: COCOA_BOUNDS, tiles: [cocoaTiles(l.layer)], attribution: 'Brevard County GIS (Cocoa utility service areas)' });
            instance.addLayer({ id: `cc-${l.id}`, type: 'raster', source: `cc-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.55 } }, before);
          }
          // City of Palm Bay public map layers (image exports from the city's own GIS), off until switched on.
          for (const l of PALM_BAY_LAYERS) {
            instance.addSource(`pb-${l.id}`, { type: 'raster', tileSize: 512, bounds: PALM_BAY_BOUNDS, tiles: [palmBayTiles(l.service)], attribution: 'City of Palm Bay GIS' });
            instance.addLayer({ id: `pb-${l.id}`, type: 'raster', source: `pb-${l.id}`, layout: { visibility: 'none' }, paint: { 'raster-opacity': l.id === 'limits' ? 0.9 : 0.75 } }, before);
          }
          instance.addLayer({ id: 'zoning-fill', type: 'fill', source: 'zones', paint: { 'fill-color': color, 'fill-opacity': 0.5 } }, before);
          instance.addLayer({ id: 'zoning-line', type: 'line', source: 'zones', paint: { 'line-color': '#5b655c', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.3, 14, 1] } }, before);
          instance.addLayer({ id: 'zoning-quality', type: 'line', source: 'zones', filter: ['==', ['get', 'qualityIssue'], true], paint: { 'line-color': '#b65328', 'line-width': 2.4, 'line-dasharray': [2, 2] } });
          instance.addLayer({ id: 'selected-fill', type: 'fill', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'fill-color': '#285444', 'fill-opacity': 0.22 } });
          instance.addLayer({ id: 'selected-line', type: 'line', source: 'zones', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#173e30', 'line-width': 3 } });
          // Borough and city outlines with names, so areas without a coloured layer are still visible.
          instance.addSource('territories', { type: 'geojson', data: '/data/territories.geojson' });
          instance.addLayer({ id: 'territory-line', type: 'line', source: 'territories', paint: { 'line-color': '#254b3c', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2.2], 'line-dasharray': [3, 2], 'line-opacity': 0.75 } });
          // Off-island cities (North Shore, Repentigny): a solid, bold border so each city reads at a glance.
          instance.addLayer({ id: 'territory-city-halo', type: 'line', source: 'territories', filter: ['==', ['get', 'offIsland'], true],
            paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 7], 'line-opacity': 0.8 } });
          instance.addLayer({ id: 'territory-city-line', type: 'line', source: 'territories', filter: ['==', ['get', 'offIsland'], true],
            paint: { 'line-color': '#c2410c', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2, 14, 4] } });
          instance.addSource('territory-labels', { type: 'geojson', data: '/data/territory-labels.geojson' });
          if (instance.getStyle().glyphs) instance.addLayer({ id: 'territory-label', type: 'symbol', source: 'territory-labels', maxzoom: 14.5,
            layout: { 'text-field': ['get', 'name'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 13, 14], 'text-font': ['Noto Sans Regular'], 'text-max-width': 8 },
            paint: { 'text-color': '#173e30', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
          // Tax parcels: yellow outlines fetched live for the current view at street zoom.
          const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
          instance.addSource('lots', { type: 'geojson', data: empty });
          instance.addSource('lot-selected', { type: 'geojson', data: empty });
          instance.addLayer({ id: 'lot-hit', type: 'fill', source: 'lots', paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
          // Each lot is filled by the year of its latest sale: 2026, 2025, 2024 and older (lots with no recorded sale stay clear).
          instance.addLayer({ id: 'lot-sale-fill', type: 'fill', source: 'lots', paint: { 'fill-opacity': 0.42,
            'fill-color': ['match', ['get', 'saleBand'], 's2026', '#d6336c', 's2025', '#14a37f', 'sOlder', '#3b6fd4', 'rgba(0,0,0,0)'] } });
          instance.addLayer({ id: 'lot-line', type: 'line', source: 'lots', paint: { 'line-color': '#f2c200', 'line-width': ['interpolate', ['linear'], ['zoom'], 15.5, 1, 18, 2.2] } });
          if (instance.getStyle().glyphs) instance.addLayer({ id: 'lot-label', type: 'symbol', source: 'lots', minzoom: 17,
            layout: { 'text-field': ['get', 'LABEL'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 0.9] },
            paint: { 'text-color': '#5a4700', 'text-halo-color': '#fff8d6', 'text-halo-width': 1.4 } });
          if (instance.getStyle().glyphs) instance.addLayer({ id: 'lot-sale-label', type: 'symbol', source: 'lots', minzoom: 16.6, filter: ['!=', ['get', 'saleBand'], 'none'],
            layout: { 'text-field': ['get', 'saleText'], 'text-size': ['interpolate', ['linear'], ['zoom'], 16.6, 9, 19, 12], 'text-font': ['Noto Sans Regular'], 'text-offset': [0, -0.7], 'text-allow-overlap': true },
            paint: { 'text-color': '#12263a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
          // Category results (hotels, attractions…): blue teardrops with the place name.
          {
            const px = 2, w = 28 * px, h = 40 * px, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            const g = cv.getContext('2d');
            if (g) {
              const cx = w / 2, r = 11 * px, cy = r + 3 * px;
              g.beginPath(); g.moveTo(cx, h - 2 * px);
              g.bezierCurveTo(cx - r * 0.9, cy + r * 1.35, cx - r, cy + r * 0.55, cx - r, cy);
              g.arc(cx, cy, r, Math.PI, 0, false);
              g.bezierCurveTo(cx + r, cy + r * 0.55, cx + r * 0.9, cy + r * 1.35, cx, h - 2 * px);
              g.closePath(); g.fillStyle = '#2f6fd4'; g.fill(); g.lineWidth = 1.5 * px; g.strokeStyle = '#ffffff'; g.stroke();
              g.beginPath(); g.arc(cx, cy, r * 0.38, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
              instance.addImage('place-pin', g.getImageData(0, 0, w, h), { pixelRatio: 2 });
            }
            instance.addSource('place-pins', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            instance.addLayer({ id: 'place-pins', type: 'symbol', source: 'place-pins', layout: {
              'icon-image': 'place-pin', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
              'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 12, 0.8, 16, 1],
              ...(instance.getStyle().glyphs ? { 'text-field': ['get', 'title'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.3], 'text-optional': true, 'text-max-width': 9 } : {}) },
              paint: { 'text-color': '#17407f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
            instance.on('mouseenter', 'place-pins', () => { if (instance) instance.getCanvas().style.cursor = 'pointer'; });
            instance.on('mouseleave', 'place-pins', () => { if (instance) instance.getCanvas().style.cursor = ''; });
            instance.on('click', 'place-pins', e => { const id = e.features?.[0]?.properties?.id; if (id) callbacks.current.onPlacePinClick?.(String(id)); });
          }
          // One CMBS popup per click: when two CMBS layers sit under the click, both loans go in the same popup instead of covering each other.
          let cmbsPop: { ev: unknown; popup: maplibregl.Popup; html: string } | null = null;
          const openCmbs = (ev: unknown, at: maplibregl.LngLat, html: string) => {
            if (!instance) return;
            if (cmbsPop && cmbsPop.ev === ev) { cmbsPop.html = `${html}<hr>${cmbsPop.html}`; cmbsPop.popup.setHTML(`<div class="cmbs-scroll">${cmbsPop.html}</div>`); return; }
            cmbsPop = { ev, html, popup: new maplibregl.Popup({ maxWidth: '340px', className: 'cmbs-pop', focusAfterOpen: false }).setLngLat(at).setHTML(`<div class="cmbs-scroll">${html}</div>`).addTo(instance) };
          };
          // CMBS loans with scheduled maturities (Debt Maturity Hunter): circles sized by balance, coloured by research priority.
          for (const [pfx, url] of [['cmbs', '/data/cmbs-fort-lauderdale.geojson'], ['cmbsfl', '/data/cmbs-florida-gaps.geojson']] as const) {
            const vis = (pfx === 'cmbs' ? callbacks.current.cmbs : callbacks.current.cmbsFl) ? 'visible' : 'none';
            instance.addSource(pfx, { type: 'geojson', data: url });
            const due: maplibregl.FilterSpecification = ['in', ['get', 'due'], ['literal', (pfx === 'cmbs' ? callbacks.current.cmbsBands : callbacks.current.cmbsFlBands) || []]];
            instance.addLayer({ id: `${pfx}-circle`, type: 'circle', source: pfx, filter: due, layout: { visibility: vis }, paint: {
              'circle-color': ['match', ['get', 'band'], 'high', '#b9533f', 'medium', '#e08a00', 'verify', '#7c3aed', '#1f4f7a'],
              'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'balance']], 1500, 6, 12000, 22],
              'circle-opacity': ['case', ['<=', ['get', 'months'], 18], 0.92, 0.5],
              'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['case', ['<=', ['get', 'months'], 18], 2.5, 1] } });
            if (instance.getStyle().glyphs) instance.addLayer({ id: `${pfx}-label`, type: 'symbol', source: pfx, minzoom: 12, filter: due, layout: { visibility: vis,
              'text-field': ['get', 'title'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.6], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true },
              paint: { 'text-color': '#16283f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
            const usd = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
            const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
            instance.on('mouseenter', `${pfx}-circle`, () => { if (instance) instance.getCanvas().style.cursor = 'pointer'; });
            instance.on('mouseleave', `${pfx}-circle`, () => { if (instance) instance.getCanvas().style.cursor = ''; });
            instance.on('click', `${pfx}-circle`, e => {
              const f = e.features?.[0]; if (!f || !instance) return;
              const p = f.properties as Record<string, any>;
              const n = (k: string) => (p[k] === null || p[k] === undefined || p[k] === 'null') ? null : Number(p[k]);
              const pct = (v: number | null, d = 0) => v === null ? 'n/a' : `${(v * 100).toFixed(d)}%`;
              const band = { high: 'High priority', medium: 'Medium priority', monitor: 'Monitor', verify: 'Needs verification (unscored)' }[String(p.band)] || p.band;
              const gap = n('gap'), cap = n('capacity'), score = n('score');
              const rows: [string, string][] = [
                ['Balance', usd(Number(p.balance)) + (Number(p.properties) > 1 ? ` (portfolio of ${p.properties} properties: not this building alone)` : '')],
                ['Rate', pct(Number(p.rate), 2)], ['Matures', `${p.maturity} (${Number(p.months).toFixed(0)} mo)`],
                ['DSCR', n('dscr') === null ? 'n/a' : `${n('dscr')!.toFixed(2)}x`], ['Occupancy', pct(n('occupancy'))],
                ['NOI', n('noi') === null ? 'n/a' : usd(n('noi')!) + (p.noiNote && p.noiNote !== 'null' ? ` (${p.noiNote})` : '')],
                ['New-loan capacity*', cap === null ? 'n/a' : usd(cap)], ['Funding gap*', gap === null ? 'n/a' : gap > 0 ? `${usd(gap)} (${pct(n('gapPct'))})` : 'None'],
                ['Priority', score === null ? String(band) : `${score}/100 · ${band}`], ['Status', `${p.status}${p.specialServicing === true || p.specialServicing === 'true' ? ' · special servicing' : ''}${p.modified && p.modified !== 'null' ? ` · modified ${p.modified}` : ''}`],
              ];
              if (p.tenants) rows.push(['Top tenants', String(p.tenants)]);
              openCmbs(e.originalEvent, e.lngLat,
                `<b>${esc(p.title)}</b><div class="cmbs-sub">${esc(p.type)} · ${esc(p.address)}</div><table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` +
                `<div class="cmbs-note">*7% rate, 25-yr amortization, 1.25x DSCR, 8% debt yield. Screening model only. Data as of ${esc(p.asOf)}, ${esc(p.trust)}.</div>` +
                `<a href="${esc(p.url)}" target="_blank" rel="noopener">Loan page</a>${p.filing && p.filing !== 'null' ? ` · <a href="${esc(p.filing)}" target="_blank" rel="noopener">SEC filing</a>` : ''}`);
            });
          }
          // County CMBS loans (SEC EDGAR loan filings): one circle per address, coloured by time left to maturity. No income data, so no refinance model.
          for (const county of CMBS_COUNTIES) {
            const state = callbacks.current.cmbsCounties?.[county.id];
            const vis = state?.on ? 'visible' : 'none', circle = `${county.id}-circle`;
            const bands: maplibregl.FilterSpecification = ['in', ['get', 'band'], ['literal', state?.bands || []]];
            instance.addSource(county.id, { type: 'geojson', data: county.data });
            instance.addLayer({ id: circle, type: 'circle', source: county.id, filter: bands, layout: { visibility: vis, 'circle-sort-key': ['-', 0, ['get', 'size']] }, paint: {
              'circle-color': ['match', ['get', 'band'], 'd12', '#b9533f', 'd24', '#e08a00', 'd60', '#1f4f7a', 'verify', '#7c3aed', '#7a8794'],
              'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'size']], 1500, 6, 12000, 16, 28000, 24],
              'circle-opacity': ['case', ['<=', ['get', 'months'], 24], 0.92, 0.65],
              'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['case', ['<=', ['get', 'months'], 24], 2.5, 1] } });
            if (instance.getStyle().glyphs) instance.addLayer({ id: `${county.id}-label`, type: 'symbol', source: county.id, minzoom: 12.5, filter: bands, layout: { visibility: vis,
              'text-field': ['get', 'title'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.6], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true },
              paint: { 'text-color': '#16283f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
            const usd = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
            const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
            instance.on('mouseenter', circle, () => { if (instance) instance.getCanvas().style.cursor = 'pointer'; });
            instance.on('mouseleave', circle, () => { if (instance) instance.getCanvas().style.cursor = ''; });
            instance.on('click', circle, e => {
              const f = e.features?.[0]; if (!f || !instance) return;
              const p = f.properties as Record<string, any>;
              const has = (k: string) => p[k] !== null && p[k] !== undefined && p[k] !== 'null' && p[k] !== '';
              const n = Number(p.nShares), multi = Number(p.addresses) > 1;
              const more = new Set((e.features || []).map(x => x.properties?.loan)).size - 1;
              let shares: { t: string; n: string; b: number; s: string; a: string; x?: string; d?: string }[] = [];
              try { shares = JSON.parse(String(p.shares)); } catch { /* leave empty */ }
              const rows: [string, string][] = [
                ['Balance', usd(Number(p.balance)) + (n > 1 ? ` (${n} listed shares added)` : ' (this trust’s share)')],
                ['Matures', `${p.maturity} (${Number(p.months) < 0 ? 'already past' : `${Number(p.months) < 1 ? 'under 1' : p.months} mo`})`], ['Rate', `${(Number(p.rate) * 100).toFixed(2)}%`],
                ...(has('original') ? [['Original amount', usd(Number(p.original))] as [string, string]] : []),
                ...(has('originated') ? [['Originated', String(p.originated)] as [string, string]] : []),
                ...(has('units') ? [['Units or keys', String(p.units)] as [string, string]] : []),
                ...(has('noi') ? [[`Net income (${p.noiLabel})`, usd(Number(p.noi))] as [string, string]] : []),
                ...(has('value') ? [['Appraised value', `${usd(Number(p.value))}${has('valueDate') ? ` (${p.valueDate})` : ''}`] as [string, string]] : []),
                ...(multi ? [['Loan covers', String(p.loanAddress)] as [string, string]] : []),
                ...(has('owner') ? [['County owner', String(p.owner)] as [string, string]] : []),
                ...(has('folio') ? [['Folio', String(p.folio)] as [string, string]] : []),
                ...(has('use') ? [['County use', String(p.use)] as [string, string]] : []),
              ];
              const where = p.how === 'street' ? 'Location is approximate (street address only, no county lot matched).'
                : p.how === 'likely' ? `Likely lot: the county lists it as ${p.site}. Check it.`
                : Number(p.condo) === 1 ? 'Condo building with many owners, so no owner is shown.' : '';
              const notes = [multi ? 'The balance is for the whole loan, not this building alone.' : '', has('note') ? String(p.note) : '', has('also') ? String(p.also) : '', where].filter(Boolean);
              openCmbs(e.originalEvent, e.lngLat,
                `<b>${esc(p.title)}</b><div class="cmbs-sub">${esc(p.type)} · ${esc(p.address)}</div><table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` +
                (more > 0 ? `<div class="cmbs-note">${more} more ${more === 1 ? 'loan' : 'loans'} in this layer under your click. Zoom in to separate them.</div>` : '') +
                (notes.length ? `<div class="cmbs-flag">${notes.map(esc).join('<br>')}</div>` : '') +
                `<div class="cmbs-sub cmbs-sh">${shares.length > 1 ? 'Trust shares' : 'Trust'}</div><div class="cmbs-shares">${shares.map(s => `<div><span>${esc(s.t)} · loan ${esc(s.n)}<br><small>${esc(s.s === 'Not stated' ? 'Servicer not stated' : s.s)} · ${esc(s.a)}${s.x ? ` · due ${esc(s.x)}, not added` : ''}${s.d ? ` · due ${esc(s.d)}` : ''}</small></span><b>${usd(s.b)}</b></div>`).join('')}</div>` +
                `<div class="cmbs-note">${esc(has('src') ? p.src : 'SEC EDGAR loan filings, Jul–Sep 2026')}. The loan may since be extended or paid off. Shares can overlap or cover property elsewhere.</div>`);
            });
          }
          instance.addLayer({ id: 'lot-selected-fill', type: 'fill', source: 'lot-selected', paint: { 'fill-color': '#f2c200', 'fill-opacity': 0.28 } });
          instance.addLayer({ id: 'lot-selected-line', type: 'line', source: 'lot-selected', paint: { 'line-color': '#f2c200', 'line-width': 4 } });
          // Side lengths of every lot in view (close zoom only), in small type; the selected lot's are larger.
          instance.addSource('lot-all-dims', { type: 'geojson', data: empty });
          if (instance.getStyle().glyphs) instance.addLayer({ id: 'lot-all-dims', type: 'symbol', source: 'lot-all-dims', minzoom: 17.5,
            layout: { 'text-field': ['get', 'label'], 'text-size': ['interpolate', ['linear'], ['zoom'], 17.5, 9, 19, 11], 'text-font': ['Noto Sans Regular'], 'text-rotate': ['get', 'angle'],
              'text-rotation-alignment': 'map', 'text-padding': 1 },
            paint: { 'text-color': '#6b5600', 'text-halo-color': '#fffbe6', 'text-halo-width': 1.4 } });
          // Side lengths of the selected lot, written along each side.
          instance.addSource('lot-dims', { type: 'geojson', data: empty });
          if (instance.getStyle().glyphs) instance.addLayer({ id: 'lot-dims', type: 'symbol', source: 'lot-dims', minzoom: 15.5,
            layout: { 'text-field': ['get', 'label'], 'text-size': 12, 'text-font': ['Noto Sans Regular'], 'text-rotate': ['get', 'angle'],
              'text-rotation-alignment': 'map', 'text-allow-overlap': true, 'text-ignore-placement': true, 'text-offset': [0, -0.7] },
            paint: { 'text-color': '#1d3326', 'text-halo-color': '#fff8d6', 'text-halo-width': 2 } });
          instance.addLayer({ id: 'lot-hover', type: 'fill', source: 'lots', filter: ['==', ['get', 'NO_LOT'], ''], paint: { 'fill-color': '#f2c200', 'fill-opacity': 0.28 } });

          // Hovering a parcel highlights it and names it; clicking opens owner, values and sales.
          const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'lot-tip', offset: 12 });
          // One map-wide handler, so the highlight follows the pointer and clears off-parcel, off-map, while dragging and on zoom.
          let hovered = '';
          const clearHover = () => {
            if (!instance || !hovered) return;
            hovered = ''; instance.getCanvas().style.cursor = '';
            instance.setFilter('lot-hover', ['==', ['get', 'NO_LOT'], '']); tip.remove();
          };
          instance.on('mousemove', e => {
            if (!instance || !instance.getLayer('lot-hit')) return;
            const p = instance.queryRenderedFeatures(e.point, { layers: ['lot-hit'] })[0]?.properties;
            if (!p) { clearHover(); return; }
            const id = String(p.NO_LOT);
            instance.getCanvas().style.cursor = 'pointer';
            tip.setLngLat(e.lngLat);
            const mode = document.body.dataset.lotTab || '';
            if (id + mode === hovered) return;
            hovered = id + mode;
            instance.setFilter('lot-hover', ['==', ['get', 'NO_LOT'], id]);
            tip.setHTML(hoverHtml(p)).addTo(instance);
          });
          instance.getContainer().addEventListener('mouseleave', clearHover);
          instance.on('dragstart', clearHover);
          instance.on('zoomstart', clearHover);
          // Below parcel zoom (or before parcels load), a click still opens the parcel under the pointer.
          instance.on('click', e => {
            if (callbacks.current.placing) { callbacks.current.onPlace?.(e.lngLat.lng, e.lngLat.lat); return; }
            if (!instance || instance.getZoom() < 13) return;
            clearHover();
            callbacks.current.onPointClick?.([e.lngLat.lng, e.lngLat.lat]);
          });
          instance.on('moveend', () => refreshLots());
          // Right-click copies the parcel's address (or its parcel number when it has none). The copy runs on the mouse-down,
          // which is a real user gesture; browsers refuse clipboard writes made later from the context-menu event.
          let copied: { text: string; ok: boolean; kind: string } | null = null;
          const copyText = (text: string) => {
            let ok = false;
            try {
              const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
              document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length); ok = document.execCommand('copy'); t.remove();
            } catch { ok = false; }
            if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => { if (copied && copied.text === text) copied.ok = true; }).catch(() => undefined);
            return ok;
          };
          instance.on('mousedown', e => {
            copied = null;
            if (!instance || e.originalEvent.button !== 2) return;
            const hit = instance.getLayer('lot-hit') ? instance.queryRenderedFeatures(e.point, { layers: ['lot-hit'] })[0]?.properties : undefined;
            if (!hit) return;
            const raw = String(hit.PHY_ADDR1 || '').trim(), addr = raw && !/^UNASSIGNED/i.test(raw) ? raw : '';
            const text = addr || String(hit.LABEL || hit.PARCEL_ID || '').trim();
            if (!text) return;
            copied = { text, ok: copyText(text), kind: addr ? 'address' : 'parcel number' };
          });
          // Right-click (long-press on touch) anywhere offers Street View at that spot.
          let svPopup: maplibregl.Popup | null = null;
          instance.on('contextmenu', e => {
            if (!instance) return;
            svPopup?.remove();
            const url = streetViewUrl([e.lngLat.lng, e.lngLat.lat]);
            const note = copied ? (copied.ok ? `<div><b>Copied ${copied.kind}:</b> ${esc(copied.text)}</div>` : `<div>${esc(copied.text)} <small>(your browser blocked the copy — select and copy it)</small></div>`) : '';
            svPopup = new maplibregl.Popup({ closeButton: true, className: 'sv-popup' }).setLngLat(e.lngLat)
              .setHTML(`${note}<a href="${url}" target="_blank" rel="noreferrer">Open Street View here ↗</a>`).addTo(instance);
          });
          instance.on('click', 'zoning-fill', e => {
            const code = e.features?.[0]?.properties?.code;
            if (typeof code === 'string') callbacks.current.onSelect(code);
          });
          instance.on('mouseenter', 'zoning-fill', () => { if (instance) instance.getCanvas().style.cursor = 'pointer'; });
          instance.on('mouseleave', 'zoning-fill', () => { if (instance) instance.getCanvas().style.cursor = ''; });
          instance.on('moveend', () => {
            if (!instance) return;
            const c = instance.getCenter(); callbacks.current.onMove({ lng: c.lng, lat: c.lat, zoom: instance.getZoom() });
          });
          // Start with the credits folded behind the (i) button so they never cover the panels.
          host.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
          refreshLots();
          setReady(true);
          setMessage(current => current.startsWith('Basemap') ? current : '');
        });
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : 'Unable to start map. Your browser needs WebGL support.');
      }
    }
    function refreshLots() {
      const m = instance;
      if (!m || !m.getSource('lots')) return;
      lotRequest.current?.abort();
      const source = m.getSource('lots') as maplibregl.GeoJSONSource;
      if (!callbacks.current.lotsVisible || m.getZoom() < LOT_MIN_ZOOM) {
        source.setData({ type: 'FeatureCollection', features: [] });
        setSaleCounts(null);
        (m.getSource('lot-all-dims') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [] });
        setLotStatus(callbacks.current.lotsVisible ? (m.getZoom() >= 13 ? 'Click any spot to open its parcel, or zoom in to see outlines' : 'Zoom in to see tax parcels') : '');
        return;
      }
      const controller = new AbortController(); lotRequest.current = controller;
      const b = m.getBounds();
      setLotStatus('Loading tax parcels…');
      lotsInBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], controller.signal).then(data => {
        if (controller.signal.aborted) return;
        const base = data.features.filter(f => f.geometry);
        const paint = (extra?: Map<number, { ms: number; price: number }[]>) => {
          const counts = { s2026: 0, s2025: 0, sOlder: 0, none: 0 };
          const lots = base.map((f, i) => {
            const hideT = !!callbacks.current.hideTransfers;
            let sb = saleBandOf(f.properties as Record<string, unknown>, hideT);
            // County sales (older than the state roll carries) can only make a lot's latest sale newer or fill an empty one.
            for (const c of extra?.get(i) || []) { if (hideT && c.price <= 100) continue; const y = new Date(c.ms).getUTCFullYear(); if (y > sb.year) sb = bandOfSale(y, c.price); }
            counts[sb.band]++;
            // Keep the county's newer sales on the feature so the hover can show them with no extra request.
            const cs = (extra?.get(i) || []).filter(c => !(hideT && c.price <= 100)).sort((x, y) => y.ms - x.ms).slice(0, 2);
            return { ...f, properties: { ...f.properties, saleBand: sb.band, saleText: sb.text, countySales: cs.length ? JSON.stringify(cs) : '' } };
          });
          setSaleCounts(counts);
          source.setData({ ...data, features: lots } as FeatureCollection);
        };
        paint();
        // Then add each lot's latest sale from the county's own open GIS where it publishes sales for a whole map view.
        void countySalesForLots(base as LotFeature[], [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], controller.signal)
          .then(extra => { if (!controller.signal.aborted && extra.size) paint(extra); }).catch(() => undefined);
        (m.getSource('lot-all-dims') as maplibregl.GeoJSONSource | undefined)?.setData(edgeLabels(base as LotFeature[], e => e.length >= 3 ? `${(e.length * FT_PER_M).toFixed(0)} ft` : ''));
        setLotStatus(data.missing ? 'The state parcel server is slow — some outlines are missing; move the map to retry'
          : data.fromCounty ? 'State parcel server is slow — outlines shown from the county appraiser' : '');
      }).catch(() => { if (!controller.signal.aborted) setLotStatus('Cadastre lots unavailable'); });
    }
    refreshLotsRef.current = refreshLots;
    void boot();
    return () => { active = false; marker.current?.remove(); instance?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const parts: FilterSpecification[] = [];
    if (props.milieu) parts.push(['==', ['get', 'type'], props.milieu]);
    if (props.activityTypes !== null) parts.push(['in', ['get', 'type'], ['literal', props.activityTypes]]);
    if (props.zoneFilter) parts.push(['==', ['get', 'number'], props.zoneFilter]);
    const filter = (parts.length ? ['all', ...parts] : ['all']) as FilterSpecification;
    m.setFilter('zoning-fill', filter); m.setFilter('zoning-line', filter);
    m.setFilter('zoning-quality', ['all', ...parts, ['==', ['get', 'qualityIssue'], true]] as FilterSpecification);
    const selectedFilter = ['==', ['get', 'code'], props.selected?.code || ''] as FilterSpecification;
    m.setFilter('selected-fill', selectedFilter); m.setFilter('selected-line', selectedFilter);
    for (const id of ['zoning-fill', 'zoning-line', 'zoning-quality', 'selected-fill', 'selected-line']) m.setLayoutProperty(id, 'visibility', props.visible ? 'visible' : 'none');
    m.setPaintProperty('zoning-fill', 'fill-opacity', props.opacity);
  }, [ready, props.selected, props.milieu, props.zoneFilter, props.activityTypes, props.visible, props.opacity]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !props.focus) return;
    m.flyTo({ center: props.focus.coordinates, zoom: props.focus.zoom, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 });

  }, [props.focus, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    for (const id of ['lot-hit', 'lot-hover', 'lot-line', 'lot-label']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', props.lotsVisible ? 'visible' : 'none');
    refreshLotsRef.current();
  }, [props.lotsVisible, ready]);
  useEffect(() => { if (ready) refreshLotsRef.current(); }, [props.hideTransfers, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of PALM_BAY_LAYERS) if (m.getLayer(`pb-${l.id}`)) m.setLayoutProperty(`pb-${l.id}`, 'visibility', props.palmBay?.includes(l.id) ? 'visible' : 'none');
  }, [props.palmBay, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of COCOA_LAYERS) if (m.getLayer(`cc-${l.id}`)) m.setLayoutProperty(`cc-${l.id}`, 'visibility', props.cocoa?.includes(l.id) ? 'visible' : 'none');
  }, [props.cocoa, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of TITUSVILLE_LAYERS) if (m.getLayer(`tv-${l.id}`)) m.setLayoutProperty(`tv-${l.id}`, 'visibility', props.titusville?.includes(l.id) ? 'visible' : 'none');
  }, [props.titusville, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of MELBOURNE_LAYERS) if (m.getLayer(`mb-${l.id}`)) m.setLayoutProperty(`mb-${l.id}`, 'visibility', props.melbourne?.includes(l.id) ? 'visible' : 'none');
  }, [props.melbourne, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of BREVARD_UTIL_LAYERS) if (m.getLayer(`bu-${l.id}`)) m.setLayoutProperty(`bu-${l.id}`, 'visibility', props.brevardUtil?.includes(l.id) ? 'visible' : 'none');
  }, [props.brevardUtil, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of LEE_LAYERS) if (m.getLayer(`lee-${l.id}`)) m.setLayoutProperty(`lee-${l.id}`, 'visibility', props.lee?.includes(l.id) ? 'visible' : 'none');
  }, [props.lee, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const l of CH_LAYERS) if (m.getLayer(`ch-${l.id}`)) m.setLayoutProperty(`ch-${l.id}`, 'visibility', props.charlotte?.includes(l.id) ? 'visible' : 'none');
    for (const l of PSL_LAYERS) if (m.getLayer(`psl-${l.id}`)) m.setLayoutProperty(`psl-${l.id}`, 'visibility', props.stLucie?.includes(l.id) ? 'visible' : 'none');
    for (const l of CIT_LAYERS) if (m.getLayer(`cit-${l.id}`)) m.setLayoutProperty(`cit-${l.id}`, 'visibility', props.citrus?.includes(l.id) ? 'visible' : 'none');
    for (const l of FLWMI_LAYERS) if (m.getLayer(`fw-${l.id}`)) m.setLayoutProperty(`fw-${l.id}`, 'visibility', props.flwmi?.includes(l.id) ? 'visible' : 'none');
    for (const l of PC_LAYERS) if (m.getLayer(`pc-${l.id}`)) m.setLayoutProperty(`pc-${l.id}`, 'visibility', props.palmCoast?.includes(l.id) ? 'visible' : 'none');
  }, [props.charlotte, props.stLucie, props.citrus, props.flwmi, props.palmCoast, ready]);
  useEffect(() => { if (ready) refreshNpRef.current(); }, [props.northPort, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const id of ['cmbs-circle', 'cmbs-label']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', props.cmbs ? 'visible' : 'none');
    for (const id of ['cmbsfl-circle', 'cmbsfl-label']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', props.cmbsFl ? 'visible' : 'none');
    for (const id of ['cmbs-circle', 'cmbs-label']) if (m.getLayer(id)) m.setFilter(id, ['in', ['get', 'due'], ['literal', props.cmbsBands || []]]);
    for (const id of ['cmbsfl-circle', 'cmbsfl-label']) if (m.getLayer(id)) m.setFilter(id, ['in', ['get', 'due'], ['literal', props.cmbsFlBands || []]]);
  }, [props.cmbs, props.cmbsFl, props.cmbsBands, props.cmbsFlBands, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const c of CMBS_COUNTIES) for (const id of [`${c.id}-circle`, `${c.id}-label`]) if (m.getLayer(id)) {
      const s = props.cmbsCounties?.[c.id];
      m.setLayoutProperty(id, 'visibility', s?.on ? 'visible' : 'none');
      m.setFilter(id, ['in', ['get', 'band'], ['literal', s?.bands || []]]);
    }
  }, [props.cmbsCounties, ready]);
  useEffect(() => { if (ready) { refreshPolyRef.current(); refreshVsRef.current(); } }, [props.hernando, props.marion, props.polys, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const r of RASTER_SETS) if (m.getLayer(`rs-${r.id}`)) m.setLayoutProperty(`rs-${r.id}`, 'visibility', props.polys?.includes(r.id) ? 'visible' : 'none');
  }, [props.polys, ready]);
  useEffect(() => { if (ready) refreshCbRef.current(); }, [props.cocoaBeach, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const source = m.getSource('lot-selected') as maplibregl.GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features: props.selectedLot?.geometry ? [props.selectedLot as never] : [] });
    const dims = m.getSource('lot-dims') as maplibregl.GeoJSONSource | undefined;
    dims?.setData(edgeLabels(props.selectedLot ? [props.selectedLot] : [], e => `${(e.length * FT_PER_M).toFixed(1)} ft · ${e.length.toFixed(1)} m`));
  }, [props.selectedLot, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !m.getLayer('satellite')) return;
    m.setLayoutProperty('satellite', 'visibility', satellite ? 'visible' : 'none');
    // Lot outlines read better a touch heavier over imagery.
    m.setPaintProperty('lot-line', 'line-width', ['interpolate', ['linear'], ['zoom'], 15.5, satellite ? 1.5 : 1, 18, satellite ? 2.8 : 2.2]);
    try { localStorage.setItem('atlas-basemap', satellite ? 'satellite' : 'map'); } catch { /* storage unavailable */ }
  }, [satellite, ready]);

  useEffect(() => {
    marker.current?.remove(); marker.current = null;
    if (ready && map.current && props.addressCoordinates) {
      marker.current = new maplibregl.Marker({ color: '#254b3c' }).setLngLat(props.addressCoordinates).addTo(map.current);
    }
  }, [props.addressCoordinates, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource('place-pins') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: (props.placePins || []).map(p => ({ type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: p.coordinates }, properties: { id: p.id, title: p.title } })) });
  }, [props.placePins, ready]);
  useEffect(() => {
    const m = map.current, pins = props.placePins || [];
    if (!m || !ready || !props.placeFit || !pins.length) return;
    const b = new maplibregl.LngLatBounds(pins[0].coordinates, pins[0].coordinates);
    pins.forEach(p => b.extend(p.coordinates));
    m.fitBounds(b, { padding: { top: 90, bottom: 90, left: window.innerWidth > 760 ? 420 : 40, right: 50 }, maxZoom: 14, duration: 800 });
  }, [props.placeFit, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    for (const id of ['lot-sale-fill', 'lot-sale-label']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', saleColors ? 'visible' : 'none');
    try { localStorage.setItem('atlas-sale-colors', saleColors ? '1' : '0'); } catch { /* ignore */ }
  }, [saleColors, ready]);
  return <div className={`map-wrap${props.placing ? ' placing' : ''}`}><div ref={host} className="map-canvas" aria-label="Interactive Florida parcel map" />
    {!ready && !message && <div className="map-message">Loading map…</div>}
    {message && <div className={`map-message ${message.startsWith('Basemap') ? 'subtle' : ''}`} role="status">{message}</div>}
    {ready && <button className="here-button" onClick={() => { setHereStatus('Finding you…'); window.setTimeout(() => setHereStatus(v => v === 'Finding you…' ? '' : v), 8000); geo.current?.trigger(); }} title="Show where I am"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="3.5" fill="currentColor"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/></svg>Here I am</button>}
    {hereStatus && <div className="here-status" role="status">{hereStatus}</div>}
    {ready && <div className="basemap-switch" role="group" aria-label="Basemap"><button className={satellite ? '' : 'on'} aria-pressed={!satellite} onClick={() => setSatellite(false)}>Map</button><button className={satellite ? 'on' : ''} aria-pressed={satellite} onClick={() => setSatellite(true)}>Satellite</button></div>}
    {lotStatus && <div className="lot-status" role="status">{lotStatus}</div>}
    {ready && saleCounts && <div className="sale-scale" role="group" aria-label="Latest sale colours">
      <div className="sale-scale-head"><strong>Latest sale</strong><button className={`toggle ${saleColors ? 'on' : ''}`} role="switch" aria-checked={saleColors} aria-label="Colour lots by latest sale" onClick={() => setSaleColors(v => !v)}><span/></button></div>
      {saleColors && <ul>
        <li><i style={{ background: '#d6336c' }}/>2026<b>{saleCounts.s2026}</b></li>
        <li><i style={{ background: '#14a37f' }}/>2025<b>{saleCounts.s2025}</b></li>
        <li><i style={{ background: '#3b6fd4' }}/>2024 and older<b>{saleCounts.sOlder}</b></li>
        <li><i className="none"/>No sale on the roll<b>{saleCounts.none}</b></li>
      </ul>}
      <small>Lots in view. The state roll carries only 2025–26 sales; older sales are added from the county for Broward, Lee, Miami-Dade, Pinellas, Bay, Leon and Okaloosa (latest sale only in Walton, Washington, Jackson and Suwannee).</small>
    </div>}
    <div className="map-caption"><span className="live-dot" /> MUNICIPAL OPEN DATA <span className="caption-divider">/</span> MONTRÉAL, QUÉBEC</div>
  </div>;
}

const esc = (v: unknown) => String(v ?? '').replace(/[<>&"]/g, '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Hover label: parcel, address and its latest sales (state roll plus any newer county sales already loaded) — no request needed. */
function hoverHtml(p: Record<string, unknown>) {
  const head = `<b>Parcel ${esc(p.LABEL || p.NO_LOT)}</b>${p.PHY_ADDR1 && !/^UNASSIGNED/i.test(String(p.PHY_ADDR1)) ? `<br>${esc(p.PHY_ADDR1)}` : ''}`;
  const countyOutline = typeof p.source === 'string' && String(p.NO_LOT).startsWith('c');
  const rows = [1, 2].map(i => ({ price: Number(p[`SALE_PRC${i}`]) || 0, yr: Number(p[`SALE_YR${i}`]) || 0, mo: Number(p[`SALE_MO${i}`]) || 0, day: 0 })).filter(r => r.yr);
  try {
    for (const c of JSON.parse(String(p.countySales || '[]')) as { ms: number; price: number }[]) {
      const d = new Date(c.ms), r = { price: c.price, yr: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, day: d.getUTCDate() };
      if (!rows.some(x => x.yr === r.yr && x.mo === r.mo && (x.price === r.price || !x.price))) rows.push(r);
    }
  } catch { /* no county sales */ }
  rows.sort((a, b) => b.yr - a.yr || b.mo - a.mo || b.day - a.day);
  const body = rows.length
    ? rows.slice(0, 3).map(r => `<div class="tip-sale"><span>${r.mo ? MONTHS[r.mo - 1] + ' ' : ''}${r.day ? r.day + ', ' : ''}${r.yr}</span><b>${r.price > 100 ? '$' + r.price.toLocaleString('en-US') : 'Nominal transfer'}</b></div>`).join('')
    : countyOutline ? '<br><small>No county sale record loaded — the state roll (with sales) is slow right now</small>' : '<small>No sale on the tax roll</small>';
  return `${head}${body}<small>Click for owner, value & full sales history</small>`;
}
