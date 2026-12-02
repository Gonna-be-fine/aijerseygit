/**
 * Smart aligning guidelines for Fabric.js
 * 
 * 专门解决多图层/复杂 SVG 图案下的对齐线泛滥问题：
 * 1. 严格将 SVG Group 视为单一整体边界盒，严禁递归拆解内部成百上千条子路径。
 * 2. 严格限制每个轴（X 轴 / Y 轴）最多只显示 1 条或 2 条最佳参考线（按吸附距离加权优选最近的）。
 * 3. 支持与画布中心线、大身主板片（COLOUR_BASE）以及其他独立 Logo/文字进行智能吸附对齐。
 * 4. 采用专业 CAD/Figma 级别的十字微标端点与半透明高对比度色值，避免视觉杂乱。
 */

export function initSmartAligningGuidelines(canvas, userConfig = {}) {
  const config = {
    margin: 6, // 吸附阈值（像素）
    maxLinesPerAxis: 2, // 每个轴严格限制最多 1~2 条参考线
    width: 1.2,
    color: 'rgba(244, 63, 94, 0.95)', // 优雅高对比的 Rose/Crimson 对齐线（专业设计软件规范）
    alignToCanvasCenter: true,
    alignToHostPanel: true,
    ...userConfig
  };

  let verticalLines = [];
  let horizontalLines = [];

  // 获取参与对齐的目标对象（严格只保留顶层对象，不递归展开 Group 的子路径）
  function getCandidateTargets(activeObject) {
    if (!canvas) return [];
    const targets = [];
    const activeObjects = activeObject.type === 'activeSelection' 
      ? activeObject.getObjects() 
      : [activeObject];

    const allObjects = canvas.getObjects();

    for (const obj of allObjects) {
      if (!obj || !obj.visible) continue;
      // 排除当前被选中的对象自身
      if (obj === activeObject || activeObjects.includes(obj)) continue;
      // 排除内部辅助对象或不可见元素
      if (obj.isGuideline || obj.name === 'magnifier') continue;
      
      // 如果是 SVG 服装裁片（COLOUR_*）：
      // 仅当是主大身板片（COLOUR_BASE）或当前选区绑定的宿主板片时纳入对齐，忽略细碎饰条
      if (obj.id && obj.id.startsWith('COLOUR_')) {
        if (
          obj.id === 'COLOUR_BASE' || 
          obj.id === 'COLOUR_BASE_FRONT' || 
          (activeObject.clippedPanelId && obj.id === activeObject.clippedPanelId)
        ) {
          targets.push(obj);
        }
        continue;
      }

      // 如果是其他 Logo、Text、Group：作为一个完整对象整体加入候选列表
      // 核心关键：绝不拆解 Group 内部成百上千条 child path，彻底消除蜘蛛网
      targets.push(obj);
    }

    return targets;
  }

  // 获取对象的安全边界盒尺寸
  function getObjectBoundingBox(obj) {
    if (typeof obj.getBoundingRect === 'function') {
      return obj.getBoundingRect();
    }
    return {
      left: obj.left || 0,
      top: obj.top || 0,
      width: (obj.width || 0) * (obj.scaleX || 1),
      height: (obj.height || 0) * (obj.scaleY || 1)
    };
  }

  function handleObjectMoving(e) {
    const activeObject = e.target;
    if (!activeObject) return;

    if (config.maxLinesPerAxis <= 0 || config.margin <= 0) {
      verticalLines = [];
      horizontalLines = [];
      return;
    }

    activeObject.setCoords();
    verticalLines = [];
    horizontalLines = [];

    const zoom = canvas.getZoom() || 1;
    const margin = config.margin / zoom;
    const activeRect = getObjectBoundingBox(activeObject);

    // 活动对象自身的关键对齐点
    const aX = [
      { val: activeRect.left, pos: 'left' },
      { val: activeRect.left + activeRect.width / 2, pos: 'center' },
      { val: activeRect.left + activeRect.width, pos: 'right' }
    ];

    const aY = [
      { val: activeRect.top, pos: 'top' },
      { val: activeRect.top + activeRect.height / 2, pos: 'middle' },
      { val: activeRect.top + activeRect.height, pos: 'bottom' }
    ];

    const candidateTargets = getCandidateTargets(activeObject);

    // 收集所有满足阈值的对齐候选
    const vCandidates = [];
    const hCandidates = [];

    // 1. 画布中心线对齐候选
    if (config.alignToCanvasCenter) {
      const canvasCenterX = canvas.getWidth() / 2;
      const canvasCenterY = canvas.getHeight() / 2;

      for (const ax of aX) {
        const diff = canvasCenterX - ax.val;
        if (Math.abs(diff) <= margin) {
          vCandidates.push({
            x: canvasCenterX,
            diff,
            dist: Math.abs(diff),
            y1: 0,
            y2: canvas.getHeight(),
            type: 'center',
            source: 'canvas'
          });
        }
      }

      for (const ay of aY) {
        const diff = canvasCenterY - ay.val;
        if (Math.abs(diff) <= margin) {
          hCandidates.push({
            y: canvasCenterY,
            diff,
            dist: Math.abs(diff),
            x1: 0,
            x2: canvas.getWidth(),
            type: 'middle',
            source: 'canvas'
          });
        }
      }
    }

    // 2. 遍历顶层候选目标（其他完整 Logo、文字、大身裁片）
    for (const target of candidateTargets) {
      const targetRect = getObjectBoundingBox(target);

      const tX = [
        { val: targetRect.left, pos: 'left' },
        { val: targetRect.left + targetRect.width / 2, pos: 'center' },
        { val: targetRect.left + targetRect.width, pos: 'right' }
      ];

      const tY = [
        { val: targetRect.top, pos: 'top' },
        { val: targetRect.top + targetRect.height / 2, pos: 'middle' },
        { val: targetRect.top + targetRect.height, pos: 'bottom' }
      ];

      // X 轴（垂直参考线）计算
      for (const ax of aX) {
        for (const tx of tX) {
          const diff = tx.val - ax.val;
          if (Math.abs(diff) <= margin) {
            const y1 = Math.min(activeRect.top, targetRect.top) - 15;
            const y2 = Math.max(activeRect.top + activeRect.height, targetRect.top + targetRect.height) + 15;
            vCandidates.push({
              x: tx.val,
              diff,
              dist: Math.abs(diff),
              y1,
              y2,
              type: tx.pos,
              source: target.id || 'target'
            });
          }
        }
      }

      // Y 轴（水平参考线）计算
      for (const ay of aY) {
        for (const ty of tY) {
          const diff = ty.val - ay.val;
          if (Math.abs(diff) <= margin) {
            const x1 = Math.min(activeRect.left, targetRect.left) - 15;
            const x2 = Math.max(activeRect.left + activeRect.width, targetRect.left + targetRect.width) + 15;
            hCandidates.push({
              y: ty.val,
              diff,
              dist: Math.abs(diff),
              x1,
              x2,
              type: ty.pos,
              source: target.id || 'target'
            });
          }
        }
      }
    }

    // 3. 严格限制每个轴最多 N 条参考线（默认 1~2 条），按吸附距离最近排序
    let snapDeltaX = 0;
    if (vCandidates.length > 0) {
      vCandidates.sort((a, b) => a.dist - b.dist);
      // 以最近的候选为吸附对齐基准量
      snapDeltaX = vCandidates[0].diff;

      // 选出互不重合的前 1~2 条线
      const selectedV = [];
      for (const cand of vCandidates) {
        // 避免坐标极其接近的重复画线（间距小于 4px 的合并）
        if (!selectedV.some(item => Math.abs(item.x - cand.x) < 4)) {
          selectedV.push(cand);
          if (selectedV.length >= config.maxLinesPerAxis) break;
        }
      }
      verticalLines = selectedV;
    }

    let snapDeltaY = 0;
    if (hCandidates.length > 0) {
      hCandidates.sort((a, b) => a.dist - b.dist);
      // 以最近的候选为吸附对齐基准量
      snapDeltaY = hCandidates[0].diff;

      // 选出互不重合的前 1~2 条线
      const selectedH = [];
      for (const cand of hCandidates) {
        if (!selectedH.some(item => Math.abs(item.y - cand.y) < 4)) {
          selectedH.push(cand);
          if (selectedH.length >= config.maxLinesPerAxis) break;
        }
      }
      horizontalLines = selectedH;
    }

    // 4. 执行磁性吸附修正
    if (snapDeltaX !== 0 || snapDeltaY !== 0) {
      activeObject.set({
        left: activeObject.left + snapDeltaX,
        top: activeObject.top + snapDeltaY
      });
      activeObject.setCoords();
    }
  }

  function handleBeforeRender() {
    canvas.clearContext(canvas.contextTop);
  }

  function handleAfterRender() {
    if (verticalLines.length === 0 && horizontalLines.length === 0) return;

    const ctx = canvas.getSelectionContext();
    if (!ctx) return;

    const viewportTransform = canvas.viewportTransform;
    const zoom = canvas.getZoom() || 1;

    ctx.save();
    if (viewportTransform) {
      ctx.transform(...viewportTransform);
    }

    ctx.lineWidth = config.width / zoom;
    ctx.strokeStyle = config.color;
    // 雅致的虚线风格
    ctx.setLineDash([5 / zoom, 3 / zoom]);

    // 绘制垂直对齐线（最多 1~2 条）
    for (const line of verticalLines) {
      ctx.beginPath();
      ctx.moveTo(line.x, line.y1);
      ctx.lineTo(line.x, line.y2);
      ctx.stroke();

      // 端点与中心十字标记
      drawCrosshair(ctx, zoom, line.x, line.y1);
      drawCrosshair(ctx, zoom, line.x, line.y2);
    }

    // 绘制水平对齐线（最多 1~2 条）
    for (const line of horizontalLines) {
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y);
      ctx.lineTo(line.x2, line.y);
      ctx.stroke();

      // 端点与中心十字标记
      drawCrosshair(ctx, zoom, line.x1, line.y);
      drawCrosshair(ctx, zoom, line.x2, line.y);
    }

    ctx.restore();
  }

  function drawCrosshair(ctx, zoom, x, y) {
    const size = 3.5 / zoom;
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = (config.width * 0.9) / zoom;
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x, y - size);
    ctx.lineTo(x, y + size);
    ctx.stroke();
    ctx.restore();
  }

  function handleMouseUp() {
    verticalLines = [];
    horizontalLines = [];
    canvas.clearContext(canvas.contextTop);
    canvas.requestRenderAll();
  }

  canvas.on('object:moving', handleObjectMoving);
  canvas.on('before:render', handleBeforeRender);
  canvas.on('after:render', handleAfterRender);
  canvas.on('mouse:up', handleMouseUp);

  return () => {
    canvas.off('object:moving', handleObjectMoving);
    canvas.off('before:render', handleBeforeRender);
    canvas.off('after:render', handleAfterRender);
    canvas.off('mouse:up', handleMouseUp);
    canvas.clearContext(canvas.contextTop);
  };
}
