<template>
  <div class="flex flex-col gap-3 h-[min(68vh,42rem)] min-h-[22rem] overflow-hidden">
    <!-- Restore the last conversation of this page (after a refresh) -->
    <div
      v-if="restorable"
      class="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/20 text-[10px] text-slate-600 dark:text-slate-300 flex items-center gap-2"
    >
      <span class="flex-1">
        找到上次的对话：{{ restorable.messages.length }} 条消息<span v-if="restorable.conversation.currentVersion">，设计在第 {{ restorable.conversation.currentVersion }} 版</span>。
      </span>
      <button type="button" :disabled="isSending" @click="restore" class="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:opacity-50">继续上次的对话</button>
      <button type="button" :disabled="isSending" @click="startNew" class="text-slate-400 hover:text-slate-600 cursor-pointer disabled:opacity-50">开始新对话</button>
    </div>


    <!-- Messages -->
    <div
      ref="scrollBox"
      class="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/30 p-3 space-y-2.5"
    >
      <div v-if="!messages.length" class="space-y-2.5">
        <p class="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
          直接说你想要什么：按描述设计、上传图片按图设计、先出几张参考图挑一张、或者在现有设计上只改一处。<br />
          局部修改 {{ costs.edit }} 积分（新 logo 图片另加 {{ costs.image }}）；新设计 / 按图设计 / 参考图按原功能计费；撤销、回到旧版本、提问不扣分。
        </p>
        <div v-if="!designedAny" class="space-y-1.5">
          <button
            type="button"
            :disabled="isSending"
            @click="focusComposer"
            class="w-full flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 transition text-left cursor-pointer disabled:opacity-50"
          >
            <span class="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <font-awesome-icon :icon="['fas', 'pen']" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200">按描述设计</span>
              <span class="block text-[11px] text-slate-400">配色、风格、参考球队都可以</span>
            </span>
            <span class="text-[11px] text-slate-400 shrink-0">{{ costs.design }} 积分</span>
          </button>
          <button
            type="button"
            :disabled="isSending"
            @click="fileInput?.click()"
            class="w-full flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 transition text-left cursor-pointer disabled:opacity-50"
          >
            <span class="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <font-awesome-icon :icon="['fas', 'image']" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200">按图还原</span>
              <span class="block text-[11px] text-slate-400">商品图或穿着照片，还原成可编辑设计</span>
            </span>
            <span class="text-[11px] text-slate-400 shrink-0">{{ costs.design }} 积分</span>
          </button>
          <button
            type="button"
            :disabled="isSending"
            @click="startConceptFlow"
            class="w-full flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 transition text-left cursor-pointer disabled:opacity-50"
          >
            <span class="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <font-awesome-icon :icon="['fas', 'table-cells']" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200">先出几张参考图</span>
              <span class="block text-[11px] text-slate-400">挑中一张再还原</span>
            </span>
            <span class="text-[11px] text-slate-400 shrink-0">{{ costs.design }} 积分/张</span>
          </button>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="example in examples"
            :key="example"
            type="button"
            :disabled="isSending"
            @click="fillExample(example)"
            class="text-[10px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 transition cursor-pointer disabled:opacity-50"
          >
            {{ example }}
          </button>
        </div>

        <div v-if="props.quickActions.length" class="pt-1 space-y-1.5">
          <span class="text-xs font-bold text-slate-400 dark:text-slate-500 block">其他工具</span>
          <div class="grid grid-cols-1 gap-1.5">
            <button
              v-for="action in props.quickActions"
              :key="action.key"
              type="button"
              @click="props.onQuickAction(action.key)"
              class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 transition text-left cursor-pointer"
            >
              <span class="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <font-awesome-icon :icon="['fas', action.icon]" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200">{{ action.label }}</span>
                <span class="block text-[11px] text-slate-400">{{ action.desc }}</span>
              </span>
              <span class="text-[11px] text-slate-400 shrink-0">{{ action.cost }} 积分</span>
            </button>
          </div>
        </div>
      </div>

      <div v-for="msg in messages" :key="msg.key" :class="msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'">
        <div
          :class="msg.role === 'user'
            ? 'bg-indigo-600 text-white rounded-br-sm'
            : msg.status === 'failed'
              ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50 rounded-bl-sm'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-bl-sm'"
          class="max-w-[88%] px-3 py-2 rounded-2xl text-[11px] leading-relaxed space-y-1.5"
        >
          <img
            v-if="msg.payload?.referenceImageUrl || msg.localImage"
            :src="msg.localImage || msg.payload.referenceImageUrl"
            class="max-h-32 rounded-lg border border-white/30"
            alt="参考图"
          />

          <!-- Live progress: finished steps, then the current one with elapsed seconds -->
          <div v-if="msg.status === 'pending'" class="space-y-1 text-slate-500 dark:text-slate-400">
            <div v-for="(step, index) in (msg.steps || []).slice(0, -1)" :key="index" class="flex items-center gap-1.5 text-[10px] opacity-70">
              <font-awesome-icon :icon="['fas', 'check']" class="text-[8px] text-emerald-500" />
              <span>{{ step }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <font-awesome-icon :icon="['fas', 'spinner']" class="animate-spin text-[10px]" />
              <span>{{ msg.content }}</span>
              <span v-if="msg.startedAt" class="text-[9px] opacity-60 tabular-nums">{{ elapsedOf(msg) }}s</span>
            </div>
          </div>
          <div v-else class="whitespace-pre-line">{{ plain(msg.content) }}</div>

          <div v-if="msg.role === 'user' && msg.status !== 'pending'" class="flex justify-end pt-0.5">
            <button
              type="button"
              :disabled="isSending"
              title="把这条指令填回输入框修改后重新发送"
              @click="editMessage(msg)"
              class="text-[9px] leading-none text-indigo-100/80 hover:text-white underline underline-offset-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              修改
            </button>
          </div>

          <!-- Concept previews -->
          <div v-if="msg.payload?.concepts?.length" class="grid grid-cols-2 gap-1.5 pt-0.5">
            <div v-for="(concept, index) in msg.payload.concepts" :key="concept.id" class="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
              <img v-if="concept.imageUrl" :src="concept.imageUrl" class="w-full aspect-[3/2] object-cover bg-slate-100" :alt="concept.name" />
              <div class="flex items-center justify-between px-1.5 py-1 gap-1">
                <span class="text-[9px] truncate">{{ index + 1 }}. {{ concept.name }}</span>
                <button
                  type="button"
                  :disabled="isSending"
                  @click="send(`就按「${concept.name || `第 ${index + 1} 张`}」这张做`, { selectedConceptId: concept.id })"
                  class="text-[9px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  就按这张做
                </button>
              </div>
            </div>
          </div>

          <!-- Clarifying question -->
          <div v-if="msg.status === 'clarify' && msg.payload?.question?.options?.length" class="flex flex-wrap gap-1.5 pt-0.5">
            <button
              v-for="option in msg.payload.question.options"
              :key="option"
              type="button"
              :disabled="isSending || msg !== lastAssistant"
              @click="send(option)"
              class="text-[10px] px-2 py-0.5 rounded-md border border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition cursor-pointer disabled:opacity-50 disabled:cursor-default"
            >
              {{ option }}
            </button>
          </div>

          <!-- What changed -->
          <div v-if="changeTags(msg).length" class="flex flex-wrap gap-1">
            <span
              v-for="tag in changeTags(msg)"
              :key="tag.key"
              :class="tag.op === 'remove'
                ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300'
                : tag.op === 'add'
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300'"
              class="text-[9px] px-1.5 py-0.5 rounded font-medium"
            >
              {{ tag.label }}
            </span>
          </div>

          <div v-if="msg.role === 'assistant' && msg.status !== 'pending'" class="flex items-center gap-2 text-[9px] text-slate-400">
            <span v-if="msg.version">第 {{ msg.version }} 版</span>
            <span v-if="msg.costPoints">消耗 {{ msg.costPoints }} 积分</span>
            <button
              v-if="msg.version && msg.version === currentVersion && hasParent"
              type="button"
              :disabled="isSending"
              @click="send('撤销')"
              class="text-indigo-500 hover:text-indigo-600 font-bold cursor-pointer disabled:opacity-50"
            >
              撤销
            </button>
            <button
              v-else-if="msg.version && msg.version !== currentVersion"
              type="button"
              :disabled="isSending"
              @click="revertTo(msg.version)"
              class="text-indigo-500 hover:text-indigo-600 font-bold cursor-pointer disabled:opacity-50"
            >
              回到这一版
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Composer stays in the chat panel; only the message list scrolls. -->
    <div class="shrink-0 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 pt-2 pb-1 space-y-2">
      <div
        v-if="editingKey"
        class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 text-[10px] text-indigo-600 dark:text-indigo-300"
      >
        <font-awesome-icon :icon="['fas', 'pen']" class="text-[9px] shrink-0" />
        <span class="flex-1">正在修改已发送的指令，发送后会作为新指令继续修改当前设计。</span>
        <button
          type="button"
          @click="cancelEdit"
          class="font-bold hover:text-indigo-800 dark:hover:text-indigo-200 cursor-pointer shrink-0"
        >
          取消
        </button>
      </div>
      <!-- Attached reference image -->
      <div v-if="attachedImage" class="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <div class="relative shrink-0">
          <img :src="attachedImage" class="h-12 w-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700" alt="待发送的参考图" />
          <button
            type="button"
            @click="attachedImage = ''"
            title="移除这张图"
            class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-700 text-white flex items-center justify-center text-[10px] leading-none shadow hover:bg-red-500 cursor-pointer transition"
          >
            <font-awesome-icon :icon="['fas', 'xmark']" />
          </button>
        </div>
        <span class="min-w-0">发送后按这张图设计（{{ costs.design }} 积分起）</span>
      </div>

      <!-- Input -->
      <div class="relative">
        <textarea
          v-model="input"
          ref="textareaInput"
          rows="6"
          :disabled="isSending"
          @keydown.enter="onEnter"
          placeholder="说你想要什么，例如：设计一款像篮网的球服 / 给我几张参考图 / 上衣加兔子 logo / 删掉胸口的号码（Enter 发送，Shift+Enter 换行）"
          class="w-full p-3 pr-32 border border-slate-250 dark:border-slate-800/80 bg-white dark:bg-slate-950 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all resize-none shadow-sm leading-relaxed disabled:opacity-60"
        ></textarea>
        <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="onPickImage" />
        <div class="absolute right-2 bottom-2.5 flex items-center gap-2">
          <button
            type="button"
            :disabled="isSending"
            @click="fileInput?.click()"
            title="上传参考图，按图设计"
            class="shrink-0 text-[11px] px-2 py-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-40"
          >
            <font-awesome-icon :icon="['fas', 'image']" />
          </button>
          <button
            type="button"
            :disabled="isSending || (!input.trim() && !attachedImage)"
            @click="send(input)"
            class="shrink-0 whitespace-nowrap text-[10px] font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {{ editingKey ? '发送修改' : '发送' }}
          </button>
        </div>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-[9px] text-slate-400">对话和每一版设计都会保存，刷新页面后可以继续。</span>
        <button
          v-if="conversationId"
          type="button"
          :disabled="isSending"
          @click="startNew"
          class="text-[9px] text-slate-400 hover:text-red-500 cursor-pointer disabled:opacity-50"
        >
          开始新对话
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { get, post } from '../../utils/request';
import { openProgressStream } from '../../utils/progressStream';

const props = defineProps({
  /** [{ id: 'jersey', label: '上衣' }, ...] */
  pieces: { type: Array, required: true },
  /** Product id or alias for the backend (jersey / pant / suit ...). */
  productType: { type: String, required: true },
  /** Editor page id (route productId): the conversation of this page is restored after a refresh. */
  productKey: { type: String, default: '' },
  /** Last AI V2 document per piece id (what the canvas shows). */
  documents: { type: Object, default: () => ({}) },
  /**
   * async (pieceId, document, keepOnTopRegionIds, changes, mode) => boolean.
   * mode 'replace' = a new design (all texts / logos replaced); 'chat' = an
   * edit or a revert (hand-made layers kept; with changes only those re-render).
   */
  applyDocument: { type: Function, required: true },
  /** (pieceId, document) => { document, manualLayers }: fold canvas tweaks into the document before sending. */
  prepareDocument: { type: Function, default: (pieceId, document) => ({ document, manualLayers: [] }) },
  /** () => editor context for new designs (pieceInputs, colors, patterns, primaryText, generateCustomDecal). */
  designContext: { type: Function, default: () => ({}) },
  /** async (pieceId) => boolean: resolves when that piece's editor and template are loaded. */
  waitForPiece: { type: Function, default: async () => true },
  requireLogin: { type: Function, default: () => true },
  isLoggedIn: { type: Boolean, default: true },
  onPointsBalance: { type: Function, default: () => {} },
  onError: { type: Function, default: () => {} },
  /** [{ key, icon, label, desc, cost }] extra one-off tools (logo art, model photo) shown in the empty state. */
  quickActions: { type: Array, default: () => [] },
  /** (key) => void: called when the customer taps a quick action. */
  onQuickAction: { type: Function, default: () => {} },
  /** (busy: boolean) => void: called whenever an AI request to this chat is in flight. */
  onBusyChange: { type: Function, default: () => {} },
});

const costs = { edit: 2, image: 8, design: 8 };
const CHANGE_KIND = { color: '颜色', graphic: '图形', overlay: '色块', pattern: '纹理', decal: 'logo', text: '文字', visualSystem: '风格' };
const CHANGE_OP = { add: '新增', update: '修改', remove: '删除' };
const MAX_TAGS = 8;

const messages = ref([]);
const input = ref('');
const isSending = ref(false);
// 任意一轮 AI 对话请求在途时，通知外层开启/关闭"进行中"三维扫描特效
// （真正应用到球衣由 applyDocument 自己触发"应用完成"特效，这里只管开始/结束状态）
watch(isSending, (busy) => props.onBusyChange(busy));
const activePiece = ref(props.pieces[0]?.id || 'jersey');
const scrollBox = ref(null);
const fileInput = ref(null);
const textareaInput = ref(null);
const focusComposer = () => { nextTick(() => textareaInput.value?.focus()); };
const startConceptFlow = () => {
  input.value = '先给我几张参考图，我再挑一张还原';
  nextTick(() => textareaInput.value?.focus());
};
/** Suggestion chips just fill the composer; the user still has to click 发送 themselves. */
const fillExample = (example) => {
  input.value = example;
  nextTick(() => textareaInput.value?.focus());
};
const attachedImage = ref('');
const conversationId = ref(null);
const currentVersion = ref(0);
const restorable = ref(null);
const editingKey = ref(null);
const editingBackup = ref(null);
let seq = 0;

const resetEditState = () => {
  editingKey.value = null;
  editingBackup.value = null;
};

const focusComposerAtEnd = () => {
  nextTick(() => {
    const el = textareaInput.value;
    if (!el) return;
    el.focus();
    el.setSelectionRange?.(el.value.length, el.value.length);
  });
};

const fetchImageDataUrl = async (url) => {
  if (!url) return '';
  if (/^data:image\//i.test(url)) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error('参考图读取失败');
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('参考图读取失败'));
    reader.readAsDataURL(blob);
  });
};

/** Load a sent instruction (and its uploaded image) back into the composer so the customer can edit and resend it. */
const editMessage = async (msg) => {
  const imageUrl = msg.localImage || msg.payload?.referenceImageUrl || '';
  if (isSending.value || msg.role !== 'user' || (!msg.content && !imageUrl)) return;
  if (!editingKey.value) editingBackup.value = { input: input.value, attachedImage: attachedImage.value };
  editingKey.value = msg.key;
  input.value = msg.content || '';
  attachedImage.value = msg.localImage || '';
  focusComposerAtEnd();
  if (!imageUrl || msg.localImage) return;
  try {
    const dataUrl = await fetchImageDataUrl(imageUrl);
    if (editingKey.value !== msg.key) return;
    attachedImage.value = dataUrl;
  } catch (error) {
    if (editingKey.value !== msg.key) return;
    props.onError(error, '参考图加载失败，请重新上传后再发送。');
  }
};

const cancelEdit = () => {
  const backup = editingBackup.value;
  if (backup) {
    input.value = backup.input;
    attachedImage.value = backup.attachedImage;
  }
  resetEditState();
};

const designedAny = computed(() => props.pieces.some((piece) => props.documents?.[piece.id]));
const examples = computed(() => (designedAny.value
  ? ['上衣胸口加一个可爱的小狗 logo', '删掉胸口的队名', '裤子两侧换成白色竖条纹', '斜带换成银色', '把号码颜色改成亮黄色，更醒目一点', '领口和袖口改成白色滚边', '这个配色合适吗？']
  : ['设计一款类似 NBA 篮网队的黑白配色球衣', '黑红配色，速度感强的队服', '深蓝色底，肩部红色星条，两侧金色细闪电', '给我几张炫酷的参考图，挑一张还原', '上传一张商品图，按图还原设计']));
const lastAssistant = computed(() => [...messages.value].reverse().find((msg) => msg.role === 'assistant'));
/** A version older than the current one exists, so "撤销" has a target. */
const hasParent = computed(() => currentVersion.value > 1);

watch(() => props.pieces, (pieces) => {
  if (!pieces.some((piece) => piece.id === activePiece.value)) activePiece.value = pieces[0]?.id || 'jersey';
});

const newClientId = () => (globalThis.crypto?.randomUUID?.() || `m-${Date.now()}-${Math.random().toString(16).slice(2)}`);
const fromServer = (message) => ({ ...message, key: `s${message.id}` });

// ------------------------------------------------------------- progress
const now = ref(Date.now());
const ticker = setInterval(() => { now.value = Date.now(); }, 1000);
onBeforeUnmount(() => clearInterval(ticker));
const elapsedOf = (msg) => Math.max(0, Math.round((now.value - msg.startedAt) / 1000));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Show one progress line in a pending bubble (the last one is the current step). */
const addStep = (msg, text) => {
  if (!text) return;
  msg.steps ||= [];
  if (msg.steps[msg.steps.length - 1] === text) return;
  msg.steps.push(text);
  if (msg.steps.length > 6) msg.steps.splice(0, msg.steps.length - 6);
  msg.content = text;
  scrollToBottom();
};

/** The POST never reached the server or its connection broke (no HTTP status came back). */
const isConnectionError = (error) => Boolean(error) && !(error instanceof Error)
  && (error.status === undefined || [502, 504].includes(Number(error.status)));

/**
 * Follow a request through its progress stream until it ends. Resolves the
 * chat result (done), rejects with the server error, or resolves null when
 * the server has nothing for this id (finished long ago / restarted).
 * Reconnects a few times when the stream itself drops.
 */
const followStream = async (clientMessageId, reply, attempts = 5) => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const state = { result: null, error: null, idle: false };
    const stream = openProgressStream(clientMessageId, (event) => {
      if (event.type === 'state' && !event.running && !event.finished) {
        state.idle = true; // nothing running under this id: stop waiting
        stream.close();
      } else if (event.type === 'progress') addStep(reply, event.text);
      else if (event.type === 'done') state.result = event.result;
      else if (event.type === 'error') state.error = event;
    });
    await stream.finished;
    if (state.result) return state.result;
    if (state.error) throw { message: state.error.message, status: state.error.status ?? 500 };
    if (state.idle) return null;
    await sleep(Math.min(8000, 1500 * (attempt + 1)));
  }
  return null;
};
/** Model replies may contain light Markdown; the bubble shows plain text. */
const plain = (text) => String(text || '')
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/^\s*[-*]\s+/gm, '· ');

const scrollToBottom = async () => {
  await nextTick();
  if (scrollBox.value) scrollBox.value.scrollTop = scrollBox.value.scrollHeight;
};

// KeepAlive returns to the panel without remounting: make sure the newest
// messages (possibly received while another tab was open) are visible.
onActivated(() => {
  scrollToBottom();
});

const push = (message) => {
  messages.value.push({ key: `l${++seq}`, ...message });
  scrollToBottom();
  return messages.value[messages.value.length - 1];
};

const changeTags = (msg) => {
  const byPiece = msg.payload?.changes;
  if (!byPiece || typeof byPiece !== 'object') return [];
  const multi = Object.keys(byPiece).length > 1;
  const label = (pieceId) => props.pieces.find((piece) => piece.id === pieceId)?.label || pieceId;
  const tags = Object.entries(byPiece).flatMap(([pieceId, changes]) => (Array.isArray(changes) ? changes : []).map((change) => ({
    key: `${pieceId}:${change.op}:${change.kind}:${change.id}`,
    op: change.op,
    label: `${multi ? `${label(pieceId)}·` : ''}${CHANGE_OP[change.op] || change.op}${CHANGE_KIND[change.kind] || change.kind}${change.kind === 'color' ? '' : ` ${change.id}`}`,
  })));
  if (tags.length > MAX_TAGS) return [...tags.slice(0, MAX_TAGS), { key: 'more', op: 'update', label: `…共 ${tags.length} 处改动` }];
  return tags;
};

/**
 * Render the documents a step produced. A new design replaces the piece; an
 * edit re-renders only what changed; undo / revert re-renders the AI layers.
 */
const applyResult = async (response) => {
  const pieces = response.changedPieces || [];
  if (!pieces.length || !response.documents) return true;
  const intent = response.assistantMessage?.intent;
  let ok = true;
  for (const pieceId of pieces) {
    const document = response.documents[pieceId];
    if (!document) continue;
    const keepOnTop = response.keepOnTop?.[pieceId] || [];
    const changes = response.assistantMessage?.payload?.changes?.[pieceId] || null;
    const mode = ['design', 'realize', 'concept', 'select_concept'].includes(intent) ? 'replace' : 'chat';
    ok = (await props.applyDocument(pieceId, document, keepOnTop, intent === 'edit' ? changes : null, mode)) && ok;
  }
  // Undo / revert touch every piece: keep the piece the customer had selected.
  if (!['undo', 'revert'].includes(intent) && !pieces.includes(activePiece.value)) activePiece.value = pieces[0];
  return ok;
};

const loadLatest = async () => {
  if (!props.isLoggedIn || !props.productKey) return;
  try {
    const latest = await get('/ai/conversations/latest', { productKey: props.productKey });
    if (latest?.messages?.length && !conversationId.value) restorable.value = latest;
  } catch (error) {
    console.warn('[AI Chat] Could not load the last conversation:', error);
  }
};

const adopt = (detail) => {
  conversationId.value = detail.conversation.id;
  currentVersion.value = detail.conversation.currentVersion || 0;
  messages.value = (detail.messages || []).map(fromServer);
  scrollToBottom();
};

/** Continue the last conversation: show its messages and put its current version on the canvas. */
const restore = async () => {
  const detail = restorable.value;
  if (!detail) return;
  restorable.value = null;
  resetEditState();
  adopt(detail);
  await renderStored(detail);
  await reattachPending(detail);
};

/**
 * The page was reloaded while a message was still being worked on: show its
 * live progress again and, when it finishes, load the reply and the new design.
 */
const reattachPending = async (detail) => {
  const last = detail.messages?.[detail.messages.length - 1];
  if (!last || last.role !== 'user' || !last.clientMessageId) return;
  const startedAt = new Date(last.createdAt).getTime();
  if (!Number.isFinite(startedAt) || Date.now() - startedAt > 15 * 60 * 1000) return;

  const reply = push({ role: 'assistant', status: 'pending', content: '上次的消息还在处理，正在重新连接…', steps: [], startedAt });
  isSending.value = true;
  try {
    const result = await followStream(last.clientMessageId, reply);
    if (!result) {
      reply.status = 'failed';
      reply.content = '上次这条消息没有处理完（可能服务重启了），没有扣分，可以重新发送。';
      return;
    }
    props.onPointsBalance(result.pointsBalance);
    const fresh = await get(`/ai/conversations/${detail.conversation.id}`);
    adopt(fresh);
    await renderStored(fresh);
  } catch (error) {
    reply.status = 'failed';
    reply.content = error?.message || '上次的消息处理失败了。';
  } finally {
    isSending.value = false;
  }
};

/**
 * Put a stored version on the canvas. Right after a page load the garment
 * editors may still be loading: wait for each piece instead of failing.
 */
const renderStored = async (detail) => {
  const documents = detail.documents || {};
  const failed = [];
  isSending.value = true;
  try {
    for (const pieceId of Object.keys(documents)) {
      const ready = await props.waitForPiece(pieceId);
      const ok = ready && await props.applyDocument(pieceId, documents[pieceId], detail.keepOnTop?.[pieceId] || [], null, 'replace');
      if (!ok) failed.push(props.pieces.find((piece) => piece.id === pieceId)?.label || pieceId);
    }
  } finally {
    isSending.value = false;
  }
  if (failed.length) {
    push({ role: 'assistant', status: 'failed', content: `${failed.join('、')}的设计没能恢复到画布上，可以点某一版的"回到这一版"再试。`, local: true });
  }
  return !failed.length;
};

const startNew = async () => {
  const old = conversationId.value || restorable.value?.conversation?.id;
  restorable.value = null;
  resetEditState();
  conversationId.value = null;
  currentVersion.value = 0;
  messages.value = [];
  if (old) {
    try {
      await post(`/ai/conversations/${old}/archive`, {});
    } catch (error) {
      console.warn('[AI Chat] Could not archive the conversation:', error);
    }
  }
};

/** Another tab / window moved the conversation on: reload it and its current design. */
const resync = async () => {
  if (!conversationId.value) return;
  try {
    const detail = await get(`/ai/conversations/${conversationId.value}`);
    adopt(detail);
    await renderStored(detail);
    push({ role: 'assistant', status: 'done', content: '对话在别处有更新，已同步到最新版本，请再说一次刚才的需求。', local: true });
  } catch (error) {
    console.warn('[AI Chat] Resync failed:', error);
  }
};

const onEnter = (event) => {
  if (event.shiftKey || event.isComposing) return;
  event.preventDefault();
  send(input.value);
};

const onPickImage = (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    props.onError(new Error('只支持 PNG / JPG / WEBP 图片'), '只支持 PNG / JPG / WEBP 图片');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => { attachedImage.value = String(reader.result || ''); };
  reader.readAsDataURL(file);
};

/** What the canvas shows, per piece (with the customer's tweaks), and the hand-made layers. */
const collectClientState = () => {
  const clientDocuments = {};
  const manualLayers = {};
  for (const piece of props.pieces) {
    const stored = props.documents?.[piece.id];
    if (!stored) continue;
    const prepared = props.prepareDocument(piece.id, stored);
    // Only pieces the customer changed on the canvas; the server already has the rest.
    if (prepared.dirty !== false) clientDocuments[piece.id] = prepared.document;
    if (prepared.manualLayers?.length) manualLayers[piece.id] = prepared.manualLayers;
  }
  return { clientDocuments, manualLayers };
};

const pendingTextOf = (text, extra) => {
  if (extra.selectedConceptId) return '正在按这张参考图还原成可编辑设计，大约需要 1-2 分钟…';
  if (attachedImage.value) return '正在看图并还原设计，大约需要 1-2 分钟…';
  if (/^(?:给我|帮我|来|出|生成|画|先出|再出|多出|多给)[^，。！？]{0,16}(?:参考图|效果图|预览图|概念图|参考方案|设计方案)/.test(text)) return '正在生成参考图…';
  if (/^撤销|回到第/.test(text)) return '正在切换版本…';
  return designedAny.value ? '正在处理…（局部修改约 10 秒，整套重新设计约 1 分钟）' : '正在设计，大约需要 1 分钟…';
};

const send = async (raw, extra = {}) => {
  const image = attachedImage.value;
  const text = String(raw || '').trim() || (image ? '按这张图设计' : '');
  if (!text || isSending.value) return;
  if (!props.requireLogin()) return;
  restorable.value = null;

  resetEditState();
  input.value = '';
  const userBubble = push({ role: 'user', content: text, status: 'done', localImage: image || undefined });
  const reply = push({ role: 'assistant', status: 'pending', content: pendingTextOf(text, extra), steps: [], startedAt: Date.now() });
  attachedImage.value = '';
  isSending.value = true;
  const clientMessageId = newClientId();
  // Live progress; it also carries the result if the POST connection breaks.
  const live = { result: null, error: null };
  const liveStream = openProgressStream(clientMessageId, (event) => {
    if (event.type === 'progress') addStep(reply, event.text);
    else if (event.type === 'done') live.result = event.result;
    else if (event.type === 'error') live.error = event;
  });
  try {
    const { clientDocuments, manualLayers } = collectClientState();
    const body = {
      ...(conversationId.value ? { conversationId: conversationId.value, baseVersion: currentVersion.value } : {}),
      productType: props.productType,
      productKey: props.productKey,
      message: text,
      pieceId: activePiece.value,
      ...(Object.keys(clientDocuments).length ? { clientDocuments } : {}),
      ...(Object.keys(manualLayers).length ? { manualLayers } : {}),
      designContext: props.designContext(),
      ...(image ? { imageDataUrl: image } : {}),
      ...(extra.selectedConceptId ? { selectedConceptId: extra.selectedConceptId } : {}),
      clientMessageId,
    };
    let response;
    try {
      response = await post('/ai/chat', body, { timeout: 600000 });
    } catch (error) {
      if (!isConnectionError(error)) throw error;
      // The server keeps working without us: collect the reply from the stream,
      // or ask again with the same clientMessageId (the server replays it).
      addStep(reply, '连接中断了，正在找回结果…');
      liveStream.close();
      response = live.result || await followStream(clientMessageId, reply);
      if (!response && live.error) throw { message: live.error.message, status: live.error.status ?? 500 };
      if (!response) response = await post('/ai/chat', body, { timeout: 600000 });
    }
    if (!response?.assistantMessage) throw new Error('后端没有返回对话结果。');

    props.onPointsBalance(response.pointsBalance);
    conversationId.value = response.conversationId;
    currentVersion.value = response.version || 0;
    if (response.userMessage) Object.assign(userBubble, fromServer(response.userMessage), { localImage: image || undefined });
    Object.assign(reply, fromServer(response.assistantMessage));
    if (!(await applyResult(response))) {
      reply.content += '\n（结果没能完整渲染到画布上，可以点"回到这一版"重试。）';
    }
  } catch (error) {
    const message = error?.message || 'AI 处理失败，请稍后重试。';
    reply.status = 'failed';
    reply.content = message;
    if (/请刷新对话|已经更新到第/.test(message)) await resync();
    else props.onError(error, 'AI 处理失败，请稍后重试。');
  } finally {
    liveStream.close();
    isSending.value = false;
    scrollToBottom();
  }
};

/** Free: copy an older version into a new one and render it. */
const revertTo = async (version) => {
  if (!conversationId.value || isSending.value) return;
  isSending.value = true;
  try {
    const response = await post(`/ai/conversations/${conversationId.value}/revert`, { version });
    currentVersion.value = response.version || currentVersion.value;
    push(fromServer(response.assistantMessage));
    await applyResult(response);
  } catch (error) {
    props.onError(error, '切换版本失败，请稍后重试。');
  } finally {
    isSending.value = false;
  }
};

onMounted(loadLatest);
watch(() => [props.productKey, props.isLoggedIn], () => {
  if (!conversationId.value) loadLatest();
});
</script>
