import * as THREE from 'three';
import FabricCanvas from './FabricCanvas';
import { loadSVGFromString, loadSVGFromURL } from 'fabric';
import * as fabric from 'fabric';
import { initSmartAligningGuidelines } from './smartGuidelines';
import { SvgFontManager } from './SvgFontManager';
import { clone, throttle } from 'lodash';
import _fontManager from '../../utils/FontManager';
import CustomText from './CustomText';
import { CareLabel, pickTextOptions } from '../../configs';
import { isSVGString } from '../utils/utils';
import PerformanceDetector from './PerformanceDetector';
import { FabricMagnifier } from './FabricMagnifer';
import { createPatternFill } from './PatternFill';
import BrandLogo from '@/assets/logo/M1.svg';
import { publicPath } from '../../utils/publicPath';

window.fabric = fabric;
const DEFAULTSIZE = 2048;
const MOBILE_TEXTURE_SIZE = 1024;
const svgUrlPattern = /\.svg(?:[?#].*)?$/i;
const svgDataUrlPattern = /^data:image\/svg\+xml/i;
const isMobileDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

/**
 * Fabric groups a parsed SVG by the bounds of its contents, not by its
 * viewBox. A panel layer that only covers the hem or the side seams would then
 * be fitted into the whole panel (stretched / centred). Pin the bounds with an
 * invisible rect the size of the viewBox.
 */
function pinSvgViewBox(text) {
  const open = /<svg\b[^>]*>/i.exec(text);
  if (!open) return text;
  const viewBox = /viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(open[0]);
  if (!viewBox) return text;
  const [, x, y, w, h] = viewBox;
  const rect = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" fill-opacity="0"/>`;
  const at = open.index + open[0].length;
  return text.slice(0, at) + rect + text.slice(at);
}

async function loadSvgImage(input, { keepViewBox = false } = {}) {
  let text = await fetch(input).then((res) => res.text());
  if (keepViewBox) text = pinSvgViewBox(text);
  const data = await fabric.loadSVGFromString(text);
  return fabric.util.groupSVGElements(data.objects, data.options);
}
// const DEFAULTSIZE = PerformanceDetector.getOptimalSize();
class FabricEditor {
  constructor(world, options) {
    this.world = world;
    this.options = options;
    this.canvasSize = isMobileDevice() ? MOBILE_TEXTURE_SIZE : DEFAULTSIZE;
    this.textureUpdatesEnabled = true;
    this.textureUpdatePending = false;
    this.loadingPromise = this.initFabricCanvas();
  }

  async toSVG(
    filename = 'canvas.svg',
    scale = 1,
    options = { isDownload: true }
  ) {
    const canvas = this.canvas;
    const width = canvas.getWidth();
    const height = canvas.getHeight();
    const svgOptions = {
      width: width * scale,
      height: height * scale,
      viewBox: { x: 0, y: 0, width, height },
      // 下面两行非常关键
      multiplier: scale, // 告诉 Fabric 内部导出时放大
      // preserveObjectStacking: true // 可选，保持层级
    };
    let svgData = canvas.toSVG(svgOptions); // 生成SVG字符串

    const objects = this.canvas.getObjects();
    let texts = objects.filter(
      (obj) => obj.type === 'text' || obj.type === 'customtext'
    );
    texts = texts.concat(
      objects.filter((v) => v.type === 'customtext').map((v) => v.textElement)
    );
    const set = new Set(texts.map((v) => v.fontFamily));
    texts = Array.from(set);

    let styleTag = '';
    for (const text of texts) {
      const base64 = await _fontManager.getFontBase64(text);
      if (base64) {
        styleTag += `
          ${base64} \n
        `;
      }
    }
    styleTag = `
      <style>
        ${styleTag}
      </style>
    `;
    svgData = svgData.replace('</svg>', `${styleTag}</svg>`);

    if (!options.isDownload) {
      return svgData;
    }
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();

    URL.revokeObjectURL(url);
  }

  getJson() {
    const saveJson = this.canvas.toObject([
      'id',
      'designLayerType',
      'designZIndex',
      'description',
      'selectable',
      '_originalFill',
      'patternMeta',
      'visible',
      'clippedPanelId',
      'clipPath',
      'sourceUrl',
      'logoName',
    ]);
    // 保存canvas尺寸
    saveJson.canvasWidth = this.canvas.getWidth();
    saveJson.canvasHeight = this.canvas.getHeight();
    // top-left
    saveJson.objects.forEach((obj) => {
      if (isNaN(obj.left)) {
        obj.left = 0;
      }
      if (isNaN(obj.top)) {
        obj.top = 0;
      }
    });
    return saveJson;
  }

  clearSelection() {
    if (!this.canvas.getActiveObject()) return;
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
  }

  async initFabricCanvas() {
    this.containerId = this.options.type + 'Ctn';
    this.canvas = new FabricCanvas(this.containerId, {
      enableRetinaScaling: false,
      renderOnAddRemove: false,
    }, this.world);

    // 初始化智能对齐线（严格限定每个轴最多 1~2 条参考线，SVG Group 视作单一整体边界）
    this.guidelineConfig = {
      margin: 6,
      maxLinesPerAxis: 1,
      width: 1.2,
      color: 'rgba(238, 43, 105, 0.95)',
    };
    this.deactivate = initSmartAligningGuidelines(this.canvas, this.guidelineConfig);

    this.canvas.selection = false; // 禁用框选
    this.canvas.skipTargetFind = false; // 保证还能选中单个对象

    this.texture = new THREE.Texture(this.canvas.getElement());
    this.texture.flipY = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = this.world.renderer?.capabilities.getMaxAnisotropy() || 1;

    if (typeof this.options.textureSvg === 'string') {
      await this.loadSvg();
    } else {
      await this.loadJson();
    }
    this.canvas.renderOnAddRemove = true;
    this.canvas.on(
      'after:render',
      throttle(() => {
        this.markTextureNeedsUpdate();
      }, isMobileDevice() ? 350 : 200)
    );

    this.fabricMagnifer = new FabricMagnifier(this.canvas, {});
  }

  setTextureUpdatesEnabled(enabled) {
    this.textureUpdatesEnabled = Boolean(enabled);
    if (this.textureUpdatesEnabled && this.textureUpdatePending) {
      this.markTextureNeedsUpdate();
    }
  }

  markTextureNeedsUpdate() {
    if (!this.texture) {
      this.textureUpdatePending = true;
      return;
    }
    if (!this.textureUpdatesEnabled) {
      this.textureUpdatePending = true;
      return;
    }

    this.texture.needsUpdate = true;
    this.textureUpdatePending = false;
  }

  rotateElement(element, angle) {
    element.rotate(angle);
    element.setCoords(); // 添加这一行
    this.canvas.renderAll();
  }

  moveElement(element, left, top) {
    element.left = left;
    element.top = top;
    element.setCoords();
    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
  }

  setGuidelineConfig(newConfig) {
    if (this.deactivate) {
      this.deactivate();
    }
    this.guidelineConfig = { ...this.guidelineConfig, ...newConfig };
    this.deactivate = initSmartAligningGuidelines(this.canvas, this.guidelineConfig);
  }

  setGuidelineMaxLines(count) {
    this.setGuidelineConfig({ maxLinesPerAxis: Math.max(1, Math.min(2, count)) });
  }

  cleanJson(json) {
    json.objects = json.objects.filter((obj) => {
      if (obj.type !== 'Image') return true;
      // 过滤掉无 src、无尺寸的空图层
      return obj.src && obj.src.length > 0 && obj.width > 0 && obj.height > 0;
    });
    return json;
  }

  async loadJson() {
    const { textureSvg } = this.options;
    // const json = this.cleanJson(url);
    const svgWidth = this.canvasSize;
    const svgHeight = this.canvasSize;
    this.canvas.setDimensions({
      width: svgWidth,
      height: svgHeight,
    });
    textureSvg.objects = textureSvg.objects.filter(
      (obj) =>
        !(
          obj.type === 'Text' &&
          (obj.text.includes('MACHINE') ||
            obj.text.includes('MADE IN AUSTRALIA') ||
            obj.text.includes('100% POLYESTER'))
        )
    );
    // 加载font
    for (const obj of textureSvg.objects) {
      if (obj.type === 'Text' || obj.type === 'FabricText' || obj.type === 'text') {
        await _fontManager.loadFont(obj.fontFamily);
      }
      if (obj.type === 'CustomText') {
        const text = obj.objects.find((v) => v.type === 'Text' || v.type === 'FabricText' || v.type === 'text');
        if (text) {
          await _fontManager.loadFont(text.fontFamily);
        }
      }
    }
    await this.canvas.loadFromJSON(textureSvg);
    const scaleX = svgWidth / textureSvg.canvasWidth;
    const scaleY = svgHeight / textureSvg.canvasHeight;

    this.canvas.getObjects().forEach((obj) => {
      obj.scaleX *= scaleX;
      obj.scaleY *= scaleY;
      obj.left *= scaleX;
      obj.top *= scaleY;
      obj.setCoords();
      // obj.selectable = false;
    });

    // MARK: 默认添加
    if (!['t_shirt', 't-shirt'].includes(this.world.options.sportType)) {
      await this.fixDefaultDesign();
    }

    await this.restorePatternFills();
    await this.restoreObjectClips();
    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
  }

  async loadCanvasState(jsonData) {
    if (!jsonData) return;
    this.clearSelection();
    
    // Check and load any font references in the objects
    if (jsonData.objects) {
      for (const obj of jsonData.objects) {
        if (obj.type === 'Text' || obj.type === 'FabricText' || obj.type === 'text') {
          await _fontManager.loadFont(obj.fontFamily);
        }
        if (obj.type === 'CustomText') {
          const text = obj.objects.find((v) => v.type === 'Text' || v.type === 'FabricText' || v.type === 'text');
          if (text) {
            await _fontManager.loadFont(text.fontFamily);
          }
        }
      }
    }
    
    await this.canvas.loadFromJSON(jsonData);
    await this.restorePatternFills();
    
    // Re-verify positions
    this.canvas.getObjects().forEach((obj) => {
      obj.setCoords();
    });

    await this.restoreObjectClips();
    
    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
  }

  async loadSvg() {
    const { textureSvg } = this.options;
    let svgString = await fetch(publicPath(textureSvg)).then((res) => res.text());

    const fontManager = new SvgFontManager();
    this.fontManager = fontManager;
    await fontManager.extractFontsFromSvg(svgString);
    const cleanedSvg = fontManager.getCleanedSvg(svgString);

    const data = await loadSVGFromString(cleanedSvg);
    const { objects, options } = data;
    const svgWidth = options.width || 2048;
    const svgHeight = options.height || 2048;
    const scaleSize = this.canvasSize / Math.max(svgWidth, svgHeight);
    this.canvas.setDimensions({
      width: scaleSize * svgWidth,
      height: scaleSize * svgHeight,
    });
    const canvas = this.canvas;
    // 计算缩放比例（保持宽高比）
    const scale = Math.min(
      canvas.width / svgWidth,
      canvas.height / svgHeight
    );
    // console.log(data);
    // 缩放并添加到画布
    objects.forEach((obj) => {
      obj.scaleX *= scale;
      obj.scaleY *= scale;
      obj.left = (obj.left ?? 0) * scale;
      obj.top = (obj.top ?? 0) * scale;
      obj.selectable = false;
      canvas.add(obj);
    });

    canvas.requestRenderAll();
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        this.markTextureNeedsUpdate();
        resolve();
      });
    });
  }

  setColor(id, color) {
    const el = this.canvas.getObjectById(id);
    if (!el) {
      console.warn('找不到对象', id);
      return false;
    }
    el.set('fill', color);
    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
    return true;
  }

  async restorePatternFills() {
    // Legacy JSON contains PNG tiles. Rebuild them from the original URL;
    // new JSON revives GarmentPattern directly, including its vector tile.
    for (const obj of this.canvas.getObjects()) {
      if (obj.patternMeta?.url && obj.fill?.constructor.type !== 'GarmentPattern') {
        await this.setPattern(obj.id, obj.patternMeta);
      }
    }
  }

  async setPattern(id, options = {}) {
    const fills = new Map();
    const applyToObj = async (obj) => {
      if (!obj) return;

      const {
        url,
        scale = 1.0,
        angle = 0,
        opacity = 1.0,
        offsetX = 0,
        offsetY = 0,
        patternColor = null,
        bgColor = null
      } = options;

      if (!url) {
        if (bgColor) {
          obj.set('fill', bgColor);
        } else if (obj._originalFill && typeof obj._originalFill === 'string') {
          obj.set('fill', obj._originalFill);
        }
        obj.set('patternMeta', null);
        return;
      }

      if (!obj._originalFill || typeof obj.fill === 'string') {
        obj._originalFill = typeof obj.fill === 'string' ? obj.fill : '#ffffff';
      }

      const effectiveBgColor =
        bgColor || (typeof obj.fill === 'string' ? obj.fill : obj._originalFill) || '#ffffff';

      if (!fills.has(effectiveBgColor)) {
        const mobile = isMobileDevice();
        try {
          fills.set(effectiveBgColor, await createPatternFill({
            url, scale, angle, opacity, offsetX, offsetY,
            patternColor, bgColor: effectiveBgColor,
          }, { density: mobile ? 2 : 4, maxSize: mobile ? 1024 : 2048 }));
        } catch (error) {
          console.error('Failed to load pattern image:', error);
          return;
        }
      }
      // Share decoded images, but keep IDs unique: each panel's exported
      // pattern has dimensions relative to that panel's bounding box.
      obj.set('fill', fills.get(effectiveBgColor).clone());
      obj.set('patternMeta', {
        url,
        scale,
        angle,
        opacity,
        offsetX,
        offsetY,
        patternColor,
        bgColor: effectiveBgColor,
      });
    };

    const filterTargetObjects = () => {
      return this.canvas.getObjects().filter((obj) => {
        if (!obj?.id) return false;
        return obj.id.startsWith('COLOUR_') || ['Path', 'Polygon', 'Rect'].includes(obj.type);
      });
    };

    if (id === 'ALL') {
      for (const obj of filterTargetObjects()) {
        await applyToObj(obj);
      }
    } else {
      await applyToObj(this.canvas.getObjectById(id));
    }

    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
  }

  removePattern(id, resetColor) {
    const resetObj = (obj) => {
      if (!obj) return;
      if (resetColor) {
        obj.set('fill', resetColor);
      } else if (obj._originalFill) {
        obj.set('fill', obj._originalFill);
      }
      obj.set('patternMeta', null);
    };

    const filterTargetObjects = () => {
      return this.canvas.getObjects().filter((obj) => {
        if (!obj?.id) return false;
        return obj.id.startsWith('COLOUR_') || ['Path', 'Polygon', 'Rect'].includes(obj.type);
      });
    };

    if (id === 'ALL') {
      filterTargetObjects().forEach(resetObj);
    } else {
      resetObj(this.canvas.getObjectById(id));
    }

    this.canvas.renderAll();
    this.markTextureNeedsUpdate();
  }

  addText(options) {
    const {
      left,
      top,
      fontFamily,
      fontSize,
      fill,
      originX,
      originY,
      charSpacing,
      text,
    } = options;
    const len = this.getMaxTextId() + 1;
    const newText = new CustomText(
      text.replaceAll('\n', '') || 'NAME',
      Object.assign({}, options, {
        id: options.id || 'text-' + len,
        left: left || 360,
        top: top || 700,
        fontFamily: fontFamily || 'Komikazoom',
        fontSize: fontSize || 40,
        fill: fill || '#ffffff',
        originX: originX || 'center',
        originY: originY || 'center',
        charSpacing: charSpacing || 100,
      })
    );
    this.canvas.add(newText);
    window.text = newText;
    this.canvas.requestRenderAll();
    return newText;
  }

  async ensureFontLoaded(fontName) {
    if (!fontName) return false;
    await _fontManager.loadFont(fontName);
    const loaded = document.fonts.check(`16px "${fontName}"`);
    if (!loaded) {
      throw new Error(`Font "${fontName}" did not become available after loading.`);
    }
    return true;
  }

  _addText(options) {
    const {
      left,
      top,
      fontFamily,
      fontSize,
      fill,
      originX,
      originY,
      charSpacing,
      text,
    } = options;
    const len = this.getMaxTextId() + 1;
    const newText = new fabric.FabricText(
      text || 'NAME',
      Object.assign({}, options, {
        id: options.id || 'text-' + len,
        left: left || 360,
        top: top || 700,
        fontFamily: fontFamily || 'Komikazoom',
        fontSize: fontSize || 40,
        fill: fill || '#ffffff',
        originX: originX || 'center',
        originY: originY || 'center',
        charSpacing: charSpacing || 100,
      })
    );
    this.canvas.add(newText);
    this.canvas.requestRenderAll();
    return newText;
  }

  getMaxTextId() {
    const ids = this.canvas
      .getObjects('text')
      .map((obj) => obj.id.split('-')[1] || 0);
    const ids2 = this.canvas
      .getObjects('customtext')
      .map((obj) => obj.id.split('-')[1] || 0);
    return Math.max(...ids, ...ids2);
  }

  setNewText(id, options) {
    const text = this.canvas.getObjectById(id);
    if (!text) {
      console.warn('找不到对象', id);
      return;
    }
    if (options.isCurved !== undefined) {
      // 相同的情况return
      if (
        (options.isCurved && text.textElement) ||
        (!options.isCurved && !text.textElement)
      ) {
        return;
      }
      this.removeObjectById(id);
      let textOptions = {};
      if (options.isCurved) {
        textOptions = pickTextOptions(text);
        textOptions.left = text.left;
        textOptions.top = text.top;
        textOptions.id = id;
        textOptions.curveValue = options.textOptions.curveValue || 50;
        return this.addText(textOptions);
      } else {
        textOptions = pickTextOptions(text.textElement);
        textOptions.left = text.left;
        textOptions.top = text.top;
        textOptions.id = id;
        return this._addText(textOptions);
      }
    }
  }

  updateText(id, options) {
    const text = this.canvas.getObjectById(id);
    if (!text) {
      console.warn('找不到对象', id);
      return;
    }

    if (text.textElement) {
      text.updateProperties(options);
    } else {
      text.set(options);
      this.canvas.renderAll();
    }
  }

  removeObjectById(id) {
    const obj = this.canvas.getObjectById(id);
    this.canvas.remove(obj);
  }

  setObjectsVisible(ids, visible) {
    if (!Array.isArray(ids) || ids.length === 0) return false;

    const nextVisible = Boolean(visible);
    let changed = false;

    ids.forEach((id) => {
      const obj = this.canvas.getObjectById(id);
      if (!obj) return;

      if (obj.visible !== nextVisible) {
        changed = true;
      }

      obj.set('visible', nextVisible);
      obj.setCoords?.();

      if (!nextVisible && this.canvas.getActiveObject() === obj) {
        this.canvas.discardActiveObject();
      }
    });

    if (changed) {
      this.canvas.requestRenderAll();
      this.markTextureNeedsUpdate();
    }

    return changed;
  }

  setLogoColor(id, color) {
    const obj = this.canvas.getObjectById(id);
    if (!obj || !color) return false;

    const applyColor = (target) => {
      if (!target) return;

      if (typeof target.set === 'function') {
        const fill = target.get?.('fill');
        const stroke = target.get?.('stroke');

        if (fill && fill !== 'none' && fill !== 'transparent') {
          target.set('fill', color);
        }

        if (stroke && stroke !== 'none' && stroke !== 'transparent') {
          target.set('stroke', color);
        }
      }

      const children = target.getObjects?.() || target._objects || [];
      children.forEach(applyColor);
    };

    applyColor(obj);
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();

    return true;
  }

  findPanelById(panelId) {
    return this.canvas.getObjectById(panelId) ||
      this.canvas.getObjects().find((obj) => obj.id && (obj.id === panelId || obj.id.startsWith(panelId)));
  }

  /**
   * Draw a dashed outline over a panel's bounding box so the customer can see
   * which region a layer (a logo or an AI-generated graphic) is clipped to.
   * `kind` controls the styling: 'hover' (brighter, while pointing at a panel
   * choice) vs 'active' (softer, persistent for the currently selected
   * layer's clip panel). Only one outline of each kind exists at a time.
   */
  highlightPanel(panelId, kind = 'hover') {
    this.clearPanelHighlight(kind);
    const panel = panelId && this.findPanelById(panelId);
    if (!panel) return null;
    const rect = panel.getBoundingRect();
    const outline = new fabric.Rect({
      id: `__panel-highlight-${kind}`,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      fill: 'transparent',
      stroke: kind === 'hover' ? '#6366f1' : '#34d399',
      strokeWidth: kind === 'hover' ? 2 : 1.5,
      strokeDashArray: kind === 'hover' ? [6, 4] : [3, 5],
      selectable: false,
      evented: false,
      excludeFromExport: true,
    });
    this.canvas.add(outline);
    this.canvas.bringObjectToFront?.(outline) ?? this.canvas.bringToFront?.(outline);
    this.canvas.requestRenderAll();
    return outline;
  }

  /** Remove the hover and/or active panel-highlight outline(s). */
  clearPanelHighlight(kind) {
    const kinds = kind ? [kind] : ['hover', 'active'];
    let changed = false;
    for (const k of kinds) {
      const existing = this.canvas.getObjectById(`__panel-highlight-${k}`);
      if (existing) {
        this.canvas.remove(existing);
        changed = true;
      }
    }
    if (changed) this.canvas.requestRenderAll();
  }

  async restoreObjectClips() {
    // Restore clips for every clipped Fabric object, not only Logo objects.
    for (const obj of this.canvas.getObjects()) {
      const panelId = obj.clippedPanelId || obj.clipPath?.id;
      if (!panelId) continue;

      const panel = this.findPanelById(panelId);
      if (!panel) continue;

      try {
        const clipMask = await panel.clone();
        clipMask.absolutePositioned = true;
        obj.set({ clipPath: clipMask, clippedPanelId: panelId });
        obj.dirty = true;
        obj.setCoords?.();
      } catch (error) {
        console.error('Failed to restore object clip:', error);
      }
    }
  }

  // Backward compatibility for existing callers that still use the old name.
  async restoreLogoClips() {
    return this.restoreObjectClips();
  }

  /**
   * 基于模板板片创建多层区域色块。
   *
   * 每一层复用模板板片的真实几何，按中心缩放并裁切回原板片。
   * layers 按 scale 从大到小绘制，后绘制的小层自然位于上层。
   */
  async addRegionLayers(regionId, layers = []) {
    const panel = this.findPanelById(regionId);
    if (!panel) {
      console.warn('addRegionLayers: region not found', regionId);
      return [];
    }
    if (!Array.isArray(layers) || layers.length === 0) return [];

    const seen = new Set();
    for (const layer of layers) {
      if (
        !layer ||
        typeof layer.id !== 'string' ||
        !/^[a-z0-9_-]{1,40}$/.test(layer.id) ||
        seen.has(layer.id) ||
        !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(layer.fill || '') ||
        typeof layer.scale !== 'number' ||
        !Number.isFinite(layer.scale) ||
        layer.scale < 0.55 ||
        layer.scale > 1
      ) {
        throw new Error(`Invalid region layer for "${regionId}".`);
      }
      seen.add(layer.id);
    }

    const center = panel.getCenterPoint();
    const created = [];
    const orderedLayers = [...layers].sort((a, b) => b.scale - a.scale);

    for (const layer of orderedLayers) {
      const objectId = `ai-region-${regionId.toLowerCase()}-${layer.id}`;
      const existing = this.canvas.getObjectById(objectId);
      if (existing) this.canvas.remove(existing);

      const shape = await panel.clone();
      shape.set({
        id: objectId,
        description: layer.description || '',
        fill: layer.fill,
        stroke: layer.stroke || null,
        strokeWidth: Number.isFinite(layer.strokeWidth) ? layer.strokeWidth : 0,
        left: center.x,
        top: center.y,
        originX: 'center',
        originY: 'center',
        scaleX: (panel.scaleX || 1) * layer.scale,
        scaleY: (panel.scaleY || 1) * layer.scale,
        angle: Number.isFinite(layer.rotation) ? layer.rotation : 0,
        opacity: Number.isFinite(layer.opacity) ? layer.opacity : 1,
        designZIndex: Number.isFinite(layer.zIndex) ? layer.zIndex : 0,
        designLayerType: 'panel-overlay',
        selectable: true,
        evented: true,
      });
      shape.setCoords?.();
      this.canvas.add(shape);

      const clipped = await this.setObjectClipPanel(objectId, regionId, {
        moveAbovePanel: false,
      });
      if (!clipped) {
        this.canvas.remove(shape);
        throw new Error(`Failed to clip region layer "${objectId}".`);
      }
      created.push(shape);
    }

    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return created;
  }

  /**
   * 在真实语义板片的 bounding box 内创建可编辑多边形色块，
   * 并使用模板板片的原始 Path 作为绝对裁剪边界。
   * points 使用 0..1 归一化坐标，避免 AI 直接输出画布像素。
   */
  async addPanelOverlays(overlays = []) {
    if (!Array.isArray(overlays) || overlays.length === 0) return [];

    const created = [];
    for (const overlay of overlays) {
      if (
        !overlay ||
        typeof overlay.id !== 'string' ||
        !/^[a-z0-9_-]{1,40}$/.test(overlay.id) ||
        typeof overlay.regionId !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,79}$/.test(overlay.regionId) ||
        overlay.regionId.startsWith('COLOUR_') ||
        !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(overlay.fill || '') ||
        (overlay.stroke != null && !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(overlay.stroke)) ||
        (overlay.strokeWidth != null && (!Number.isFinite(overlay.strokeWidth) || overlay.strokeWidth < 0 || overlay.strokeWidth > 100)) ||
        !Array.isArray(overlay.points) ||
        overlay.points.length < 3 ||
        overlay.points.length > 32 ||
        overlay.points.some((point) =>
          !Number.isFinite(point?.x) ||
          !Number.isFinite(point?.y) ||
          point.x < 0 || point.x > 1 ||
          point.y < 0 || point.y > 1
        )
      ) {
        throw new Error('Invalid AI panel overlay payload.');
      }

      const panel = this.findPanelById(overlay.regionId);
      if (!panel) {
        console.warn('addPanelOverlays: region not found', overlay.regionId);
        continue;
      }

      const rect = panel.getBoundingRect();
      const points = overlay.points.map((point) => ({
        x: rect.left + point.x * rect.width,
        y: rect.top + point.y * rect.height,
      }));
      const objectId = `ai-panel-${overlay.regionId.toLowerCase()}-${overlay.id}`;
      const existing = this.canvas.getObjectById(objectId);
      if (existing) this.canvas.remove(existing);

      const shape = new fabric.Polygon(points, {
        id: objectId,
        description: overlay.description || '',
        fill: overlay.fill,
        stroke: overlay.stroke || null,
        strokeWidth: Number.isFinite(overlay.strokeWidth) ? overlay.strokeWidth : 0,
        angle: Number.isFinite(overlay.rotation) ? overlay.rotation : 0,
        opacity: Number.isFinite(overlay.opacity) ? overlay.opacity : 1,
        designZIndex: Number.isFinite(overlay.zIndex) ? overlay.zIndex : 0,
        designLayerType: 'panel-overlay',
        objectCaching: false,
        selectable: true,
        evented: true,
        perPixelTargetFind: true,
      });
      shape.set({ clippedPanelId: overlay.regionId });
      shape.setCoords?.();
      this.canvas.add(shape);

      const clipped = await this.setObjectClipPanel(objectId, overlay.regionId, {
        moveAbovePanel: false,
      });
      if (!clipped) {
        this.canvas.remove(shape);
        throw new Error(`Failed to clip panel overlay "${objectId}".`);
      }
      created.push(shape);
    }

    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return created;
  }

  /**
   * 将任意 Fabric 对象裁切到指定板片。
   *
   * objectId: 要被裁切的对象 ID（Logo、AI 生成的图案/色块等）
   * panelId: 作为裁切边界的模板板片 ID
   * options.moveAbovePanel: 是否将对象移动到板片上方，默认 true
   */
  async setObjectClipPanel(objectId, panelId, options = {}) {
    const target = this.canvas.getObjectById(objectId);
    if (!target) {
      console.warn('setObjectClipPanel: object not found', objectId);
      return false;
    }

    if (!panelId) {
      target.set({ clipPath: null, clippedPanelId: '' });
      target.dirty = true;
      target.setCoords?.();
      this.canvas.requestRenderAll();
      this.markTextureNeedsUpdate();
      return true;
    }

    const panel = this.findPanelById(panelId);
    if (!panel) {
      console.warn('setObjectClipPanel: panel not found', panelId);
      return false;
    }

    const clipMask = await panel.clone();
    clipMask.absolutePositioned = true;
    target.set({ clipPath: clipMask, clippedPanelId: panelId });
    target.dirty = true;
    target.setCoords?.();

    // 默认将图层放在宿主板片上方；调用方可关闭以保留当前层级。
    const moveAbovePanel = options.moveAbovePanel !== false;
    if (moveAbovePanel) {
      const panelIndex = this.canvas.getObjects().indexOf(panel);
      if (panelIndex !== -1 && typeof this.canvas.moveObjectTo === 'function') {
        this.canvas.moveObjectTo(target, panelIndex + 1);
      }
    }

    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return true;
  }

  // 兼容旧调用：Logo 仍沿用原有的“裁切后紧贴板片上方”行为。
  async setLogoClipPanel(logoId, panelId) {
    return this.setObjectClipPanel(logoId, panelId, {
      moveAbovePanel: true,
    });
  }

  async fitLogoToPanel(logoId, panelId) {
    const logo = this.canvas.getObjectById(logoId);
    if (!logo) return false;

    const panel = this.findPanelById(panelId || logo.clippedPanelId);
    if (!panel) return false;

    const panelRect = panel.getBoundingRect();
    const panelWidth = Math.max(50, panelRect.width);
    const panelHeight = Math.max(50, panelRect.height);
    const logoWidth = Math.max(10, logo.width || 200);
    const logoHeight = Math.max(10, logo.height || 200);
    const scale = Math.max(panelWidth / logoWidth, panelHeight / logoHeight);

    logo.set({
      scaleX: scale,
      scaleY: scale,
      left: panelRect.left + panelWidth / 2,
      top: panelRect.top + panelHeight / 2,
      originX: 'center',
      originY: 'center',
      angle: 0,
    });
    logo.setCoords();
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return true;
  }

  getLogoSize(logoId) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return null;
    const width = logo.width ? logo.width * (logo.scaleX ?? 1) : 0;
    const height = logo.height ? logo.height * (logo.scaleY ?? 1) : 0;
    return { width, height };
  }

  resizeLogo(logoId, { width, height } = {}) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return false;

    const naturalWidth = Math.max(1, logo.width || 1);
    const naturalHeight = Math.max(1, logo.height || 1);
    const next = {};
    if (typeof width === 'number' && width > 0) {
      next.scaleX = Math.max(0.01, width / naturalWidth);
    }
    if (typeof height === 'number' && height > 0) {
      next.scaleY = Math.max(0.01, height / naturalHeight);
    }
    if (!Object.keys(next).length) return false;

    logo.set(next);
    logo.setCoords();
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return true;
  }

  getLogoOrActive(logoId) {
    let logo = logoId ? this.canvas.getObjectById(logoId) : null;
    if (!logo) logo = this.canvas.getActiveObject();
    if (!logo) {
      const objs = this.canvas.getObjects();
      logo = objs.slice().reverse().find((o) => o.id && (o.id.startsWith('image-') || o.id.startsWith('logo-') || o.type === 'Group' || o.type === 'Image' || o.type === 'FabricImage'));
    }
    return logo;
  }

  bringLogoToFront(logoId) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return;
    if (typeof this.canvas.bringObjectToFront === 'function') {
      this.canvas.bringObjectToFront(logo);
    }
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
  }

  bringLogoForward(logoId) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return;
    if (typeof this.canvas.bringObjectForward === 'function') {
      this.canvas.bringObjectForward(logo);
    }
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
  }

  sendLogoBackward(logoId) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return;
    // 检查宿主板片位置，确保不会沉入宿主底板下方造成不可见
    if (logo.clippedPanelId) {
      const panel = this.findPanelById(logo.clippedPanelId);
      if (panel) {
        const pIdx = this.canvas.getObjects().indexOf(panel);
        const curIdx = this.canvas.getObjects().indexOf(logo);
        if (pIdx !== -1 && curIdx <= pIdx + 1) {
          // 已经处于板片正上方紧邻位置
          return;
        }
      }
    }
    if (typeof this.canvas.sendObjectBackwards === 'function') {
      this.canvas.sendObjectBackwards(logo);
    }
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
  }

  moveLogoToPanelLevel(logoId, panelId) {
    const logo = this.getLogoOrActive(logoId);
    if (!logo) return;
    const targetPanelId = panelId || logo.clippedPanelId;
    if (!targetPanelId) return;
    const panel = this.findPanelById(targetPanelId);
    if (!panel) return;
    const pIdx = this.canvas.getObjects().indexOf(panel);
    if (pIdx !== -1 && typeof this.canvas.moveObjectTo === 'function') {
      this.canvas.moveObjectTo(logo, pIdx + 1);
    }
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
  }

  selectObjectById(id) {
    const obj = this.canvas.getObjectById(id);
    if (!obj) {
      console.warn('找不到对象', id);
      return;
    }
    this.canvas.setActiveObject(obj);
    this.canvas.requestRenderAll();
    return obj;
  }

  async loadImage(input, { keepViewBox = false } = {}) {
    let img = null;
    // 1. Check if the base64 string is an SVG data URI
    if (isSVGString(input)) {
      // Use fabric.loadSVGFromString for vector data
      const data = await fabric.loadSVGFromString(keepViewBox ? pinSvgViewBox(input) : input);

      // Fabric 6 推荐创建 SVG 对象（新方式）
      const svg = fabric.util.groupSVGElements(data.objects, data.options);

      img = svg;
    } else if (svgDataUrlPattern.test(input) || svgUrlPattern.test(input)) {
      img = await loadSvgImage(input, { keepViewBox });
    } else {
      // Use fabric.FabricImage for image data
      img = await fabric.FabricImage.fromURL(input, {
        crossOrigin: 'anonymous',
      });
    }
    return img;
  }

  getNextLogoId() {
    const maxId = this.canvas.getObjects().reduce((max, obj) => {
      const match = typeof obj.id === 'string' ? obj.id.match(/^image-(\d+)$/) : null;
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);

    return `image-${maxId + 1}`;
  }

  /**
   * Add an AI-generated image as a full-panel artwork layer and clip it to
   * the existing template panel. The garment geometry itself is never changed.
   */
  /**
   * Add an image overlay clipped to an existing template region.
   *
   * position is normalized to the target region's bounding box (0..1).
   * fit controls how the source image fills that positioned rectangle.
   * The template path remains immutable; only a clipped Fabric image is added.
   */
  async addPanelImage(url, panelId, options = {}) {
    const panel = this.findPanelById(panelId);
    if (!panel) {
      throw new Error(`Panel "${panelId}" was not found.`);
    }
    if (!url) {
      throw new Error('Panel image URL is required.');
    }

    // Panel layers are full-panel SVGs: keep their viewBox as the bounds.
    const image = await this.loadImage(url, { keepViewBox: true });
    const panelRect = panel.getBoundingRect();
    const position = options.position || { x: 0, y: 0, width: 1, height: 1 };
    const targetWidth = Math.max(1, panelRect.width * Math.max(0.001, position.width ?? 1));
    const targetHeight = Math.max(1, panelRect.height * Math.max(0.001, position.height ?? 1));
    const left = panelRect.left + panelRect.width * (position.x ?? 0) + targetWidth / 2;
    const top = panelRect.top + panelRect.height * (position.y ?? 0) + targetHeight / 2;
    const imageWidth = Math.max(1, image.width || 1);
    const imageHeight = Math.max(1, image.height || 1);
    const fit = ['contain', 'cover', 'stretch'].includes(options.fit) ? options.fit : 'cover';
    const scaleX = fit === 'stretch'
      ? targetWidth / imageWidth
      : (fit === 'contain'
        ? Math.min(targetWidth / imageWidth, targetHeight / imageHeight)
        : Math.max(targetWidth / imageWidth, targetHeight / imageHeight));
    const scaleY = fit === 'stretch'
      ? targetHeight / imageHeight
      : scaleX;

    image.set({
      id: options.id || this.getNextLogoId(),
      description: options.description || '',
      sourceUrl: url,
      left,
      top,
      originX: 'center',
      originY: 'center',
      scaleX,
      scaleY,
      angle: Number.isFinite(options.rotation) ? options.rotation : (Number.isFinite(options.angle) ? options.angle : 0),
      opacity: Number.isFinite(options.opacity) ? options.opacity : 1,
      designZIndex: Number.isFinite(options.zIndex) ? options.zIndex : 0,
      designLayerType: 'panel-overlay',
      selectable: true,
      evented: true,
    });
    this.canvas.add(image);

    const clipped = await this.setObjectClipPanel(image.id, panelId, {
      moveAbovePanel: true,
    });
    if (!clipped) {
      this.canvas.remove(image);
      throw new Error(`Failed to clip generated image to panel "${panelId}".`);
    }

    this.canvas.setActiveObject(image);
    this.canvas.requestRenderAll();
    this.markTextureNeedsUpdate();
    return image;
  }

  async addLogo(base64, options = {}) {
    const canvas = this.canvas;

    let img = await this.loadImage(base64);
    img.id = this.getNextLogoId();
    img.sourceUrl = base64;
    img.logoName = options.logoName || '';

    // 自动缩放适配画布
    const canvasWidth = canvas.getWidth() / 8;
    const canvasHeight = canvas.getHeight() / 8;
    const imgWidth = img.width;
    const imgHeight = img.height;

    const scale = Math.min(
      canvasWidth / imgWidth,
      canvasHeight / imgHeight,
      1 // 不放大
    );

    img.set({
      scaleX: scale,
      scaleY: scale,
      left: canvas.getWidth() / 2,
      top: canvas.getHeight() / 2,
      originX: 'center',
      originY: 'center',
      ...options,
    });

    canvas.add(img);
    canvas.setActiveObject(img);
    return img;
  }

  async updateLogoSource(id, base64) {
    const canvas = this.canvas;
    const obj = canvas.getObjectById(id);
    if (!obj || !base64) return false;

    const isActive = canvas.getActiveObject() === obj;
    const index = canvas.getObjects().indexOf(obj);
    const preserve = {
      left: obj.left,
      top: obj.top,
      scaleX: obj.scaleX,
      scaleY: obj.scaleY,
      angle: obj.angle,
      skewX: obj.skewX,
      skewY: obj.skewY,
      flipX: obj.flipX,
      flipY: obj.flipY,
      originX: obj.originX,
      originY: obj.originY,
      opacity: obj.opacity,
      visible: obj.visible,
      selectable: obj.selectable,
      evented: obj.evented,
      lockMovementX: obj.lockMovementX,
      lockMovementY: obj.lockMovementY,
      lockRotation: obj.lockRotation,
      lockScalingX: obj.lockScalingX,
      lockScalingY: obj.lockScalingY,
      centeredRotation: obj.centeredRotation,
      centeredScaling: obj.centeredScaling,
      padding: obj.padding,
      crossOrigin: obj.crossOrigin,
      sourceUrl: base64,
      logoName: obj.logoName || '',
      clippedPanelId: obj.clippedPanelId || '',
      clipPath: obj.clipPath || null,
    };

    try {
      if (typeof obj.setSrc === 'function') {
        await obj.setSrc(base64, { crossOrigin: 'anonymous' });
        obj.set(preserve);
        obj.setCoords?.();
        canvas.requestRenderAll();
        this.markTextureNeedsUpdate();
        if (isActive) {
          canvas.setActiveObject(obj);
        }
        return true;
      }

      const next = await this.loadImage(base64);
      next.id = obj.id;
      next.set(preserve);

      canvas.remove(obj);
      if (typeof canvas.insertAt === 'function' && index >= 0) {
        canvas.insertAt(next, index, false);
      } else {
        canvas.add(next);
      }
      if (isActive) {
        canvas.setActiveObject(next);
      }
      canvas.requestRenderAll();
      this.markTextureNeedsUpdate();
      return true;
    } catch (err) {
      console.error('Failed to update logo source:', err);
      return false;
    }
  }

  addImage(options = {}) {
    const canvas = this.canvas;
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';

      input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = async (e) => {
          const base64 = e.target.result;

          try {
            const img = await fabric.FabricImage.fromURL(base64, {
              crossOrigin: 'anonymous',
            });
            img.id = this.getNextLogoId();
            // 自动缩放适配画布
            const canvasWidth = canvas.getWidth() / 8;
            const canvasHeight = canvas.getHeight() / 8;
            const imgWidth = img.width;
            const imgHeight = img.height;

            const scale = Math.min(
              canvasWidth / imgWidth,
              canvasHeight / imgHeight,
              1 // 不放大
            );

            img.set({
              scaleX: scale,
              scaleY: scale,
              left: canvasWidth / 2,
              top: canvasHeight / 2,
              originX: 'center',
              originY: 'center',
              ...options,
            });

            canvas.add(img);
            canvas.setActiveObject(img);
            resolve(img);
          } catch (err) {
            reject(err);
          }
        };

        reader.onerror = () => reject(new Error('图片读取失败'));
        reader.readAsDataURL(file);
      };

      input.click();
    });
  }

  async copyElement(objectId) {
    const activeObject = this.canvas.getObjectById(objectId);
    if (!activeObject) {
      console.warn('找不到对象', objectId);
      return;
    }
    let id = objectId + '-copy';
    if (activeObject.type === 'text' || activeObject.type === 'customtext') {
      id = 'text-' + (this.getMaxTextId() + 1);
    } else {
      id =
        `${activeObject.type}-` +
        (this.canvas.getObjects(activeObject.type).length + 1);
    }
    const cloned = await activeObject.clone();
    cloned.set({
      id,
      left: activeObject.left + 20,
      top: activeObject.top + 20,
      evented: true,
    });

    this.canvas.add(cloned);
    this.canvas.setActiveObject(cloned);
    this.canvas.requestRenderAll();
    return cloned;
  }

  async addDefaultLogo(id, bounds, options = {}) {
    const img = await this.loadImage(BrandLogo);
    const scale = Math.min(
      bounds.width / img.width,
      bounds.height / img.height,
      1
    );

    img.set({
      id,
      scaleX: scale,
      scaleY: scale,
      selectable: false,
      ...options,
    });

    this.canvas.add(img);
    img.setCoords();
    return img;
  }

  async fixDefaultDesign() {
    // 替换品牌logo
    const logo = this.canvas.getObjectById('FE_LOGO');
    if (logo) {
      const frontLogo = this.canvas.getObjectById('logoFront-0');
      const backLogo = this.canvas.getObjectById('logoBack-1');
      if (frontLogo) this.canvas.remove(frontLogo);
      if (backLogo) this.canvas.remove(backLogo);
      const { originX, originY } = logo;
      const { width, height, left, top } = logo.getBoundingRect();
      await this.addDefaultLogo('logoFront-0', { width, height }, {
        id: 'logoFront-0',
        left,
        top,
        scaleX: this.canvasSize == 1024 ? 0.165/2 : 0.165,
        scaleY: this.canvasSize == 1024 ? 0.165/2 : 0.165,
        originX,
        originY,
        selectable: false,
      });
      if (this.options.type !== 'pant') {
        await this.addDefaultLogo('logoBack-1', { width, height }, {
          id: 'logoBack-1',
          left: left + width,
          top: top + height,
          scaleX: this.canvasSize == 1024 ? 0.165/2 : 0.165,
          scaleY: this.canvasSize == 1024 ? 0.165/2 : 0.165,
          originX: 'right',
          originY: 'bottom',
          selectable: false,
        });
      }
      this.canvas.remove(logo);
    }
    // 添加洗水唛
    const carel = this.canvas.getObjectById(CareLabel.id);
    if (!carel) {
      const careObj = JSON.parse(JSON.stringify(CareLabel));
      if (this.canvasSize === 1024) {
        careObj.left = careObj.left / 2;
        careObj.top = careObj.top / 2;
        careObj.fontSize = careObj.fontSize / 2;
      }
      fabric.util.enlivenObjects([careObj]).then((objects) => {
        const textObj = objects[0];
        textObj.selectable = false;
        this.canvas.add(textObj);
        // this.canvas.setActiveObject(textObj);
      });
    }

    const bgMask = this.canvas.getObjectById("FE_LOGO_BACKGROUND");
    if (bgMask) {
      this.canvas.remove(bgMask);
    }
  }

  /**
   * 替换 Fabric.Image 的内容（不创建新对象）
   * 支持：
   *  - 普通图片 URL
   *  - SVG URL
   *  - SVG 字符串
   *
   * @param {fabric.Image} imgObj   需要被替换的 Image 对象
   * @param {string} source         url 或 svg 字符串
   */
  async replaceFabricImage(imgObj, source) {
    if (!imgObj || !source) return;
    const canvas = this.canvas;
    // 记录原对象状态
    const { id, left, top, angle, scaleX, scaleY, originX, originY } = imgObj;

    // 旧对象「可视尺寸」
    const oldMaxSide = Math.max(
      imgObj.getScaledWidth(),
      imgObj.getScaledHeight()
    );

    const newImg = await this.loadImage(source);
    // 3️⃣ 计算比例（关键）
    const newMaxSide = Math.max(newImg.width, newImg.height);
    const scale = oldMaxSide / newMaxSide;
    newImg.set({
      id,
      left,
      top,
      angle,
      scaleX: scale,
      scaleY: scale,
      originX,
      originY,
    });

    newImg.setCoords();

    // 4️⃣ 删除旧对象，添加新对象
    canvas.remove(imgObj);
    canvas.add(newImg);
    canvas.setActiveObject(newImg);

    canvas.requestRenderAll();
  }

  destroy() {
    this.fabricMagnifer.destroy();
    this.canvas.dispose();
    this.canvas = null;
  }
}

export default FabricEditor;
