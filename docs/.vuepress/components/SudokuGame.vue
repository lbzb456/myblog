<template>
  <section class="sg">
    <header class="sg-head">
      <div class="sg-level">第 <b>{{ level + 1 }}</b> / {{ LEVELS }} 关</div>
      <div class="sg-lives" aria-label="剩余生命">
        <span v-for="n in 3" :key="n" class="sg-heart" :class="{ off: n > lives }">♥</span>
      </div>
      <button class="sg-retry" @click="start(level)">↻ 重来</button>
    </header>
    <div class="sg-track"><i :style="{ width: ((level + 1) / LEVELS) * 100 + '%' }"></i></div>

    <div class="sg-board">
      <svg class="sg-lines" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true">
        <path
          class="thin"
          d="M1 0V9M2 0V9M4 0V9M5 0V9M7 0V9M8 0V9M0 1H9M0 2H9M0 4H9M0 5H9M0 7H9M0 8H9"
        />
        <path class="bold" d="M3 0V9M6 0V9M0 3H9M0 6H9" />
      </svg>
      <div class="sg-cells">
        <button
          v-for="(v, i) in cells"
          :key="i"
          class="sg-cell"
          :class="cellClass(i)"
          :aria-label="'第' + (Math.floor(i / 9) + 1) + '行第' + (i % 9 + 1) + '列'"
          @click="sel = i"
        >{{ v || '' }}</button>
      </div>
      <transition name="sg-fade">
        <div v-if="overlay" class="sg-overlay">
          <strong>{{ overlayText }}</strong>
          <button
            v-if="overlay !== 'win'"
            class="sg-cta"
            @click="overlay === 'done' ? start(0) : start(level)"
          >{{ overlay === 'done' ? '再来一局' : '重来本关' }}</button>
        </div>
      </transition>
    </div>

    <div class="sg-pad">
      <button
        v-for="n in 9"
        :key="n"
        class="sg-key"
        :disabled="!left[n]"
        :aria-label="'填入 ' + n"
        @click="place(sel, n)"
      >
        <b>{{ n }}</b><small>{{ left[n] }}</small>
      </button>
    </div>
    <p class="sg-tip">每关题目固定不变；先点选空格，再点下方数字或按键盘 1~9 填入，进度自动保存在本机浏览器。</p>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'

const LEVELS = 24
const level = ref(0)
const lives = ref(3)
const cells = ref(Array(81).fill(0))
const given = ref(Array(81).fill(false))
const mine = ref(Array(81).fill(false))
const answer = ref(Array(81).fill(0))
const sel = ref(-1)
const shake = ref(-1)
const overlay = ref('')

const shuffle = (arr, r) => arr.map((v) => [r(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1])
const rng = (seed) => {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3)

// 每关题目由固定种子生成，任何时间、任何设备进入同一关都是同一盘面
function makeAnswer(lv) {
  const r = rng(20261202 + lv * 7919)
  const rows = shuffle([0, 1, 2], r).flatMap((b) => shuffle([0, 1, 2], r).map((x) => b * 3 + x))
  const cols = shuffle([0, 1, 2], r).flatMap((b) => shuffle([0, 1, 2], r).map((x) => b * 3 + x))
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r)
  return rows.flatMap((row) => cols.map((c) => digits[(row * 3 + Math.floor(row / 3) + c) % 9]))
}

const KEY = 'lbzb-sudoku-v1'

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ lv: level.value, lives: lives.value, cells: cells.value }))
  } catch (e) {
    /* 隐私模式等场景下忽略 */
  }
}

function start(lv) {
  level.value = lv
  lives.value = 3
  sel.value = -1
  shake.value = -1
  overlay.value = ''
  answer.value = makeAnswer(lv)
  const blanks = new Set(shuffle([...Array(81).keys()], rng(7919 + lv * 104729)).slice(0, 32 + lv))
  cells.value = answer.value.map((v, i) => (blanks.has(i) ? 0 : v))
  given.value = cells.value.map((v) => v > 0)
  mine.value = Array(81).fill(false)
  save()
}

// 读取本地存档：题目固定，只需校验存档格与题面是否一致，不一致则从本关重新开始
function restore() {
  let s = null
  try {
    s = JSON.parse(localStorage.getItem(KEY) || 'null')
  } catch (e) {
    s = null
  }
  if (!s || !Array.isArray(s.cells) || s.cells.length !== 81 || !(s.lv >= 0 && s.lv < LEVELS)) return start(0)
  start(s.lv)
  const base = given.value.slice()
  const ok =
    s.lives > 0 &&
    s.cells.every((v, i) => !base[i] || v === cells.value[i]) &&
    s.cells.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)
  if (!ok) return
  cells.value = s.cells
  given.value = cells.value.map((v) => v > 0)
  mine.value = cells.value.map((v, i) => v > 0 && !base[i])
  lives.value = s.lives
  save()
  if (cells.value.every(Boolean)) {
    if (level.value === LEVELS - 1) overlay.value = 'done'
    else start(level.value + 1)
  }
}

const left = computed(() => {
  const used = Array(10).fill(0)
  cells.value.forEach((v) => v && used[v]++)
  return used.map((c) => (c ? 9 - c : 9))
})

const overlayText = computed(
  () => ({ win: '本关通过，即将进入下一关', over: '生命耗尽', done: '恭喜通关全部 24 关！' })[overlay.value] || ''
)

function cellClass(i) {
  const cur = sel.value
  const d = cur >= 0 ? cells.value[cur] : 0
  return {
    sel: i === cur,
    related:
      cur >= 0 &&
      i !== cur &&
      (Math.floor(i / 9) === Math.floor(cur / 9) || i % 9 === cur % 9 || boxOf(i) === boxOf(cur)),
    same: d > 0 && cells.value[i] === d,
    mine: mine.value[i],
    shake: shake.value === i,
  }
}

function place(i, n) {
  if (i < 0 || given.value[i] || overlay.value) return
  if (n === answer.value[i]) {
    cells.value[i] = n
    given.value[i] = true
    mine.value[i] = true
    save()
    if (given.value.every(Boolean)) finish()
    return
  }
  lives.value -= 1
  save()
  shake.value = i
  setTimeout(() => {
    if (shake.value === i) shake.value = -1
  }, 320)
  if (lives.value === 0) overlay.value = 'over'
}

function finish() {
  if (level.value === LEVELS - 1) {
    overlay.value = 'done'
    return
  }
  overlay.value = 'win'
  setTimeout(() => start(level.value + 1), 900)
}

const onKey = (e) => {
  if (/^[1-9]$/.test(e.key)) place(sel.value, Number(e.key))
  if (e.key === 'Escape') sel.value = -1
}

onMounted(() => {
  restore()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.sg {
  --ln: var(--vp-c-divider, rgba(30, 34, 42, 0.14));
  --lnb: var(--vp-c-text, #23272f);
  --card: var(--vp-c-bg, #fff);
  --card2: var(--vp-c-bg-alt, #f4f6f9);
  --given: var(--vp-c-text, #23272f);
  --mine: #2f7fe0;
  --tint: 47, 127, 224;
  max-width: 560px;
  margin: 1.5rem auto 2.5rem;
  padding: 18px;
  border-radius: 20px;
  background: var(--card);
  border: 1px solid var(--ln);
  box-shadow: 0 12px 32px rgba(23, 33, 51, 0.12);
}

.sg-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--given); }
.sg-level { font-size: 14px; font-weight: 600; letter-spacing: 0.3px; }
.sg-level b { font-size: 20px; color: var(--mine); }
.sg-lives { font-size: 18px; letter-spacing: 2px; }
.sg-heart { display: inline-block; color: #e5484d; transition: transform 0.25s, opacity 0.25s; }
.sg-heart.off { opacity: 0.22; transform: scale(0.78); }
.sg-retry { border: 1px solid var(--ln); background: var(--card2); color: inherit; border-radius: 999px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
.sg-retry:hover { border-color: var(--mine); color: var(--mine); }
.sg-track { height: 6px; margin: 12px 0 14px; border-radius: 999px; background: var(--card2); overflow: hidden; }
.sg-track i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #4c9bff, #1a6fd4); transition: width 0.35s ease; }

.sg-board { position: relative; width: 100%; max-width: 480px; margin: 0 auto; aspect-ratio: 1 / 1; border: 2px solid var(--lnb); border-radius: 10px; overflow: hidden; background: var(--card); }
.sg-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.sg-lines .thin { fill: none; stroke: var(--ln); stroke-width: 1; vector-effect: non-scaling-stroke; }
.sg-lines .bold { fill: none; stroke: var(--lnb); stroke-width: 2; vector-effect: non-scaling-stroke; }
.sg-cells { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(9, 1fr); grid-template-rows: repeat(9, 1fr); }
.sg-cell { display: flex; align-items: center; justify-content: center; padding: 0; border: 0; background: transparent; color: var(--given); font: inherit; font-weight: 500; font-size: clamp(15px, 3.6vw, 24px); cursor: pointer; transition: background 0.15s; -webkit-tap-highlight-color: transparent; }
.sg-cell.related { background: rgba(var(--tint), 0.08); }
.sg-cell.same { background: rgba(var(--tint), 0.18); }
.sg-cell.sel { background: rgba(var(--tint), 0.26); box-shadow: inset 0 0 0 2px var(--mine); }
.sg-cell.mine { color: var(--mine); animation: sg-pop 0.18s ease-out; }
.sg-cell.shake { color: #e5484d; animation: sg-shake 0.3s; }
@keyframes sg-pop { from { transform: scale(0.6); opacity: 0.4; } }
@keyframes sg-shake { 25%, 75% { transform: translateX(-3px); } 50% { transform: translateX(3px); } }

.sg-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 0 16px; text-align: center; color: var(--given); backdrop-filter: blur(2px); background: var(--card); background: color-mix(in srgb, var(--card) 88%, transparent); }
.sg-overlay strong { font-size: clamp(16px, 4.6vw, 22px); }
.sg-cta { border: 0; border-radius: 999px; padding: 10px 22px; font-size: 14px; color: #fff; cursor: pointer; background: linear-gradient(135deg, #4c9bff, #1a6fd4); box-shadow: 0 6px 16px rgba(26, 111, 212, 0.35); }
.sg-fade-enter-active, .sg-fade-leave-active { transition: opacity 0.2s; }
.sg-fade-enter-from, .sg-fade-leave-to { opacity: 0; }

.sg-pad { display: grid; grid-template-columns: repeat(9, 1fr); gap: 5px; margin-top: 14px; }
.sg-key { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 6px 0; border: 1px solid var(--ln); border-radius: 10px; background: var(--card2); color: var(--given); cursor: pointer; transition: transform 0.12s, border-color 0.12s, color 0.12s; }
.sg-key b { font-size: clamp(15px, 3.4vw, 20px); line-height: 1; }
.sg-key small { font-size: 10px; line-height: 1; opacity: 0.55; }
.sg-key:hover:not(:disabled) { border-color: var(--mine); color: var(--mine); transform: translateY(-1px); }
.sg-key:disabled { opacity: 0.35; cursor: default; }
.sg-tip { margin: 12px 2px 0; font-size: 12.5px; line-height: 1.7; color: rgba(120, 130, 145, 1); }

@media (max-width: 420px) {
  .sg { padding: 12px; border-radius: 16px; }
  .sg-key { padding: 5px 0; }
  .sg-key small { display: none; }
}
</style>

<style>
html[data-theme='dark'] .sg { --mine: #7cb0ff; --tint: 124, 176, 255; }
@media (prefers-color-scheme: dark) {
  html:not([data-theme='light']) .sg { --mine: #7cb0ff; --tint: 124, 176, 255; }
}
</style>
