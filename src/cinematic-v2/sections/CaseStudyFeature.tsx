import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { observeMobileModelPool, warmCaseStudyModelCache, activateMountedModels } from '../productModelPreload';
import './CaseStudyPage.css';
import { Composition, useBriefStats } from '../caseStudyComposition';

const basePath = window.location.hostname.endsWith('github.io') ? '/whitedot-limex.in' : '';

// iOS Safari crashes when multiple WebGL contexts (model-viewer) are active simultaneously.
// Serve static placeholders on mobile; interactive 3D only on desktop (≥1024px).
const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
const bobbinHref  = `${basePath}/case-study/bobbin.html`;
const bobbinModel = `${basePath}/case-study/model/01-bobbin.glb?v=2`;
const containerHref  = `${basePath}/case-study/container.html`;
const containerModel = `${basePath}/case-study/model/02-paint-bucket.glb`;
const motorCoverHref   = `${basePath}/case-study/motor-cover.html`;
const motorCoverModel  = `${basePath}/case-study/model/03-motor-cover.glb`;
const handWashHref   = `${basePath}/case-study/hand-wash-bottle.html`;
const handWashModel  = `${basePath}/case-study/model/04-hand-wash-bottle.glb`;
const hardDishHref   = `${basePath}/case-study/product.html?p=hard-dish`;
const hardDishModel  = `${basePath}/case-study/model/05-hard-dish.glb`;
const consilePipeHref  = `${basePath}/case-study/consile-pipe.html`;
const consilePipeModel = `${basePath}/case-study/model/06-concealed-pipe.glb?v=2`;
const soapStandHref  = `${basePath}/case-study/product.html?p=soap-stand`;
const soapStandModel = `${basePath}/case-study/model/07-soap-stand.glb?v=2`;
const foodOilCanHref  = `${basePath}/case-study/product.html?p=food-oil-can`;
const foodOilCanModel = `${basePath}/case-study/model/08-food-oil-can.glb?v=3`;
const dairyContainerHref  = `${basePath}/case-study/product.html?p=dairy-products-container`;
const dairyContainerModel = `${basePath}/case-study/model/09-dairy-products-container.glb`;
const lunchBoxHref = `${basePath}/case-study/product.html?p=lunch-box`;
const lunchBoxModel = `${basePath}/case-study/model/10-lunch-box.glb`;
const dairySweetContainerHref = `${basePath}/case-study/product.html?p=dairy-sweet-container`;
const dairySweetContainerModel = `${basePath}/case-study/model/11-dairy-sweet-container.glb?v=2`;
const dairyRoundContainerHref = `${basePath}/case-study/product.html?p=dairy-round-container`;
const dairyRoundContainerModel = `${basePath}/case-study/model/12-d500-bowl.glb`;
const rectangleContainerHref = `${basePath}/case-study/product.html?p=rectangle-container`;
const rectangleContainerModel = `${basePath}/case-study/model/13-rectangle-container.glb?v=2`;
const roundPipeModel = `${basePath}/case-study/model/15-round-pipe.glb?v=3`;
const hook20mmHref = `${basePath}/case-study/product.html?p=20mm-hook`;
const hook20mmModel = `${basePath}/case-study/model/14-hook-20mm.glb?v=2`;
const applianceTrayModel = `${basePath}/case-study/model/16-fridge-washing-machine-tray.glb`;
const motorFanBladeModel = `${basePath}/case-study/model/17-motor-fan-blade.glb`;
const cupContainerModel = `${basePath}/case-study/model/18-cup-container.glb`;
const toothBrushModel = `${basePath}/case-study/model/19-toothbrush.glb`;
const petrolPipeModel = `${basePath}/case-study/model/20-petrol-pipe.glb`;
const proteinContainerModel = `${basePath}/case-study/model/21-protein-container.glb?v=3`;
const rectangleBoxModel = `${basePath}/case-study/model/22-rectangle-box.glb?v=3`;
const smallRoundBottleModel = `${basePath}/case-study/model/23-small-round-bottle.glb?v=2`;
const saltBottleModel = `${basePath}/case-study/model/24-salt-bottle.glb`;
const lightWeightContainerModel = `${basePath}/case-study/model/25-light-weight-container.glb`;
const foodTrayDishModel = `${basePath}/case-study/model/26-food-tray-dish.glb`;
const lightWeightDishModel = `${basePath}/case-study/model/27-thermoforming-dish.glb`;
const dermicoolPowderBottleHref = `${basePath}/case-study/product.html?p=dermicool-powder-bottle`;
const dermicoolPowderBottleModel = `${basePath}/case-study/model/28-powder-bottle.glb?v=3`;
const wovenThreadHref = `${basePath}/case-study/product.html?p=woven-thread`;
const wovenThreadModel = `${basePath}/case-study/model/29-woven-thread.glb`;
const toiletSeatHref = `${basePath}/case-study/product.html?p=toilet-seat`;
const toiletSeatModel = `${basePath}/case-study/model/30-toilet-seat.glb`;
const nonWovenBagHref = `${basePath}/case-study/product.html?p=non-woven-bag`;
const nonWovenBagModel = `${basePath}/case-study/model/31-non-woven-bag.glb`;
const courierBagHref = `${basePath}/case-study/product.html?p=courier-bag`;
const courierBagModel = `${basePath}/case-study/model/32-courier-bag.glb?v=2`;
const stripTapeHref = `${basePath}/case-study/product.html?p=strip-tape`;
const stripTapeModel = `${basePath}/case-study/model/33-strip-tape.glb`;
const darkTalpatriHref = `${basePath}/case-study/product.html?p=dark-plastic-talpatri`;
const darkTalpatriModel = `${basePath}/case-study/model/34-dark-talpatri.glb`;
const circleContainerHref = `${basePath}/case-study/product.html?p=circle-container`;
const circleContainerModel = `${basePath}/case-study/model/35-circle-container.glb`;
const bottleCapHref = `${basePath}/case-study/product.html?p=bottle-cap`;
const bottleCapModel = `${basePath}/case-study/model/36-bottle-cap.glb?v=2`;
const ballValveHref = `${basePath}/case-study/product.html?p=ball-valve`;
const ballValveModel = `${basePath}/case-study/model/37-ball-valve.glb`;
const thinWallContainerHref = `${basePath}/case-study/product.html?p=thin-wall-container`;
const thinWallContainerModel = `${basePath}/case-study/model/38-thin-wall-container.glb`;
const carryHandleCapHref = `${basePath}/case-study/product.html?p=carry-handle-cap`;
const carryHandleCapModel = `${basePath}/case-study/model/39-carry-handle-cap.glb?v=2`;
const toiletBrushHandleHref = `${basePath}/case-study/product.html?p=toilet-brush-handle`;
const toiletBrushHandleModel = `${basePath}/case-study/model/40-toilet-brush-handle.glb?v=2`;
const roundFoodContainerHref = `${basePath}/case-study/product.html?p=thin-wall-food-container`;
const roundFoodContainerModel = `${basePath}/case-study/model/41-round-food-container.glb`;
const filterHousingBlueHref = `${basePath}/case-study/product.html?p=water-filter-housing-blue`;
const filterHousingBlueModel = `${basePath}/case-study/model/42-blue-filter-housing.glb?v=2`;
const filterHousingWhiteHref = `${basePath}/case-study/product.html?p=water-filter-housing-white`;
const filterHousingWhiteModel = `${basePath}/case-study/model/43-white-filter-housing.glb?v=2`;
const filterHousingBB10Href = `${basePath}/case-study/product.html?p=water-filter-housing-bb-10`;
const filterHousingBB10Model = `${basePath}/case-study/model/44-bb10-filter-housing.glb`;
const imlCupHref = `${basePath}/case-study/product.html?p=iml-cup`;
const imlCupModel = `${basePath}/case-study/model/45-iml-cup.glb`;
const imlContainerHref = `${basePath}/case-study/product.html?p=iml-thin-wall-container`;
const imlContainerModel = `${basePath}/case-study/model/46-iml-container.glb`;
const ibmBottleHref = `${basePath}/case-study/product.html?p=ibm-bottle`;
const ibmBottleModel = `${basePath}/case-study/model/47-ibm-bottle.glb?v=2`;
type ProductKey = 'overview' | 'bobbin' | 'container' | 'motorCover' | 'handWashBottle' | 'hardDish' | 'consilePipe' | 'soapStand' | 'foodOilCan' | 'dairyProductsContainer' | 'lunchBox' | 'dairySweetContainer' | 'dairyRoundContainer' | 'rectangleContainer' | 'hook20mm' | 'roundPipe' | 'applianceTray' | 'motorFanBlade' | 'cupContainer' | 'toothBrush' | 'petrolPipe' | 'proteinContainer' | 'rectangleBox' | 'smallRoundBottle' | 'saltBottle' | 'lightWeightContainer' | 'foodTrayDish' | 'lightWeightDish' | 'dermicoolPowderBottle' | 'wovenThread' | 'toiletSeat' | 'nonWovenBag' | 'courierBag' | 'stripTape' | 'darkTalpatri' | 'circleContainer' | 'bottleCap' | 'ballValve' | 'thinWallContainer' | 'carryHandleCap' | 'toiletBrushHandle' | 'roundFoodContainer' | 'filterHousingBlue' | 'filterHousingWhite' | 'filterHousingBB10' | 'imlCup' | 'imlContainer' | 'ibmBottle';
const liveProductKeys = new Set<ProductKey>(['bobbin', 'container', 'motorCover', 'handWashBottle', 'hardDish', 'consilePipe', 'soapStand', 'foodOilCan', 'dairyProductsContainer', 'lunchBox', 'dairySweetContainer', 'dairyRoundContainer', 'rectangleContainer', 'hook20mm', 'roundPipe', 'applianceTray', 'motorFanBlade', 'cupContainer', 'toothBrush', 'petrolPipe', 'proteinContainer', 'rectangleBox', 'smallRoundBottle', 'saltBottle', 'lightWeightContainer', 'foodTrayDish', 'lightWeightDish', 'dermicoolPowderBottle', 'wovenThread', 'toiletSeat', 'nonWovenBag', 'courierBag', 'stripTape', 'darkTalpatri', 'circleContainer', 'bottleCap', 'ballValve', 'thinWallContainer', 'carryHandleCap', 'toiletBrushHandle', 'roundFoodContainer', 'filterHousingBlue', 'filterHousingWhite', 'filterHousingBB10', 'imlCup', 'imlContainer', 'ibmBottle']);

// Pending products — same card as live ones; 3D model + spec details land later.
const pendingProducts: { idx: string; slug: string; name: string; tag: string }[] = [];

function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const productStats: Record<ProductKey, { value: ReactNode; label: string; green?: boolean }[]> = {
  overview: [
    { value: '47', label: 'Products Mapped' },
    { value: '3D', label: 'Interactive' },
    { value: <>100<small>%</small></>, label: 'LIMEX + Color' },
    { value: <>~38<small>%</small></>, label: 'CO2e Cut (LCA)', green: true },
  ],
  bobbin: [
    { value: '01', label: 'Bobbin Study' },
    { value: <>40<small>%</small></>, label: 'LIMEX' },
    { value: <>60<small>%</small></>, label: 'PP' },
    { value: <>~31<small>%</small></>, label: 'Limestone in Part', green: true },
],
  container: [
    { value: '02', label: 'Paint Container' },
    { value: <>25<small>%</small></>, label: 'LIMEX' },
    { value: <>75<small>%</small></>, label: 'PP' },
    { value: <>~20<small>%</small></>, label: 'Limestone in Part', green: true },
],
  motorCover: [
    { value: '03', label: 'Motor Cover' },
    { value: <>50<small>%</small></>, label: 'LIMEX' },
    { value: <>50<small>%</small></>, label: 'PP' },
    { value: <>~39<small>%</small></>, label: 'Limestone in Part', green: true },
],
  handWashBottle: [
    { value: '04', label: 'Hand Wash Bottle' },
    { value: '2', label: 'Colorways' },
    { value: '3D', label: 'Static Preview' },
    { value: 'Live', label: 'Product 04', green: true },
],
  hardDish: [
    { value: '05', label: 'Hard Dish' },
    { value: '4', label: 'Colorways' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 05', green: true },
],
  consilePipe: [
    { value: '06', label: 'Concealed Pipe' },
    { value: 'ISI', label: 'Style Marking' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 06', green: true },
],
  soapStand: [
    { value: '07', label: 'Soap Stand' },
    { value: <>15<small>%</small></>, label: 'LIMEX (Sample)' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 07', green: true },
],
  foodOilCan: [
    { value: '08', label: 'Food Oil Can' },
    { value: '145', label: 'mm Wide Face' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 08', green: true },
],
  dairyProductsContainer: [
    { value: '09', label: 'Dairy Container' },
    { value: '1', label: 'Snap-Fit Lid + Tab' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 09', green: true },
],
  lunchBox: [
    { value: '10', label: 'Lunch Box' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Mini', label: 'Bento Container' },
    { value: 'Live', label: 'Product 10', green: true },
],
  dairySweetContainer: [
    { value: '11', label: 'Dairy Sweet Container' },
    { value: '200×140×50', label: 'mm Compact Envelope' },
    { value: 'PP', label: 'Food-Grade Material' },
    { value: 'Live', label: 'Product 11', green: true },
],
  dairyRoundContainer: [
    { value: '12', label: 'D500 Bowl' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'D500', label: 'Dairy Bowl' },
    { value: 'Live', label: 'Product 12', green: true },
],
  rectangleContainer: [
    { value: '13', label: 'D-250 Container' },
    { value: '250×190', label: 'mm Envelope' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 13', green: true },
],
  hook20mm: [
    { value: '14', label: '20 mm Hook' },
    { value: '19', label: 'mm Overall Width' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Live', label: 'Product 14', green: true },
],
  roundPipe: [
    { value: '15', label: 'Round Pipe' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 15', green: true },
],
  applianceTray: [
    { value: '16', label: 'Fridge / Washing Machine Tray' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 16', green: true },
],
  motorFanBlade: [
    { value: '17', label: 'Motor Fan Blade' },
    { value: '12', label: 'Radial Blades' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 17', green: true },
],
  cupContainer: [
    { value: '18', label: 'Cup Container' },
    { value: '95×95×149.75', label: 'mm Envelope' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 18', green: true },
],
  toothBrush: [
    { value: '19', label: 'Tooth Brush' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 19', green: true },
],
  petrolPipe: [
    { value: '20', label: 'Petrol Pipe' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 20', green: true },
],
  proteinContainer: [
    { value: '21', label: 'Protein Container' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 21', green: true },
],
  rectangleBox: [
    { value: '22', label: 'Rectangle Container' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 22', green: true },
],
  smallRoundBottle: [
    { value: '23', label: 'Small Round Bottle' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 23', green: true },
],
  saltBottle: [
    { value: '24', label: 'Salt Bottle' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 24', green: true },
],
  lightWeightContainer: [
    { value: '25', label: 'Light Weight Container' },
    { value: '3D', label: 'Photo-Matched' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 25', green: true },
],
  foodTrayDish: [
    { value: '26', label: 'Food Tray Dish' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 26', green: true },
],
  lightWeightDish: [
    { value: '27', label: 'Thermoforming Dish' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 27', green: true },
],
  dermicoolPowderBottle: [
    { value: '28', label: 'Powder Bottle' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 28', green: true },
],
  toiletSeat: [
    { value: '30', label: 'Toilet Seat' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 30', green: true },
],
  nonWovenBag: [
    { value: '31', label: 'Non Woven Bag' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 31', green: true },
],
  courierBag: [
    { value: '32', label: 'Courier Bag' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 32', green: true },
],
  stripTape: [
    { value: '33', label: 'Strip Tape' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 33', green: true },
],
  darkTalpatri: [
    { value: '34', label: 'Dark Plastic Talpatri' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 34', green: true },
],
  filterHousingWhite: [
    { value: '43', label: 'Water Filter Housing White' },
    { value: 'White', label: 'Finish' },
    { value: '10', label: 'Grip Ribs' },
    { value: 'External', label: 'Thread' },
  ],
  filterHousingBB10: [
    { value: '44', label: 'Water Filter Housing BB 10' },
    { value: 'White', label: 'Finish' },
    { value: '6', label: 'Grip Ribs' },
    { value: 'External', label: 'Thread' },
  ],
  imlCup: [
    { value: '45', label: 'IML Cup' },
    { value: 'Round', label: 'Rim' },
    { value: 'Square', label: 'Base' },
    { value: '30%', label: 'LIMEX' },
  ],
  imlContainer: [
    { value: '46', label: 'IML Thin Wall Container' },
    { value: '550 ml', label: 'Marked Capacity' },
    { value: 'Collar', label: 'Pull Tab Rim' },
    { value: '30%', label: 'LIMEX' },
  ],
  ibmBottle: [
    { value: '47', label: 'IBM Bottle' },
    { value: 'IBM', label: 'Process' },
    { value: 'White', label: 'Finish' },
    { value: 'Ribbed', label: 'Screw Cap' },
  ],
  filterHousingBlue: [
    { value: '42', label: 'Water Filter Housing Blue' },
    { value: 'Blue', label: 'Finish' },
    { value: '10', label: 'Grip Ribs' },
    { value: 'Internal', label: 'Thread' },
  ],
  roundFoodContainer: [
    { value: '41', label: 'Thin Wall Food Container' },
    { value: '600 ml', label: 'Marked Capacity' },
    { value: 'White', label: 'Finish' },
    { value: 'Stepped', label: 'Snap Rim' },
  ],
  toiletBrushHandle: [
    { value: '40', label: 'Toilet Brush Handle' },
    { value: '140 g', label: 'Original Weight' },
    { value: '160 g', label: 'Trial Weight' },
    { value: '34', label: 'Trial Record' },
  ],
  carryHandleCap: [
    { value: '39', label: 'Carry Handle Cap' },
    { value: 'Orange', label: 'Finish' },
    { value: 'Folding', label: 'Carry Handle' },
    { value: 'Smooth', label: 'Outer Skirt' },
  ],
  thinWallContainer: [
    { value: '38', label: 'Thin Wall Container' },
    { value: '21.12 g', label: 'Original Weight' },
    { value: '24.56 g', label: 'Trial Weight' },
    { value: '30', label: 'Trial Record', green: true },
  ],
  ballValve: [
    { value: '37', label: 'Ball Valve' },
    { value: '30%', label: 'LIMEX in Trial' },
    { value: '70%', label: 'PP in Trial' },
    { value: '29', label: 'Trial Record', green: true },
  ],
  bottleCap: [
    { value: '36', label: 'Bottle Cap' },
    { value: '48.4 g', label: 'Original Weight' },
    { value: '56.0 g', label: 'Trial Weight' },
    { value: 'TDS', label: 'Trial Record', green: true },
  ],
  circleContainer: [
    { value: '35', label: 'Circle Container' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 35', green: true },
],
  wovenThread: [
    { value: '29', label: 'Woven Thread' },
    { value: '3D', label: 'Interactive Model' },
    { value: 'Pending', label: 'Verified Specs' },
    { value: 'Live', label: 'Product 29', green: true },
],
};

export default function CaseStudyFeature() {
  const cardRef    = useRef<HTMLDivElement>(null);
  const gridRef    = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const rafRef     = useRef<number>(0);
  const activeProductRef = useRef<ProductKey>('overview');
  const allProductsOpenRef = useRef(false);
  const [activeProduct, setActiveProduct] = useState<ProductKey>('overview');
  const activeStats = useBriefStats(activeProduct, productStats[activeProduct]);
  // Which products currently get a live <model-viewer>, on EVERY viewport (the
  // pool used to be mobile-only; 70 mounted viewers froze desktop too). Starts
  // EMPTY on purpose — pre-seeding it made the page build WebGL contexts during
  // initial load for a grid that sits far below the fold. observeMobileModelPool
  // promotes products as their cards actually approach the viewport.
  const [activeModels, setActiveModels] = useState<Set<string>>(() => new Set());
  const [allProductsOpen, setAllProductsOpen] = useState(false);
  const [gridInView, setGridInView] = useState(false);
  const setActiveProductKey = useCallback((key: ProductKey) => {
    if (activeProductRef.current === key) return;
    activeProductRef.current = key;
    setActiveProduct(key);
  }, []);
  const showAllProducts = useCallback(() => {
    allProductsOpenRef.current = true;
    setAllProductsOpen(true);
    setActiveProductKey('overview');
    requestAnimationFrame(() => {
      gridRef.current?.querySelectorAll<HTMLElement>('.csp-pcard').forEach((card) => {
        card.style.transform = 'none';
        card.style.opacity = '1';
        card.style.zIndex = '1';
      });
      if (gridRef.current) gridRef.current.style.transform = 'none';
    });
  }, [setActiveProductKey]);
  const hideAllProducts = useCallback(() => {
    allProductsOpenRef.current = false;
    setAllProductsOpen(false);
    setActiveProductKey('overview');
  }, [setActiveProductKey]);

  useEffect(() => {
    // ── 3D Coverflow marquee ──
    const grid    = gridRef.current;
    const section = sectionRef.current;
    if (!grid || !section) return;

    // ── Inject model-viewer, but not before the section is worth it ──
    // This block sits far down the page, yet its <LazySection> wrapper is only
    // a Suspense boundary: the component mounts at page load, so the viewer
    // (a 244 kB module) and three GLBs used to download and decode while the
    // hero was still painting. That alone held the load event ~10 s past the
    // last request and dominated LCP.
    //
    // Now it starts one viewport-and-a-half early, which on any real scroll is
    // still well before the cards are seen, and the LRU pool below keeps
    // staggering per-card activation exactly as before. model-viewer 4.x
    // shares one WebGL context across instances, so this stays safe on mobile
    // as long as the marquee's continuous per-frame work (the actual
    // mobile-crash cause, see below) stays off.
    let product13Warmup = 0;
    const loadViewer = () => {
      if (!customElements.get('model-viewer') && !document.querySelector('script[data-model-viewer]')) {
        const s = document.createElement('script');
        s.type = 'module';
        s.src = `${basePath}/case-study/js/model-viewer.min.js`;
        s.dataset.modelViewer = 'true';
        document.head.appendChild(s);
      }
      // Warm only the couple of cards visible without scrolling the marquee;
      // the rest lean on the LRU pool's own IntersectionObserver.
      product13Warmup = window.setTimeout(
        () => warmCaseStudyModelCache([bobbinModel, containerModel, motorCoverModel]),
        300,
      );
    };

    let viewerObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === 'undefined') {
      loadViewer();
    } else {
      viewerObserver = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          viewerObserver?.disconnect();
          viewerObserver = null;
          loadViewer();
        },
        { rootMargin: '150% 0px' },
      );
      viewerObserver.observe(section);
    }

    const stopMobilePool = observeMobileModelPool(grid, setActiveModels);

    let scrollX  = 0;
    const speed  = 0.65;
    let paused   = false;
    let visible  = false;

    const slideEvents = new AbortController();
    const { signal } = slideEvents;
    let sliding = () => false;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (!isMobileViewport) {
      grid.addEventListener('mouseenter', () => { paused = true; }, { signal });
      grid.addEventListener('mouseleave', () => { paused = false; }, { signal });
      const slideUrl = basePath + '/case-study/js/slide.js';
      import(/* @vite-ignore */ slideUrl).then(({ bindSlide }) => {
        if (signal.aborted) return;
        sliding = bindSlide(grid, (delta: number) => {
          const cycle = (grid.children[grid.childElementCount / 2] as HTMLElement).offsetLeft - (grid.children[0] as HTMLElement).offsetLeft;
          if (!cycle) return;
          scrollX = ((scrollX + delta) % cycle + cycle) % cycle;
          grid.style.transform = 'translate3d(' + -scrollX + 'px,0,0)';
        }, () => !allProductsOpenRef.current, signal);
      });
    }

    const cardEls = [...grid.querySelectorAll<HTMLElement>('.csp-pcard')];
    cardEls.forEach((c, i) => c.style.setProperty('--ci', String(Math.min(i, 8))));

    // Scroll-triggered staggered entrance for the card grid (mirrors the
    // static case-study page) — one-shot, disconnects after first reveal.
    const gridSection = section.querySelector<HTMLElement>('.csp-grid-section');
    if (gridSection) {
      // threshold MUST stay 0: it is a fraction of the observed element, not of
      // the viewport. On mobile the grid renders in --all mode (35 cards
      // stacked in one column, ~14000px tall), so the old `threshold: 0.1`
      // demanded ~1400px of it be visible at once — impossible in an ~850px
      // viewport. The class was therefore never added, and because
      // `.csp-grid-section:not(.csp-inview) .csp-pmedia/.csp-pinfo` is
      // `opacity: 0`, every card rendered as a blank white rectangle on phones.
      if ('IntersectionObserver' in window) {
        const revealIO = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              setGridInView(true);
              revealIO.disconnect();
            }
          },
          { threshold: 0 },
        );
        revealIO.observe(gridSection);
      } else {
        setGridInView(true);
      }
    }

    function applyCardTransforms() {
      const sRect   = section!.getBoundingClientRect();
      const centerX = sRect.left + sRect.width / 2;
      const halfW   = sRect.width * 0.5;
      let nearestProduct: ProductKey | null = null;
      let nearestDistance = Number.POSITIVE_INFINITY;

      // ── READ PASS ── measure every card first, before touching any style.
      // Interleaving getBoundingClientRect() with style writes forced a
      // synchronous reflow per card (~56 cards) every frame — the marquee's
      // main-thread jank. Batching all reads, then all writes, is one reflow
      // per frame instead of one per card.
      const offsets = cardEls.map((c) => {
        const r  = c.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        return Math.max(-1.6, Math.min(1.6, (cx - centerX) / halfW));
      });

      // ── WRITE PASS ── apply transforms; no layout reads in this loop.
      cardEls.forEach((c, i) => {
        const t    = offsets[i];
        const absT = Math.abs(t);
        // 3D coverflow transforms promote every card (~70 with the duplicated
        // list) to its own GPU layer — too much memory for iOS Safari. Flat
        // marquee on mobile; the grid's translate3d still scrolls the strip.
        if (!isMobileViewport) {
          const rotY  = t * 28;
          const scale = 1 - absT * 0.14;
          const tz    = -absT * 60;
          const opa   = Math.max(0.82, 1 - absT * 0.22);
          c.style.transform = `rotateY(${rotY}deg) scale(${scale}) translateZ(${tz}px)`;
          c.style.opacity   = String(opa);
          c.style.zIndex    = String(Math.round((1 - absT) * 10));
        }
        const product = c.dataset.product as ProductKey | undefined;
        if (product && liveProductKeys.has(product) && absT < nearestDistance) {
          nearestProduct = product;
          nearestDistance = absT;
        }
      });
      if ((!paused || sliding()) && nearestProduct && nearestDistance < 0.34) {
        setActiveProductKey(nearestProduct);
      }
    }

    function tick() {
      // Pause RAF loop when section is off-screen to save CPU/GPU on mobile.
      if (!visible) {
        rafRef.current = 0;
        return;
      }
      if (!paused && !sliding() && !reduced.matches && !allProductsOpenRef.current) {
        scrollX += speed;
        const half = (grid!.children[grid!.childElementCount / 2] as HTMLElement).offsetLeft - cardEls[0].offsetLeft;
        if (scrollX >= half) scrollX -= half;
        grid!.style.transform = `translate3d(${-scrollX}px,0,0)`;
      }
      if (!allProductsOpenRef.current) {
        applyCardTransforms();
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    // Gate the RAF loop on visibility so it doesn't run offscreen. The
    // per-frame getBoundingClientRect() read pass over ~56 duplicated-for-
    // looping cards, sustained while the section is in view, is the kind of
    // continuous main-thread + compositor load that crashes mobile Safari
    // ("A problem repeatedly occurred") — so on mobile skip the marquee
    // loop entirely; the grid renders once, statically, in --all mode.
    const visIO = isMobileViewport ? null : new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !rafRef.current) {
          rafRef.current = requestAnimationFrame(tick);
        }
      },
      { threshold: 0 },
    );
    visIO?.observe(section);

    // ── Mouse-tracking glow (desktop only) ──
    if (!isMobileViewport) {
      section.querySelectorAll<HTMLElement>('.csp-pcard.live').forEach(c => {
        const glow = c.querySelector<HTMLElement>('.csp-pglow');
        if (!glow) return;
        c.addEventListener('mouseenter', () => {
          const product = c.dataset.product as ProductKey | undefined;
          if (product && liveProductKeys.has(product)) setActiveProductKey(product);
        });
        c.addEventListener('mousemove', (e: MouseEvent) => {
          const r = c.getBoundingClientRect();
          glow.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
          glow.style.setProperty('--gy', ((e.clientY - r.top)  / r.height * 100).toFixed(1) + '%');
        });
      });
    }

    // ── Touch/mobile: drive the stat panel from scroll position ──
    // Both mechanisms that set the active product are desktop-only: the
    // marquee RAF (its per-frame layout reads crash mobile Safari) and the
    // mouseenter handlers above (touch devices never fire hover). That left
    // the hero stat panel frozen on 'overview' for all 35 cards on mobile,
    // even though the copy right above it promises the stats change as you
    // pick a product. A scrollspy is the cheap equivalent: a thin band across
    // the middle of the viewport, so the panel follows whichever card the
    // user has scrolled to. IntersectionObserver only fires on band
    // crossings — no per-frame work, so the crash constraint still holds.
    let statSpy: IntersectionObserver | null = null;
    if (isMobileViewport && 'IntersectionObserver' in window) {
      statSpy = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const product = (entry.target as HTMLElement).dataset.product as ProductKey | undefined;
            if (product && liveProductKeys.has(product)) setActiveProductKey(product);
          }
        },
        { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
      );
      cardEls.forEach((c) => statSpy!.observe(c));
    }

    return () => {
      slideEvents.abort();
      stopMobilePool?.();
      statSpy?.disconnect();
      viewerObserver?.disconnect();
      window.clearTimeout(product13Warmup);
      visIO?.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [setActiveProductKey]);

  // Every <model-viewer> in this grid is mounted by the LRU pool, after the
  // effect above has already run — so nothing else is watching for them. The
  // pool's own IntersectionObserver has by then decided the card is near the
  // viewport, which is the only thing an activation observer would re-check, so
  // set `src` directly here. Runs on all viewports now that the pool does.
  // Already-activated viewers are skipped by enqueueActivation's src check.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    activateMountedModels(grid);
  }, [activeModels]);

  // Product cards — rendered twice for infinite scroll.
  // Static markup with zero dependency on activeProduct/allProductsOpen — memoized
  // so the RAF-driven setActiveProductKey() calls (fired every time the marquee's
  // nearest-to-center card changes, i.e. continuously while scrolling) don't force
  // React to rebuild/reconcile ~54 <model-viewer> elements on every frame-adjacent
  // state update. Previously this was a plain inline JSX expression recreated on
  // every render of the component.
  const cards = useMemo(() => (
    <>
      {/* 01 Bobbin — live */}
      <a className="csp-pcard featured live" href={bobbinHref} data-product="bobbin">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">01</span>
          {(activeModels.has('bobbin')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={bobbinModel}
              alt="Bobbin — LIMEX textile bobbin 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="30deg 75deg 105%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">Featured</span>
            </div>
            <div className="csp-pname">Bobbin</div>
            <div className="csp-ptag">Textile Bobbin · Injection Moulded</div>
            <div className="csp-pbar">
              <span style={{ flex:40, height:'100%', background:'var(--cs-green)', display:'block' }} />
              <span style={{ flex:60, height:'100%', background:'#d0d3ce', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">40% LIMEX</span>
              <span className="csp-psep">·</span>
              <span className="csp-pdot lx" /><span className="csp-pblabel">60% PP</span>
            </div>
          </div>
          <span className="csp-pgo">→</span>
        </div>
      </a>

      {/* 02 Paint Container — live */}
      <a className="csp-pcard featured live" href={containerHref} data-product="container">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">02</span>
          {(activeModels.has('container')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={containerModel}
              alt="Paint container - red body and bright white snap lid 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="12deg 74deg 108%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Study</span>
            </div>
            <div className="csp-pname">Paint Container</div>
            <div className="csp-ptag">Paint Pail - 25% LIMEX</div>
            <div className="csp-pbar">
              <span style={{ flex:25, height:'100%', background:'var(--cs-green)', display:'block' }} />
              <span style={{ flex:75, height:'100%', background:'#c4c7c0', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">25% LIMEX</span>
              <span className="csp-psep">·</span>
              <span className="csp-pdot lx" /><span className="csp-pblabel">75% PP</span>
            </div>
          </div>
          <span className="csp-pgo">→</span>
        </div>
      </a>
      {/* 03 Motor Cover - live */}
      <a className="csp-pcard featured live" href={motorCoverHref} data-product="motorCover">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">03</span>
          {(activeModels.has('motorCover')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={motorCoverModel}
              alt="Motor Cover — black vented motor fan cover 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="35deg 72deg 112%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Study</span>
            </div>
            <div className="csp-pname">Motor Cover</div>
            <div className="csp-ptag">Motor Fan Cover · 50% LIMEX</div>
            <div className="csp-pbar">
              <span style={{ flex:50, height:'100%', background:'var(--cs-green)', display:'block' }} />
              <span style={{ flex:50, height:'100%', background:'#c4c7c0', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">50% LIMEX</span>
              <span className="csp-psep">·</span>
              <span className="csp-pdot lx" /><span className="csp-pblabel">50% PP</span>
            </div>
          </div>
          <span className="csp-pgo">→</span>
        </div>
      </a>
      {/* 04 Adhesive Dispenser Container - live */}

      {/* 04 Hand Wash Bottle — live */}
      <a className="csp-pcard featured live" href={handWashHref} data-product="handWashBottle">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">04</span>
          {(activeModels.has('handWashBottle')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={handWashModel}
              alt="Hand Wash Bottle - white and green faceted LIMEX pump bottles 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0.9"
              shadow-softness="0.8"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="0deg 78deg 108%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Study</span>
            </div>
            <div className="csp-pname">Hand Wash Bottle</div>
            <div className="csp-ptag">Personal Care Packaging - Two Colorways</div>
            <div className="csp-pbar">
              <span style={{ flex:50, height:'100%', background:'#f2efe6', display:'block' }} />
              <span style={{ flex:50, height:'100%', background:'var(--cs-green)', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">White</span>
              <span className="csp-psep">-</span>
              <span className="csp-pdot lx" /><span className="csp-pblabel">Green</span>
            </div>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 05 Hard Dish - live */}
      <a className="csp-pcard featured live" href={hardDishHref} data-product="hardDish">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">05</span>
          {(activeModels.has('hardDish')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={hardDishModel}
              alt="Hard Dish - four-colorway 3-compartment LIMEX serving dish 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0.9"
              shadow-softness="0.8"
              exposure="1.22"
              tone-mapping="neutral"
              environment-image="legacy"
              camera-orbit="20deg 80deg 115%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Model</span>
            </div>
            <div className="csp-pname">Hard Dish</div>
            <div className="csp-ptag">Kitchenware - Four Colorways</div>
            <div className="csp-pbar">
              <span style={{ flex:25, height:'100%', background:'#3b4a77', display:'block' }} />
              <span style={{ flex:25, height:'100%', background:'#f2efe6', display:'block' }} />
              <span style={{ flex:25, height:'100%', background:'#ef7250', display:'block' }} />
              <span style={{ flex:25, height:'100%', background:'#a9d4b4', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">Navy - White</span>
              <span className="csp-psep">-</span>
              <span className="csp-pdot lx" /><span className="csp-pblabel">Coral - Mint</span>
            </div>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 06 Concealed Pipe - live */}
      <a className="csp-pcard featured live" href={consilePipeHref} data-product="consilePipe">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">06</span>
          {(activeModels.has('consilePipe')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={consilePipeModel}
              alt="Concealed Pipe - black rigid conduit pipe with blue stripe and embossed ISI marking 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="24deg 68deg 100%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Model</span>
            </div>
            <div className="csp-pname">Concealed Pipe</div>
            <div className="csp-ptag">Rigid Conduit Pipe - Visual Reference</div>
            <Composition k="consilePipe">Material spec pending</Composition>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 07 Soap Stand - live */}
      <a className="csp-pcard featured live" href={soapStandHref} data-product="soapStand">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">07</span>
          {(activeModels.has('soapStand')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={soapStandModel}
              alt="Soap Stand - covered soap dish with knit-embossed lid, bow and drain insert 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0"
              exposure="1.1"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="28deg 70deg 108%"
              autoplay
              animation-name="Explode"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Model</span>
            </div>
            <div className="csp-pname">Soap Stand</div>
            <div className="csp-ptag">Covered Soap Dish - 15% LIMEX Sample</div>
            <div className="csp-pbar">
              <span style={{ flex:15, height:'100%', background:'var(--cs-green)', display:'block' }} />
              <span style={{ flex:85, height:'100%', background:'#d0d3ce', display:'block' }} />
            </div>
            <div className="csp-pbarlabels">
              <span className="csp-pdot pp" /><span className="csp-pblabel">15% LIMEX (marked on sample)</span>
            </div>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 08 Food Oil Can - live */}
      <a className="csp-pcard featured live" href={foodOilCanHref} data-product="foodOilCan">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">08</span>
          {(activeModels.has('foodOilCan')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={foodOilCanModel}
              alt="Food Oil Can - wide offset-cap oil jug with moulded handle 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0.9"
              shadow-softness="0.8"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="22deg 72deg 108%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Model</span>
            </div>
            <div className="csp-pname">Food Oil Can</div>
            <div className="csp-ptag">Offset-Cap Oil Can - Visual Reference</div>
            <Composition k="foodOilCan">Material spec pending</Composition>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 09 Dairy Products Container - live */}
      <a className="csp-pcard featured live" href={dairyContainerHref} data-product="dairyProductsContainer">
        <div className="csp-border-beam" />
        <div className="csp-pglass" />
        <div className="csp-pglow" />
        <div className="csp-pmedia">
          <span className="csp-pidx">09</span>
          {(activeModels.has('dairyProductsContainer')) ? (
            // @ts-ignore custom element
            <model-viewer
              data-model-src={dairyContainerModel}
              alt="Dairy Products Container - tapered round tub with snap-fit lid and tamper-seal tab 3D model"
              loading="lazy"
              interaction-prompt="none"
              shadow-intensity="0.9"
              shadow-softness="0.8"
              exposure="1.0"
              tone-mapping="neutral"
              environment-image="neutral"
              camera-orbit="18deg 74deg 108%"
              style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
            />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
              <span className="csp-pfeatured">New Model</span>
            </div>
            <div className="csp-pname">Dairy Products Container</div>
            <div className="csp-ptag">Snap-Lid Dairy Tub - Visual Reference</div>
            <Composition k="dairyProductsContainer">Material spec pending</Composition>
          </div>
          <span className="csp-pgo">-&gt;</span>
        </div>
      </a>

      {/* 10 Lunch Box - live, original mini-bento model */}
      <a className="csp-pcard featured live" href={lunchBoxHref} data-product="lunchBox">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">10</span>
          {(activeModels.has('lunchBox')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={lunchBoxModel} alt="Lunch Box mini bento container 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.9" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="38deg 68deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Lunch Box</div><div className="csp-ptag">Mini Bento Container - Visual Reference</div><Composition k="lunchBox">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 11 Dairy Sweet Container - live */}
      <a
          className="csp-pcard featured live"
          href={dairySweetContainerHref}
          data-product="dairySweetContainer"
        >
          <div className="csp-border-beam" />
          <div className="csp-pglass" />
          <div className="csp-pglow" />
          <div className="csp-pmedia">
            <span className="csp-pidx">11</span>
            {(activeModels.has('dairySweetContainer')) ? (
            // @ts-ignore custom element
              <model-viewer
              data-model-src={dairySweetContainerModel}
                alt="Dairy Sweet Container - D-500 food-grade PP container 3D model"
              loading="lazy"
                interaction-prompt="none"
                shadow-intensity="0.75"
                shadow-softness="0.8"
                exposure="1.0"
                tone-mapping="neutral"
                environment-image="neutral"
                camera-orbit="25deg 58deg 106%"
                style={{ width: '100%', height: '100%', background: 'transparent', outline: 'none', pointerEvents: 'none' }}
              />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
          </div>
          <div className="csp-pinfo">
            <div>
              <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}><span className="csp-pfeatured">New Model</span></div>
              <div className="csp-pname">Dairy Sweet Container</div>
              <div className="csp-ptag">Compact rectangular PP container</div>
              <div className="csp-pbar"><span style={{ flex:100, height:'100%', background:'var(--cs-green)', display:'block' }} /></div>
              <div className="csp-pbarlabels"><span className="csp-pdot pp" /><span className="csp-pblabel">Food-grade PP</span></div>
            </div>
            <span className="csp-pgo">-&gt;</span>
          </div>
        </a>

      {/* 12 D500 Bowl - live */}
      <a className="csp-pcard featured live" href={dairyRoundContainerHref} data-product="dairyRoundContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">12</span>
          {(activeModels.has('dairyRoundContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={dairyRoundContainerModel} alt="D500 Bowl 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.9" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="18deg 68deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">D500 Bowl</div><div className="csp-ptag">Dairy Packaging - Interactive 3D Model</div><Composition k="dairyRoundContainer">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 13 D-250 Rectangle Container - live */}
      <a className="csp-pcard featured live" href={rectangleContainerHref} data-product="rectangleContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">13</span>
          {(activeModels.has('rectangleContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={rectangleContainerModel} alt="D-250 rectangular container 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.9" shadow-softness="0.75" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="22deg 58deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">D-250 Container</div><div className="csp-ptag">One-Piece Molded Plastic Container - Interactive 3D Model</div><Composition k="rectangleContainer">Photo-matched geometry</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 14 20 mm Hook — live (newest); shown in numeric sequence after 14 */}
      <a className="csp-pcard featured live" href={hook20mmHref} data-product="hook20mm">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">14</span>
          {(activeModels.has('hook20mm')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={hook20mmModel} alt="20 mm hook plastic 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="55deg 62deg 105%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">20 mm Hook</div><div className="csp-ptag">Hardware - Interactive 3D Model</div><Composition k="hook20mm">Photo-matched geometry</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 15 Round Pipe - live model, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/round-pipe.html`} data-product="roundPipe">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">15</span>
          {(activeModels.has('roundPipe')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={roundPipeModel} alt="Round Pipe molded plastic 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="80deg 76deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Round Pipe</div><div className="csp-ptag">Industrial Pipe - Interactive 3D Model</div><Composition k="roundPipe">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 16 Fridge / Washing Machine Tray - live model, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=appliance-tray`} data-product="applianceTray">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">16</span>
          {(activeModels.has('applianceTray')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={applianceTrayModel} alt="Fridge / Washing Machine Tray molded plastic 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="24deg 46deg 104%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Fridge / Washing Machine Tray</div><div className="csp-ptag">Appliance Component - Interactive 3D Model</div><Composition k="applianceTray">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 17 Motor Fan Blade - live model, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=motor-fan-blade`} data-product="motorFanBlade">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">17</span>
          {(activeModels.has('motorFanBlade')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={motorFanBladeModel} alt="12-blade industrial motor fan blade impeller 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="28deg 58deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Motor Fan Blade</div><div className="csp-ptag">Motor Component - Interactive 3D Model</div><Composition k="motorFanBlade">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 18 Cup Container - live model, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=cup-container`} data-product="cupContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">18</span>
          {(activeModels.has('cupContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={cupContainerModel} alt="Cup Container food-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 78deg 112%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Cup Container</div><div className="csp-ptag">Food Packaging - Interactive 3D Model</div><Composition k="cupContainer">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 19 Tooth Brush Collection - live model, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=tooth-brush`} data-product="toothBrush">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">19</span>
          {(activeModels.has('toothBrush')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={toothBrushModel} alt="Tooth Brush Collection personal-care 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="14deg 30deg 104%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Tooth Brush Collection</div><div className="csp-ptag">Personal Care - Interactive 3D Model</div><Composition k="toothBrush">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 20 Petrol Pipe - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=petrol-pipe`} data-product="petrolPipe">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">20</span>
          {(activeModels.has('petrolPipe')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={petrolPipeModel} alt="Petrol Pipe automotive 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="24deg 56deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Petrol Pipe</div><div className="csp-ptag">Automotive Component - Interactive 3D Model</div><Composition k="petrolPipe">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 21 Protein Container - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=protein-container`} data-product="proteinContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">21</span>
          {(activeModels.has('proteinContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={proteinContainerModel} alt="Unbranded tall round protein-container 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="0deg 78deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Protein Container</div><div className="csp-ptag">Nutrition Packaging - Interactive 3D Model</div><Composition k="proteinContainer">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 22 Rectangle Container - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=rectangle-box`} data-product="rectangleBox">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">22</span>
          {(activeModels.has('rectangleBox')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={rectangleBoxModel} alt="Rectangle Container general-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="22deg 60deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Rectangle Container</div><div className="csp-ptag">General Packaging - Interactive 3D Model</div><Composition k="rectangleBox">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 23 Small Round Bottle - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=small-round-bottle`} data-product="smallRoundBottle">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">23</span>
          {(activeModels.has('smallRoundBottle')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={smallRoundBottleModel} alt="Small round bottle general-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.9" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 76deg 112%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Small Round Bottle</div><div className="csp-ptag">General Packaging - Interactive 3D Model</div><Composition k="smallRoundBottle">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 24 Salt Bottle - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=salt-bottle`} data-product="saltBottle">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">24</span>
          {(activeModels.has('saltBottle')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={saltBottleModel} alt="Salt Bottle food-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 74deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Salt Bottle</div><div className="csp-ptag">Food Packaging - Interactive 3D Model</div><Composition k="saltBottle">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 25 Light Weight Container - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=light-weight-container`} data-product="lightWeightContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">25</span>
          {(activeModels.has('lightWeightContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={lightWeightContainerModel} alt="Light Weight Container general-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="24deg 56deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Light Weight Container</div><div className="csp-ptag">General Packaging - Interactive 3D Model</div><Composition k="lightWeightContainer">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 26 Food Tray Dish - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=food-tray-dish`} data-product="foodTrayDish">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">26</span>
          {(activeModels.has('foodTrayDish')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={foodTrayDishModel} alt="Food Tray Dish food-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="26deg 60deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Food Tray Dish</div><div className="csp-ptag">Food Packaging - Interactive 3D Model</div><Composition k="foodTrayDish">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 27 Thermoforming Dish - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={`${basePath}/case-study/product.html?p=light-weight-dish`} data-product="lightWeightDish">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">27</span>
          {(activeModels.has('lightWeightDish')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={lightWeightDishModel} alt="Thermoforming Dish kitchenware 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="24deg 66deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Thermoforming Dish</div><div className="csp-ptag">Kitchenware - Interactive 3D Model</div><Composition k="lightWeightDish">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 28 Dermicool Powder Bottle - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={dermicoolPowderBottleHref} data-product="dermicoolPowderBottle">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">28</span>
          {(activeModels.has('dermicoolPowderBottle')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={dermicoolPowderBottleModel} alt="Powder Bottle personal-care 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 74deg 112%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Powder Bottle</div><div className="csp-ptag">Personal Care Packaging - Interactive 3D Model</div><Composition k="dermicoolPowderBottle">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 29 Woven Thread - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={wovenThreadHref} data-product="wovenThread">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">29</span>
          {(activeModels.has('wovenThread')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={wovenThreadModel} alt="Woven Thread textile material 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 74deg 105%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Woven Thread</div><div className="csp-ptag">Textile Material - Interactive 3D Model</div><Composition k="wovenThread">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>



      {/* 30 Toilet Seat - model live, verified composition pending */}

      {/* 30 Non Woven Bag - model live, verified composition pending */}

      {/* 30 Toilet Seat - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={toiletSeatHref} data-product="toiletSeat">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">30</span>
          {(activeModels.has('toiletSeat')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={toiletSeatModel} alt="Toilet Seat sanitaryware 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="10deg 78deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Toilet Seat</div><div className="csp-ptag">Sanitaryware - Interactive 3D Model</div><Composition k="toiletSeat">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 31 Non Woven Bag - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={nonWovenBagHref} data-product="nonWovenBag">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">31</span>
          {(activeModels.has('nonWovenBag')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={nonWovenBagModel} alt="Non Woven Bag packaging-textile 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="14deg 82deg 106%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Non Woven Bag</div><div className="csp-ptag">Packaging Textile - Interactive 3D Model</div><Composition k="nonWovenBag">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 32 Courier Bag - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={courierBagHref} data-product="courierBag">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">32</span>
          {(activeModels.has('courierBag')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={courierBagModel} alt="Courier Bag logistics-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="10deg 82deg 104%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Courier Bag</div><div className="csp-ptag">Logistics Packaging - Interactive 3D Model</div><Composition k="courierBag">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 33 Strip Tape - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={stripTapeHref} data-product="stripTape">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">33</span>
          {(activeModels.has('stripTape')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={stripTapeModel} alt="Strip Tape industrial-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="24deg 68deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Strip Tape</div><div className="csp-ptag">Industrial Packaging - Interactive 3D Model</div><Composition k="stripTape">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 34 Dark Plastic Talpatri - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={darkTalpatriHref} data-product="darkTalpatri">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">34</span>
          {(activeModels.has('darkTalpatri')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={darkTalpatriModel} alt="Dark Plastic Talpatri industrial-sheeting 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 48deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Dark Plastic Talpatri</div><div className="csp-ptag">Industrial Sheeting - Interactive 3D Model</div><Composition k="darkTalpatri">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 35 Circle Container - model live, verified composition pending */}
      <a className="csp-pcard featured live" href={circleContainerHref} data-product="circleContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">35</span>
          {(activeModels.has('circleContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={circleContainerModel} alt="Circle Container general-packaging 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="20deg 76deg 112%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Circle Container</div><div className="csp-ptag">General Packaging - Interactive 3D Model</div><Composition k="circleContainer">Material spec pending</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 36 Bottle Cap - photo model and anonymized trial data */}
      <a className="csp-pcard featured live" href={bottleCapHref} data-product="bottleCap">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">36</span>
          {(activeModels.has('bottleCap')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={bottleCapModel} alt="Bottle Cap ribbed closure 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="25deg 72deg 120%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Bottle Cap</div><div className="csp-ptag">Injection Moulding - Trial 28</div><Composition k="bottleCap">HDPE + LIMEX · Ratio under review</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 37 Ball Valve - photo model and anonymized trial data */}
      <a className="csp-pcard featured live" href={ballValveHref} data-product="ballValve">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">37</span>
          {(activeModels.has('ballValve')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={ballValveModel} alt="Ball Valve smooth pipe fitting 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="-12deg 78deg 115%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Ball Valve</div><div className="csp-ptag">Injection Moulding - Trial 29</div><Composition k="ballValve">30% LIMEX · 70% PP</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 38 Thin Wall Container - photo model and anonymized trial data */}
      <a className="csp-pcard featured live" href={thinWallContainerHref} data-product="thinWallContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">38</span>
          {(activeModels.has('thinWallContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={thinWallContainerModel} alt="Thin Wall Container open tapered bowl 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="18deg 66deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Thin Wall Container</div><div className="csp-ptag">Injection Moulding - Trial 30</div><Composition k="thinWallContainer">20% LIMEX · 80% PP</Composition></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 39 Carry Handle Cap */}
      <a className="csp-pcard featured live" href={carryHandleCapHref} data-product="carryHandleCap">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">39</span>
          {(activeModels.has('carryHandleCap')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={carryHandleCapModel} alt="Carry Handle Cap orange jar closure with folding handle 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="25deg 62deg 110%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Carry Handle Cap</div><div className="csp-ptag">Jar Closure</div><div className="csp-ptag">Orange finish · Folding handle · Smooth skirt</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 40 Toilet Brush Handle */}
      <a className="csp-pcard featured live" href={toiletBrushHandleHref} data-product="toiletBrushHandle">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">40</span>
          {(activeModels.has('toiletBrushHandle')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={toiletBrushHandleModel} alt="Toilet Brush Handle long moulded cleaning handle 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="40deg 78deg 112%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Toilet Brush Handle</div><div className="csp-ptag">Injection Moulding - Trial 34</div><div className="csp-ptag">PP + CP + LIMEX</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 41 Thin Wall Food Container */}
      <a className="csp-pcard featured live" href={roundFoodContainerHref} data-product="roundFoodContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">41</span>
          {(activeModels.has('roundFoodContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={roundFoodContainerModel} alt="Thin Wall Food Container open round white tub with stepped rim 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="15deg 64deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Thin Wall Food Container</div><div className="csp-ptag">Food Packaging</div><div className="csp-ptag">White finish · 600 ml · Stepped rim</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 42 Water Filter Housing Blue */}
      <a className="csp-pcard featured live" href={filterHousingBlueHref} data-product="filterHousingBlue">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">42</span>
          {(activeModels.has('filterHousingBlue')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={filterHousingBlueModel} alt="Blue water filter housing with raised grip ribs and threaded socket 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="66deg 66deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Water Filter Housing Blue</div><div className="csp-ptag">Water Filtration</div><div className="csp-ptag">Blue finish · Grip ribs · Threaded socket</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 43 Water Filter Housing White */}
      <a className="csp-pcard featured live" href={filterHousingWhiteHref} data-product="filterHousingWhite">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">43</span>
          {(activeModels.has('filterHousingWhite')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={filterHousingWhiteModel} alt="White water filter housing with raised grip ribs and external thread 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="30deg 72deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Water Filter Housing White</div><div className="csp-ptag">Water Filtration</div><div className="csp-ptag">White finish · Grip ribs · External thread</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 44 Water Filter Housing BB 10 */}
      <a className="csp-pcard featured live" href={filterHousingBB10Href} data-product="filterHousingBB10">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">44</span>
          {(activeModels.has('filterHousingBB10')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={filterHousingBB10Model} alt="Wide white BB 10 water filter housing with six grip ribs and external thread 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="30deg 72deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">Water Filter Housing BB 10</div><div className="csp-ptag">Water Filtration</div><div className="csp-ptag">White finish · Grip ribs · External thread</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 45 IML Cup */}
      <a className="csp-pcard featured live" href={imlCupHref} data-product="imlCup">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">45</span>
          {(activeModels.has('imlCup')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={imlCupModel} alt="Printed IML lassi cup with round rim and rounded-square base 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="14deg 78deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">IML Cup</div><div className="csp-ptag">Dairy Drink Packaging</div><div className="csp-ptag">In-mould label · Round rim · Square base</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 46 IML Thin Wall Container */}
      <a className="csp-pcard featured live" href={imlContainerHref} data-product="imlContainer">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">46</span>
          {(activeModels.has('imlContainer')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={imlContainerModel} alt="Printed IML thin wall dessert tub with rim collar and pull tab 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="1.0" tone-mapping="neutral" environment-image="neutral" camera-orbit="-8deg 76deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">IML Thin Wall Container</div><div className="csp-ptag">Food Packaging</div><div className="csp-ptag">In-mould label · Rim collar · Pull tab</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {/* 47 IBM Bottle */}
      <a className="csp-pcard featured live" href={ibmBottleHref} data-product="ibmBottle">
        <div className="csp-border-beam" /><div className="csp-pglass" /><div className="csp-pglow" />
        <div className="csp-pmedia"><span className="csp-pidx">47</span>
          {(activeModels.has('ibmBottle')) ? (
            // @ts-ignore custom element
            <model-viewer data-model-src={ibmBottleModel} alt="White IBM bottle with fine-ribbed screw cap 3D model" loading="lazy" interaction-prompt="none" shadow-intensity="0.85" shadow-softness="0.8" exposure="0.88" tone-mapping="neutral" environment-image={`${basePath}/case-study/env/gloss-studio.hdr`} camera-orbit="18deg 78deg 108%" style={{ width:'100%', height:'100%', background:'transparent', outline:'none', pointerEvents:'none' }} />
          ) : (
            <div className="csp-soon-placeholder" aria-hidden="true">3D</div>
          )}
        </div>
        <div className="csp-pinfo"><div><div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}><span className="csp-pfeatured">New Model</span></div><div className="csp-pname">IBM Bottle</div><div className="csp-ptag">General Packaging</div><div className="csp-ptag">Injection blow moulded · Ribbed screw cap</div></div><span className="csp-pgo">-&gt;</span></div>
      </a>

      {pendingProducts.map(p => (
        <a
          key={p.slug}
          className="csp-pcard featured live"
          href={p.slug === 'round-pipe'
            ? `${basePath}/case-study/round-pipe.html`
            : `${basePath}/case-study/product.html?p=${p.slug}`}
          data-product={p.slug}
        >
          <div className="csp-border-beam" />
          <div className="csp-pglass" />
          <div className="csp-pglow" />
          <div className="csp-pmedia">
            <span className="csp-pidx">{p.idx}</span>
            <div className="csp-soon-placeholder">{monogram(p.name)}</div>
          </div>
          <div className="csp-pinfo">
            <div>
              <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
                <span className="csp-pfeatured">Coming Soon</span>
              </div>
              <div className="csp-pname">{p.name}</div>
              <div className="csp-ptag">{p.tag}</div>
            </div>
            <span className="csp-pgo">→</span>
          </div>
        </a>
      ))}
    </>
  ), [activeModels]);

  return (
    <section className="csp-main csp-main--section" id="case-studies" ref={sectionRef}>
      <div className="csp-page csp-page--section">
        <div className="csp-hero-card csp-hero-card--flat expanded" ref={cardRef} id="cspHeroCard">
          {/* Floating blobs */}
          <div className="csp-blobs" aria-hidden="true">
            <div className="csp-blob csp-blob--orange" />
            <div className="csp-blob csp-blob--green" />
          </div>

          {/* Headline */}
          <div className="csp-card-hero">
            <div className="csp-eyebrow" style={{ marginBottom: '16px' }}>
              <span className="csp-rw" style={{ '--wd':'0.02s', fontSize: '10px', fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--cs-green)', display: 'inline-block' } as React.CSSProperties}>Case</span>{' '}
              <span className="csp-rw" style={{ '--wd':'0.08s', fontSize: '10px', fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'var(--cs-green)', display: 'inline-block' } as React.CSSProperties}>Studies</span>
            </div>
            <h2 className="csp-h1" style={{ fontSize: 'clamp(28px, 3.8vw, 52px)', margin: '0 0 28px 0', lineHeight: 1.08 }}>
              <span className="csp-rw" style={{ '--wd':'0.14s', opacity: 1 } as React.CSSProperties}>Products</span>{' '}
              <span className="csp-rw" style={{ '--wd':'0.20s', opacity: 1 } as React.CSSProperties}>Reimagined</span><br />
              <span className="csp-rw" style={{ '--wd':'0.26s', opacity: 1 } as React.CSSProperties}>in </span>
              <span className="csp-rw csp-accent" style={{ '--wd':'0.32s', opacity: 1 } as React.CSSProperties}>LIMEX</span>
            </h2>
            <p className="csp-hsub">Everyday plastic parts, rebuilt with limestone-based material. Select a product to explore it in 3D and see how its composition changes.</p>
            <div className="csp-hstats" data-active-product={activeProduct}>
              {activeStats.map((stat, index) => (
                <div className="csp-hs-cell" key={`${activeProduct}-${index}`}>
                  {index > 0 && <div className="csp-hs-div" />}
                  <div className="csp-hs-item">
                    <span className={`csp-hs-num${stat.green ? ' csp-hs-num--green' : ''}`}>{stat.value}</span>
                    <span className="csp-hs-label">{stat.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product marquee */}
          <div className={`csp-grid-section${isMobileViewport && !allProductsOpen ? ' csp-swipe' : ''}${(allProductsOpen || isMobileViewport) ? ' csp-grid-section--all' : ''}${gridInView ? ' csp-inview' : ''}`}>
            <div className="csp-lens-wrap">
              <div className="csp-pgrid" ref={gridRef}>
                {cards}
                {!allProductsOpen && !isMobileViewport && cards}
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="csp-card-footer">
            <div className="csp-footer-left">
              <div className="csp-avatars">
                <span className="csp-av csp-av--w">W</span>
                <span className="csp-av csp-av--t">T</span>
                <span className="csp-av csp-av--l">L</span>
              </div>
              <div>
                <div className="csp-footer-name">White Dot</div>
                <div className="csp-footer-role">Authorized Marketing &amp; Sales</div>
              </div>
            </div>
            <div className="csp-footer-right">
              {allProductsOpen ? (
                <>
                  <button className="csp-go-btn" type="button" onClick={hideAllProducts} aria-label="Back to product carousel">←</button>
                  <button className="csp-explore-link" type="button" onClick={hideAllProducts}>Back to Products</button>
                </>
              ) : (
                <>
                  <button className="csp-explore-link" type="button" onClick={showAllProducts}>Explore New Study</button>
                  <button className="csp-go-btn" type="button" onClick={showAllProducts} aria-label="Show all case study products">→</button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
