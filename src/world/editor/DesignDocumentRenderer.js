/**
 * Applies the unified v2 overlay collection to the existing Fabric template.
 * All coordinates are local to the target physical region; template geometry
 * and UVs are never modified.
 *
 * options.keepOnTopRegionIds: template regions that sit on top of the
 * graphic regions in the SVG (e.g. the pant side stripe + leg-opening trim).
 * They are raised above the new overlays so graphics never cover them.
 */
export async function applyDesignDocumentOverlays(document, editor, options = {}) {
  if (!document || document.schemaVersion !== 2 || !Array.isArray(document.layers?.overlays)) {
    throw new Error('Unsupported or invalid JerseyDesignDocument v2.');
  }
  if (!editor?.canvas) {
    throw new Error('FabricEditor canvas is unavailable.');
  }

  const canvas = editor.canvas;
  const previousOverlayObjects = canvas.getObjects().filter((object) =>
    object.designLayerType === 'panel-overlay' ||
    (typeof object.id === 'string' && (
      object.id.startsWith('ai-region-') || object.id.startsWith('ai-panel-')
    )),
  );
  previousOverlayObjects.forEach((object) => canvas.remove(object));

  const created = [];
  const overlays = [...document.layers.overlays].sort(
    (a, b) => (a.zIndex || 0) - (b.zIndex || 0),
  );

  for (const overlay of overlays) {
    if (overlay.type === 'image' || overlay.type === 'svg') {
      const image = await editor.addPanelImage(
        overlay.asset.url,
        overlay.regionId,
        {
          id: overlay.id,
          description: overlay.description || '',
          position: overlay.position,
          fit: overlay.type === 'image' ? overlay.fit : 'contain',
          rotation: overlay.rotation,
          opacity: overlay.opacity,
          zIndex: overlay.zIndex,
        },
      );
      created.push(image);
      continue;
    }

    if (overlay.type === 'shape') {
      if (!Array.isArray(overlay.points) || !overlay.fill) {
        console.warn('[DesignDocumentRenderer] Skipped unsupported vector overlay:', overlay.id);
        continue;
      }
      const points = overlay.points.map((point) => ({
        x: overlay.position.x + point.x * overlay.position.width,
        y: overlay.position.y + point.y * overlay.position.height,
      }));
      const shapes = await editor.addPanelOverlays([{
        id: overlay.id,
        regionId: overlay.regionId,
        fill: overlay.fill,
        stroke: overlay.stroke,
        strokeWidth: overlay.strokeWidth,
        description: overlay.description || '',
        points,
        rotation: overlay.rotation,
        opacity: overlay.opacity,
        zIndex: overlay.zIndex,
      }]);
      created.push(...shapes);
      continue;
    }

    if (overlay.type === 'template-shape') {
      if (overlay.sourceRegionId !== overlay.regionId) {
        console.warn('[DesignDocumentRenderer] Template shape source and clip region differ; skipped:', overlay.id);
        continue;
      }
      const shapes = await editor.addRegionLayers(overlay.sourceRegionId, [{
        id: overlay.id,
        description: overlay.description || '',
        fill: overlay.fill,
        stroke: overlay.stroke,
        strokeWidth: overlay.strokeWidth,
        scale: 1,
        rotation: overlay.rotation,
        opacity: overlay.opacity,
        zIndex: overlay.zIndex,
      }]);
      created.push(...shapes);
    }
  }

  // Fabric's object stack is authoritative for rendering. Move only the newly
  // created design overlays, in ascending zIndex order, above the template.
  if (typeof canvas.moveObjectTo === 'function') {
    const ordered = [...created].sort(
      (a, b) => (a.designZIndex || 0) - (b.designZIndex || 0),
    );
    ordered.forEach((object) => canvas.moveObjectTo(object, canvas.getObjects().length - 1));
  }

  const keepOnTopRegionIds = Array.isArray(options.keepOnTopRegionIds) ? options.keepOnTopRegionIds : [];
  for (const regionId of keepOnTopRegionIds) {
    const region = canvas.getObjectById?.(regionId);
    if (!region) {
      console.warn('[DesignDocumentRenderer] keep-on-top region not found:', regionId);
      continue;
    }
    if (typeof canvas.bringObjectToFront === 'function') {
      canvas.bringObjectToFront(region);
    } else if (typeof canvas.moveObjectTo === 'function') {
      canvas.moveObjectTo(region, canvas.getObjects().length - 1);
    }
  }

  canvas.discardActiveObject?.();
  canvas.requestRenderAll();
  editor.markTextureNeedsUpdate?.();

  return created;
}
