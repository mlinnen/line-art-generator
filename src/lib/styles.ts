export type StyleId =
  | 'bold-kids'
  | 'classic-book'
  | 'kawaii-cute'
  | 'mandala-zentangle'
  | 'stained-glass'
  | 'whimsical-storybook'
  | 'botanical-ink'
  | 'comic-manga';

export type PageFormatId =
  | 'letter-portrait'
  | 'letter-landscape'
  | 'a4-portrait'
  | 'a4-landscape'
  | 'square';

export type ComplexityId = 'simple' | 'medium' | 'detailed';
export type ResolutionId = '1K' | '2K';
export type BorderStyleId = 'none' | 'single' | 'double';

export interface ColoringStyle {
  id: StyleId;
  label: string;
  tagline: string;
  samplePrompts: string[];
}

export interface PageFormat {
  id: PageFormatId;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  orientation: 'portrait' | 'landscape';
  aspectRatio: '3:4' | '4:3' | '1:1';
  cssPageSize: string;
  widthIn: number;
  heightIn: number;
  pdfUnit: 'in' | 'mm';
  pdfWidth: number;
  pdfHeight: number;
  pdfFormat: 'letter' | 'a4' | [number, number];
}

export const COLORING_STYLES: ColoringStyle[] = [
  {
    id: 'bold-kids',
    label: 'Bold & Easy Kids',
    tagline: 'Thick outlines & big open spaces for crayons',
    samplePrompts: [
      'Friendly baby dinosaur eating ice cream under a sunny tree',
      'Happy dump truck building a sandcastle at the beach',
    ],
  },
  {
    id: 'classic-book',
    label: 'Classic Coloring Book',
    tagline: 'Clean balanced contours for pencils or markers',
    samplePrompts: [
      'Cozy wooden treehouse with a rope ladder and forest critters',
      'Hot air balloon floating above rolling hills and cottages',
    ],
  },
  {
    id: 'kawaii-cute',
    label: 'Kawaii Cute',
    tagline: 'Playful rounded characters & sparkling eyes',
    samplePrompts: [
      'Sleepy shiba puppy curled up in a giant teacup with stars',
      'Stack of smiling pancake critters topped with berries and syrup',
    ],
  },
  {
    id: 'mandala-zentangle',
    label: 'Mandala & Zentangle',
    tagline: 'Symmetrical geometric petals & intricate swirls',
    samplePrompts: [
      'Circular owl medallion surrounded by layered lotus petals',
      'Celestial sun and crescent moon woven with geometric filigree',
    ],
  },
  {
    id: 'stained-glass',
    label: 'Stained Glass',
    tagline: 'Bold lead-like lines dividing crisp mosaic panes',
    samplePrompts: [
      'Butterfly perched on a sunflower in arched window panes',
      'Lighthouse standing by crashing ocean waves at sunrise',
    ],
  },
  {
    id: 'whimsical-storybook',
    label: 'Whimsical Storybook',
    tagline: 'Fairytale charm with lively hand-drawn flair',
    samplePrompts: [
      'Mushroom cottage village glowing under a crescent moon',
      'Fox wearing a scarf reading a book inside a hollow oak',
    ],
  },
  {
    id: 'botanical-ink',
    label: 'Botanical Field Guide',
    tagline: 'Graceful tapered ink outlines of plants & blooms',
    samplePrompts: [
      'Cluster of wild poppies, ferns, and bumblebees in bloom',
      'Monstera leaves, eucalyptus sprigs, and ceramic watering can',
    ],
  },
  {
    id: 'comic-manga',
    label: 'Dynamic Comic & Manga',
    tagline: 'Expressive varied-weight ink lines & action energy',
    samplePrompts: [
      'Brave tabby cat astronaut leaping across floating asteroids',
      'Friendly dragon soaring past cloud castles in crisp action pose',
    ],
  },
];

export const PAGE_FORMATS: PageFormat[] = [
  {
    id: 'letter-portrait',
    label: 'US Letter Portrait',
    shortLabel: 'Letter Portrait',
    dimensionsLabel: '8.5 × 11 in',
    orientation: 'portrait',
    aspectRatio: '3:4',
    cssPageSize: 'letter portrait',
    widthIn: 8.5,
    heightIn: 11,
    pdfUnit: 'in',
    pdfWidth: 8.5,
    pdfHeight: 11,
    pdfFormat: 'letter',
  },
  {
    id: 'letter-landscape',
    label: 'US Letter Landscape',
    shortLabel: 'Letter Landscape',
    dimensionsLabel: '11 × 8.5 in',
    orientation: 'landscape',
    aspectRatio: '4:3',
    cssPageSize: 'letter landscape',
    widthIn: 11,
    heightIn: 8.5,
    pdfUnit: 'in',
    pdfWidth: 11,
    pdfHeight: 8.5,
    pdfFormat: 'letter',
  },
  {
    id: 'a4-portrait',
    label: 'A4 Portrait',
    shortLabel: 'A4 Portrait',
    dimensionsLabel: '210 × 297 mm',
    orientation: 'portrait',
    aspectRatio: '3:4',
    cssPageSize: 'A4 portrait',
    widthIn: 8.27,
    heightIn: 11.69,
    pdfUnit: 'mm',
    pdfWidth: 210,
    pdfHeight: 297,
    pdfFormat: 'a4',
  },
  {
    id: 'a4-landscape',
    label: 'A4 Landscape',
    shortLabel: 'A4 Landscape',
    dimensionsLabel: '297 × 210 mm',
    orientation: 'landscape',
    aspectRatio: '4:3',
    cssPageSize: 'A4 landscape',
    widthIn: 11.69,
    heightIn: 8.27,
    pdfUnit: 'mm',
    pdfWidth: 297,
    pdfHeight: 210,
    pdfFormat: 'a4',
  },
  {
    id: 'square',
    label: 'Square Sheet',
    shortLabel: 'Square',
    dimensionsLabel: '8 × 8 in',
    orientation: 'portrait',
    aspectRatio: '1:1',
    cssPageSize: '8in 8in',
    widthIn: 8,
    heightIn: 8,
    pdfUnit: 'in',
    pdfWidth: 8,
    pdfHeight: 8,
    pdfFormat: [8, 8],
  },
];

export const COMPLEXITY_OPTIONS: { id: ComplexityId; label: string; hint: string }[] = [
  { id: 'simple', label: 'Simple', hint: 'Open & quick' },
  { id: 'medium', label: 'Balanced', hint: 'Everyday pages' },
  { id: 'detailed', label: 'Intricate', hint: 'Fine patterns' },
];

export const RESOLUTION_OPTIONS: { id: ResolutionId; label: string; hint: string }[] = [
  { id: '1K', label: 'Standard (1K)', hint: 'Fast draft' },
  { id: '2K', label: 'Print HD (2K)', hint: 'Crisp ink lines' },
];

export const QUICK_PROMPTS: string[] = [
  'A cozy treehouse village in a giant oak tree',
  'Two playful golden retrievers splashing in a pond',
  'A vintage bicycle with a basket of sunflowers',
  'An underwater coral reef filled with sea turtles',
  'A whimsical bakery window stacked with cupcakes',
  'A serene Japanese garden bridge with koi fish',
];

export function getStyleById(id: string): ColoringStyle {
  return COLORING_STYLES.find((s) => s.id === id) || COLORING_STYLES[1];
}

export function getPageFormatById(id: string): PageFormat {
  return PAGE_FORMATS.find((f) => f.id === id) || PAGE_FORMATS[0];
}
