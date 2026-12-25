export const STYLE_CATALOG = Object.freeze({
  'bold-kids': {
    id: 'bold-kids',
    label: 'Bold & Easy Kids',
    promptDirective:
      'Thick, bold, rounded uniform black outlines with very large open easy-to-color spaces, cheerful simplified shapes, minimal tiny details, friendly storybook proportions suitable for young children using chunky crayons or markers.',
  },
  'classic-book': {
    id: 'classic-book',
    label: 'Classic Coloring Book',
    promptDirective:
      'Timeless classic coloring book illustration with clean medium-weight black ink contours, well-balanced shapes and clear closed regions, crisp silhouettes, gentle interior line detail, pleasant open spaces for colored pencils or markers.',
  },
  'kawaii-cute': {
    id: 'kawaii-cute',
    label: 'Kawaii Cute',
    promptDirective:
      'Adorable kawaii Japanese coloring page style with soft rounded outlines, expressive sparkling cartoon eyes (pure black shapes with crisp white highlight dots), playful charming proportions, cute minimal background doodles and open spaces to color.',
  },
  'mandala-zentangle': {
    id: 'mandala-zentangle',
    label: 'Mandala & Zentangle',
    promptDirective:
      'Intricate ornamental mandala and zentangle coloring page for adults, featuring harmonious geometric symmetry, repeating botanical swirls, scalloped petals, paisley bands, and clean crisp fine-to-medium black line patterns with zero solid filled dark zones.',
  },
  'stained-glass': {
    id: 'stained-glass',
    label: 'Stained Glass',
    promptDirective:
      'Stained glass window coloring page style composed of bold continuous black lead-like lines dividing the entire composition into crisp closed geometric and curved mosaic panes, balanced facets ready to color pane by pane.',
  },
  'whimsical-storybook': {
    id: 'whimsical-storybook',
    label: 'Whimsical Storybook',
    promptDirective:
      'Enchanting hand-drawn children’s storybook coloring illustration with lively expressive contour lines, cozy fairytale charm, swirling skies or botanical accents, delicate tufts of grass and curving details, all rendered cleanly as hollow open line art.',
  },
  'botanical-ink': {
    id: 'botanical-ink',
    label: 'Botanical Field Guide',
    promptDirective:
      'Elegant vintage botanical field-guide pen-and-ink line art with graceful tapered black contours, delicate leaf venation, crisp petal silhouettes, and airy natural composition. Strictly pure outline drawing without stippling, cross-hatching shadows, or gray washes.',
  },
  'comic-manga': {
    id: 'comic-manga',
    label: 'Dynamic Comic & Manga',
    promptDirective:
      'Crisp dynamic comic and manga ink line art with confident varied-weight black outlines, expressive poses, clean speed lines or dramatic clouds where appropriate, strictly uncolored hollow line art with NO screentones, NO halftone dots, NO heavy solid black shadow fills.',
  },
});

export const PAGE_FORMATS = Object.freeze({
  'letter-portrait': {
    id: 'letter-portrait',
    label: 'US Letter Portrait',
    aspectRatio: '3:4',
    orientation: 'portrait',
    physicalDescription: 'vertical US Letter (8.5 x 11 inches) coloring book page',
  },
  'letter-landscape': {
    id: 'letter-landscape',
    label: 'US Letter Landscape',
    aspectRatio: '4:3',
    orientation: 'landscape',
    physicalDescription: 'horizontal US Letter (11 x 8.5 inches) coloring book page',
  },
  'a4-portrait': {
    id: 'a4-portrait',
    label: 'A4 Portrait',
    aspectRatio: '3:4',
    orientation: 'portrait',
    physicalDescription: 'vertical A4 (210 x 297 mm) coloring book page',
  },
  'a4-landscape': {
    id: 'a4-landscape',
    label: 'A4 Landscape',
    aspectRatio: '4:3',
    orientation: 'landscape',
    physicalDescription: 'horizontal A4 (297 x 210 mm) coloring book page',
  },
  square: {
    id: 'square',
    label: 'Square Sheet',
    aspectRatio: '1:1',
    orientation: 'square',
    physicalDescription: 'square (8 x 8 inches) coloring book page',
  },
});

export const COMPLEXITY_DIRECTIVES = Object.freeze({
  simple:
    'Detail level: SIMPLE. Keep the scene uncluttered with large open colorable areas, few background elements, and extra-clear thick outlines.',
  medium:
    'Detail level: BALANCED. Include a rich recognizable subject with pleasing secondary details while keeping comfortable open regions for crayons, markers, or colored pencils.',
  detailed:
    'Detail level: INTRICATE. Include refined patterns, delicate decorative textures, and rich layered scenery with clean distinct closed linework throughout (still strictly open hollow line art, never muddy or cross-hatched).',
});

export function buildColoringPagePrompt({
  prompt,
  styleId,
  complexity = 'medium',
  pageFormat = 'letter-portrait',
  hasReferenceImage = false,
}) {
  const style = STYLE_CATALOG[styleId] || STYLE_CATALOG['classic-book'];
  const format = PAGE_FORMATS[pageFormat] || PAGE_FORMATS['letter-portrait'];
  const complexityText = COMPLEXITY_DIRECTIVES[complexity] || COMPLEXITY_DIRECTIVES.medium;
  const trimmedPrompt = String(prompt || '').trim();

  const subjectBlock = hasReferenceImage
    ? [
        'Transform the provided reference image into a clean, flat 2D printable coloring book page.',
        'Preserve the recognizable subject(s), pose, layout, facial likeness, clothing, or defining features from the reference image while simplifying photographs or paintings into pure black-and-white line art.',
        trimmedPrompt
          ? `Additional user instructions to incorporate: "${trimmedPrompt}".`
          : 'Faithfully capture the entire main subject and clean up distracting background clutter into simple colorable linework.',
      ].join(' ')
    : `Create a flat 2D printable coloring book page depicting: "${trimmedPrompt}".`;

  return [
    subjectBlock,
    `Art style (${style.label}): ${style.promptDirective}`,
    complexityText,
    `Page composition: Designed specifically as a ${format.physicalDescription}. Center the illustration comfortably with generous pure white breathing room margins around all four outer edges so nothing gets clipped when printed on a home printer.`,
    'MANDATORY PRINTABLE 2D LINE ART CONSTRAINTS:',
    '- Pure solid black (#000000) ink lines on a completely pure solid white (#FFFFFF) background ONLY.',
    '- Flat 2D graphic line illustration viewed straight-on as print-ready page artwork.',
    '- Every shape must have clean, crisp, continuous, closed black outlines enclosing hollow pure-white areas ready to be filled in with crayons, colored pencils, or markers.',
    '- ABSOLUTELY NO colors anywhere in the image.',
    '- ABSOLUTELY NO gray tones, NO grayscale shading, NO gradients, NO soft shadows, NO pencil smudges, NO watercolor washes, NO halftone dots, NO screentones, NO heavy cross-hatching, and NO large solid black filled areas.',
    '- ABSOLUTELY NO 3D rendering, NO glossy highlights, NO paper texture, NO drop shadow under a page, NO curled edges, NO desk/tabletop, NO pencils/crayons/markers/hands, NO mockups, and NO book binding or spiral rings.',
    '- Do NOT draw any outer border frame, page number, watermark, signature, or text label unless the user explicitly requested text in the prompt.',
  ].join('\n');
}
