<template>
  <section v-if="plan" class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm">
    <header class="p-4 bg-slate-950 text-white">
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="text-[9px] uppercase tracking-[0.2em] text-indigo-300 font-bold">Garment Design Plan · v1</p>
          <h3 class="text-base font-extrabold mt-1">{{ plan.concept?.name || '未命名设计方案' }}</h3>
        </div>
        <span class="shrink-0 text-[9px] px-2 py-1 rounded-md border border-indigo-400/40 bg-indigo-500/15 text-indigo-200">设计规划</span>
      </div>
      <p class="text-[11px] leading-relaxed text-slate-300 mt-3">{{ plan.concept?.designPhilosophy }}</p>
    </header>

    <div class="p-4 space-y-5">
      <section class="space-y-2">
        <div class="flex items-center justify-between">
          <h4 class="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">视觉系统</h4>
          <span class="text-[9px] text-slate-400">{{ plan.visualSystem?.palette?.length || 0 }} 个色彩角色</span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="(color, index) in plan.visualSystem?.palette || []" :key="color.role + index" class="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 min-w-0">
            <span class="w-8 h-8 rounded-md border border-black/10 shrink-0" :style="{ backgroundColor: color.color }"></span>
            <div class="min-w-0">
              <p class="text-[10px] font-bold text-slate-700 dark:text-slate-200 truncate">{{ color.role }}</p>
              <p class="text-[9px] font-mono text-slate-400">{{ color.color }}</p>
              <p class="text-[9px] text-slate-500 dark:text-slate-400 leading-snug">{{ color.usage }}</p>
            </div>
          </div>
        </div>
        <div v-if="plan.visualSystem?.visualLanguage?.length" class="flex flex-wrap gap-1.5">
          <span v-for="(item, index) in plan.visualSystem.visualLanguage" :key="index" class="px-2 py-1 rounded-full text-[9px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">{{ item }}</span>
        </div>
        <div class="grid grid-cols-1 gap-1 text-[10px] text-slate-600 dark:text-slate-400">
          <p><b class="text-slate-700 dark:text-slate-300">字体方向：</b>{{ plan.visualSystem?.typographyDirection }}</p>
          <p v-if="plan.visualSystem?.materialDirection"><b class="text-slate-700 dark:text-slate-300">材质方向：</b>{{ plan.visualSystem.materialDirection }}</p>
        </div>
      </section>

      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">板片设计</h4>
          <span class="text-[9px] text-slate-400">{{ plan.regions?.length || 0 }} 个区域 · {{ surfaceElementCount }} 个表面元素</span>
        </div>
        <article v-for="region in plan.regions || []" :key="region.regionId" class="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div class="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-900/70">
            <span v-if="region.baseColor" class="w-5 h-5 rounded border border-black/10 shrink-0" :style="{ backgroundColor: region.baseColor }"></span>
            <div class="min-w-0 flex-1">
              <p class="text-[10px] font-extrabold text-slate-800 dark:text-slate-100">{{ regionName(region.regionId) }}</p>
              <p class="text-[9px] text-slate-500">{{ region.regionId }}<span v-if="region.baseColor"> · {{ region.baseColor }}</span></p>
            </div>
            <span class="text-[9px] text-slate-400">{{ region.elements?.length || 0 }} 个元素</span>
          </div>
          <div class="p-3 space-y-2">
            <p class="text-[10px] leading-relaxed text-slate-600 dark:text-slate-400">{{ region.designIntent }}</p>
            <div v-for="element in region.elements || []" :key="element.id" class="p-2 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-bold text-slate-700 dark:text-slate-200">{{ element.role }}</span>
                <span class="text-[8px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 border border-slate-200 dark:border-slate-700">{{ element.implementation?.type }}</span>
              </div>
              <p class="text-[9px] text-slate-500 dark:text-slate-400 mt-1">{{ element.visualDescription }}</p>
              <p class="text-[9px] text-slate-400 mt-1">位置：{{ element.placement }}</p>
              <p class="text-[9px] text-slate-400 mt-1">{{ implementationDescription(element) }}</p>
              <div v-if="getGeneratedAsset(element.id)" class="mt-2">
                <img
                  v-if="getGeneratedAsset(element.id).type === 'panel-image'"
                  :src="getGeneratedAsset(element.id).assetUrl"
                  :alt="element.role"
                  class="w-full max-h-40 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                />
                <div
                  v-else-if="getGeneratedAsset(element.id).type === 'pattern'"
                  class="h-20 rounded-lg border border-slate-200 dark:border-slate-700"
                  :style="{ backgroundImage: 'url(' + getGeneratedAsset(element.id).url + ')', backgroundRepeat: 'repeat', backgroundSize: '64px 64px' }"
                ></div>
              </div>
            </div>
            <p v-if="!region.elements?.length" class="text-[9px] text-slate-400">此区域仅定义基础色与整体设计意图。</p>
          </div>
        </article>
      </section>

      <section v-if="plan.identityElements?.length" class="space-y-2">
        <div class="flex items-center justify-between">
          <h4 class="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">身份元素</h4>
          <span class="text-[9px] text-slate-400">{{ plan.identityElements.length }} 个</span>
        </div>
        <div v-for="item in plan.identityElements" :key="item.id" class="flex items-start gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
          <span class="text-[8px] font-bold uppercase px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{{ item.type }}</span>
          <div class="min-w-0 flex-1">
            <p class="text-[10px] font-bold text-slate-700 dark:text-slate-200">{{ item.role }}</p>
            <p v-if="item.type === 'text'" class="text-[11px] text-indigo-600 dark:text-indigo-300 font-extrabold mt-0.5">{{ item.text }}</p>
            <p v-else class="text-[9px] text-slate-600 dark:text-slate-400 mt-0.5">{{ item.designIdea }}</p>
            <p class="text-[9px] text-slate-400 mt-1">{{ item.type === 'text' ? item.targetPathId + ' · ' + item.targetRegion + ' · ' + item.typographyIntent : item.targetSlotId }}</p>
            <img
              v-if="item.type === 'decal' && getGeneratedAsset(item.id)?.assetUrl"
              :src="getGeneratedAsset(item.id).assetUrl"
              :alt="item.designIdea"
              class="mt-2 w-20 h-20 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1"
            />
          </div>
        </div>
      </section>

      <section v-if="plan.relationships?.length" class="space-y-2">
        <h4 class="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">整体关系</h4>
        <div v-for="(item, index) in plan.relationships" :key="index" class="flex gap-2 text-[9px]">
          <span class="text-indigo-500 font-bold shrink-0">{{ item.from }} → {{ item.to }}</span>
          <div class="min-w-0">
            <p class="text-slate-600 dark:text-slate-300">{{ item.relationship }}</p>
            <p class="text-slate-400 mt-0.5">{{ item.rationale }}</p>
          </div>
        </div>
      </section>

      <section v-if="plan.review" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <h4 class="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">设计评审</h4>
          <span class="text-xs font-extrabold text-indigo-600 dark:text-indigo-300">{{ plan.review.score }}/10</span>
        </div>
        <div v-if="plan.review.strengths?.length" class="space-y-1">
          <p class="text-[9px] font-bold text-emerald-600">方案优势</p>
          <p v-for="(item, index) in plan.review.strengths" :key="index" class="text-[9px] text-slate-600 dark:text-slate-400">· {{ item }}</p>
        </div>
        <div v-if="plan.review.issues?.length" class="space-y-1">
          <p class="text-[9px] font-bold text-amber-600">待关注</p>
          <p v-for="(item, index) in plan.review.issues" :key="index" class="text-[9px] text-slate-600 dark:text-slate-400">· {{ item }}</p>
        </div>
      </section>

      <div class="p-3 rounded-lg border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/20 space-y-2">
        <div>
          <p class="text-[10px] font-bold text-indigo-800 dark:text-indigo-300">{{ generatingAssets ? '正在按设计方案生成素材…' : '下一步：生成方案中指定的视觉素材' }}</p>
          <p class="text-[9px] leading-relaxed text-indigo-700/90 dark:text-indigo-400/90 mt-1">后端直接读取当前 GarmentDesignPlan，按顺序生成 Panel Image、Pattern 和 Decal。不会再次调用 LLM 翻译设计方案，也不会改变原始设计决策。</p>
          <p v-if="generatedAssets.length" class="text-[9px] text-emerald-700 dark:text-emerald-400 mt-1">已生成 {{ generatedAssets.length }} 项素材，可在对应设计元素下查看。</p>
        </div>
        <button
          type="button"
          :disabled="generatingAssets || !hasPendingAssets"
          @click="$emit('generate-assets')"
          class="w-full rounded-lg px-3 py-2 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-wait"
        >
          {{ generatingAssets ? '正在按顺序生成素材…' : hasPendingAssets ? '直接根据 GarmentDesignPlan 生成素材' : hasGeneratableAssets ? '方案素材已全部生成' : '当前方案没有需要生成的图像素材' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  plan: {
    type: Object,
    required: true,
  },
  generatingAssets: {
    type: Boolean,
    default: false,
  },
  generatedAssets: {
    type: Array,
    default: () => [],
  },
});

defineEmits(['generate-assets']);

const generatableAssetCount = computed(() =>
  (props.plan?.regions || []).reduce(
    (count, region) => count + (region.elements || []).filter(element =>
      ['panel-image', 'pattern'].includes(element.type),
    ).length,
    0,
  ) + (props.plan?.identityElements || []).filter(item => item.type === 'decal').length,
);
const hasGeneratableAssets = computed(() => generatableAssetCount.value > 0);
const hasPendingAssets = computed(() => props.generatedAssets.length < generatableAssetCount.value);

const getGeneratedAsset = (id) => props.generatedAssets.find(asset => asset.id === id) || null;

const surfaceElementCount = computed(() =>
  (props.plan?.regions || []).reduce((count, region) => count + (region.elements?.length || 0), 0),
);

const regionLabels = {
  FRONT_BODY: '前片',
  BACK_BODY: '后片',
  LEFT_SLEEVE: '左袖',
  RIGHT_SLEEVE: '右袖',
  COLLAR: '领口',
};

const regionName = (id) => regionLabels[id] || id;

const implementationDescription = (element) => {
  const implementation = element.implementation || {};
  if (implementation.type === 'overlay') return '矢量覆盖：' + (implementation.shapeDescription || '');
  if (implementation.type === 'pattern') return '重复纹理：' + (implementation.repeatDescription || '');
  if (implementation.type === 'panel-image') return '图像素材：' + (implementation.imageBrief || '');
  return '';
};
</script>
