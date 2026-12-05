/**
 * Normalize the backend's versioned design document into the frontend's
 * canonical runtime shape. The original SVG template is never mutated here.
 */
export function normalizeJerseyDesignDocument(document, legacyDesign = {}) {
  if (!document || document.schemaVersion !== 1) {
    throw new Error('不支持的球衣设计文档版本。');
  }

  const template = document.template;
  const viewBox = template?.viewBox;
  if (
    !template?.productType ||
    !template?.sourceFile ||
    !viewBox ||
    !Number.isFinite(viewBox.x) ||
    !Number.isFinite(viewBox.y) ||
    !Number.isFinite(viewBox.width) ||
    !Number.isFinite(viewBox.height) ||
    viewBox.width <= 0 ||
    viewBox.height <= 0
  ) {
    throw new Error('设计文档缺少有效的模板信息或 viewBox。');
  }

  if (document.coordinateSpace !== 'template-viewBox') {
    throw new Error('设计文档使用了不支持的坐标系。');
  }

  const sourceLayers = document.layers || {};
  const arrayLayerNames = ['regionLayers', 'panelOverlays', 'panelImages', 'patterns', 'decals', 'texts'];
  for (const name of arrayLayerNames) {
    if (sourceLayers[name] !== undefined && !Array.isArray(sourceLayers[name])) {
      throw new Error(`设计文档图层 ${name} 必须是数组。`);
    }
  }

  const colorControls = sourceLayers.colorControls || {};
  if (
    typeof colorControls !== 'object' ||
    Array.isArray(colorControls) ||
    colorControls === null
  ) {
    throw new Error('设计文档 colorControls 必须是对象。');
  }

  return {
    schemaVersion: 1,
    template: {
      productType: template.productType,
      sourceFile: template.sourceFile,
      viewBox: { ...viewBox },
    },
    coordinateSpace: 'template-viewBox',
    layers: {
      colorControls: { ...colorControls },
      regionLayers: [...(sourceLayers.regionLayers || [])],
      panelOverlays: [...(sourceLayers.panelOverlays || [])],
      panelImages: [...(sourceLayers.panelImages || [])],
      patterns: [...(sourceLayers.patterns || [])],
      decals: [...(sourceLayers.decals || [])],
      texts: [...(sourceLayers.texts || [])],
    },
    metadata: { ...(document.metadata || {}) },
    // Transitional fields remain outside the canonical layer document.
    assets: {
      generatedBadgeImage: legacyDesign?.generatedBadgeImage || null,
    },
  };
}
