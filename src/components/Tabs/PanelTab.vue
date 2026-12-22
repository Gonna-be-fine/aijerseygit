<template>
  <div class="space-y-4">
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
        <button type="button" @click="deleteLayer(layer)" class="w-8 h-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-400 hover:text-red-500" title="删除图层">
          <font-awesome-icon :icon="['fas', 'trash-alt']" />
        </button>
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
  'selectElement', 'setLogoClip', 'fitLogoToPanel', 'setLogoSize',
  'deleteAiOverlay', 'highlightPanel', 'clearPanelHighlight',
]);
const editingElement = inject('editingElement', ref({}));
const layers = ref([]);
let boundCanvas = null;
const getEditor = () => props.world?.getSvgEditorByType?.(props.modelType) || null;
const regionName = (id) => props.jerseyParts.find((item) => item.id === id)?.name || id || '未指定';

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
const setClip = (layer, panelId) => {
  emit('setLogoClip', { logoId: layer.id, panelId });
  layer.regionId = panelId;
  layer.regionName = regionName(panelId);
  layer.hasClipPath = Boolean(panelId);
};
const fitToPanel = (layer) => emit('fitLogoToPanel', { logoId: layer.id, panelId: layer.regionId });
const resizeLayer = (layer, patch) => {
  const width = Number.isFinite(patch.width) ? patch.width : undefined;
  const height = Number.isFinite(patch.height) ? patch.height : undefined;
  if (width === undefined && height === undefined) return;
  emit('setLogoSize', { logoId: layer.id, width, height });
  if (width !== undefined) layer.width = width;
  if (height !== undefined) layer.height = height;
};
const deleteLayer = (layer) => {
  emit('deleteAiOverlay', { id: layer.id });
  layers.value = layers.value.filter((item) => item.id !== layer.id);
};
onMounted(attachCanvas);
watch(() => props.isActive, (active) => { if (active) attachCanvas(); });
watch(() => props.modelType, () => { detachCanvas(); attachCanvas(); });
watch(() => props.world, () => { detachCanvas(); attachCanvas(); });
onBeforeUnmount(detachCanvas);
</script>
