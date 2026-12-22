<template>
  <div class="space-y-4">
    <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-3">
      <div>
        <p class="text-xs font-bold text-slate-700 dark:text-slate-200">选择版片</p>
        <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1 mb-2">点击版片选择目标区域，选中后可上传图案。</p>
        <div v-if="jerseyParts.length" class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button v-for="panel in jerseyParts" :key="panel.id" type="button"
            @click="selectPanel(panel)"
            @mouseenter="emit('highlightPanel', { panelId: panel.id, kind: 'hover' })"
            @mouseleave="emit('clearPanelHighlight', { kind: 'hover' })"
            class="min-w-0 rounded-lg border px-2.5 py-2.5 text-left transition-colors"
            :class="newPanelId === panel.id ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 text-slate-700 dark:text-slate-200'">
            <span class="block text-xs font-semibold truncate">{{ panel.name }}</span>
            <span class="block mt-1 text-[9px] opacity-60 truncate">{{ panel.id }}</span>
            <span v-if="newPanelId === panel.id" class="block mt-1 text-[10px] font-semibold">已选择</span>
          </button>
        </div>
        <p v-else class="text-[10px] text-amber-600 dark:text-amber-400">当前模板没有可用版片区域。</p>
      </div>
      <div class="border-t border-slate-100 dark:border-slate-800 pt-3">
      <div><p class="text-xs font-bold text-slate-700 dark:text-slate-200">添加版片图案</p><p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1">上传图片并指定现有模板裁片，自动创建裁切图层；不会改变球衣原始版型。</p></div>
      <select v-model="newPanelId" class="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200">
        <option value="" disabled>请选择目标裁片</option><option v-for="panel in jerseyParts" :key="panel.id" :value="panel.id">{{ panel.name }}（{{ panel.id }}）</option>
      </select>
      <input ref="uploadInput" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden" @change="handleUpload" />
      <button type="button" @click="uploadInput?.click()" :disabled="!newPanelId || isAdding || !jerseyParts.length" class="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed">{{ isAdding ? '正在添加…' : '上传图片并添加到版片' }}</button>
      </div>
    </div>
    <div class="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
      <div>
        <p class="text-xs font-bold text-slate-700 dark:text-slate-200">AI 裁片图层</p>
        <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1">管理 AI 生成的裁片图片与图形，图层直接对应画布对象。</p>
      </div>
      <span class="text-[10px] text-slate-500 dark:text-slate-400">{{ layers.length }} 层</span>
    </div>

    <div v-if="!layers.length" class="p-8 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-400">
      当前服装还没有 AI 裁片图层
    </div>

    <div v-for="layer in layers" :key="layer.id"
      class="p-3 rounded-xl border bg-white dark:bg-slate-900/50 space-y-3"
      :class="editingElement.id === layer.id ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-slate-200 dark:border-slate-800'"
      @mouseenter="highlight(layer, 'hover')" @mouseleave="clearHighlight('hover')">
      <div class="flex items-center gap-3">
        <button type="button" class="w-16 h-16 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center"
          @click="selectLayer(layer)">
          <img v-if="layer.sourceUrl" :src="layer.sourceUrl" class="w-full h-full object-contain" alt="AI panel artwork" />
          <font-awesome-icon v-else :icon="['fas', 'shapes']" class="text-xl text-slate-400" />
        </button>
        <div class="min-w-0 flex-1" @click="selectLayer(layer)">
          <p class="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{{ layer.label }}</p>
          <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1">目标裁片：{{ layer.regionName }}</p>
          <p class="text-[10px] mt-1" :class="layer.hasClipPath ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
            {{ layer.hasClipPath ? 'Clip Path 已应用' : '尚未应用 Clip Path' }}
          </p>
        </div>
        <button type="button" @click="selectLayer(layer)" class="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="在画布中选择">
          <font-awesome-icon :icon="['fas', 'crosshairs']" />
        </button>
        <div class="flex flex-col gap-1">
          <button type="button" @click="moveLayer(layer, 'up')" class="w-8 h-7 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="上移一层"><font-awesome-icon :icon="['fas', 'arrow-up']" /></button>
          <button type="button" @click="moveLayer(layer, 'down')" class="w-8 h-7 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="下移一层"><font-awesome-icon :icon="['fas', 'arrow-down']" /></button>
        </div>
        <button type="button" @click="deleteLayer(layer)" class="w-8 h-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-400 hover:text-red-500" title="删除图层">
          <font-awesome-icon :icon="['fas', 'trash-alt']" />
        </button>
      </div>

      <div class="flex items-center gap-2">
        <button type="button" @click="moveLayer(layer, 'top')" class="flex-1 py-1.5 rounded-lg border text-[10px]">置于顶层</button>
        <button type="button" @click="moveLayer(layer, 'bottom')" class="flex-1 py-1.5 rounded-lg border text-[10px]">置于底层</button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="text-[10px] text-slate-500 dark:text-slate-400">宽度(px)
          <input type="number" min="1" :value="layer.width" @change="resizeLayer(layer, { width: $event.target.valueAsNumber })"
            class="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200" />
        </label>
        <label class="text-[10px] text-slate-500 dark:text-slate-400">高度(px)
          <input type="number" min="1" :value="layer.height" @change="resizeLayer(layer, { height: $event.target.valueAsNumber })"
            class="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200" />
        </label>
      </div>

      <div class="space-y-1.5">
        <label class="text-[10px] font-semibold text-slate-600 dark:text-slate-300">Clip 到目标裁片</label>
        <select :value="layer.regionId" @change="setClip(layer, $event.target.value)"
          class="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200">
          <option value="">自由浮动（取消裁切）</option>
          <option v-for="panel in jerseyParts" :key="panel.id" :value="panel.id">{{ panel.name }}（{{ panel.id }}）</option>
        </select>
        <button type="button" @click="fitToPanel(layer)" :disabled="!layer.regionId"
          class="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs disabled:opacity-40 disabled:cursor-not-allowed">
          一键适配并铺满裁片
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { defineProps, defineEmits, inject, ref, onMounted, onBeforeUnmount, watch } from 'vue';

const props = defineProps({
  jerseyParts: { type: Array, default: () => [] },
  modelType: { type: String, default: '' },
  world: { type: Object, default: null },
  isActive: { type: Boolean, default: false },
});
const emit = defineEmits([
  'selectElement', 'setLogoClip', 'fitLogoToPanel', 'setLogoSize', 'saveHistory',
  'deleteAiOverlay', 'highlightPanel', 'clearPanelHighlight',
]);
const editingElement = inject('editingElement', ref({}));
const layers = ref([]);
const newPanelId = ref(props.jerseyParts[0]?.id || '');
const uploadInput = ref(null);
const isAdding = ref(false);
let boundCanvas = null;
const getEditor = () => props.world?.getSvgEditorByType?.(props.modelType) || null;
const regionName = (id) => props.jerseyParts.find((item) => item.id === id)?.name || id || '未指定';
const selectPanel = (panel) => {
  newPanelId.value = panel.id;
  emit('highlightPanel', { panelId: panel.id, kind: 'active' });
};
watch(() => props.jerseyParts, (parts) => { if (!parts.some((item) => item.id === newPanelId.value)) newPanelId.value = parts[0]?.id || ''; }, { immediate: true });

const scanLayers = () => {
  const canvas = getEditor()?.canvas;
  if (!canvas) { layers.value = []; return; }
  layers.value = canvas.getObjects()
    .filter((obj) => obj.designLayerType === 'panel-overlay')
    .map((obj) => {
      const regionId = obj.clippedPanelId || obj.clipPath?.id || '';
      return {
        id: obj.id,
        sourceUrl: obj.sourceUrl || '',
        label: obj.description?.trim() || (obj.type === 'image' ? 'AI 裁片图片' : 'AI 裁片图形'),
        regionId,
        regionName: regionName(regionId),
        hasClipPath: Boolean(obj.clipPath),
        width: Math.round((obj.width || 0) * (obj.scaleX || 1)),
        height: Math.round((obj.height || 0) * (obj.scaleY || 1)),
      };
    });
};
const handleCanvasChange = () => scanLayers();
const attachCanvas = () => {
  const canvas = getEditor()?.canvas;
  if (!canvas || canvas === boundCanvas) return;
  detachCanvas();
  boundCanvas = canvas;
  ['object:added', 'object:removed', 'object:modified'].forEach((event) => canvas.on(event, handleCanvasChange));
  scanLayers();
};
const detachCanvas = () => {
  if (!boundCanvas) return;
  ['object:added', 'object:removed', 'object:modified'].forEach((event) => boundCanvas.off(event, handleCanvasChange));
  boundCanvas = null;
};
const selectLayer = (layer) => {
  emit('selectElement', layer.id);
  emit('highlightPanel', { panelId: layer.regionId, kind: 'active' });
};
const highlight = (layer, kind) => emit('highlightPanel', { panelId: layer.regionId, kind });
const clearHighlight = (kind) => emit('clearPanelHighlight', { kind });
const handleUpload = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file || !newPanelId.value) return;
  isAdding.value = true;
  try {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const editor = getEditor();
    if (!editor?.addPanelImage) throw new Error('当前编辑器不支持添加版片图案');
    await editor.addPanelImage(url, newPanelId.value, { description: file.name });
    emit('saveHistory', '手动添加版片图案：' + file.name);
  } catch (error) {
    console.error('添加版片图案失败：', error);
    window.alert(error?.message || '添加版片图案失败');
  } finally { isAdding.value = false; }
};
const moveLayer = (layer, direction) => {
  const editor = getEditor();
  const canvas = editor?.canvas;
  const object = canvas?.getObjectById?.(layer.id);
  if (!canvas || !object || typeof canvas.moveObjectTo !== 'function') return;

  // 只在版片图层之间调整顺序，不触碰对象的几何属性。
  const objects = canvas.getObjects();
  const overlayObjects = objects.filter((item) => item.designLayerType === 'panel-overlay');
  const currentIndex = overlayObjects.indexOf(object);
  if (currentIndex < 0 || overlayObjects.length < 2) return;

  let targetIndex = currentIndex;
  switch (direction) {
    case 'up':
      targetIndex = Math.min(currentIndex + 1, overlayObjects.length - 1);
      break;
    case 'down':
      targetIndex = Math.max(currentIndex - 1, 0);
      break;
    case 'top':
      targetIndex = overlayObjects.length - 1;
      break;
    case 'bottom':
      targetIndex = 0;
      break;
    default:
      return;
  }
  if (targetIndex === currentIndex) return;

  // Fabric 的层级变更只应影响 stacking order；保存并恢复变换参数，
  // 防止编辑器封装或渲染同步过程意外改动图案的位置/大小/角度。
  const transform = {
    left: object.left,
    top: object.top,
    scaleX: object.scaleX,
    scaleY: object.scaleY,
    angle: object.angle,
    originX: object.originX,
    originY: object.originY,
    flipX: object.flipX,
    flipY: object.flipY,
    skewX: object.skewX,
    skewY: object.skewY,
  };

  const targetObject = overlayObjects[targetIndex];
  const targetCanvasIndex = objects.indexOf(targetObject);
  canvas.moveObjectTo(object, targetCanvasIndex);
  object.set?.(transform);
  object.setCoords?.();

  canvas.requestRenderAll?.();
  editor.markTextureNeedsUpdate?.();
  emit('saveHistory', '调整版片图层层级：' + layer.label);
  scanLayers();
};
const setClip = (layer, panelId) => {
  emit('setLogoClip', { logoId: layer.id, panelId });
  layer.regionId = panelId;
  layer.regionName = regionName(panelId);
  layer.hasClipPath = Boolean(panelId);
  emit('saveHistory', '调整版片裁切：' + layer.label);
};
const fitToPanel = (layer) => emit('fitLogoToPanel', { logoId: layer.id, panelId: layer.regionId });
const resizeLayer = (layer, patch) => {
  const width = Number.isFinite(patch.width) ? patch.width : undefined;
  const height = Number.isFinite(patch.height) ? patch.height : undefined;
  if (width === undefined && height === undefined) return;
  emit('setLogoSize', { logoId: layer.id, width, height });
  if (width !== undefined) layer.width = width;
  if (height !== undefined) layer.height = height;
  emit('saveHistory', '调整版片尺寸：' + layer.label);
};
const deleteLayer = (layer) => {
  emit('deleteAiOverlay', { id: layer.id });
  emit('saveHistory', '删除版片图层：' + layer.label);
  layers.value = layers.value.filter((item) => item.id !== layer.id);
};
onMounted(attachCanvas);
watch(() => props.isActive, (active) => { if (active) attachCanvas(); });
watch(() => props.modelType, () => { detachCanvas(); attachCanvas(); });
watch(() => props.world, () => { detachCanvas(); attachCanvas(); });
onBeforeUnmount(detachCanvas);
</script>
