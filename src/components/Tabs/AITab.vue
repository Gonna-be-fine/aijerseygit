<template>
  <div class="space-y-4 pb-6">
    <!-- Header Area -->
    <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800/80">
      <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">AI 设计</h3>
      <div class="flex items-center gap-1.5 relative">
        <span
          v-if="userStore.isLoggedIn"
          class="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900/50"
        >
          {{ userStore.userInfo.pointsBalance || 0 }} 积分
        </span>
        <router-link
          v-if="userStore.isLoggedIn"
          to="/recharge"
          class="text-xs bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600 transition"
        >
          充值
        </router-link>
        <button
          type="button"
          @click="showMoreMenu = !showMoreMenu"
          title="更多"
          class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 transition cursor-pointer"
        >
          <font-awesome-icon :icon="['fas', 'ellipsis']" />
        </button>
        <div v-if="showMoreMenu" class="fixed inset-0 z-20" @click="showMoreMenu = false"></div>
        <div
          v-if="showMoreMenu"
          class="absolute right-0 top-9 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1.5 z-30"
        >
          <button type="button" @click="openModelSheet" class="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <span class="flex items-center gap-2"><font-awesome-icon :icon="['fas', 'shirt']" class="text-indigo-500" />模特试穿</span>
            <span class="text-slate-400">{{ aiPointCosts.modelTryOn }} 积分</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Tab: conversational edits of the current AI design -->
    <div class="space-y-4 animate-fadeIn">
      <AiChatPanel
        :pieces="chatPieces"
        :product-type="requestProductType"
        :product-key="String(route.params.productId || '')"
        :documents="pieceDocuments"
        :apply-document="applyChatDocument"
        :prepare-document="prepareChatDocument"
        :design-context="chatDesignContext"
        :wait-for-piece="waitForPiece"
        :require-login="requireLoginForAI"
        :is-logged-in="userStore.isLoggedIn"
        :on-points-balance="syncPointsBalance"
        :on-error="handleAIRequestError"
        :quick-actions="chatQuickActions"
        :on-quick-action="openToolByKey"
        :on-busy-change="(busy) => props.world?.setGarmentEffectMode?.(busy ? 'editing' : 'idle')"
      />
    </div>

    <!-- 模特试穿 (sheet) -->
    <Teleport to="body">
    <div v-if="showModelSheet" class="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-slate-900/40" @click.self="showModelSheet = false">
      <div class="w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl bg-white dark:bg-slate-950 max-h-[85vh] overflow-y-auto p-4">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">模特试穿</h3>
          <button type="button" @click="showModelSheet = false" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <font-awesome-icon :icon="['fas', 'xmark']" />
          </button>
        </div>
        <div class="space-y-4 animate-fadeIn">
      <!-- Description Section -->
      <div class="p-3 bg-indigo-50/30 dark:bg-indigo-950/10 rounded-xl border border-indigo-105/40 dark:border-indigo-950/50">
        <span class="text-xs font-black text-indigo-700 dark:text-indigo-400 block mb-0.5">🧍 AI 智能上身试样间 (Wear & Try-On)</span>
        <p class="text-[9.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
          AI 智能引擎将自动提炼您当前工作台所设计的<b>款式品类、主配色、印字</b>等参数，并在 3D 模型的基础上直接跨模态渲染出极具真实质感的运动模特全景上身大片！
        </p>
      </div>

      <!-- Current Sync Specs Badge Card -->
      <div class="px-3 py-2.5 bg-slate-50 dark:bg-slate-900/35 rounded-xl border border-slate-200/60 dark:border-slate-800/80 space-y-2">
        <span class="text-[9.5px] font-bold text-slate-450 dark:text-slate-500 uppercase tracking-widest block">👔 配套样衣参数同步：</span>
        <div class="grid grid-cols-2 gap-2 text-[10px]">
          <div class="flex items-center gap-1.5 text-slate-650 dark:text-slate-400 min-w-0">
            <span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            <span class="truncate">款式：{{ props.currentProduct?.name || '定制运动服' }}</span>
          </div>
          <div class="flex items-center gap-1.5 text-slate-655 dark:text-slate-400 min-w-0">
            <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: currentBaseColor }"></span>
            <span class="font-mono">主色：{{ currentBaseColor }}</span>
          </div>
          <div class="flex items-center gap-1.5 text-slate-650 dark:text-slate-400 col-span-2 min-w-0">
            <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: currentAccentColor }"></span>
            <span class="truncate">印花：{{ activeTeamName ? `"${activeTeamName}"` : '无字标印花' }}</span>
          </div>
        </div>
      </div>

      <!-- Model Presets selector -->
      <div class="space-y-1.5">
        <span class="text-[10px] font-bold text-slate-450 dark:text-slate-500 uppercase tracking-wider block">🙋 选择展示模特与场景：</span>
        <div class="grid grid-cols-2 gap-2">
          <button 
            v-for="model in modelPresets" 
            :key="model.id"
            @click="selectedModelPreset = model"
            type="button"
            class="p-2 text-left rounded-xl border transition-all text-xs cursor-pointer active:scale-97 flex flex-col gap-1.5 bg-white dark:bg-slate-900/50 relative overflow-hidden"
            :class="selectedModelPreset.id === model.id ? 'border-indigo-500/85 ring-1 ring-indigo-500 bg-indigo-50/5 dark:bg-indigo-950/10' : 'border-slate-205 dark:border-slate-850 hover:border-slate-350'"
          >
            <!-- Checkmark badge for selected -->
            <div 
              v-if="selectedModelPreset.id === model.id" 
              class="absolute top-1 right-1 w-3.5 h-3.5 bg-indigo-600 text-white rounded-full flex items-center justify-center text-[7px]"
            >
              <font-awesome-icon :icon="['fas', 'check']" />
            </div>

            <div class="flex items-center gap-2">
              <img :src="model.avatar" class="w-8 h-8 rounded-full object-cover border border-slate-150 dark:border-slate-805" referrerPolicy="no-referrer" />
              <div class="flex flex-col min-w-0">
                <span class="text-[9.5px] font-black text-slate-700 dark:text-slate-300 truncate">{{ model.name }}</span>
                <span class="text-[8px] text-slate-400 mt-0.5 font-bold">{{ model.tag }}</span>
              </div>
            </div>
          </button>
        </div>
      </div>

      <!-- Posing and Details controls -->
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <span class="text-[9.5px] font-bold text-slate-450 dark:text-slate-500 block">📸 拍摄视角：</span>
          <div class="w-full p-2 bg-indigo-50/30 dark:bg-indigo-950/20 border border-indigo-150/45 dark:border-indigo-900/60 rounded-xl text-[10px] text-indigo-650 dark:text-indigo-400 font-extrabold flex items-center gap-1.5 h-[34px]">
            <font-awesome-icon :icon="['fas', 'camera']" class="text-[9px]" />
            <span>模特正面宣传照 (已对齐优化)</span>
          </div>
        </div>
        <div class="space-y-1">
          <span class="text-[9.5px] font-bold text-slate-450 dark:text-slate-500 block">🕶️ 创意微调：</span>
          <input 
            v-model="customModelDetails" 
            type="text"
            placeholder="微笑 / 戴墨镜 / 手持运动水壶..."
            class="w-full py-1.5 px-2 bg-white dark:bg-slate-950 border border-slate-205 dark:border-slate-800 rounded-xl text-[10px] text-slate-800 dark:text-slate-200 outline-none placeholder:text-slate-650 animate-fadeIn"
          />
        </div>
      </div>

      <!-- Action Button with Debug visual sandbox -->
      <div class="flex flex-col gap-2">
        <div class="flex gap-2">
          <button
            v-if="!isGeneratingModelPhoto"
            @click="runModelTryOnAI"
            type="button"
            class="flex-1 py-3 px-3 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-505 text-white rounded-xl text-xs font-extrabold cursor-pointer transition-all shadow-md hover:shadow-lg active:scale-97"
          >
            <font-awesome-icon :icon="['fas', 'shirt']" />
            <span>AI 模特上身试衣 · {{ aiPointCosts.modelTryOn }} 积分</span>
          </button>

          <!-- <button
            v-if="!isGeneratingModelPhoto"
            @click="captureDebugSnapshot"
            type="button"
            class="py-3 px-3.5 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black cursor-pointer transition-all active:scale-97"
            title="测试捕获当前设计发送给 AI 的原图"
          >
            <font-awesome-icon :icon="['fas', 'eye']" />
            <span>调试：看原图</span>
          </button> -->
        </div>

        <!-- Collapsible Captured Layout Sandbox -->
        <div 
          v-if="debugSnapshot2d || debugSnapshot3d" 
          class="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-dashed border-indigo-200 dark:border-indigo-900/60 space-y-2.5 animate-fadeIn"
        >
          <div class="flex items-center justify-between">
            <span class="text-[9.5px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              🔬 [双通道调试] 已发送给 AI 的双极源参考图 (Dual Reference)
            </span>
            <button 
              @click="debugSnapshot2d = null; debugSnapshot3d = null" 
              type="button"
              class="text-[9px] font-bold text-rose-500 hover:text-rose-600 px-1.5 py-0.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer"
            >
              收起
            </button>
          </div>
          <p class="text-[8.5px] text-slate-400 dark:text-slate-500 leading-relaxed">
            我们将 <b>1. 3D WebGL 模型结构图</b>（提供衣领、侧边带、肩线及布料垂坠物理轮廓）与 <b>2. 2D 平面展开贴图</b>（提供最清晰、无拉伸形变的设计图章与文字纹理）同时打包装载输入。这极大增强了 AI 精密对齐和渲染的精确度。
          </p>
          
          <div class="grid grid-cols-2 gap-2 mt-1">
            <!-- 3D Channel -->
            <div class="flex flex-col items-center space-y-1">
              <span class="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center">1. 3D 模型特征参考</span>
              <div class="w-full aspect-square bg-slate-100 dark:bg-slate-950 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner flex items-center justify-center relative">
                <img v-if="debugSnapshot3d" :src="debugSnapshot3d" class="w-full h-full object-contain" />
                <div v-else class="text-[8.5px] text-slate-400 dark:text-slate-500 p-2 text-center leading-tight font-medium">暂无三维图层<br/>(非3D视图模式)</div>
              </div>
            </div>
            
            <!-- 2D Channel -->
            <div class="flex flex-col items-center space-y-1">
              <span class="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center">2. 2D 细节印字贴图</span>
              <div class="w-full aspect-square bg-slate-100 dark:bg-slate-950 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner flex items-center justify-center relative">
                <img v-if="debugSnapshot2d" :src="debugSnapshot2d" class="w-full h-full object-contain" />
                <div v-else class="text-[8.5px] text-slate-400 dark:text-slate-500 p-2 text-center leading-tight font-medium">暂无二维贴图<br/>(画布加载中)</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Generating state screen -->
      <div 
        v-if="isGeneratingModelPhoto" 
        class="p-5 border border-indigo-200/40 dark:border-indigo-900/30 bg-indigo-50/10 dark:bg-indigo-950/10 rounded-2xl flex flex-col items-center justify-center text-center space-y-3 animate-pulse"
      >
        <div class="relative w-12 h-12">
          <div class="absolute inset-0 rounded-full border-4 border-slate-100 dark:border-slate-900"></div>
          <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"></div>
        </div>
        <div>
          <span class="text-xs font-bold text-slate-705 dark:text-slate-300 block">
            {{ currentLoadingStep || '更衣间正在换装...' }}
          </span>
          <span class="text-[9px] text-slate-400 dark:text-slate-500 block mt-1">
            正在解构样衣主色板，微积分合成定制字标图层，融入拟合摄影光学阴影...
          </span>
        </div>
      </div>

      <!-- Showcase Result Display Card with Dynamic Local Blending Filter -->
      <div 
        v-if="generatedModelImage" 
        class="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-2xl shadow-md overflow-hidden"
      >
        <!-- Showcase Title -->
        <div class="p-2.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div class="flex items-center gap-1.5">
            <font-awesome-icon :icon="['fas', 'camera']" class="text-indigo-400 text-xs" />
            <span class="text-[9.5px] font-extrabold uppercase tracking-widest text-slate-200">AI LIVE WEAR SHOWCASE</span>
          </div>
          <span class="text-[8px] text-emerald-400 font-bold bg-emerald-950 px-2 py-0.5 rounded border border-emerald-900 uppercase">READY</span>
        </div>

        <!-- Render area -->
        <div class="p-4 space-y-3">
          <!-- The container containing dynamic blending if no API key is used -->
          <div class="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-200/50 dark:border-slate-850 shadow-inner flex items-center justify-center">
            
            <template v-if="hasApiKey">
              <!-- Real AI Output -->
              <img 
                :src="generatedModelImage" 
                class="w-full h-full object-cover animate-fadeIn" 
                referrerPolicy="no-referrer" 
              />
            </template>
            <template v-else>
              <!-- High-fidelity local layered template image with active CSS mix-blend blending! -->
              <!-- Layer 1: Base high resolution grayscale model photograph -->
              <img 
                :src="generatedModelImage" 
                class="w-full h-full object-cover grayscale mix-blend-luminosity opacity-85" 
                referrerPolicy="no-referrer" 
              />
              <!-- Layer 2: Base design color overlay blending precisely -->
              <div 
                class="absolute inset-0 mix-blend-color pointer-events-none transition-all duration-500 opacity-65"
                :style="{ backgroundColor: currentBaseColor }"
              ></div>
              <!-- Layer 3: Secondary highlight color layer on collars and hems -->
              <div 
                class="absolute inset-0 mix-blend-overlay pointer-events-none transition-all duration-500 opacity-20"
                :style="{ background: `radial-gradient(circle, transparent 40%, ${currentSecondaryColor} 90%)` }"
              ></div>
              <!-- Layer 4: Custom Word decal projection representing active team design -->
              <div 
                v-if="activeTeamName" 
                class="absolute inset-x-0 top-[40%] text-center pointer-events-none transform -rotate-6 transition-all duration-500 select-none scale-100"
              >
                <div class="inline-block py-1 px-3 shadow-md border bg-black/45 backdrop-blur-[1px] border-white/10 rounded-md">
                  <span 
                    class="text-sm font-extrabold tracking-widest uppercase block"
                    :style="{ 
                      color: currentAccentColor,
                      fontFamily: currentTextFontFamily || 'American Captain',
                      textShadow: '0 2px 4px rgba(0,0,0,0.9)'
                    }"
                  >
                    {{ activeTeamName }}
                  </span>
                </div>
              </div>

              <!-- Overlay info text -->
              <div class="absolute bottom-2 left-2 text-[8px] bg-black/60 text-white border border-white/10 px-2 py-0.5 rounded-md flex items-center gap-1 font-mono">
                <span class="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
                <span>动态高级滤镜实时混合预览中</span>
              </div>
            </template>
          </div>

          <!-- Quick Tip for UX -->
          <div class="p-2 bg-slate-50 dark:bg-slate-900/40 rounded-lg text-slate-400 dark:text-slate-500 text-[8.5px] leading-relaxed flex items-start gap-1">
            <span>💡</span>
            <span>
              <b>上身效果联动：</b> 只要更改左侧的印字、Logo 或底板配色，右侧的模特上身渲染即会实时自适应进行底色、装饰色、印字文本及字型的精准变化！
            </span>
          </div>
        </div>
      </div>
        </div>
      </div>
    </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, onDeactivated, onMounted } from 'vue';
import { get, post } from '../../utils/request';
import { useToast } from '../../utils/toast';
import { useRouter, useRoute } from 'vue-router';
import { useUserStore } from '../../stores/userStore';
import { PatternPresets } from '../../configs/patterns';
import { SuitPantColorLink, getGarmentRegionName } from '../../configs';
import { makeWhiteBackgroundTransparent } from '../../utils/removeBackground';
import { normalizeJerseyDesignDocument } from '../../world/editor/JerseyDesignDocument';
import { applyDesignDocumentOverlays } from '../../world/editor/DesignDocumentRenderer';
import AiChatPanel from './AiChatPanel.vue';

const props = defineProps({
  currentRenderData: Object,
  renderData: Array,
  currentProduct: Object,
  modelType: String,
  world: Object,
  editType: String,
});

const emit = defineEmits();
const toast = useToast();
const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const aiPointCosts = {
  design: 8,
  logo: 16,
  modelTryOn: 25,
};

const userPrompt = ref('');
const isGenerating = ref(false);
const isGeneratingPanelImage = ref(false);
const isGeneratingAgentPanelDesign = ref(false);
const panelImageTargetRegion = ref('FRONT_BODY');
const currentLoadingStep = ref('');
const autoSelectSVG = ref(true);
const generateCustomDecal = ref(false);
const syncPantColor = ref(true);

const isSuitProduct = computed(() => {
  return props.currentProduct?.clothType === 'suit';
});

// A product is a set of garment pieces; a piece id equals its model/canvas
// type (jersey, pant). The backend designs the requested pieces in order
// (jersey before the pant that follows it) and keeps the others.
const PIECE_LABELS = { jersey: '上衣', pant: '球裤' };
const pieceLabel = (pieceId) => PIECE_LABELS[pieceId] || pieceId;
const suitScopeOptions = [
  { value: 'all', label: '整套' },
  { value: 'jersey', label: '只改上衣' },
  { value: 'pant', label: '只改裤子' },
];
const suitDesignScope = ref('all');
const productPieceTypes = computed(() => (
  isSuitProduct.value
    ? (props.renderData || []).map((item) => item.type).filter((type) => PIECE_LABELS[type])
    : [props.modelType]
));
/** Pieces this request designs; undefined = every piece of the product. */
const requestPieces = computed(() => (
  isSuitProduct.value && suitDesignScope.value !== 'all' ? [suitDesignScope.value] : undefined
));
/** Product id or alias understood by the backend product catalog. */
const requestProductType = computed(() => (
  props.currentProduct?.productType ||
  ({ suit: 'suit', pant: 'pant', jersey: 'jersey' })[props.currentProduct?.clothType] ||
  'basketball'
));
// The first designed piece is primary: its render data feeds the prompt context.
const designTargetType = computed(() => requestPieces.value?.[0] || (isSuitProduct.value ? 'jersey' : props.modelType));
const renderDataOf = (pieceType) => (
  props.renderData?.find((item) => item.type === pieceType) ||
  (pieceType === props.modelType ? props.currentRenderData : null)
);
const designTargetRenderData = computed(() => renderDataOf(designTargetType.value) || props.currentRenderData);
/** Last AI document per piece, sent back so a piece edit keeps / references the others. */
const pieceDocuments = ref({});
/**
 * Canvas objects the AI rendered, per piece: layer id -> fabric object info.
 * Lets the chat tell AI layers from hand-made ones, read back what the
 * customer dragged / resized / deleted, and re-render only what an edit changed.
 */
const aiLayerRegistry = {};
const registryOf = (pieceId) => (aiLayerRegistry[pieceId] ||= { texts: {}, decals: {} });
/** Stable id for a layer the document did not name (same rule when rendering and reading back). */
const fallbackLayerId = (kind, index) => `ai-${kind}-${index}`;
const layerKeyOf = (kind, layer, index) => layer?.id || fallbackLayerId(kind, index);
/** Pieces the chat panel can edit (the suit's pieces, or the single garment). */
const chatPieces = computed(() => productPieceTypes.value.map((id) => ({ id, label: pieceLabel(id) })));

const colorInputsOf = (pieceType) => {
  const colors = renderDataOf(pieceType)?.colors || [];
  return {
    availableColorParts: colors.map((part) => ({ id: part.id, name: part.name, color: part.color })),
    currentColors: colors.reduce((acc, part) => {
      acc[part.id] = part.color;
      return acc;
    }, {}),
  };
};

const linkedPieceSummaries = computed(() => {
  const pieces = aiDesignResult.value?.pieces || {};
  return Object.entries(pieces)
    .filter(([, piece]) => piece?.link?.from || piece?.link?.mapped?.length)
    .map(([pieceId, piece]) => ({
      pieceId,
      label: pieceLabel(pieceId),
      fromLabel: pieceLabel(piece.link.from),
      source: piece.link.source,
      mapped: piece.link.mapped || [],
      skipped: piece.link.skipped || [],
      agentError: piece.link.agentError,
    }));
});
const pieceErrorSummaries = computed(() => (
  Object.entries(aiDesignResult.value?.pieceErrors || {})
    .map(([pieceId, error]) => ({ pieceId, label: pieceLabel(pieceId), error }))
));

const aiDesignResult = ref(null);
const aiDesignDocument = ref(null);
const conceptResult = ref(null);
const selectedConcept = ref(null);
const selectingConceptId = ref(null);
const isSelectingConcept = ref(false);
const localLibraryMatches = ref([]);

// Reference image -> editable design test entry
const referenceFileInput = ref(null);
const referenceImageDataUrl = ref('');
const referencePrompt = ref('');
const referenceAnalysisOnly = ref(false);
const referenceSkipArtwork = ref(false);
const isRealizingReference = ref(false);
const referenceResult = ref(null);

const requireLoginForAI = () => {
  if (userStore.isLoggedIn) return true;

  toast.warning('AI 功能需要登录后使用');
  router.push({
    path: '/login',
    query: { redirect: route.fullPath }
  });
  return false;
};

const syncPointsBalance = (pointsBalance) => {
  if (typeof pointsBalance === 'number') {
    userStore.setPointsBalance(pointsBalance);
  }
};

const handleAIRequestError = (error, fallbackMessage) => {
  const message = error?.message || fallbackMessage;
  const isInsufficientPoints =
    message.includes('Insufficient points') ||
    message.includes('积分不足') ||
    message.includes('points');

  if (isInsufficientPoints) {
    toast.warning('积分不足，请先充值后再使用 AI 功能');
    router.push({ path: '/recharge', query: { redirect: route.fullPath } });
    return;
  }

  toast.error(message || fallbackMessage);
};

// AI panel: the chat is the only main view; the secondary tool opens as a bottom sheet.
const showMoreMenu = ref(false);
const showModelSheet = ref(false);
const openModelSheet = () => { showMoreMenu.value = false; showModelSheet.value = true; };
// A teleported sheet / dropdown must not stay visible after switching tabs.
onDeactivated(() => {
  showMoreMenu.value = false;
  showModelSheet.value = false;
});
const chatQuickActions = [
  { key: 'model', icon: 'shirt', label: '模特试穿', desc: '用当前设计生成一张宣传照', cost: aiPointCosts.modelTryOn },
];
const openToolByKey = (key) => {
  if (key === 'model') openModelSheet();
};


// Try-on features properties
const modelPresets = [
  {
    id: 'male_court',
    name: '男子热血操场 (Sunny Athlete)',
    gender: 'young handsome fit athletic male',
    desc: 'with high-definition athletic physique, muscular chest and arms, light tanned skin, energetic confident expression',
    pose: 'holding a basketball under arm, posing on a court with supreme confidence, looking at camera',
    bg: 'stunning outdoor urban basketball court at golden hour, blurred industrial metal mesh fence in background, sunset lighting',
    avatar: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&q=80&w=350&h=350',
    tag: '阳光动感'
  },
  {
    id: 'female_track',
    name: '女子健美跑道 (Lean Runner)',
    gender: 'young beautiful athletic fitness female',
    desc: 'toned lean athletic build, high-definition abs, beautiful dynamic sport energy, braided hair, subtle glistening sweat',
    pose: 'crouching in standard start position on stadium running lane, looking forward with intense focus and confidence',
    bg: 'outdoor stadium running track, stadium lanes, professional sports field, cinematic sports photography aesthetic',
    avatar: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&q=80&w=350&h=350',
    tag: '健美力量'
  },
  {
    id: 'studio_unisex',
    name: '高级时尚摄影棚 (Studio Tech)',
    gender: 'cool detached neutral professional sports model',
    desc: 'sculpted athletic build, modern professional fitness model onwear look, stylish short hair, cool gaze',
    pose: 'standing in a crisp minimalist fashion pose, focusing light on the shirt texture details and clean lines',
    bg: 'sleek ultra clean professional photography studio backdrop, spotlight casting elegant key lighting and soft backlighting',
    avatar: 'https://images.unsplash.com/photo-1507398941214-572c25f4b1dc?auto=format&fit=crop&q=80&w=350&h=350',
    tag: '奢华时尚'
  },
  {
    id: 'urban_neon',
    name: '街头霓虹滑板 (Extreme Skate)',
    gender: 'cool stylish energetic trendy street skater',
    desc: 'athletic posture, energetic modern youngster style, casual and rebellious confidence',
    pose: 'leaning casually next to a carbon fiber skateboard, front and shoulder view with relaxed body posture',
    bg: 'cyberpunk street corner in Tokyo at night, gorgeous glowing yellow and cyan neon signs, rain slicked cobblestones reflecting colorful streetlights',
    avatar: 'https://images.unsplash.com/photo-1511556532299-8f662fc26c06?auto=format&fit=crop&q=80&w=350&h=350',
    tag: '极客街头'
  }
];

const selectedModelPreset = ref(modelPresets[0]);
const modelPosingStyle = ref('front');
const customModelDetails = ref('');
const isGeneratingModelPhoto = ref(false);
const generatedModelImage = ref(null);
const debugSnapshot2d = ref(null);
const debugSnapshot3d = ref(null);

// AI Logo Generator custom states and presets
const aiLogoPrompt = ref('');
const activeLogoStyle = ref('vector');
const logoOutputFormat = ref('svg');
const logoTrimWhite = ref(true);
const logoInheritColors = ref(true);
const isGeneratingLogo = ref(false);
const generatedLogoImage = ref(null);
const generatedLogoFormat = ref(null);
const logoLocalMatches = ref([]);
const resourceBaseUrl = import.meta.env.VITE_RESOURCE_URL || 'http://localhost:3000';

const logoStylePresets = [
  { 
    id: 'vector', 
    name: '现代竞技矢量 (Modern Vector)', 
    desc: '扁平高能几何矢量图章。',
    promptAddition: 'Modern high-contrast minimalist flat vector sports logo, simple geometric outline emblem, clean sportswear design illustration, bold contrast lines'
  },
  { 
    id: 'vintage', 
    name: '复古传奇徽章 (Classic Retro)', 
    desc: '常春藤经典学院风及盾形外廓。',
    promptAddition: 'Vintage classic collegiate athletic club crest logo, circular seal border outline with retro typography accenting, premium clean sport heritage shield'
  },
  { 
    id: 'gaming', 
    name: '电竞猛禽巨兽 (Gaming Esport)', 
    desc: '电竞赛事锋芒犀利兽首图腾。',
    promptAddition: 'Aggressive esport sports gaming team mascot emblem logo, sharp stylized wild beast animal head crest, modern vector outline illustration, athletic badge'
  },
  { 
    id: 'luxury', 
    name: '奢华极简机能 (Luxury Abstract)', 
    desc: '大师级极简几何时尚设计。',
    promptAddition: 'Elegant luxury brand monogram, high-end minimal abstract geometric fashion logo, technical sportswear label graphic emblem'
  }
];

// Get currently configured colors and texts dynamically
const currentBaseColor = computed(() => {
  if (props.currentRenderData?.colors) {
    const baseObj = props.currentRenderData.colors.find(c => c.id === 'COLOUR_BASE');
    return baseObj?.color || '#111111';
  }
  return '#111111';
});

const currentAccentColor = computed(() => {
  if (props.currentRenderData?.colors) {
    const actObj = props.currentRenderData.colors.find(c => c.id === 'COLOUR_PRIMARY') || props.currentRenderData.colors.find(c => c.id === 'COLOUR_SECONDARY');
    return actObj?.color || '#ffffff';
  }
  return '#ffffff';
});

const currentSecondaryColor = computed(() => {
  if (props.currentRenderData?.colors) {
    const actObj = props.currentRenderData.colors.find(c => c.id === 'COLOUR_SECONDARY');
    return actObj?.color || '#333333';
  }
  return '#333333';
});

const currentHemColor = computed(() => {
  if (props.currentRenderData?.colors) {
    const actObj = props.currentRenderData.colors.find(c => c.id === 'COLOUR_HEM');
    return actObj?.color || '#111111';
  }
  return '#111111';
});

const activeTeamName = computed(() => {
  if (props.currentRenderData?.texts?.length > 0) {
    return props.currentRenderData.texts[0].text;
  }
  return '';
});

const currentTextFontFamily = computed(() => {
  if (props.currentRenderData?.texts?.length > 0) {
    return props.currentRenderData.texts[0].fontFamily;
  }
  return 'American Captain';
});

const currentProductType = computed(() => props.currentProduct?.clothType || 'sportswear');

const availableColorParts = computed(() => {
  return (designTargetRenderData.value?.colors || []).map((part) => ({
    id: part.id,
    name: part.name,
    color: part.color,
  }));
});

const currentColors = computed(() => {
  return (designTargetRenderData.value?.colors || []).reduce((acc, part) => {
    acc[part.id] = part.color;
    return acc;
  }, {});
});

const availablePatterns = computed(() => {
  return PatternPresets.map((pattern) => ({
    id: pattern.id,
    name: pattern.name,
    category: pattern.category,
    keywords: [pattern.id, pattern.name, pattern.category].filter(Boolean),
    url: pattern.url,
  }));
});

const resolvePatternUrl = (pattern) => {
  if (pattern?.url) return pattern.url;
  if (pattern?.patternId) {
    const localPattern = PatternPresets.find((item) => item.id === pattern.patternId);
    if (localPattern?.url) {
      return localPattern.url;
    }
  }
  return null;
};

// Helper prompt building formula supporting single or dual reference tracks
const constructModelPrompt = (hasBoth = false, has2dOnly = false, has3dOnly = false) => {
  const model = selectedModelPreset.value;
  const product = props.currentProduct?.name || 'custom athletic sportswear';
  
  // text overlay representation
  let textDesc = '';
  if (activeTeamName.value) {
    textDesc = `with clean block print matching typography '${activeTeamName.value}' on front chest`;
  }
  
  const posingText = 'standing in a perfectly centered, clear straight front-facing model portrait pose, framing the absolute front view of the chest and torso to clearly showcase the custom jersey design and lettering details';
  const customDetailsText = customModelDetails.value ? 'Special requests: ' + customModelDetails.value : '';
  
  let prompt = '';
  if (hasBoth) {
    prompt = `Highest quality professional commercial sports catalogue photography: An athletic ${model.gender} ${model.desc}, ${posingText}, wearing the custom sports ${product} uniform.

We have attached TWO complementary references to guarantee pixel-perfect reconstruction:
1. "Reference Image 1: 3D WebGL Mockup": This is a 3D WebGL preview on a 3D body form. Use it for physical context: understand the structural layout, collar style, hem contours, shoulder fit, panel proportions, and overall drapery alignment.
2. "Reference Image 2: 2D Layout Blueprint": This is a pristine, flat 2D layout pattern from our vector design board. Use it as the master high-fidelity texture source: it provides distortion-free typography glyphs, branding insignias, numbers, and exact graphic alignments.

YOUR MISSION:
- You MUST synthesize both references perfectly. Translate the crisp flat designs from Reference 2 (the 2D Blueprint) onto the active physical layout zones shown on Reference 1 (the 3D Mockup).
- The main chest custom printed text logo is: '${activeTeamName.value}'. Keep this typography centered, readable, and aligned precisely on the chest area just as previewed.
- Match colors exactly: base color is hex ${currentBaseColor.value}, accent trim blocks/sleeves are hex ${currentSecondaryColor.value || currentAccentColor.value}, and hem borders are hex ${currentHemColor.value}.
- Background scene: ${model.bg}.
- Aesthetics: ${customDetailsText} Extremely realistic skin texture and muscle definition, natural fabric drape with micro garments folds, professional outdoor/indoor dramatic photography lighting, premium sports catalogue grade, 8k resolution, photorealistic masterpiece.`;
  } else if (has3dOnly) {
    prompt = `Highest quality professional commercial sports catalogue photography: An athletic ${model.gender} ${model.desc}, ${posingText}, wearing the sports ${product} uniform. The provided reference image is a 3D WebGL render of the exact custom uniform showcasing precise physical layout placement. You MUST match the clothing's exact colors (base color hex ${currentBaseColor.value}, accent borders/sleeves of ${currentSecondaryColor.value || currentAccentColor.value}, hems of ${currentHemColor.value}), the exact placement and shape of logo graphics, sports crests, and custom typography exactly as aligned on the 3D body representation, ensuring collar elements stay perfectly on the collar and shoulder elements stay perfectly on the shoulders. Background setting is ${model.bg}. ${customDetailsText}. Extremely realistic skin and muscle detail, elegant fabric drape and realistic garment folds, cinematic photorealistic lighting, full studio production value, 8k resolution, award winning sport photography.`;
  } else if (has2dOnly) {
    prompt = `Highest quality professional commercial sports catalogue photography: An athletic ${model.gender} ${model.desc}, ${posingText}, wearing the sports ${product} uniform. The provided reference image is a flat 2D custom graphic apparel design template showing the layout panels (with the T-shirt front panel layout on the left side of the graphic, and back panel layout on the right side). You MUST translate this flat 2D design layout into a realistic 3D wearing look on the model. Match the apparel base color hex ${currentBaseColor.value}, accents of ${currentSecondaryColor.value || currentAccentColor.value} and hems of ${currentHemColor.value}. Identify custom logos, graphics, and typography (specifically looking at the front panel layout on the left side of the reference image) and wrap them naturally on the model's front upper chest torso exactly where they belong. The typography on chest is: '${activeTeamName.value}'. Keep all design elements crisp, beautifully centered, physically correct, and fully custom. Background setting is ${model.bg}. ${customDetailsText}. Extremely realistic skin and muscle detail, elegant fabric drape and realistic garment folds, cinematic photorealistic lighting, full studio production value, 8k resolution, award winning sport photography.`;
  } else {
    prompt = `Highest quality professional commercial sports catalogue photography: An athletic ${model.gender} ${model.desc}, ${posingText}, wearing a fully customized sports ${product} uniform. The uniform consists of base color exact hex ${currentBaseColor.value}, accented beautifully with borders of ${currentAccentColor.value} and hems of ${currentHemColor.value}. ${textDesc}. Background setting is ${model.bg}. ${customDetailsText}. Extremely realistic skin and muscle detail, elegant fabric drape and realistic garment folds, cinematic photorealistic lighting, full studio production value, 8k resolution, award winning sport photography.`;
  }
  return prompt;
};

// Function to capture both 2D static fabric designs and 3D WebGL viewport designs
const getDualDesignSnapshots = () => {
  let snap3d = null;
  let snap2d = null;

  // 1. Capture 3D render snapshot if WebGL context exists
  try {
    if (props.world && typeof props.world.get3DModelSnapshot === 'function') {
      const snap = props.world.get3DModelSnapshot();
      if (snap && snap.length > 100 && snap !== 'data:,') {
        snap3d = snap;
      }
    }
  } catch (err) {
    console.warn('Could not extract active 3D WebGL snapshot:', err);
  }

  // 2. Capture 2D Fabric canvas design panel snapshot
  try {
    const editor = props.world.getSvgEditorByType(props.modelType);
    if (editor && editor.canvas) {
      // Temporarily clear active selection to avoid drawing handles/borders in the layout snapshot
      const activeObj = editor.canvas.getActiveObject();
      if (activeObj) {
        editor.canvas.discardActiveObject();
        editor.canvas.requestRenderAll();
      }
      
      const snap = editor.canvas.toDataURL({ format: 'png', quality: 1.0 });
      
      // Restore active selection
      if (activeObj) {
        editor.canvas.setActiveObject(activeObj);
        editor.canvas.requestRenderAll();
      }
      if (snap && snap.length > 100 && snap !== 'data:,') {
        snap2d = snap;
      }
    }
  } catch (err) {
    console.warn('Could not extract 2D canvas layout snapshot:', err);
  }

  return { snap2d, snap3d };
};

// Debug action to capture and display both design snapshots
const captureDebugSnapshot = () => {
  const { snap2d, snap3d } = getDualDesignSnapshots();
  debugSnapshot2d.value = snap2d;
  debugSnapshot3d.value = snap3d;
  
  if (snap2d || snap3d) {
    let msg = '📸 已成功捕获当前设计快照！包含 ';
    if (snap3d) msg += '3D模型快照 ';
    if (snap2d) msg += '2D平面贴图 ';
    toast.success(msg);
  } else {
    toast.error('❌ 无法捕获当前设计视图，请确保画布已就绪。');
  }
};

// Model Dress orchestrator
const runModelTryOnAI = async () => {
  if (!selectedModelPreset.value) {
    toast.error('请先选择一位 AI 模特！');
    return;
  }
  if (!requireLoginForAI()) return;

  isGeneratingModelPhoto.value = true;
  generatedModelImage.value = null;
  currentLoadingStep.value = '正在提取并发送 3D/2D 双通道设计快照...';

  const { snap2d, snap3d } = getDualDesignSnapshots();
  debugSnapshot2d.value = snap2d;
  debugSnapshot3d.value = snap3d;

  try {
    const hasBoth = !!(snap2d && snap3d);
    const has2dOnly = !snap3d && !!snap2d;
    const has3dOnly = !snap2d && !!snap3d;
    const prompt = constructModelPrompt(hasBoth, has2dOnly, has3dOnly);

    const aiResponse = await post('/ai/model-preview', {
      prompt,
      modelPreset: selectedModelPreset.value,
      snap2d,
      snap3d,
    }, {
      timeout: 120000,
    });

    syncPointsBalance(aiResponse.pointsBalance);

    if (aiResponse.result?.imageUrl) {
      generatedModelImage.value = aiResponse.result.imageUrl;
      toast.success(`AI 模特试穿已生成，消耗 ${aiResponse.costPoints} 积分`);
    } else {
      generatedModelImage.value = selectedModelPreset.value.avatar;
      toast.success(`AI 模特试穿已扣除 ${aiResponse.costPoints} 积分，当前使用本地预览图。`);
    }
  } catch (err) {
    console.error('AI Model preview failed:', err);
    handleAIRequestError(err, '积分不足、登录过期或 AI 试穿生成失败，请处理后再试。');
  } finally {
    isGeneratingModelPhoto.value = false;
  }
};





const DEFAULT_TXT_ITEM = {
  text: 'NAME',
  fill: '#ffffff',
  fontSize: 40,
  fontFamily: 'serif',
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

// AI generation is handled by the backend proxy.
const hasApiKey = computed(() => true);

onMounted(async () => {
  if (hasApiKey.value) {
    generateCustomDecal.value = true;
  }
  // Load default premium presets for logo matching gallery on startup
  try {
    const defaultResult = await get('/resources?limit=6&search=star');
    if (defaultResult && defaultResult.items) {
      logoLocalMatches.value = defaultResult.items.map(item => ({
        id: item.id,
        name: item.name,
        svgContent: item.svgContent,
        svgUrl: `${resourceBaseUrl}/resources/${item.relativePath}`
      }));
    }
  } catch (err) {
    console.warn('Could not pre-populate default logo library matches:', err);
  }
});

// Preset recommendations for immediate, delightful experience
const presets = [
  { 
    name: '灰烬与烈焰 ☄️', 
    styleTag: '高能竞技',
    prompt: '橙红与焦炭黑的交错。胸部具有弧拱形的 “PHOENIX” 烈焰文字。主微量采用火焰的抽象徽志，富有狂野的斗志。' 
  },
  { 
    name: '北欧静谧原野 🍃', 
    styleTag: '极简森系',
    prompt: '深邃高耸的松针墨绿。辅以大地灰和卡其白。心口点缀极小体量一行单行字母标，配以精致的月桂树、叶片的简约配图。' 
  },
  { 
    name: '东京极夜虹霓 🌌', 
    styleTag: '赛博霓虹',
    prompt: '幽深沉稳的黑炭灰色做基地。注入炫亮的荧光极光粉与电光蓝线条。胸正中辅以卡通机能漫画徽章，具有潮流冲突张力。' 
  },
  { 
    name: '洛杉矶黄金巨星 🏀', 
    styleTag: '洛城经典',
    prompt: '高饱和的亮色明黄色。辅助紫金衣褶线条和黑色衣领。胸中配备金边 American Captain 厚重立体的 “CHAMPIONS” 斜切印字。' 
  }
];

const applyPreset = (preset) => {
  userPrompt.value = preset.prompt;
};

const showKeyTip = () => {
  toast.info('AI 生成已由后端代理处理，请确认后端 AI 服务已启用。');
};

const handleCustomDecalClick = (e) => {
  if (!hasApiKey.value) {
    e.preventDefault();
    e.stopPropagation();
    showKeyTip();
  }
};

const getPartLabel = (key) => {
  const partsMap = {
    'COLOUR_BASE': '底片色',
    'COLOUR_SECONDARY': '侧袖/衣领',
    'COLOUR_PRIMARY': '辅色线条/装饰',
    'COLOUR_HEM': '下摆/袖口收边'
  };
  if (partsMap[key]) return partsMap[key];
  const regionName = getGarmentRegionName(key);
  return regionName && regionName !== key ? regionName : '局部颜色';
};

const getDecalRoleLabel = (role) => {
  const roleMap = {
    'primary_badge': '核心主题徽志 (Left Chest / Center)',
    'brand_logo': '专业体育品牌标 (Right Chest)',
    'sponsor': '胸前副标志 / 赞助商微章 (Sponsor Banner)'
  };
  return roleMap[role] || role;
};

// Apply a single recommended color of the palette to a specific part
const applySingleColor = (partId, hex) => {
  const editor = props.world.getSvgEditorByType(designTargetType.value);
  if (!editor) {
    toast.error('找不到对应的服装编辑器。');
    return;
  }

  const part = designTargetRenderData.value?.colors?.find(p => p.id === partId);
  if (part) {
    part.color = hex;
    editor.setColor(partId, hex);

    // Sync to pants if checked
    if (syncPantColor.value) syncColorsToPant({ [partId]: hex });

    editor.markTextureNeedsUpdate();
    toast.success(`已应用 ${getPartLabel(partId)} 为: ${hex}`);
  }
};

// Apply entire color recommendation at once
const applyEntirePaletteOnly = () => {
  if (!aiDesignResult.value || !aiDesignResult.value.jerseyColors) {
    toast.warning('暂无可以应用的色彩处方。');
    return;
  }
  const colors = aiDesignResult.value.jerseyColors;
  const editor = props.world.getSvgEditorByType(designTargetType.value);
  if (!editor) return;

  (designTargetRenderData.value?.colors || []).forEach((part) => {
    const aiColor = colors[part.id];
    if (aiColor) {
      part.color = aiColor;
      editor.setColor(part.id, aiColor);
    }
  });

  // Sync back to pants if suit is selected
  if (syncPantColor.value) syncColorsToPant(colors);

  editor.markTextureNeedsUpdate();
  toast.success('🎉 整套色彩提案已全幅投射至服装模型！');
};

/**
 * Manual suit color sync: jersey region colors -> pant regions.
 * New templates map by SuitPantColorLink (FRONT_BODY -> legs, COLLAR -> trim);
 * legacy products keep syncing identical COLOUR_* IDs.
 */
const syncColorsToPant = (jerseyColors) => {
  if (!isSuitProduct.value || !props.renderData || !jerseyColors) return 0;
  const pantData = props.renderData.find(v => v.type === 'pant');
  const pantEditor = props.world?.getSvgEditorByType('pant');
  if (!pantData || !pantEditor) return 0;
  pantData.colors ||= [];

  let applied = 0;
  for (const [jerseyRegionId, color] of Object.entries(jerseyColors)) {
    if (typeof color !== 'string' || !color) continue;
    const targets = SuitPantColorLink[jerseyRegionId] || [jerseyRegionId];
    for (const pantRegionId of targets) {
      const pantPart = pantData.colors.find(p => p.id === pantRegionId);
      if (!pantPart) continue;
      if (pantEditor.setColor(pantRegionId, color)) {
        pantPart.color = color;
        applied += 1;
      }
    }
  }
  if (applied) pantEditor.markTextureNeedsUpdate();
  return applied;
};

/**
 * Render one secondary piece of a product (its V2 document) onto that
 * piece's Fabric canvas: region colors, patterns and V2 overlays. Template
 * trim regions are kept above the overlays (renderHints.keepOnTopRegionIds).
 *
 * options.chat (chat panel edits): texts / logos the customer added by hand
 * are never removed. With options.changes only the AI texts / logos that the
 * edit changed are re-rendered (the rest keep their dragged position, size
 * and rotation); without changes (undo) every AI text / logo is re-rendered.
 */
const applyPieceDocument = async (pieceType, pieceDocument, keepOnTopRegionIds = [], options = {}) => {
  const pantEditor = props.world?.getSvgEditorByType(pieceType);
  const pantData = renderDataOf(pieceType);
  if (!pantEditor?.canvas || !pantData) {
    toast.warning(`找不到${pieceLabel(pieceType)}编辑器，该部件的设计未应用。`);
    return false;
  }
  const regionIds = Object.keys(pieceDocument?.layers?.colorControls || {});
  if (pieceDocument?.schemaVersion !== 2 || (regionIds.length && !regionIds.some((id) => pantEditor.canvas.getObjectById(id)))) {
    toast.warning(`${pieceLabel(pieceType)}设计文档与当前模板不匹配，未应用。`);
    console.warn('[AI Design] Piece document does not match its canvas:', pieceType, pieceDocument?.template);
    return false;
  }
  await pantEditor.loadingPromise;
  pantData.colors ||= [];
  pantData.logos ||= [];
  pantData.patterns ||= [];

  // 1. Region colors (legs + trim).
  for (const [regionId, color] of Object.entries(pieceDocument.layers.colorControls || {})) {
    if (typeof color !== 'string' || !pantEditor.canvas.getObjectById(regionId)) {
      console.warn('[AI Suit] Pant color target does not exist on Fabric canvas:', regionId);
      continue;
    }
    if (!pantEditor.setColor(regionId, color)) continue;
    const existingPart = pantData.colors.find((part) => part.id === regionId);
    if (existingPart) existingPart.color = color;
    else pantData.colors.push({ id: regionId, name: getGarmentRegionName(regionId), color });
  }

  // 2. Replace previous pant patterns.
  pantData.patterns.forEach((pattern) => {
    const targetIds = pattern.targetMode === 'parts' && pattern.targetPartIds?.length ? pattern.targetPartIds : ['ALL'];
    targetIds.forEach((targetId) => pantEditor.removePattern(targetId));
  });
  pantData.patterns = [];
  for (const pattern of pieceDocument.layers.patterns || []) {
    const patternUrl = resolvePatternUrl(pattern);
    if (!patternUrl) continue;
    const targetIds = pattern.targetMode === 'parts' && pattern.targetPartIds?.length ? pattern.targetPartIds : ['ALL'];
    for (const targetId of targetIds) {
      await pantEditor.setPattern(targetId, {
        url: patternUrl,
        scale: pattern.scale,
        angle: pattern.angle,
        opacity: pattern.opacity,
        offsetX: pattern.offsetX ?? 0,
        offsetY: pattern.offsetY ?? 0,
        patternColor: pattern.patternColor,
        bgColor: null,
      });
    }
    pantData.patterns.unshift({
      ...pattern,
      url: patternUrl,
      targetPartIds: targetIds[0] === 'ALL' ? [] : [...targetIds],
      targetMode: targetIds[0] === 'ALL' ? 'all' : 'parts',
    });
  }

  pantData.texts ||= [];
  const registry = registryOf(pieceType);
  let textsToRender = pieceDocument.layers.texts || [];
  let decalsToRender = pieceDocument.layers.decals || [];
  if (options.chat) {
    // Remove only AI objects: all of them (undo) or just the changed ones.
    const touched = options.changes
      ? new Set(options.changes.filter((c) => c.kind === 'text' || c.kind === 'decal').map((c) => `${c.kind}:${c.id}`))
      : null;
    for (const kind of ['text', 'decal']) {
      const entries = registry[`${kind}s`];
      for (const [key, entry] of Object.entries(entries)) {
        if (touched && !touched.has(`${kind}:${key}`)) continue;
        pantEditor.removeObjectById(entry.fabricId);
        pantData.texts = pantData.texts.filter((item) => item.id !== entry.fabricId);
        pantData.logos = pantData.logos.filter((item) => item.id !== entry.fabricId);
        delete entries[key];
      }
    }
    if (touched) {
      textsToRender = textsToRender.filter((txt, i) => touched.has(`text:${layerKeyOf('text', txt, i)}`));
      decalsToRender = decalsToRender.filter((decal, i) => touched.has(`decal:${layerKeyOf('decal', decal, i)}`));
    }
  } else {
    // Replace this piece's previous texts and decals, like the primary piece.
    pantData.texts.forEach((txt) => pantEditor.removeObjectById(txt.id));
    pantData.texts = [];
    (pantData.logos || []).filter((logo) => logo.type !== 'panel-image').forEach((logo) => pantEditor.removeObjectById(logo.id));
    pantData.logos = (pantData.logos || []).filter((logo) => logo.type !== 'panel-image');
    aiLayerRegistry[pieceType] = { texts: {}, decals: {} };
  }

  // 3. V2 overlays (the renderer removes the previous AI overlays itself).
  pantData.logos = (pantData.logos || []).filter((logo) => logo.type !== 'panel-image');
  await applyDesignDocumentOverlays(pieceDocument, pantEditor, { keepOnTopRegionIds });
  pantData.panelOverlays = (pieceDocument.layers.overlays || []).filter((overlay) => overlay.type === 'shape');

  if (options.chat) {
    // Overlays were just raised to the top: lift the kept texts / logos above them again.
    const keepAbove = new Set([
      ...pantData.texts.map((item) => item.id),
      ...pantData.logos.filter((logo) => logo.type !== 'panel-image').map((logo) => logo.id),
    ]);
    pantEditor.canvas.getObjects()
      .filter((object) => keepAbove.has(object.id))
      .forEach((object) => pantEditor.canvas.bringObjectToFront?.(object));
  }
  await applyDecalsAndTexts(pantEditor, pantData, decalsToRender, textsToRender, pieceType);

  pantEditor.canvas.discardActiveObject?.();
  pantEditor.canvas.renderAll();
  pantEditor.markTextureNeedsUpdate();
  return true;
};

/**
 * Chat panel edits: render the returned V2 document of exactly one piece and
 * make it the new baseline of that piece. No pant color sync: an edit only
 * touches what the customer asked for.
 */
const applyChatDocument = async (pieceId, document, keepOnTopRegionIds = [], changes = null, mode = 'chat') => {
  try {
    // replace = a new design: every text / logo of the piece is replaced, like the design tab.
    const applied = await applyPieceDocument(pieceId, document, keepOnTopRegionIds, mode === 'replace' ? {} : { chat: true, changes });
    if (!applied) return false;
    pieceDocuments.value = { ...pieceDocuments.value, [pieceId]: document };
    emit('save-history', `AI 对话修改${pieceLabel(pieceId)}`);
    // AI 对话里的修改也真正落到了球衣上：播放"应用完成"特效
    props.world?.triggerGarmentCompleteEffect?.();
    return true;
  } catch (error) {
    console.error('[AI Chat] Failed to apply edited document:', pieceId, error);
    toast.error(`${pieceLabel(pieceId)}修改结果渲染失败：` + (error?.message || '未知错误'));
    return false;
  }
};

/**
 * Resolve once a piece can be rendered: its editor, canvas and render data
 * exist and its SVG template finished loading. false after timeoutMs.
 */
const waitForPiece = async (pieceId, timeoutMs = 15000) => {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const editor = props.world?.getSvgEditorByType(pieceId);
    if (editor?.canvas && renderDataOf(pieceId)) {
      // loadingPromise can stall (e.g. in a background tab): never wait past the deadline.
      const left = Math.max(0, timeoutMs - (Date.now() - started));
      return Promise.race([
        Promise.resolve(editor.loadingPromise).then(() => true, () => false),
        new Promise((resolve) => setTimeout(() => resolve(false), left)),
      ]);
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
};
/** Editor context the chat sends with every message (used when it starts a new design). */
const chatDesignContext = () => {
  const existingTexts = (designTargetRenderData.value?.texts || [])
    .map((item) => item?.text)
    .filter((value) => typeof value === 'string' && value.trim());
  return {
    pieceInputs: Object.fromEntries(productPieceTypes.value.map((type) => [type, colorInputsOf(type)])),
    availableColorParts: availableColorParts.value,
    currentColors: currentColors.value,
    availablePatterns: availablePatterns.value,
    primaryText: activeTeamName.value || existingTexts[0] || undefined,
    // Logos the customer asks for in a chat design are generated right away.
    generateCustomDecal: true,
  };
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isHexColor = (value) => typeof value === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value);

const overlayCanvasId = (overlay) => {
  if (overlay?.type === 'shape') {
    return `ai-panel-${String(overlay.regionId || '').toLowerCase()}-${overlay.id}`;
  }
  if (overlay?.type === 'template-shape') {
    const regionId = String(overlay.sourceRegionId || overlay.regionId || '').toLowerCase();
    return `ai-region-${regionId}-${overlay.id}`;
  }
  return overlay?.id;
};

/**
 * Before a chat edit: fold what the customer did on the canvas into the AI
 * document (dragged / resized / retyped / deleted AI texts and logos), give
 * every text / logo a stable id, and list the hand-made layers as read-only
 * context. Returns { document, manualLayers }; never mutates the input.
 */
const prepareChatDocument = (pieceId, document) => {
  const doc = JSON.parse(JSON.stringify(document));
  const editor = props.world?.getSvgEditorByType(pieceId);
  const data = renderDataOf(pieceId);
  doc.layers.texts = (doc.layers.texts || []).map((txt, i) => ({ ...txt, id: layerKeyOf('text', txt, i) }));
  doc.layers.decals = (doc.layers.decals || []).map((decal, i) => ({ ...decal, id: layerKeyOf('decal', decal, i) }));
  if (!editor?.canvas) return { document, manualLayers: [], dirty: false };

  const registry = registryOf(pieceId);
  const objects = editor.canvas.getObjects();
  const objectOf = (fabricId) => objects.find((object) => object.id === fabricId);
  const W = editor.canvas.getWidth() || 720;
  const H = editor.canvas.getHeight() || 720;

  // Only what the customer really changed counts: an untouched canvas must not
  // turn into a "client" version on the server (it would break undo).
  let dirty = false;
  doc.layers.texts = doc.layers.texts.flatMap((txt) => {
    const entry = registry.texts[txt.id];
    if (!entry) return [txt]; // never rendered (e.g. font failed): keep as is
    const object = objectOf(entry.fabricId);
    const content = String(object?.text ?? '').trim();
    if (!object || !content) { dirty = true; return []; } // deleted (or emptied) on the canvas
    const moved = entry.left !== undefined && (Math.abs(object.left - entry.left) > 1 || Math.abs(object.top - entry.top) > 1);
    const size = (object.fontSize || 0) * (object.scaleY || 1);
    const resized = entry.renderedSize > 0 && size > 0 && Math.abs(size / entry.renderedSize - 1) > 0.03;
    const retyped = entry.text !== undefined && content !== String(entry.text).trim();
    const recolored = entry.fill !== undefined && isHexColor(object.fill) && object.fill !== entry.fill;
    if (!moved && !resized && !retyped && !recolored) return [txt];
    dirty = true;
    const next = { ...txt };
    if (retyped) next.text = content.slice(0, 40);
    if (recolored) next.fill = object.fill;
    const rect = editor.findPanelById?.(entry.region)?.getBoundingRect?.();
    if (moved && rect?.width && rect?.height) {
      next.x = clamp((object.left - rect.left) / rect.width, 0, 1);
      next.y = clamp((object.top - rect.top) / rect.height, 0, 1);
    }
    if (resized) {
      next.fontSize = clamp(Math.round(txt.fontSize * (size / entry.renderedSize)), 1, 500);
    }
    return [next];
  });

  // AI-generated graphics/overlays (side panels, halftones, reference
  // artwork images...) carry their own id as the fabric object id directly
  // (no registry indirection needed, unlike texts/decals). If the customer
  // deleted one on the canvas (e.g. via the new Delete-key shortcut), drop it
  // here too so the next chat turn does not silently recreate it.
  doc.layers.overlays = (doc.layers.overlays || []).flatMap((overlay) => {
    // Shape / template-shape overlays are rendered under prefixed canvas ids
    // (see FabricEditor.addPanelOverlays / addRegionLayers), not overlay.id.
    const object = objectOf(overlayCanvasId(overlay));
    if (object) return [overlay];
    dirty = true;
    return [];
  });

  doc.layers.decals = doc.layers.decals.flatMap((decal) => {
    const entry = registry.decals[decal.id];
    if (!entry) return [decal];
    const object = objectOf(entry.fabricId);
    if (!object) { dirty = true; return []; }
    const next = { ...decal };
    if (Math.abs(object.left - entry.left) > 1 || Math.abs(object.top - entry.top) > 1) {
      dirty = true;
      next.leftRatio = clamp(object.left / W, 0, 1);
      next.topRatio = clamp(object.top / H, 0, 1);
    }
    if (entry.scaleX > 0 && Math.abs(object.scaleX / entry.scaleX - 1) > 0.03) {
      dirty = true;
      next.scale = clamp(Number(decal.scale) * (object.scaleX / entry.scaleX), 0.05, 1);
    }
    return [next];
  });

  // Hand-made layers: on the canvas, in the render data, not created by the AI.
  const aiFabricIds = new Set([...Object.values(registry.texts), ...Object.values(registry.decals)].map((entry) => entry.fabricId));
  const regionIds = Object.keys(doc.layers.colorControls || {});
  const regionOf = (object) => {
    const center = object.getCenterPoint?.();
    if (!center) return null;
    return regionIds.find((id) => {
      const rect = editor.findPanelById?.(id)?.getBoundingRect?.();
      return rect && center.x >= rect.left && center.x <= rect.left + rect.width && center.y >= rect.top && center.y <= rect.top + rect.height;
    }) || null;
  };
  const manualLayers = [];
  for (const item of data?.texts || []) {
    const object = !aiFabricIds.has(item.id) && objectOf(item.id);
    if (object) manualLayers.push({ kind: 'text', text: String(object.text ?? item.text ?? '').slice(0, 80), regionId: regionOf(object) });
  }
  for (const item of (data?.logos || []).filter((logo) => logo.type !== 'panel-image')) {
    const object = !aiFabricIds.has(item.id) && objectOf(item.id);
    if (object) manualLayers.push({ kind: 'logo', name: String(item.name || item.logoName || '').slice(0, 80) || undefined, regionId: regionOf(object) });
  }
  // Unchanged canvas: send the stored document as is (dirty = false).
  return { document: dirty ? doc : document, manualLayers: manualLayers.slice(0, 40), dirty };
};

// Apply a single recommended text element
const applySingleText = (txt) => {
  const editor = props.world.getSvgEditorByType(props.modelType);
  if (!editor) {
    toast.error('服装编辑器不可用。');
    return;
  }

  const targetRegion = txt.targetRegion || (
    ['PLAYER_NAME', 'NUMBER_BACK'].includes(txt.targetPathId) ? 'BACK_BODY' : 'FRONT_BODY'
  );
  const bodyPanel = editor.findPanelById?.(targetRegion);
  if (!bodyPanel) {
    toast.error(`找不到文字目标板片：${targetRegion}`);
    return;
  }

  const bodyRect = bodyPanel.getBoundingRect();
  const x = Number.isFinite(txt.x) ? txt.x : 0.5;
  const y = Number.isFinite(txt.y)
    ? txt.y
    : (txt.targetPathId === 'TEAM_NAME' || txt.targetPathId === 'PLAYER_NAME' ? 0.34 : 0.62);
  const textOptions = {
    ...DEFAULT_TXT_ITEM,
    text: txt.text,
    fill: txt.fill,
    fontFamily: txt.fontFamily || 'Komikazoom',
    fontSize: txt.fontSize || 42,
    isCurved: txt.isCurved || false,
    curveValue: txt.curveValue || 45,
    left: bodyRect.left + bodyRect.width * x,
    top: bodyRect.top + bodyRect.height * y,
  };

  const newText = editor._addText(textOptions);
  if (newText) {
    textOptions.id = newText.id;
    props.currentRenderData.texts = props.currentRenderData.texts.filter(t => t.text !== txt.text);
    props.currentRenderData.texts.unshift(textOptions);
    editor.markTextureNeedsUpdate();
    toast.success(`已根据 ${targetRegion} 板片位置放置文字 "${txt.text}"`);
  }
};

// Select a local matching SVG and upload into canvas
const selectLocalLibraryItem = (item) => {
  if (!item || !item.svgUrl) return;
  emit('uploadLogo', item.svgUrl);
  toast.success(`已成功添加 [${item.name}] 推荐素材到画布中，您可以随意拖拽旋转。`);
};

const triggerAgentPanelDesign = async () => {
  const prompt = userPrompt.value.trim();
  if (!prompt) {
    toast.warning('请先输入整件球衣的设计描述。');
    return;
  }
  if (!requireLoginForAI()) return;

  const editor = props.world?.getSvgEditorByType(props.modelType);
  if (!editor || typeof editor.addPanelImage !== 'function') {
    toast.error('当前编辑器尚未提供板片图片裁剪能力。');
    return;
  }

  isGeneratingAgentPanelDesign.value = true;
  try {
    currentLoadingStep.value = 'Agent 正在读取球衣模板并判断需要设计的区域...';
    const response = await post('/ai/panel-design', { prompt }, { timeout: 600000 });
    syncPointsBalance(response.pointsBalance);

    const result = response.result || {};
    const images = Array.isArray(result.images) ? result.images : [];
    if (!images.length) {
      if (result.status === 'no_panel_artwork_needed') {
        toast.warning(result.message || 'Agent 判断本次需求不需要生成板片图案。');
      } else {
        toast.error('Agent 没有成功生成任何区域图案，请检查后端日志。');
      }
      return;
    }

    let appliedCount = 0;
    for (const item of images) {
      if (!item?.assetUrl || !item?.targetRegion) continue;
      try {
        currentLoadingStep.value = `正在应用 ${item.targetRegion} 图案...`;
        await editor.addPanelImage(item.assetUrl, item.targetRegion);
        appliedCount += 1;
      } catch (error) {
        console.error('[AI Panel Design] failed to apply generated image:', item.targetRegion, error);
      }
    }

    editor.canvas.requestRenderAll();
    editor.markTextureNeedsUpdate();
    if (appliedCount > 0) {
      emit('save-history', '应用 Agent 自动设计的板片图案');
    }

    const failedCount = Array.isArray(result.failedRegions) ? result.failedRegions.length : 0;
    if (appliedCount > 0) {
      toast.success(`Agent 已应用 ${appliedCount} 个区域图案，消耗 ${response.costPoints || 0} 积分${failedCount ? `，另有 ${failedCount} 个区域生成失败` : ''}`);
    } else {
      toast.error('图案已生成，但没有成功应用到编辑器，请检查板片 ID 和 ClipPath。');
    }
  } catch (error) {
    console.error('[AI Panel Design] request failed:', error);
    handleAIRequestError(error, 'Agent 自动区域设计失败，请检查后端日志。');
  } finally {
    isGeneratingAgentPanelDesign.value = false;
    currentLoadingStep.value = '';
  }
};

const triggerPanelImageGeneration = async () => {
  const prompt = userPrompt.value.trim();
  if (!prompt) {
    toast.warning('请先输入图案设计描述。');
    return;
  }
  if (!requireLoginForAI()) return;

  const editor = props.world?.getSvgEditorByType(props.modelType);
  if (!editor || typeof editor.addPanelImage !== 'function') {
    toast.error('当前编辑器尚未提供板片图片裁剪能力。');
    return;
  }

  const targetRegion = panelImageTargetRegion.value;

  isGeneratingPanelImage.value = true;
  try {
    currentLoadingStep.value = '后端正在读取原始 SVG 板片边界并计算生成比例...';
    const response = await post('/ai/panel-image', {
      prompt,
      targetRegion,
    }, { timeout: 300000 });

    syncPointsBalance(response.pointsBalance);
    const assetUrl = response.result?.assetUrl;
    const resolvedTargetRegion = response.result?.targetRegion || targetRegion;
    if (!assetUrl) {
      throw new Error('后端没有返回生成素材地址。');
    }

    currentLoadingStep.value = '正在将图案裁剪到原始球衣板片...';
    await editor.addPanelImage(assetUrl, resolvedTargetRegion);
    editor.canvas.requestRenderAll();
    editor.markTextureNeedsUpdate();
    emit('save-history', '应用 AI 板片图案');
    toast.success(`AI 图案已生成并裁剪到 ${resolvedTargetRegion}，消耗 ${response.costPoints} 积分`);
  } catch (error) {
    console.error('[AI Panel Image] generation/application failed:', error);
    handleAIRequestError(error, 'AI 板片图案生成或裁剪失败，请检查后端日志。');
  } finally {
    isGeneratingPanelImage.value = false;
    currentLoadingStep.value = '';
  }
};

// Trigger AI Generation Orchestration
const triggerAIGeneration = async () => {
  if (!userPrompt.value.trim()) return;
  if (!requireLoginForAI()) return;

  isGenerating.value = true;
  // AI 正在设计这件球衣：开启"进行中"三维扫描特效
  props.world?.setGarmentEffectMode?.('editing');
  aiDesignResult.value = null;
  aiDesignDocument.value = null;
  conceptResult.value = null;
  selectedConcept.value = null;
  localLibraryMatches.value = [];

  try {
    const targets = requestPieces.value || productPieceTypes.value;
    currentLoadingStep.value = targets.length > 1
      ? `AI 正在依次设计${targets.map(pieceLabel).join('和')}，完成后应用到整套...`
      : `AI 正在设计${pieceLabel(targets[0])}，并自主完成设计与素材生成...`;
    const existingTexts = (designTargetRenderData.value?.texts || [])
      .map((item) => item?.text)
      .filter((value) => typeof value === 'string' && value.trim());
    const primaryText = activeTeamName.value || existingTexts[0] || undefined;
    // Pieces not designed in this request keep their last AI document and serve as reference.
    const currentDocuments = Object.fromEntries(
      Object.entries(pieceDocuments.value).filter(([pieceId]) => !targets.includes(pieceId)),
    );
    const pieceInputs = Object.fromEntries(productPieceTypes.value.map((type) => [type, colorInputsOf(type)]));

    const aiResponse = await post('/ai/design', {
      prompt: userPrompt.value.trim(),
      productType: requestProductType.value,
      pieces: requestPieces.value,
      currentDocuments,
      pieceInputs,
      primaryText,
      availableColorParts: availableColorParts.value,
      currentColors: currentColors.value,
      availablePatterns: availablePatterns.value,
      generateCustomDecal: generateCustomDecal.value,
    }, {
      timeout: 600000,
    });

    syncPointsBalance(aiResponse.pointsBalance);
    const result = aiResponse?.result;
    if (!result?.designDocument && !result?.designDocumentV2) {
      throw new Error('后端未返回可应用的 designDocument，请检查 Agent 执行日志。');
    }

    if (result.designDocument) {
      const designDocument = normalizeJerseyDesignDocument(result.designDocument, result);
      aiDesignDocument.value = designDocument;
      aiDesignResult.value = {
        ...result,
        ...designDocument.layers,
        jerseyColors: designDocument.layers.colorControls,
      };
    } else {
      // A piece shipped from link rules only has the V2 document.
      aiDesignDocument.value = null;
      aiDesignResult.value = { ...result, jerseyColors: result.designDocumentV2.layers.colorControls };
    }
    localLibraryMatches.value = result.decals
      ?.flatMap((decal) => decal.localMatches || []) || [];

    // The normal workflow is prompt -> Agent tools -> generated assets -> 3D.
    // Keep the manual apply action available for later re-application, but apply
    // the first completed design immediately.
    await applyDesignToJersey();
  } catch (error) {
    console.error('[AI Design] direct agent generation failed:', error);
    handleAIRequestError(error, 'AI 球衣设计失败，请检查后端日志。');
    // 失败时关闭扫描特效（成功会在 applyDesignToJersey 里切到"应用完成"特效）
    props.world?.setGarmentEffectMode?.('idle');
  } finally {
    isGenerating.value = false;
    currentLoadingStep.value = '';
  }
};

const selectDesignConcept = async (concept) => {
  if (!concept?.id || !conceptResult.value?.conversationId || isSelectingConcept.value) return;
  if (!requireLoginForAI()) return;

  isSelectingConcept.value = true;
  selectingConceptId.value = concept.id;
  selectedConcept.value = concept;
  aiDesignResult.value = null;
  aiDesignDocument.value = null;
  currentLoadingStep.value = '正在根据所选概念生成最终可编辑设计数据...';

  try {
    const aiResponse = await post('/ai/design', {
      workflow: 'concept',
      prompt: userPrompt.value.trim(),
      productType: 'jersey',
      primaryText: activeTeamName.value || undefined,
      conversationId: conceptResult.value.conversationId,
      selectedConceptId: concept.id,
      availableColorParts: availableColorParts.value,
      currentColors: currentColors.value,
      availablePatterns: availablePatterns.value,
      generateCustomDecal: generateCustomDecal.value,
    }, {
      // Selected concept conversion can generate several independent decal images.
      timeout: 600000,
    });

    syncPointsBalance(aiResponse.pointsBalance);
    if (
      aiResponse.result?.status !== 'design_ready' ||
      aiResponse.result?.selectedConceptId !== concept.id ||
      !aiResponse.result?.designDocument
    ) {
      throw new Error('后端未返回标准设计文档 designDocument，请检查接口响应。');
    }

    const designDocument = normalizeJerseyDesignDocument(
      aiResponse.result.designDocument,
      aiResponse.result.design,
    );

    selectedConcept.value = concept;
    aiDesignDocument.value = designDocument;
    // Keep the legacy result temporarily for non-layer metadata such as generated assets.
    aiDesignResult.value = {
      ...aiResponse.result.design,
      ...designDocument.layers,
      jerseyColors: designDocument.layers.colorControls,
    };
    localLibraryMatches.value = aiResponse.result.design.decals
      ?.flatMap((decal) => decal.localMatches || []) || [];
    conceptResult.value = {
      ...conceptResult.value,
      selectedConceptId: concept.id,
      message: aiResponse.result.message || '已将所选概念转换为可编辑设计。',
    };
    toast.success('已生成最终可编辑设计数据，可以预览并应用到球衣');
  } catch (error) {
    console.error('AI concept-to-design generation failed:', error);
    handleAIRequestError(error, '将概念转换为可编辑设计失败，请重试。');
  } finally {
    isSelectingConcept.value = false;
    selectingConceptId.value = null;
    currentLoadingStep.value = '';
  }
};

const REFERENCE_MAX_SIDE = 1600;

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error || new Error('读取图片失败'));
  reader.readAsDataURL(file);
});

// Large photos only slow down the vision model; scale them down before upload.
const downscaleDataUrl = (dataUrl, mimeType) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (longest <= REFERENCE_MAX_SIDE) {
      resolve(dataUrl);
      return;
    }
    const scale = REFERENCE_MAX_SIDE / longest;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    resolve(mimeType === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92));
  };
  img.onerror = () => resolve(dataUrl);
  img.src = dataUrl;
});

const onReferenceFileChange = async (event) => {
  const file = event.target?.files?.[0];
  referenceResult.value = null;
  if (!file) {
    referenceImageDataUrl.value = '';
    return;
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    toast.error('只支持 PNG / JPG / WEBP 图片');
    event.target.value = '';
    return;
  }
  try {
    const dataUrl = await readFileAsDataUrl(file);
    referenceImageDataUrl.value = await downscaleDataUrl(dataUrl, file.type);
  } catch (error) {
    console.error('[AI Reference] read image failed:', error);
    toast.error('读取图片失败，请换一张试试');
  }
};

const realizeReferenceImage = async () => {
  if (!referenceImageDataUrl.value || isRealizingReference.value) return;
  if (!requireLoginForAI()) return;

  isRealizingReference.value = true;
  // 同样属于"AI 设计进行中"：仅在真正要把结果应用到球衣的实现模式下开启扫描特效
  if (!referenceAnalysisOnly.value) props.world?.setGarmentEffectMode?.('editing');
  referenceResult.value = null;
  // Same piece scope as the direct AI design: whole product, or only one piece of a suit.
  const targets = requestPieces.value || productPieceTypes.value;
  currentLoadingStep.value = referenceAnalysisOnly.value
    ? '正在用视觉模型解析参考图...'
    : `正在解析参考图并还原${targets.map(pieceLabel).join('和')}（复杂图案会额外调用图片生成）...`;

  try {
    const aiResponse = await post('/ai/realize-image', {
      imageDataUrl: referenceImageDataUrl.value,
      prompt: referencePrompt.value.trim() || undefined,
      productType: requestProductType.value,
      pieces: requestPieces.value,
      // Pieces not rebuilt in this request keep their last AI document and serve as reference.
      currentDocuments: Object.fromEntries(
        Object.entries(pieceDocuments.value).filter(([pieceId]) => !targets.includes(pieceId)),
      ),
      pieceInputs: Object.fromEntries(productPieceTypes.value.map((type) => [type, colorInputsOf(type)])),
      primaryText: activeTeamName.value || undefined,
      analysisOnly: referenceAnalysisOnly.value,
      skipArtwork: referenceSkipArtwork.value,
      availableColorParts: availableColorParts.value,
      currentColors: currentColors.value,
    }, {
      timeout: 600000,
    });

    syncPointsBalance(aiResponse.pointsBalance);
    const result = aiResponse?.result;
    referenceResult.value = result || null;
    console.log('[AI Reference] result:', result);

    if (result?.status === 'analysis_ready') {
      toast.success('视觉解析完成，可展开查看解析和编译结果');
      // 这种模式不会应用到球衣，关掉可能已开启的扫描特效
      props.world?.setGarmentEffectMode?.('idle');
      return;
    }
    if (result?.status !== 'design_ready' || (!result?.designDocument && !result?.design?.designDocumentV2)) {
      throw new Error('后端未返回标准设计文档 designDocument，请检查接口响应。');
    }

    selectedConcept.value = null;
    if (result.designDocument) {
      const designDocument = normalizeJerseyDesignDocument(result.designDocument, result.design);
      aiDesignDocument.value = designDocument;
      aiDesignResult.value = {
        ...result.design,
        ...designDocument.layers,
        jerseyColors: designDocument.layers.colorControls,
      };
    } else {
      // Shorts-first results only carry the V2 document.
      aiDesignDocument.value = null;
      aiDesignResult.value = { ...result.design, jerseyColors: result.design.designDocumentV2.layers.colorControls };
    }
    localLibraryMatches.value = result.design?.decals
      ?.flatMap((decal) => decal.localMatches || []) || [];
    await applyDesignToJersey();
    toast.success(`已按参考图还原并应用到${(result.design?.designedPieces || targets).map(pieceLabel).join('和')}`);
  } catch (error) {
    console.error('[AI Reference] realization failed:', error);
    handleAIRequestError(error, '按参考图还原失败，请检查后端日志。');
    // 失败时关闭扫描特效（成功会在 applyDesignToJersey 里切到"应用完成"特效）
    props.world?.setGarmentEffectMode?.('idle');
  } finally {
    isRealizingReference.value = false;
    currentLoadingStep.value = '';
  }
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Place AI decals (positioned by leftRatio / topRatio of the canvas) and
 * editable texts (targetRegion + normalized x/y) on one piece canvas.
 * Shared by the primary piece and every further piece of a product.
 */
/**
 * The garment panel a logo sits on: its target region, else the body panel
 * whose bounding box contains the logo centre (logo slots carry no region).
 */
const DECAL_PANEL_IDS = ['FRONT_BODY', 'BACK_BODY', 'LEFT_PANT', 'RIGHT_PANT', 'LEFT_SLEEVE', 'RIGHT_SLEEVE'];
const decalPanelRect = (editor, decal, x, y) => {
  const rectOf = (id) => editor.findPanelById?.(id)?.getBoundingRect?.();
  if (decal.targetRegion) {
    const rect = rectOf(decal.targetRegion);
    if (rect?.width) return rect;
  }
  for (const id of DECAL_PANEL_IDS) {
    const rect = rectOf(id);
    if (rect?.width && x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height) return rect;
  }
  return null;
};

const applyDecalsAndTexts = async (editor, targetData, decals, texts, pieceId = null) => {
  const W = editor.canvas.getWidth() || 720;
  const H = editor.canvas.getHeight() || 720;
  const registry = pieceId ? registryOf(pieceId) : null;
  // 7. Decals Placement
  console.info('[AI Design] Applying generated decal assets:', {
    count: decals?.length || 0,
    ready: (decals || []).filter((decal) => decal.status === 'completed' && decal.assetUrl).length,
  });
  if (Array.isArray(decals) && decals.length) {
    for (const [index, decal] of decals.entries()) {
      const leftRatio = decal.leftRatio !== undefined ? decal.leftRatio : 0.5;
      const topRatio = decal.topRatio !== undefined ? decal.topRatio : 0.5;
      const requestedScale = Number.isFinite(Number(decal.scale)) ? Number(decal.scale) : 0.6;
      const decalScale = Math.min(1, Math.max(0.1, requestedScale));
      const src = decal.assetUrl || null;
      if (!src || decal.status === 'failed' || decal.status === 'not_requested') {
        console.warn('[AI Design] Skipped decal without a generated asset:', {
          role: decal.role,
          targetSlotId: decal.targetSlotId,
          status: decal.status || 'missing_asset',
          decal,
        });
        if (decal.status === 'failed') {
          toast.warning(decal.generationError || '队徽图片生成失败，其余设计已应用。');
        }
        continue;
      }

      try {
        // The AI decides per decal whether its plain background should be removed.
        let decalImageSrc = src;
        if (decal.removeBackground === true) {
          try {
            decalImageSrc = await makeWhiteBackgroundTransparent(src);
          } catch (removeBackgroundError) {
            console.warn('[AI Design] Decal background removal failed; using original image:', removeBackgroundError);
          }
        }

        const imgObj = await editor.addLogo(decalImageSrc, {
          left: W * leftRatio,
          top: H * topRatio,
        });
        if (!imgObj) {
          console.warn('[AI Design] addLogo returned no object for decal:', {
            role: decal.role,
            targetSlotId: decal.targetSlotId,
            sourceType: 'decal.assetUrl',
          });
          continue;
        }

        // Size by the garment panel the logo sits on, not by the canvas size:
        // the longer side of the (trimmed) logo = panel width x scale x 0.5,
        // so scale 0.2-0.5 gives a 10%-25% wide crest on any canvas resolution.
        const panelRect = decalPanelRect(editor, decal, W * leftRatio, H * topRatio);
        const targetSize = panelRect ? panelRect.width * decalScale * 0.5 : W * decalScale * 0.25;
        const longest = Math.max(imgObj.width || 1, imgObj.height || 1);
        const fitted = targetSize / longest;
        imgObj.set({ scaleX: fitted, scaleY: fitted });
        imgObj.setCoords?.();
        // Keep semantic decals above panel artwork, overlays, and trim layers.
        editor.canvas.bringObjectToFront?.(imgObj);
        targetData.logos.unshift({ id: imgObj.id, url: decalImageSrc, originalUrl: src });
        if (registry) {
          registry.decals[layerKeyOf('decal', decal, index)] = {
            fabricId: imgObj.id, left: imgObj.left, top: imgObj.top, scaleX: imgObj.scaleX,
          };
        }
        console.info('[AI Design] Decal applied:', {
          role: decal.role,
          targetSlotId: decal.targetSlotId,
          sourceType: 'decal.assetUrl',
          objectId: imgObj.id,
        });
      } catch (err) {
        console.warn('[AI Design] Failed to place decal:', {
          role: decal.role,
          targetSlotId: decal.targetSlotId,
          sourceType: 'decal.assetUrl',
          error: err,
        });
      }
    }
  }

  // 8. Texts are independent of decals: a missing logo must never prevent text placement.
  console.info('[AI Design] Applying text elements:', {
    count: texts?.length || 0,
    items: (texts || []).map(({ id, text, targetPathId, targetRegion }) => ({
      id,
      text,
      targetPathId,
      targetRegion,
    })),
  });
  if (Array.isArray(texts) && texts.length) {
    for (const [index, txt] of texts.entries()) {
      const targetRegion = txt.targetRegion || (
        ['PLAYER_NAME', 'NUMBER_BACK'].includes(txt.targetPathId) ? 'BACK_BODY' : 'FRONT_BODY'
      );
      const bodyPanel = editor.findPanelById?.(targetRegion);
      if (!bodyPanel) {
        console.warn('[AI Design] Skipped text: body panel not found.', {
          targetRegion,
          targetPathId: txt.targetPathId,
          text: txt.text,
        });
        continue;
      }

      const bodyRect = bodyPanel.getBoundingRect();
      const x = Number.isFinite(txt.x) ? txt.x : 0.5;
      const y = Number.isFinite(txt.y)
        ? txt.y
        : (txt.targetPathId === 'TEAM_NAME' || txt.targetPathId === 'PLAYER_NAME' ? 0.34 : 0.62);
      const slotId = txt.targetPathId || '';
      const sizeRatio = ['NUMBER_FRONT', 'NUMBER_BACK'].includes(slotId)
        ? 0.18
        : slotId === 'TEAM_NAME'
          ? 0.065
          : slotId === 'PLAYER_NAME'
            ? 0.055
            : 0.06;
      const designFontSize = bodyRect.width * sizeRatio;
      const requestedFontSize = Number(txt.fontSize);
      const scaledRequestedFontSize = Number.isFinite(requestedFontSize) && requestedFontSize > 0
        ? requestedFontSize * (bodyRect.width / 720)
        : designFontSize;
      const resolvedFontSize = Math.max(
        24,
        Math.min(bodyRect.width * 0.24, Math.max(designFontSize, scaledRequestedFontSize)),
      );
      const textOptions = {
        ...DEFAULT_TXT_ITEM,
        text: txt.text,
        fill: txt.fill,
        fontFamily: txt.fontFamily || 'Komikazoom',
        fontSize: resolvedFontSize,
        isCurved: txt.isCurved || false,
        curveValue: txt.curveValue || 50,
        left: bodyRect.left + bodyRect.width * x,
        top: bodyRect.top + bodyRect.height * y,
      };

      // Font files must be loaded before FabricText measures and renders glyphs.
      // Otherwise Fabric keeps fallback-font metrics even when fontFamily is set.
      try {
        await editor.ensureFontLoaded(textOptions.fontFamily);
      } catch (fontError) {
        console.error('[AI Design] Failed to load requested text font:', {
          fontFamily: textOptions.fontFamily,
          text: txt.text,
          error: fontError,
        });
        continue;
      }

      const newText = editor._addText(textOptions);
      if (newText) {
        // Text is always the top-most semantic layer and must remain readable.
        const maxTextWidth = bodyRect.width * (['NUMBER_FRONT', 'NUMBER_BACK'].includes(slotId) ? 0.72 : 0.82);
        if (newText.width > maxTextWidth && newText.width > 0) {
          const fitScale = maxTextWidth / newText.width;
          textOptions.scaleX = (newText.scaleX || 1) * fitScale;
          newText.set({ scaleX: textOptions.scaleX });
        }
        editor.canvas.bringObjectToFront?.(newText);
        textOptions.id = newText.id;
        targetData.texts.unshift(textOptions);
        if (registry) {
          registry.texts[layerKeyOf('text', txt, index)] = {
            fabricId: newText.id,
            region: targetRegion,
            renderedSize: (newText.fontSize || 0) * (newText.scaleY || 1),
            left: newText.left,
            top: newText.top,
            text: newText.text,
            fill: newText.fill,
          };
        }
        console.info('[AI Design] Text applied:', {
          text: txt.text,
          targetPathId: txt.targetPathId,
          targetRegion,
          objectId: newText.id,
          left: textOptions.left,
          top: textOptions.top,
        });
      } else {
        console.warn('[AI Design] _addText returned no object:', {
          text: txt.text,
          targetPathId: txt.targetPathId,
          targetRegion,
        });
      }
    }
  }
};

// Apply all AI design changes to 3D fabric canvas at once
const applyDesignToJersey = async () => {
  if (!aiDesignResult.value) return;

  const v2Document = aiDesignResult.value?.designDocumentV2;
  // Product results: the primary piece fills the top-level fields; every
  // further designed piece ships its own V2 document in result.pieces.
  const designedPieces = aiDesignResult.value?.designedPieces || [];
  const primaryPiece = designedPieces[0] || designTargetType.value;
  const secondaryPieces = designedPieces.slice(1)
    .map((pieceId) => ({ pieceId, document: aiDesignResult.value?.pieces?.[pieceId]?.designDocumentV2 }))
    .filter((item) => item.document);
  const keepOnTop = aiDesignResult.value?.garmentSet?.renderHints?.keepOnTopRegionIds || {};
  const result = v2Document
    ? {
        ...aiDesignResult.value,
        jerseyColors: v2Document.layers.colorControls,
        patterns: v2Document.layers.patterns,
        decals: v2Document.layers.decals,
        texts: v2Document.layers.texts,
        designDocumentV2: v2Document,
      }
    : aiDesignDocument.value
      ? {
          ...aiDesignResult.value,
          ...aiDesignDocument.value.layers,
          jerseyColors: aiDesignDocument.value.layers.colorControls,
        }
      : aiDesignResult.value;
  if (!result) {
    toast.error('设计文档尚未准备好，请重新选择概念方案。');
    return;
  }
  const editor = props.world.getSvgEditorByType(primaryPiece);
  const targetData = renderDataOf(primaryPiece) || designTargetRenderData.value;
  if (!editor) {
    toast.error('找不到对应的服装编辑器。');
    return;
  }
  if (!targetData) {
    toast.error(`找不到${pieceLabel(primaryPiece)}的设计数据。`);
    return;
  }
  targetData.colors ||= [];
  targetData.texts ||= [];
  targetData.logos ||= [];
  targetData.patterns ||= [];

  const W = editor.canvas.getWidth() || 720;
  const H = editor.canvas.getHeight() || 720;

  // 1. Colors Apply
  if (result.jerseyColors) {
    const colorParts = targetData.colors || [];
    const appliedRegionColors = [];

    // Keep legacy COLOUR_* controls working, but also accept physical SVG region IDs
    // returned by the backend (e.g. FRONT_BODY, LEFT_SLEEVE, COLLAR).
    for (const [regionId, aiColor] of Object.entries(result.jerseyColors)) {
      if (typeof aiColor !== 'string' || !aiColor) continue;
      const targetObject = editor.canvas.getObjects().find((object) => object.id === regionId);
      if (!targetObject) {
        console.warn('[AI Design] Color target does not exist on Fabric canvas:', regionId);
        continue;
      }

      const applied = editor.setColor(regionId, aiColor);
      if (!applied) continue;

      const existingPart = colorParts.find((part) => part.id === regionId);
      if (existingPart) {
        existingPart.color = aiColor;
      } else {
        colorParts.push({ id: regionId, name: getGarmentRegionName(regionId), color: aiColor });
      }
      appliedRegionColors.push({ regionId, color: aiColor });
    }

    console.info('[AI Design] Applied editable region colors:', appliedRegionColors);

    // A whole-suit result without its own pant document falls back to the
    // manual color sync; a jersey-only edit leaves the pant untouched.
    if (primaryPiece === 'jersey' && !secondaryPieces.some((item) => item.pieceId === 'pant')
      && (!isSuitProduct.value || suitDesignScope.value === 'all') && syncPantColor.value) {
      syncColorsToPant(result.jerseyColors);
    }
  }

  // 2. Clear old texts
  (targetData.patterns || []).forEach((pattern) => {
    const targetIds =
      pattern.targetMode === 'parts' && Array.isArray(pattern.targetPartIds) && pattern.targetPartIds.length
        ? pattern.targetPartIds
        : ['ALL'];
    targetIds.forEach((targetId) => {
      editor.removePattern(targetId);
    });
  });
  targetData.patterns = [];

  // 3. Clear old texts
  targetData.texts.forEach((txt) => {
    editor.removeObjectById(txt.id);
  });
  targetData.texts = [];

  // 4. Clear old logos
  targetData.logos.forEach((logo) => {
    editor.removeObjectById(logo.id);
  });
  targetData.logos = [];

  // 5. Patterns
  if (result.patterns && result.patterns.length) {
    for (const pattern of result.patterns) {
      const patternUrl = resolvePatternUrl(pattern);
      if (!patternUrl) {
        continue;
      }
      const patternOptions = {
        url: patternUrl,
        scale: pattern.scale,
        angle: pattern.angle,
        opacity: pattern.opacity,
        offsetX: pattern.offsetX ?? 0,
        offsetY: pattern.offsetY ?? 0,
        patternColor: pattern.patternColor,
        bgColor: null,
      };
      const targetIds =
        pattern.targetMode === 'parts' && Array.isArray(pattern.targetPartIds) && pattern.targetPartIds.length
          ? pattern.targetPartIds
          : ['ALL'];
      for (const targetId of targetIds) {
        await editor.setPattern(targetId, patternOptions);
      }
      targetData.patterns.unshift({
        ...pattern,
        url: patternUrl,
        targetPartIds: targetIds[0] === 'ALL' ? [] : [...targetIds],
        targetMode: targetIds[0] === 'ALL' ? 'all' : 'parts',
      });
    }
  }

  // V2 owns the complete overlay collection. The v1 fields below remain only
  // as a fallback for older API responses.
  if (result.designDocumentV2) {
    await applyDesignDocumentOverlays(result.designDocumentV2, editor, {
      keepOnTopRegionIds: keepOnTop[primaryPiece] || [],
    });
    targetData.panelOverlays = result.designDocumentV2.layers.overlays
      .filter((overlay) => overlay.type === 'shape');
  }

  // Panel artwork is an independent rectangular image layer clipped to an existing template region.
  // Apply it before decals and editable text so it cannot cover those semantic layers.
  if (!result.designDocumentV2 && Array.isArray(result.panelImages) && result.panelImages.length) {
    if (typeof editor.addPanelImage !== 'function') {
      throw new Error('当前 FabricEditor 未提供 addPanelImage，无法应用板片图案。');
    }
    for (const panelImage of result.panelImages) {
      if (!panelImage?.assetUrl || !panelImage?.regionId) continue;
      try {
        await editor.addPanelImage(panelImage.assetUrl, panelImage.regionId, {
          fit: panelImage.fit || 'cover',
          id: panelImage.id,
          position: panelImage.position,
          rotation: panelImage.rotation,
          opacity: panelImage.opacity,
          zIndex: panelImage.zIndex,
        });
      } catch (error) {
        console.warn('[AI Design] Failed to apply panel artwork:', panelImage.regionId, error);
      }
    }
  }

  // 7. Large non-repeating color blocks (diagonal sashes, chevrons, etc.).
  if (!result.designDocumentV2 && Array.isArray(result.panelOverlays) && result.panelOverlays.length) {
    if (typeof editor.addPanelOverlays !== 'function') {
      throw new Error('当前 FabricEditor 未提供 addPanelOverlays，无法应用大面积色块。');
    }

    for (const regionId of ['FRONT_BODY', 'BACK_BODY', 'LEFT_SLEEVE', 'RIGHT_SLEEVE', 'COLLAR']) {
      const prefix = `ai-panel-${regionId.toLowerCase()}-`;
      editor.canvas.getObjects()
        .filter((object) => typeof object.id === 'string' && object.id.startsWith(prefix))
        .forEach((object) => editor.canvas.remove(object));
    }

    await editor.addPanelOverlays(result.panelOverlays);
    targetData.panelOverlays = [...result.panelOverlays];
  }

  // 8. Semantic region layers (first supported region: COLLAR).
  // The backend only describes layer parameters; FabricEditor owns geometry and clipping.
  if (!result.designDocumentV2 && Array.isArray(result.regionLayers) && result.regionLayers.length) {
    if (typeof editor.addRegionLayers !== 'function') {
      throw new Error('当前 FabricEditor 未提供 addRegionLayers，无法应用区域图层。');
    }

    for (const regionPlan of result.regionLayers) {
      if (regionPlan?.regionId !== 'COLLAR') {
        console.warn('Skipped unsupported AI design region:', regionPlan?.regionId);
        continue;
      }

      const prefix = `ai-region-${regionPlan.regionId.toLowerCase()}-`;
      editor.canvas.getObjects()
        .filter((object) => typeof object.id === 'string' && object.id.startsWith(prefix))
        .forEach((object) => editor.canvas.remove(object));

      await editor.addRegionLayers(regionPlan.regionId, regionPlan.layers || []);
    }
  }

  // A full design replaces every text / logo of the piece (cleared above).
  aiLayerRegistry[primaryPiece] = { texts: {}, decals: {} };
  await applyDecalsAndTexts(editor, targetData, result.decals, result.texts, primaryPiece);

  // Flush Fabric's draw synchronously before marking the Three.js texture dirty.
  editor.canvas.renderAll();
  editor.markTextureNeedsUpdate();

  if (v2Document) pieceDocuments.value = { ...pieceDocuments.value, [primaryPiece]: v2Document };
  for (const { pieceId, document } of secondaryPieces) {
    try {
      if (await applyPieceDocument(pieceId, document, keepOnTop[pieceId] || [])) {
        pieceDocuments.value = { ...pieceDocuments.value, [pieceId]: document };
      }
    } catch (error) {
      console.error('[AI Design] Failed to apply piece design:', pieceId, error);
      toast.warning(`${pieceLabel(primaryPiece)}已应用，但${pieceLabel(pieceId)}渲染失败：` + (error?.message || '未知错误'));
    }
  }
  for (const { pieceId, error } of pieceErrorSummaries.value) {
    toast.warning(`${pieceLabel(primaryPiece)}已应用，但后端未能生成${pieceLabel(pieceId)}：${error}`);
  }
  emit('save-history', '应用 AI 设计方案');
  // 设计已经真正应用到球衣：播放一次性的"应用完成"三维特效（会自动结束掉"进行中"扫描态）
  props.world?.triggerGarmentCompleteEffect?.();

  toast.success('🎉 AI 专属设计已应用至样衣！');
};

// AI Logo Custom generation actions
const triggerLogoGeneration = async () => {
  if (!aiLogoPrompt.value.trim()) {
    toast.warning('请输入所需的印花徽标描述！');
    return;
  }
  if (!requireLoginForAI()) return;
  
  isGeneratingLogo.value = true;
  generatedLogoImage.value = null;
  generatedLogoFormat.value = null;
  
  try {
    const aiResponse = await post('/ai/logo', {
      prompt: aiLogoPrompt.value,
      style: activeLogoStyle.value,
      inheritColors: logoInheritColors.value,
      baseColor: currentBaseColor.value,
      accentColor: currentAccentColor.value,
      outputFormat: logoOutputFormat.value,
    });

    syncPointsBalance(aiResponse.pointsBalance);
    logoLocalMatches.value = aiResponse.result?.localMatches || [];
    const rawLogoImage = aiResponse.result?.imageUrl || logoLocalMatches.value[0]?.svgUrl || null;
    if (
      rawLogoImage &&
      logoOutputFormat.value === 'png' &&
      logoTrimWhite.value &&
      rawLogoImage.startsWith('data:image/png')
    ) {
      generatedLogoImage.value = await makeWhiteBackgroundTransparent(rawLogoImage);
    } else {
      generatedLogoImage.value = rawLogoImage;
    }
    generatedLogoFormat.value = aiResponse.result?.outputFormat || logoOutputFormat.value;
    toast.success(`AI 印花已生成，消耗 ${aiResponse.costPoints} 积分`);
  } catch (err) {
    console.error('AI Logo generation failed:', err);
    handleAIRequestError(err, 'AI 印花构建稍有波动，请检查网络或重试。');
  } finally {
    isGeneratingLogo.value = false;
  }
};

const applyCustomLogoToPosition = async (position = 'center') => {
  if (!generatedLogoImage.value) return;
  await applyLogoToCoordinate(generatedLogoImage.value, position);
};

const applyLocalLogoItemToPosition = async (item, position = 'center') => {
  if (!item || !item.svgUrl) return;
  await applyLogoToCoordinate(item.svgUrl, position);
};

const applyLogoToCoordinate = async (imgUrl, position = 'center') => {
  const editor = props.world.getSvgEditorByType(props.modelType);
  if (!editor) {
    toast.error('找不到对应图层编辑器');
    return;
  }

  const W = editor.canvas.getWidth() || 720;
  const H = editor.canvas.getHeight() || 720;
  
  let leftRatio = 0.5;
  let topRatio = 0.48;
  let labelText = '胸部正中';

  if (position === 'left') {
    leftRatio = 0.35;
    topRatio = 0.42;
    labelText = '左侧心口';
  } else if (position === 'right') {
    leftRatio = 0.65;
    topRatio = 0.42;
    labelText = '右侧心口';
  }

  try {
    const imgObj = await editor.addLogo(imgUrl, {
      left: W * leftRatio,
      top: H * topRatio
    });
    
    if (imgObj) {
      imgObj.set({
        scaleX: imgObj.scaleX * (position === 'center' ? 0.95 : 0.72),
        scaleY: imgObj.scaleY * (position === 'center' ? 0.95 : 0.72),
      });
      editor.canvas.requestRenderAll();
      props.currentRenderData.logos.unshift({ id: imgObj.id, url: imgUrl });
      
      editor.markTextureNeedsUpdate();
      toast.success(`🎉 印花已成功投放至 [${labelText}]！您可用鼠标点击旋转移动它。`);
    }
  } catch (err) {
    console.error('Failed to project logo sticker:', err);
    toast.error('应用印花贴纸失败');
  }
};
</script>

<style scoped>
.peer-checked\:after\:translate-x-full:checked::after {
  transform: translateX(100%);
}
.animate-fadeIn {
  animation: fadeIn 0.4s ease-out forwards;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
