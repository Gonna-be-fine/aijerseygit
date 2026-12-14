import { publicPath } from '../utils/publicPath';

export const LogoPrevList = [
  {
    name: 'FE_LOGO_BACKGROUND_REVERSE',
    ename: 'FE_LOGO_BACKGROUND_REVERSE',
    id: 'FE_LOGO_BACKGROUND_REVERSE',
  },
  {
    name: 'LOGO_BOTTOM_REVERSE',
    ename: 'LOGO_BOTTOM_REVERSE',
    id: 'LOGO_BOTTOM_REVERSE',
  },
  {
    name: 'LOGO_BACK_REVERSE',
    ename: 'LOGO_BACK_REVERSE',
    id: 'LOGO_BACK_REVERSE',
  },
  {
    name: 'LOGO_TOP_RIGHT_REVERSE',
    ename: 'LOGO_TOP_RIGHT_REVERSE',
    id: 'LOGO_TOP_RIGHT_REVERSE',
  },
  {
    name: 'LOGO_TOP_LEFT_REVERSE',
    ename: 'LOGO_TOP_LEFT_REVERSE',
    id: 'LOGO_TOP_LEFT_REVERSE',
  },
  {
    name: 'LOGO_TEAM_REVERSE',
    ename: 'LOGO_TEAM_REVERSE',
    id: 'LOGO_TEAM_REVERSE',
  },
  {
    name: 'FE_LOGO_REVERSE',
    ename: 'FE_LOGO_REVERSE',
    id: 'FE_LOGO_REVERSE',
  },
  {
    name: 'FE_LOGO_BACKGROUND',
    ename: 'FE_LOGO_BACKGROUND',
    id: 'FE_LOGO_BACKGROUND',
  },
  {
    name: 'LOGO_BOTTOM',
    ename: 'LOGO_BOTTOM',
    id: 'LOGO_BOTTOM',
  },
  {
    name: 'LOGO_BACK',
    ename: 'LOGO_BACK',
    id: 'LOGO_BACK',
  },
  {
    name: 'LOGO_TOP_RIGHT',
    ename: 'LOGO_TOP_RIGHT',
    id: 'LOGO_TOP_RIGHT',
  },
  {
    name: 'LOGO_TOP_LEFT',
    ename: 'LOGO_TOP_LEFT',
    id: 'LOGO_TOP_LEFT',
  },
  {
    name: 'LOGO_TEAM',
    ename: 'LOGO_TEAM',
    id: 'LOGO_TEAM',
  },
];

export const ColorPrevList = [
  {
    name: '基础色',
    id: 'COLOUR_BASE',
    ename: 'Base Color',
  },
  {
    name: '肩部与袖子', // 衣领-衣袖
    id: 'COLOUR_SECONDARY',
    ename: 'Shoulder & Sleeves',
  },
  {
    name: '辅助色', //
    id: 'COLOUR_PRIMARY',
    ename: 'Accent Color',
  },
  {
    name: '下摆边色', //
    id: 'COLOUR_HEM',
    ename: 'Hem Color',
  },
  {
    name: '背面基础色', //
    id: 'COLOUR_BASE_REVERSE',
    ename: 'Reverse Base Color',
  },
  {
    name: '背面肩部与袖子', //
    id: 'COLOUR_SECONDARY_REVERSE',
    ename: 'Reverse Shoulder & Sleeves',
  },
  {
    name: '背面辅助色', //
    id: 'COLOUR_PRIMARY_REVERSE',
    ename: 'Reverse Accent Color',
  },
  {
    name: '第三颜色', //
    id: 'COLOUR_TERTIARY',
    ename: 'Tertiary Color',
  },
];

/**
 * Semantic physical regions of the "pure" SVG templates (same IDs as the
 * backend boundary templates). Used for color panel labels.
 */
export const GarmentRegionList = [
  { id: 'FRONT_BODY', name: '前衣身', ename: 'Front Body' },
  { id: 'BACK_BODY', name: '后衣身', ename: 'Back Body' },
  { id: 'COLLAR', name: '领口', ename: 'Collar' },
  { id: 'LEFT_SLEEVE', name: '左侧袖片', ename: 'Left Sleeve' },
  { id: 'RIGHT_SLEEVE', name: '右侧袖片', ename: 'Right Sleeve' },
  { id: 'LEFT_PANT', name: '左裤腿', ename: 'Left Leg' },
  { id: 'RIGHT_PANT', name: '右裤腿', ename: 'Right Leg' },
];

export const getGarmentRegionName = (id) =>
  GarmentRegionList.find((item) => item.id === id)?.name ||
  ColorPrevList.find((item) => item.id === id)?.name ||
  id;

/**
 * Color panel entries for SVG-string textures, keyed by template file name.
 * Colors are the template defaults; Fabric objects keep the real fill.
 * Pant side stripes / inserts / waistband / cuffs are AI graphics, not template regions.
 */
export const TemplateColorRegions = {
  'basketball-pant-pure.svg': [
    { id: 'LEFT_PANT', color: '#000000' },
    { id: 'RIGHT_PANT', color: '#000000' },
  ],
};

/**
 * Manual "整套色彩同步": jersey region -> pant regions. Legacy COLOUR_* IDs
 * still sync by identical ID on old products. Pant trims are graphics, so
 * only the base color syncs here.
 */
export const SuitPantColorLink = {
  FRONT_BODY: ['LEFT_PANT', 'RIGHT_PANT'],
};

export const TextPrevList = [];
export const DefaultTextItem = {
  text: 'NAME',
  fill: '#ffffff',
  fontSize: 40,
  fontFamily: '三极简体',
  fontWeight: 500,
  charSpacing: 100,
  textAlign: 'center',
  lineHeight: 1.2,
  fontStyle: 'normal',
  underline: false,
  stroke: '',
  strokeWidth: 1,
  curveValue: 50,
};

export const CareLabel = {
    id: 'CareLabel-0',
    "fontSize": 8,
    "fontWeight": 500,
    "fontFamily": "三极简体",
    "fontStyle": "normal",
    "lineHeight": 1,
    "text": "100% 棉\nWash Cold\nDo Not Bleach",
    "charSpacing": -10,
    "textAlign": "center",
    "styles": [],
    "pathStartOffset": 0,
    "pathSide": "left",
    "pathAlign": "baseline",
    "underline": false,
    "overline": false,
    "linethrough": false,
    "textBackgroundColor": "",
    "direction": "ltr",
    "type": "Text",
    "version": "6.6.4",
    "originX": "center",
    "originY": "center",
    "left": 1507.3482,
    "top": 1871.332,
    "width": 51.2,
    "height": 27.12,
    "fill": "#000000",
    "stroke": "",
    "strokeWidth": 1,
    "strokeDashArray": null,
    "strokeLineCap": "butt",
    "strokeDashOffset": 0,
    "strokeLineJoin": "miter",
    "strokeUniform": false,
    "strokeMiterLimit": 4,
    "scaleX": 1,
    "scaleY": 1,
    "angle": 0,
    "flipX": false,
    "flipY": false,
    "opacity": 1,
    "shadow": null,
    "visible": true,
    "backgroundColor": "",
    "fillRule": "nonzero",
    "paintFirst": "fill",
    "globalCompositeOperation": "source-over",
    "skewX": 0,
    "skewY": 0
}

export function pickTextOptions(text) {
  const options = JSON.parse(JSON.stringify(DefaultTextItem));
  for (const key in options) {
    options[key] = text[key];
  }
  return options;
}

export const ColorList = [
  '#FCE6F5',
  '#FD9ACC',
  '#ff4081',
  '#C23281',
  '#512433',
  '#b71c1c',
  '#d50000',
  '#ff8a80',
  '#ff6f00',
  '#ffa000',
  '#ffd54f',
  '#F8DD18',
  '#fff59d',
  '#c5e1a5',
  '#8bc34a',
  '#1b5e20',
  '#293F21',
  '#006064',
  '#4db6ac',
  '#a3e4d7',
  '#CAEEFB',
  '#64b5f6',
  '#1e88e5',
  '#283593',
  '#17386E',
  '#232156',
  '#5c6bc0',
  '#b39ddb',
  '#884ea0',
  '#642F92',
  '#4a148c',
  '#fff8e1',
  '#bcaaa4',
  '#A49C86',
  '#6d4c41',
  '#838181',
  '#383838',
  '#000000',
  '#FFFFFF',
];

export const FontTypeList = [
  {
    type: '三极简体',
    url: publicPath('/fonts/SJsuqian-Regular.ttf'),
    base64: publicPath('/fonts/css/SJsuqian.css'),
    img: publicPath('/fonts/image/SJsuqian.png'),
  },
  {
    type: '小香蕉子体',
    url: publicPath('/fonts/XiaoXiangjiaofont.ttf'),
    base64: publicPath('/fonts/css/XiaoXiangjiaofont.css'),
    img: publicPath('/fonts/image/XiaoXiangjiaofont.png'),
  },
  {
    type: '阿里妈妈体',
    url: publicPath('/fonts/AlimamaDongFangDaKai-Regular.ttf'),
    base64: publicPath('/fonts/css/alimama.css'),
    img: publicPath('/fonts/image/alimama.png'),
  },
  {
    type: 'American Captain',
    url: '',
    base64: publicPath('/fonts/css/American_Captain.css'),
    img: publicPath('/fonts/image/american.png'),
  },
  {
    type: 'Athletic',
    url: publicPath('/fonts/ChicagoAthleticSlabSerif2-8OjMn.ttf'),
    base64: publicPath('/fonts/css/Athletic.css'),
    img: publicPath('/fonts/image/Athletic.png'),
  },
  {
    type: 'Komikazoom',
    url: '',
    base64: publicPath('/fonts/css/Komikazoom.css'),
    img: publicPath('/fonts/image/komikazoom.png'),
  },
  {
    type: 'Hardsign',
    url: publicPath('/fonts/HardsignLayered-eZ1MB.ttf'),
    base64: publicPath('/fonts/css/Hardsign.css'),
    img: publicPath('/fonts/image/Hardsign.png'),
  },
  {
    type: 'Marguerite',
    url: '',
    base64: publicPath('/fonts/css/Marguerite.css'),
    img: publicPath('/fonts/image/marguerite.png'),
  },
  {
    type: 'DELIRIUM NCV',
    url: '',
    base64: publicPath('/fonts/css/DELIRIUM_NCV.css'),
    img: publicPath('/fonts/image/delirium-ncv.png'),
  },
  {
    type: 'High Trash',
    url: publicPath('/fonts/HighTrash-R92KV.otf'),
    base64: publicPath('/fonts/css/HighTrash.css'),
    img: publicPath('/fonts/image/HighTrash.png'),
  },
  {
    type: 'AirAmerica',
    base64: publicPath('/fonts/css/airAmerica.css'),
    url: publicPath('/fonts/AirAmericanaBoldItalic-3ln18.ttf'),
    img: publicPath('/fonts/image/AirAmerica.png'),
  },
  {
    type: 'summber-bike',
    base64: publicPath('/fonts/css/summerbike.css'),
    url: publicPath('/fonts/SummerBike-Wpdm4.otf'),
    img: publicPath('/fonts/image/summber-bike.png'),
  },
];

export { PatternPresets, svgToDataUrl } from './patterns';
