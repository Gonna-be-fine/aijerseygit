import { publicPath } from '../utils/publicPath';

export const svgToDataUrl = (svgStr) => {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgStr.trim())}`;
};

export const PatternPresets = [
  {
    id: 'stripes_diag',
    name: 'Diagonal Stripes',
    category: 'Lines',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
        <path d="M-6 30 L30 -6 M-6 6 L6 -6 M18 30 L30 18" stroke="#000000" stroke-width="5" stroke-linecap="square"/>
      </svg>
    `)
  },
  {
    id: 'stripes_vert',
    name: 'Vertical Stripes',
    category: 'Lines',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
        <rect x="0" y="0" width="7" height="24" fill="#000000"/>
      </svg>
    `)
  },
  {
    id: 'grid_mesh',
    name: 'Grid Mesh',
    category: 'Texture',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
        <path d="M0 0H20 M0 10H20 M0 20H20 M0 0V20 M10 0V20 M20 0V20" stroke="#000000" stroke-width="1.5" fill="none"/>
      </svg>
    `)
  },
  {
    id: 'polka_dots',
    name: 'Polka Dots',
    category: 'Shapes',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
        <circle cx="7" cy="7" r="5" fill="#000000"/>
        <circle cx="21" cy="21" r="5" fill="#000000"/>
      </svg>
    `)
  },
  {
    id: 'camo_tactical',
    name: 'Camo',
    category: 'Camo',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90">
        <path d="M8 35 Q5 15 25 10 T55 5 Q75 10 80 30 T75 60 Q60 80 35 78 T10 60 Q0 50 8 35Z" fill="#000000"/>
        <path d="M45 8 Q65 5 78 20 T85 50 Q78 70 58 75 T25 68 Q35 45 45 8Z" fill="#000000" opacity="0.55"/>
        <path d="M15 55 Q10 40 25 32 T50 40 Q55 55 42 65 T18 68 Q12 62 15 55Z" fill="#000000" opacity="0.3"/>
      </svg>
    `)
  },
  {
    id: 'houndstooth',
    name: 'Houndstooth',
    category: 'Classic',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
        <path d="M0 0L20 0L20 20L0 20Z M20 20L40 20L40 40L20 40Z" fill="#000000"/>
        <path d="M20 0L30 0L20 10Z M0 20L0 30L10 20Z M40 20L40 10L30 20Z M20 40L10 40L20 30Z" fill="#000000"/>
      </svg>
    `)
  },
  {
    id: 'argyle_diamond',
    name: 'Argyle Diamond',
    category: 'Shapes',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
        <polygon points="24,2 46,24 24,46 2,24" fill="none" stroke="#000000" stroke-width="3"/>
        <path d="M2,24 L46,24 M24,2 L24,46" stroke="#000000" stroke-width="1.5" opacity="0.6"/>
      </svg>
    `)
  },
  {
    id: 'carbon_hexagon',
    name: 'Carbon Hex',
    category: 'Tech',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="28" height="48" viewBox="0 0 28 48">
        <path d="M14 0L28 8V24L14 32L0 24V8Z" fill="none" stroke="#000000" stroke-width="2"/>
        <path d="M14 16L28 24V40L14 48L0 40V24Z" fill="none" stroke="#000000" stroke-width="2"/>
      </svg>
    `)
  },
  {
    id: 'wave_ripples',
    name: 'Wave Ripples',
    category: 'Lines',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="24" viewBox="0 0 48 24">
        <path d="M0 8 Q12 -4 24 8 T48 8" fill="none" stroke="#000000" stroke-width="3"/>
        <path d="M0 18 Q12 6 24 18 T48 18" fill="none" stroke="#000000" stroke-width="3" opacity="0.5"/>
      </svg>
    `)
  },
  {
    id: 'chevron_waves',
    name: 'Chevron Waves',
    category: 'Lines',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="18" viewBox="0 0 36 18">
        <polyline points="0,14 18,2 36,14" fill="none" stroke="#000000" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `)
  },
  {
    id: 'cross_stars',
    name: 'Cross Stars',
    category: 'Shapes',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
        <path d="M20 6 L23 17 L34 20 L23 23 L20 34 L17 23 L6 20 L17 17 Z" fill="#000000"/>
      </svg>
    `)
  },
  {
    id: 'halftone_dots',
    name: 'Halftone Dots',
    category: 'Texture',
    url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
        <circle cx="9" cy="9" r="2.5" fill="#000000"/>
        <circle cx="27" cy="9" r="4.5" fill="#000000"/>
        <circle cx="9" cy="27" r="6.5" fill="#000000"/>
        <circle cx="27" cy="27" r="8.5" fill="#000000"/>
      </svg>
    `)
  },
  // {
  //   id: 'style_svg_1',
  //   name: 'Style Pattern 1',
  //   category: 'Artwork',
  //   url: publicPath('/texture/style/style1.svg')
  // },
  // {
  //   id: 'style_svg_2',
  //   name: 'Style Pattern 2',
  //   category: 'Artwork',
  //   url: publicPath('/texture/style/style2.svg')
  // },
  // {
  //   id: 'style_svg_3',
  //   name: 'Style Pattern 3',
  //   category: 'Artwork',
  //   url: publicPath('/texture/style/style3.svg')
  // },
  // {
  //   id: 'style_svg_4',
  //   name: 'Style Pattern 4',
  //   category: 'Artwork',
  //   url: publicPath('/texture/style/style4.svg')
  // }
];
