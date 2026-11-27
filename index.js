/**
 * dsh-reed-pet —— 苇草桌宠（宿主半边）
 *
 * 这是要替代 dsh-whale-widget 的独立插件：余额、今日已用、峰谷、预算、
 * 每轮消耗全部自己算，不再依赖鲸鱼写下的数据文件（只在首次启动时把旧账本
 * 迁移过来）。
 *
 * 职责：
 *   1. 按白名单吐出打包好的动画资源；
 *   2. 下发元数据（尺寸、各状态时长、默认台词）；
 *   3. 读 DSH 凭据里的 DeepSeek API key，直接查 /user/balance，记余额观测账本；
 *   4. 监听会话 usage，按模型单价与峰谷算每轮消耗；
 *   5. 保存设置（台词、预算、预警线、每轮提示）到 ~/.dsh/dsh-reed-pet.json。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import dns from 'node:dns'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

try { dns.setDefaultResultOrder('ipv4first') } catch {}

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)))
const ASSETS_DIR = path.join(PACKAGE_ROOT, 'assets')
const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
const CONFIG_FILE = path.join(DSH_HOME, 'dsh-reed-pet.json')
const LEDGER_FILE = path.join(DSH_HOME, 'dsh-reed-pet-usage.json')
const VOICE_DIR = path.join(DSH_HOME, 'reed-pet-voices')
const SPRITE_DIR = path.join(DSH_HOME, 'reed-pet-sprites')
const WHALE_LEDGER = path.join(DSH_HOME, '.dshw-usage.json')
const ROUTE = '/dsh-reed-pet'
const VERSION = '1.0.1'

const BALANCE_URL = 'https://api.deepseek.com/user/balance'

const DEFAULT_LINES = [
  '在。',
  '别戳。',
  '……火还没灭。',
  '今天的账，我记着。',
  '你回来了。',
  '安静一会儿。',
  '别走太远。',
  '还要继续吗？',
  '这里，我守着。',
  '慢一点，不赶。',
  '……又见面了。',
  '累的话，靠一会儿。',
]

// 峰谷规则与 dsh-whale-widget 同源：工作日 9–12、14–18 为峰时；周末与法定节假日全天谷价。
// ⚠️ 每年 11 月国务院发布次年安排后，要在这里补下一年的节假日日期。
const PEAK_HOURS = [[9, 12], [14, 18]]
const WEEKEND_VALLEY_FROM_SEC = Math.floor(Date.UTC(2026, 7, 22, 16, 0, 0) / 1000) // 北京时间 2026-08-23 00:00
const HOLIDAY_VALLEY_FROM_SEC = Math.floor(Date.UTC(2026, 8, 18, 16, 0, 0) / 1000) // 北京时间 2026-09-19 00:00
const HOLIDAY_VALLEY = new Set([
  '2026-01-01', '2026-01-02', '2026-01-03',
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
  '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  '2026-04-04', '2026-04-05', '2026-04-06',
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  '2026-06-19', '2026-06-20', '2026-06-21',
  '2026-09-25', '2026-09-26', '2026-09-27',
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04',
  '2026-10-05', '2026-10-06', '2026-10-07',
])

// DeepSeek 单价（元 / 百万 token；数组下标 0 = 谷价，1 = 峰价），与鲸鱼内置表一致。
const FLASH_PRICE = { hit: [0.02, 0.04], miss: [1, 2], out: [4, 8] }
const PRO_PRICE = { hit: [0.15, 0.3], miss: [4.5, 9], out: [13.5, 27] }

const MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
}

// 允许导入的语音格式。扩展名由 mime 或原文件名决定，文件内容按 base64 原样落盘。
const VOICE_EXT_BY_MIME = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
}
const VOICE_MIME_BY_EXT = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
}
const VOICE_FILE_RE = /^v_[a-f0-9]{8,24}\.(mp3|wav|ogg|webm|m4a|aac|flac)$/
const MAX_VOICE_BYTES = 12 * 1024 * 1024
const MAX_VOICE_BODY = 20 * 1024 * 1024

// 可替换的小人形象：状态名固定，素材由用户自己导入。
const SPRITE_STATES = ['default', 'relax', 'move', 'sit', 'sleep', 'interact', 'special']
const SPRITE_EXT_BY_MIME = {
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/png': 'png',
  'image/apng': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
}
const SPRITE_MIME_BY_EXT = {
  gif: 'image/gif',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}
const SPRITE_FILE_RE = /^s_[a-z]+_[a-f0-9]{8,24}\.(gif|webp|png|jpe?g)$/
// 450 帧的 special 动图可以到几十 MB：形象走二进制 body，单张上限 160MB。
const MAX_SPRITE_BYTES = 160 * 1024 * 1024
const MAX_SPRITE_BODY = 220 * 1024 * 1024

export const inject = ['webServer', 'credentials']

/* ------------------------------------------------------------------ 时间 */

function pad2(value) { return String(value).padStart(2, '0') }

function beijingDay(timeMs = Date.now()) {
  const d = new Date(timeMs + 8 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

function bjClock(timeSec) {
  const d = new Date(timeSec * 1000 + 8 * 3600 * 1000)
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

function isPeakTime(timeSec) {
  const n = Number(timeSec)
  if (!Number.isFinite(n)) return false
  const bj = new Date(n * 1000 + 8 * 3600 * 1000)
  if (n >= WEEKEND_VALLEY_FROM_SEC) {
    const dow = bj.getUTCDay()
    if (dow === 0 || dow === 6) return false
  }
  if (n >= HOLIDAY_VALLEY_FROM_SEC && HOLIDAY_VALLEY.has(bj.toISOString().slice(0, 10))) return false
  const hour = bj.getUTCHours()
  return PEAK_HOURS.some(([start, end]) => hour >= start && hour < end)
}

function nextPeakChangeAt(timeSec) {
  const n = Number(timeSec)
  if (!Number.isFinite(n)) return null
  const current = isPeakTime(n)
  const day0 = Math.floor((n + 8 * 3600) / 86400) * 86400
  for (let d = 0; d <= 12; d += 1) {
    for (const edge of [0, 9, 12, 14, 18]) {
      const candidate = day0 + d * 86400 + edge * 3600 - 8 * 3600
      if (candidate <= n + 1) continue
      if (isPeakTime(candidate) !== current) return candidate
    }
  }
  return null
}

/* ------------------------------------------------------------------ 账本 */

function freshLedger() {
  return {
    version: 1,
    day: beijingDay(),
    opening: null,
    last: null,
    lastAt: 0,
    currency: 'CNY',
    history: {},
    lastTurn: null,
    turnSeq: 0,
    events: [],
  }
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** 首次启动时把鲸鱼的账本迁移过来，之后完全独立。 */
function migrateFromWhale() {
  if (fs.existsSync(LEDGER_FILE)) return null
  const old = readJsonFile(WHALE_LEDGER)
  if (!old || typeof old !== 'object') return null
  const ledger = freshLedger()
  const opening = Number(old.dayStart)
  const last = Number(old.lastBalance)
  ledger.day = typeof old.date === 'string' ? old.date : beijingDay()
  ledger.opening = Number.isFinite(opening) ? opening : null
  ledger.last = Number.isFinite(last) ? last : null
  ledger.lastAt = Date.now()
  if (old.history && typeof old.history === 'object') {
    for (const [day, value] of Object.entries(old.history)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Number(value))) ledger.history[day] = Number(value)
    }
  }
  try { fs.writeFileSync(LEDGER_FILE, JSON.stringify(ledger, null, 2), 'utf8') } catch {}
  return ledger
}

function readLedger() {
  const parsed = readJsonFile(LEDGER_FILE)
  if (!parsed || typeof parsed !== 'object') {
    const migrated = migrateFromWhale()
    if (migrated) return migrated
    return freshLedger()
  }
  const ledger = Object.assign(freshLedger(), parsed)
  if (!ledger.history || typeof ledger.history !== 'object') ledger.history = {}
  if (!Array.isArray(ledger.events)) ledger.events = []
  return ledger
}

function writeLedger(ledger) {
  try {
    const tmp = LEDGER_FILE + '.tmp'
    fs.mkdirSync(DSH_HOME, { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(ledger, null, 2), 'utf8')
    fs.renameSync(tmp, LEDGER_FILE)
  } catch {}
}

function todayUsageOf(ledger, day = beijingDay()) {
  if (ledger.day !== day) return 0
  if (ledger.opening !== null && ledger.last !== null) {
    return Math.max(0, Number((ledger.opening - ledger.last).toFixed(6)))
  }
  const fromEvents = ledger.events
    .filter((item) => item && beijingDay(item.ts) === day)
    .reduce((sum, item) => sum + (Number(item.cost) || 0), 0)
  return Number(fromEvents.toFixed(6))
}

/** 记录一次余额观测；跨天时结算前一天，充值（余额上升）时抬高基准。 */
function observeBalance(balance, currency, ledger = readLedger()) {
  const day = beijingDay()
  if (ledger.day !== day) {
    if (ledger.last !== null) ledger.history[ledger.day] = todayUsageOf(ledger, ledger.day)
    const cutoff = Date.now() - 60 * 86400 * 1000
    for (const key of Object.keys(ledger.history)) {
      if (Date.parse(key + 'T00:00:00+08:00') < cutoff) delete ledger.history[key]
    }
    ledger.day = day
    ledger.opening = balance
  } else if (ledger.opening === null || ledger.last === null) {
    ledger.opening = balance
  } else if (balance > ledger.last + 0.000001) {
    // 充值：保持“今日已用”不变
    const used = Math.max(0, ledger.opening - ledger.last)
    ledger.opening = balance - used
  }
  ledger.last = balance
  ledger.currency = currency || ledger.currency || 'CNY'
  ledger.lastAt = Date.now()
  writeLedger(ledger)
  return ledger
}

/* ---------------------------------------------------------------- 每轮消耗 */

function priceFor(model) {
  const name = String(model || '').toLowerCase()
  if (name.includes('pro')) return PRO_PRICE
  return FLASH_PRICE
}

function round6(value) {
  return Number(Number(value || 0).toFixed(6))
}

function costOfUsage(usage, model, timeSec) {
  if (!usage || typeof usage !== 'object') return { cost: 0, tokens: 0 }
  const peak = isPeakTime(timeSec) ? 1 : 0
  const price = priceFor(model)
  const cache = Number(usage.cacheReadTokens) || 0
  const input = Number(usage.inputTokens) || 0
  const output = Number(usage.outputTokens) || 0
  const cost = (cache / 1e6) * price.hit[peak]
    + (input / 1e6) * price.miss[peak]
    + (output / 1e6) * price.out[peak]
  return { cost: round6(cost), tokens: cache + input + output }
}

/* ---------------------------------------------------------------- 设置 */

function defaultVoices() {
  return { clips: [], bootVoiceId: '', volume: 0.9 }
}

function defaultConfig() {
  return {
    lines: DEFAULT_LINES.map((text) => ({ text, voiceId: '' })),
    budget: 10,
    budgetOn: true,
    alertBelow: 5,
    alertOn: true,
    turnBubble: true,
    voices: defaultVoices(),
    sprites: {},
    theme: defaultTheme(),
    position: { dx: 0, dy: 0 },
  }
}

function defaultTheme() {
  return { accent: '', surface: '', ink: '' }
}

function normalizeColor(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : ''
}

function normalizeTheme(input) {
  const source = input && typeof input === 'object' ? input : {}
  return {
    accent: normalizeColor(source.accent),
    surface: normalizeColor(source.surface),
    ink: normalizeColor(source.ink),
  }
}

function normalizePosition(input) {
  const source = input && typeof input === 'object' ? input : {}
  return {
    dx: Math.round(numberOr(source.dx, 0, -10000, 10000)),
    dy: Math.round(numberOr(source.dy, 0, -10000, 10000)),
  }
}

function clampName(value, max) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .slice(0, max)
}

function normalizeClip(input) {
  if (!input || typeof input !== 'object') return null
  const id = String(input.id || '')
  const file = String(input.file || '')
  if (!/^[a-z0-9_-]{1,60}$/i.test(id)) return null
  if (!VOICE_FILE_RE.test(file)) return null
  const ext = file.split('.').pop().toLowerCase()
  return {
    id,
    name: clampName(input.name, 80) || file,
    file,
    mime: VOICE_MIME_BY_EXT[ext] || 'application/octet-stream',
    size: Math.max(0, Number(input.size) || 0),
    at: Number(input.at) || Date.now(),
  }
}

function normalizeVoices(input) {
  const source = input && typeof input === 'object' ? input : {}
  const clips = []
  const seenClip = new Set()
  const seenFile = new Set()
  for (const item of Array.isArray(source.clips) ? source.clips : []) {
    const clip = normalizeClip(item)
    if (!clip || seenClip.has(clip.id) || seenFile.has(clip.file)) continue
    seenClip.add(clip.id)
    seenFile.add(clip.file)
    clips.push(clip)
    if (clips.length >= 300) break
  }
  const clipIds = new Set(clips.map((clip) => clip.id))
  // 旧版有“语音组”，这里只在组里恰好一条语音时把它折成那条台词的具体语音。
  const legacy = legacyVoiceMap(source, clips)
  let bootVoiceId = String(source.bootVoiceId || '')
  if (!clipIds.has(bootVoiceId)) bootVoiceId = ''
  if (!bootVoiceId && legacy.has(String(source.bootGroupId || ''))) {
    bootVoiceId = legacy.get(String(source.bootGroupId))
  }
  const volumeRaw = Number(source.volume)
  return {
    clips,
    bootVoiceId,
    volume: Number.isFinite(volumeRaw) ? Math.min(1, Math.max(0, volumeRaw)) : 0.9,
  }
}

function legacyVoiceMap(source, clips) {
  const map = new Map()
  const valid = new Set((clips || []).map((clip) => clip.id))
  const groups = source && Array.isArray(source.groups) ? source.groups : []
  for (const group of groups) {
    if (!group || typeof group !== 'object') continue
    const id = String(group.id || '')
    if (!id) continue
    const ids = (Array.isArray(group.clipIds) ? group.clipIds : [])
      .map(String)
      .filter((clipId) => valid.has(clipId))
    if (ids.length === 1) map.set(id, ids[0])
  }
  return map
}

function normalizeSprites(input) {
  const source = input && typeof input === 'object' ? input : {}
  const sprites = {}
  for (const state of SPRITE_STATES) {
    const item = source[state]
    if (!item || typeof item !== 'object') continue
    const file = String(item.file || '')
    if (!SPRITE_FILE_RE.test(file)) continue
    const ext = file.split('.').pop().toLowerCase()
    sprites[state] = {
      file,
      name: clampName(item.name, 80) || file,
      mime: SPRITE_MIME_BY_EXT[ext] || 'application/octet-stream',
      at: Number(item.at) || Date.now(),
      duration: Math.max(0, Math.min(600000, Number(item.duration) || 0)),
      loops: item.loops === true,
    }
  }
  return sprites
}

function normalizeLines(input, voices, legacy) {
  if (!Array.isArray(input)) return null
  const validClips = new Set(((voices && voices.clips) || []).map((clip) => clip.id))
  const legacyMap = legacy instanceof Map ? legacy : new Map()
  const lines = []
  for (const item of input) {
    const text = typeof item === 'string'
      ? clampName(item, 200)
      : (item && typeof item === 'object' ? clampName(item.text, 200) : '')
    if (!text) continue
    let voiceId = item && typeof item === 'object' ? String(item.voiceId || '') : ''
    if (!validClips.has(voiceId)) {
      const legacyGroup = item && typeof item === 'object' ? String(item.groupId || '') : ''
      voiceId = legacyMap.has(legacyGroup) ? legacyMap.get(legacyGroup) : ''
    }
    lines.push({ text, voiceId })
    if (lines.length >= 300) break
  }
  return lines
}

function numberOr(value, fallback, min, max) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

let configCache = null
let configCacheAt = 0

function readConfig() {
  const now = Date.now()
  if (configCache && now - configCacheAt < 1500) return configCache
  const base = defaultConfig()
  const stored = readJsonFile(CONFIG_FILE)
  const voices = stored && stored.voices ? normalizeVoices(stored.voices) : base.voices
  const legacy = stored && stored.voices ? legacyVoiceMap(stored.voices, voices.clips) : new Map()
  const storedLines = stored && stored.lines !== undefined ? normalizeLines(stored.lines, voices, legacy) : null
  const config = {
    lines: storedLines && storedLines.length > 0 ? storedLines : base.lines,
    budget: stored ? numberOr(stored.budget, base.budget, 0, 1000000) : base.budget,
    budgetOn: stored && typeof stored.budgetOn === 'boolean' ? stored.budgetOn : base.budgetOn,
    alertBelow: stored ? numberOr(stored.alertBelow, base.alertBelow, 0, 1000000) : base.alertBelow,
    alertOn: stored && typeof stored.alertOn === 'boolean' ? stored.alertOn : base.alertOn,
    turnBubble: stored && typeof stored.turnBubble === 'boolean' ? stored.turnBubble : base.turnBubble,
    voices,
    sprites: stored ? normalizeSprites(stored.sprites) : {},
    theme: stored ? normalizeTheme(stored.theme) : defaultTheme(),
    position: stored ? normalizePosition(stored.position) : { dx: 0, dy: 0 },
  }
  configCache = config
  configCacheAt = now
  return config
}

function persistConfig(config) {
  const tmp = CONFIG_FILE + '.tmp'
  fs.mkdirSync(DSH_HOME, { recursive: true })
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8')
  fs.renameSync(tmp, CONFIG_FILE)
  configCache = config
  configCacheAt = Date.now()
  if (metaCache) metaCache.lines = config.lines.map((line) => line.text)
  return config
}

function writeConfig(input) {
  const current = readConfig()
  const lines = input && input.lines !== undefined
    ? normalizeLines(input.lines, current.voices)
    : current.lines
  if (lines === null) throw new Error('lines 必须是台词数组')
  if (lines.length === 0) throw new Error('台词至少保留一条')
  return persistConfig({
    ...current,
    lines,
    budget: numberOr(input && input.budget, current.budget, 0, 1000000),
    budgetOn: input && typeof input.budgetOn === 'boolean' ? input.budgetOn : current.budgetOn,
    alertBelow: numberOr(input && input.alertBelow, current.alertBelow, 0, 1000000),
    alertOn: input && typeof input.alertOn === 'boolean' ? input.alertOn : current.alertOn,
    turnBubble: input && typeof input.turnBubble === 'boolean' ? input.turnBubble : current.turnBubble,
    theme: input && input.theme !== undefined ? normalizeTheme(input.theme) : current.theme,
    position: input && input.position !== undefined ? normalizePosition(input.position) : current.position,
  })
}

function writeVoices(voices) {
  const current = readConfig()
  const nextVoices = normalizeVoices(voices)
  return persistConfig({
    ...current,
    voices: nextVoices,
    lines: normalizeLines(current.lines, nextVoices) || current.lines,
  })
}

function writeSprites(sprites) {
  const current = readConfig()
  const saved = persistConfig({ ...current, sprites: normalizeSprites(sprites) })
  if (metaCache) {
    const map = {}
    for (const [state, info] of Object.entries(saved.sprites)) {
      map[state] = Object.assign({}, info, { url: `${ROUTE}/sprite/${info.file}` })
    }
    metaCache.sprites = map
  }
  return saved
}

/* ------------------------------------------------------- GIF 浅色底透明化 */// PRTS 的基建 GIF 是“整块 #F2F2F2 背景”的普通 GIF，浏览器不会把它当透明。
// 这里直接改调色板透明度标记：把接近 #F2F2F2 的那个调色板项声明为透明，
// 并把每帧 disposal 改成 2（画完还原为透明背景），避免旧帧残影。
// 只动 GIF 头部/控制块，不解码、不重编码，450 帧也很快。

function gifSkipSubBlocks(buf, pos) {
  let p = pos
  while (p < buf.length) {
    const size = buf[p]
    p += 1
    if (size === 0) return p
    p += size
    if (p > buf.length) break
  }
  throw new Error('gif sub-blocks broken')
}

function gifImageEnd(buf, pos) {
  if (pos + 10 > buf.length) throw new Error('gif image broken')
  const packed = buf[pos + 9]
  let p = pos + 10
  if (packed & 0x80) p += (2 << (packed & 0x07)) * 3
  if (p >= buf.length) throw new Error('gif image broken')
  p += 1
  return gifSkipSubBlocks(buf, p)
}

function gifPaletteTransparentIndex(buf, start, count) {
  const end = start + count * 3
  if (end > buf.length) return -1
  let best = -1
  let bestScore = Infinity
  for (let i = 0; i < count; i += 1) {
    const r = buf[start + i * 3]
    const g = buf[start + i * 3 + 1]
    const b = buf[start + i * 3 + 2]
    if (r < 236 || g < 236 || b < 236) continue
    if (r > 250 || g > 250 || b > 250) continue
    const score = Math.abs(r - 242) + Math.abs(g - 242) + Math.abs(b - 242)
    if (score < bestScore) { bestScore = score; best = i }
  }
  return bestScore <= 15 ? best : -1
}

function gifMakeBackgroundTransparent(buffer) {
  const original = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || [])
  try {
    if (original.length < 13) return { bytes: original, changed: false, note: '' }
    const sig = original.toString('ascii', 0, 6)
    if (sig !== 'GIF87a' && sig !== 'GIF89a') return { bytes: original, changed: false, note: '' }
    const hasGCT = Boolean(original[10] & 0x80)
    const gctCount = hasGCT ? 2 << (original[10] & 0x07) : 0
    const gctStart = 13
    const gctEnd = gctStart + gctCount * 3
    if (gctEnd > original.length) return { bytes: original, changed: false, note: '' }
    const gctIndex = hasGCT ? gifPaletteTransparentIndex(original, gctStart, gctCount) : -1
    let pos = gctEnd
    let pendingGCE = -1
    let changed = false
    const patches = []
    while (pos < original.length) {
      const marker = original[pos]
      if (marker === 0x3B) break
      if (marker === 0x21) {
        const label = original[pos + 1]
        if (label === 0xF9) {
          if (pos + 8 > original.length) return { bytes: original, changed: false, note: '' }
          pendingGCE = pos
          pos += 8
        } else {
          pos = gifSkipSubBlocks(original, pos + 2)
        }
        continue
      }
      if (marker !== 0x2C) return { bytes: original, changed: false, note: '' }
      const packed = original[pos + 9]
      let index = -1
      if (packed & 0x80) {
        const lctCount = 2 << (packed & 0x07)
        index = gifPaletteTransparentIndex(original, pos + 10, lctCount)
      } else {
        index = gctIndex
      }
      if (index < 0) return { bytes: original, changed: false, note: '' }
      if (pendingGCE < 0) return { bytes: original, changed: false, note: '' }
      patches.push([pendingGCE, index])
      pendingGCE = -1
      pos = gifImageEnd(original, pos)
    }
    if (patches.length === 0) return { bytes: original, changed: false, note: '' }
    const out = Buffer.from(original)
    for (const [gce, index] of patches) {
      const packed = out[gce + 3]
      if (!(packed & 0x01) || out[gce + 6] !== index || ((packed >> 2) & 0x07) !== 2) changed = true
      out[gce + 3] = (packed & 0x02) | 0x08 | 0x01
      out[gce + 6] = index
    }
    if (!changed) return { bytes: original, changed: false, note: 'GIF 本身带透明通道，保持原样' }
    return { bytes: out, changed: true, note: '已把近白的纯色底改成透明（GIF）' }
  } catch (error) {
    if (process.env.DSH_REED_DEBUG) console.error('[reed-pet] gif transparency failed:', error)
    return { bytes: original, changed: false, note: '' }
  }
}

/* ---------------------------------------------------------------- 余额服务 */

function pickBalanceInfo(infos) {
  if (!Array.isArray(infos) || infos.length === 0) return null
  const num = (item) => (item && item.total_balance !== undefined ? Number(item.total_balance) : NaN)
  return infos.find((item) => item && item.currency === 'CNY' && num(item) > 0)
    || infos.find((item) => num(item) > 0)
    || infos.find((item) => item && item.currency === 'CNY')
    || infos[0]
}

function makeBalanceService(ctx) {
  let cache = null
  let cacheAt = 0
  let inflight = null

  async function resolveKey() {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const cred = await ctx.credentials.resolve('DEEPSEEK_API_KEY')
        if (cred && cred.value) return String(cred.value)
      } catch {}
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500))
    }
    return ''
  }

  async function fetchFresh(key) {
    let lastError = null
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let response
      try {
        response = await fetch(BALANCE_URL, {
          headers: { Authorization: 'Bearer ' + key },
          signal: AbortSignal.timeout(8000),
        })
      } catch (error) {
        lastError = error
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500))
        continue
      }
      if (!response.ok) {
        lastError = new Error('HTTP ' + response.status)
        if (response.status < 500) break
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500))
        continue
      }
      let data
      try {
        data = await response.json()
      } catch {
        return { ok: false, error: '余额接口返回不是合法 JSON' }
      }
      const info = pickBalanceInfo(data && data.balance_infos)
      const total = info ? Number(info.total_balance) : NaN
      if (!Number.isFinite(total)) return { ok: false, error: '余额接口返回结构异常' }
      return { ok: true, total, currency: String(info.currency || 'CNY') }
    }
    return { ok: false, error: '余额接口请求失败: ' + String((lastError && lastError.message) || lastError).slice(0, 160) }
  }

  /** DSH 账号登录态的余额路：只有登录用户没有 API key 时才会用到。 */
  async function fetchAccountBalance() {
    let account = null
    try {
      account = typeof ctx.get === 'function' ? ctx.get('deepseekAccount') : null
    } catch {
      account = null
    }
    if (!account || typeof account.getBalance !== 'function') return null
    let result
    try {
      result = await account.getBalance({
        version: String(process.env.DSH_CLIENT_VERSION || process.env.DSH_VERSION || '') || 'unknown',
        locale: String(process.env.DSH_LOCALE || '') || 'zh_CN',
        timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
      })
    } catch {
      return null
    }
    if (!result || result.status !== 'ready') return null
    const num = (value) => {
      const n = Number(value)
      return Number.isFinite(n) ? n : null
    }
    const wallets = []
    for (const list of [result.value, result.bonusWallets]) {
      if (!Array.isArray(list)) continue
      for (const wallet of list) {
        if (!wallet || num(wallet.balance) === null) continue
        wallets.push({ balance: num(wallet.balance), currency: String(wallet.currency || 'CNY').toUpperCase() })
      }
    }
    if (wallets.length === 0) return null
    const nonzero = wallets.filter((wallet) => wallet.balance > 0)
    const pick = nonzero.find((wallet) => wallet.currency === 'CNY') || nonzero[0]
      || wallets.find((wallet) => wallet.currency === 'CNY') || wallets[0]
    const currency = pick.currency
    const total = wallets
      .filter((wallet) => wallet.currency === currency)
      .reduce((sum, wallet) => sum + wallet.balance, 0)
    return { ok: true, total: Number(total.toFixed(6)), currency, account: true }
  }

  async function fetchAccountWithTimeout() {
    try {
      return await Promise.race([
        fetchAccountBalance(),
        new Promise((resolve) => setTimeout(() => resolve(null), 6000)),
      ])
    } catch {
      return null
    }
  }

  return async function getBalance(force) {
    if (!force && cache && Date.now() - cacheAt < 45000) return cache
    if (inflight) return inflight
    inflight = (async () => {
      const key = await resolveKey()
      let fresh = key ? await fetchFresh(key) : { ok: false, error: '未配置 DEEPSEEK_API_KEY' }
      if (!fresh.ok) {
        const account = await fetchAccountWithTimeout()
        if (account) fresh = account
      }
      let result
      if (fresh.ok) {
        observeBalance(fresh.total, fresh.currency)
        result = { ok: true, totalBalance: fresh.total, currency: fresh.currency, stale: false, source: fresh.account ? 'account' : 'apikey' }
      } else {
        const ledger = readLedger()
        result = ledger.last !== null
          ? { ok: true, totalBalance: ledger.last, currency: ledger.currency || 'CNY', stale: true, error: fresh.error }
          : { ok: false, error: fresh.error }
      }
      cache = result
      cacheAt = Date.now()
      return result
    })()
    try {
      return await inflight
    } finally {
      inflight = null
    }
  }
}

/* ---------------------------------------------------------------- 元数据 */

function readPetManifest() {
  const raw = fs.readFileSync(path.join(ASSETS_DIR, 'pet.json'), 'utf8')
  const pet = JSON.parse(raw)
  const assets = {}
  for (const [key, value] of Object.entries(pet.assets || {})) {
    const file = String(value.file || '')
    if (!/^[a-z0-9_-]+\.(webp|png)$/i.test(file)) continue
    assets[key] = Object.assign({}, value, { url: `${ROUTE}/asset/${file}?v=${VERSION}` })
  }
  return { assets, scale: pet.scale, charPx: pet.charPx }
}

let metaCache = null
function metaPayload() {
  if (metaCache) return metaCache
  const manifest = readPetManifest()
  const config = readConfig()
  const sprites = {}
  for (const [state, info] of Object.entries(config.sprites || {})) {
    sprites[state] = Object.assign({}, info, { url: `${ROUTE}/sprite/${info.file}` })
  }
  metaCache = {
    ok: true,
    version: VERSION,
    assets: manifest.assets,
    lines: config.lines.map((line) => line.text),
    voices: config.voices,
    sprites,
    display: {
      scale: 1.5,
      sitOffsetRatio: 0.23,
    },
    timings: {
      lookAround: [7000, 15000],
      walkSpeed: 74,
      sitHold: [12000, 30000],
      sleepHold: [20000, 50000],
      specialAfterIdle: 80000,
      bubbleHold: 7000,
      fadeMs: 160,
    },
  }
  return metaCache
}

/* ------------------------------------------------------------------ HTTP */

function loopbackOnly(req) {
  const raw = String((req && req.headers && req.headers.host) || '')
  if (!raw) return true
  const name = raw.startsWith('[') ? raw.slice(0, raw.indexOf(']') + 1) : raw.split(':')[0]
  return ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(name.toLowerCase())
}

function deny(res) {
  res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ ok: false, error: 'loopback only' }))
}

function sendJson(res, obj, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(obj))
}

function readBody(req, maxBytes = 131072) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > maxBytes) {
        reject(new Error('请求体过大'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      total += chunk.length
      if (total > maxBytes) {
        settled = true
        reject(new Error('图片不能超过 ' + Math.round(maxBytes / 1048576) + 'MB'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks))
    })
    req.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function gifDurationInfo(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || [])
  if (buf.length < 13 || buf.toString('ascii', 0, 3) !== 'GIF') return { duration: 0, loops: true }
  const flags = buf[10]
  let p = 13
  if (flags & 0x80) p += 3 * (1 << ((flags & 0x07) + 1))
  let total = 0
  let loopCount = null
  let delay = 0
  while (p < buf.length) {
    const marker = buf[p]
    if (marker === 0x3b) break
    if (marker === 0x21) {
      const label = buf[p + 1]
      if (label === 0xf9) {
        delay = (buf[p + 4] || 0) | ((buf[p + 5] || 0) << 8)
        p = gifSkipSubBlocks(buf, p + 2)
      } else if (label === 0xff) {
        const size = buf[p + 2] || 0
        const name = buf.toString('ascii', p + 3, p + 3 + size)
        if (name.indexOf('NETSCAPE') === 0) {
          const q = p + 3 + size
          if (buf[q] >= 3 && buf[q + 1] === 1) loopCount = (buf[q + 2] || 0) | ((buf[q + 3] || 0) << 8)
        }
        p = gifSkipSubBlocks(buf, p + 3 + size)
      } else {
        p = gifSkipSubBlocks(buf, p + 2)
      }
      continue
    }
    if (marker === 0x2c) {
      total += delay * 10
      delay = 0
      try {
        p = gifImageEnd(buf, p)
      } catch (error) {
        break
      }
      continue
    }
    break
  }
  return { duration: Math.max(0, Math.min(600000, total)), loops: loopCount === 0 }
}

// 给没有 NETSCAPE 循环块的 GIF 补一个无限循环扩展。只插入 19 个字节，
// 不解码、不重编码，帧和时长都保持原样，浏览器就会原生无缝循环。
function gifEnsureLoop(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || [])
  if (buf.length < 14 || buf.toString('ascii', 0, 3) !== 'GIF') return { bytes: buf, added: false }
  const flags = buf[10]
  let p = 13
  if (flags & 0x80) p += 3 * (1 << ((flags & 0x07) + 1))
  if (p >= buf.length) return { bytes: buf, added: false }
  let q = p
  while (q < buf.length) {
    const marker = buf[q]
    if (marker === 0x3b || marker === 0x2c) break
    if (marker !== 0x21 || q + 1 >= buf.length) break
    const label = buf[q + 1]
    if (label === 0xff) {
      const size = buf[q + 2] || 0
      const name = buf.toString('ascii', q + 3, q + 3 + size)
      if (name.indexOf('NETSCAPE') === 0) return { bytes: buf, added: false }
      try { q = gifSkipSubBlocks(buf, q + 3 + size) } catch (error) { break }
    } else if (label === 0xf9) {
      try { q = gifSkipSubBlocks(buf, q + 2) } catch (error) { break }
    } else {
      try { q = gifSkipSubBlocks(buf, q + 2) } catch (error) { break }
    }
  }
  const ext = Buffer.concat([
    Buffer.from([0x21, 0xff, 0x0b]),
    Buffer.from('NETSCAPE2.0', 'ascii'),
    Buffer.from([0x03, 0x01, 0x00, 0x00, 0x00]),
  ])
  return { bytes: Buffer.concat([buf.subarray(0, p), ext, buf.subarray(p)]), added: true }
}


// 这些 GIF 的最后一帧时长是 1000ms，专门用来“停一下”。对循环动作和收尾动作来说，
// 这一秒会被看成卡顿。把最后一帧的 GCE delay 改成 30ms，只动两字节，不解码不重编码。
function gifShortenEndHold(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || [])
  if (buf.length < 14 || buf.toString('ascii', 0, 3) !== 'GIF') return { bytes: buf, changed: false }
  const flags = buf[10]
  let p = 13
  if (flags & 0x80) p += 3 * (1 << ((flags & 0x07) + 1))
  let lastDelay = -1
  while (p < buf.length) {
    const marker = buf[p]
    if (marker === 0x3b) break
    if (marker === 0x21) {
      const label = buf[p + 1]
      if (label === 0xf9) lastDelay = p + 4
      try { p = gifSkipSubBlocks(buf, p + 2) } catch (error) { break }
      continue
    }
    if (marker === 0x2c) {
      try { p = gifImageEnd(buf, p) } catch (error) { break }
      continue
    }
    break
  }
  if (lastDelay < 0 || lastDelay + 1 >= buf.length) return { bytes: buf, changed: false }
  const delay = buf[lastDelay] | (buf[lastDelay + 1] << 8)
  if (delay < 50) return { bytes: buf, changed: false }
  buf[lastDelay] = 3
  buf[lastDelay + 1] = 0
  return { bytes: buf, changed: true }
}

function storeSprite(state, name, mime, bytes) {
  if (!SPRITE_STATES.includes(state)) throw new Error('不支持的桌宠状态')
  if (!bytes || bytes.length === 0) throw new Error('图片内容为空')
  if (bytes.length > MAX_SPRITE_BYTES) throw new Error('单张形象不能超过 160MB')
  const cleanMime = String(mime || '').split(';')[0].trim().toLowerCase()
  const safeName = clampName(name, 80)
  let ext = SPRITE_EXT_BY_MIME[cleanMime]
  if (!ext) {
    const match = /\.([a-z0-9]{2,5})$/i.exec(safeName)
    const guess = match ? match[1].toLowerCase() : ''
    if (!SPRITE_MIME_BY_EXT[guess]) throw new Error('仅支持 gif / webp / png / jpg')
    ext = guess
  }
  // 用户上传的已经是透明底，不再改调色板；GIF 只补一个无限循环标记，
  // 并把真实时长记下来，供客户端收尾/兜底循环用。
  let stored = bytes
  let note = ''
  let motion = { duration: 0, loops: true }
  if (ext === 'gif') {
    const looped = gifEnsureLoop(stored)
    const trimmed = gifShortenEndHold(looped.bytes)
    stored = trimmed.bytes
    motion = gifDurationInfo(stored)
    motion.loops = true
  }
  const id = 's_' + state + '_' + createHash('sha1').update(stored).digest('hex').slice(0, 16)
  const file = id + '.' + ext
  fs.mkdirSync(SPRITE_DIR, { recursive: true })
  fs.writeFileSync(path.join(SPRITE_DIR, file), stored)
  return {
    info: {
      file,
      name: safeName || file,
      mime: SPRITE_MIME_BY_EXT[ext],
      at: Date.now(),
      duration: motion.duration,
      loops: motion.loops,
    },
    note,
  }
}

function ensureStoredSpriteLoops() {
  let cfg
  try { cfg = readConfig() } catch (error) { return }
  const sprites = cfg.sprites || {}
  let changed = false
  for (const [state, info] of Object.entries(sprites)) {
    if (!info || info.mime !== 'image/gif') continue
    try {
      const file = path.join(SPRITE_DIR, path.basename(info.file))
      let buf = fs.readFileSync(file)
      let dirty = false
      const looped = gifEnsureLoop(buf)
      if (looped.added) { buf = looped.bytes; dirty = true }
      const trimmed = gifShortenEndHold(buf)
      if (trimmed.changed) { buf = trimmed.bytes; dirty = true }
      if (dirty) fs.writeFileSync(file, buf)
      const motion = gifDurationInfo(buf)
      if (dirty || info.loops !== true || info.duration !== motion.duration) {
        info.loops = true
        info.duration = motion.duration
        info.at = Date.now()
        changed = true
      }
    } catch (error) {}
  }
  if (changed) {
    try { writeConfig(cfg) } catch (error) {}
  }
}

function serveAsset(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const name = path.basename(url.pathname)
  if (!/^[a-z0-9_-]+\.(webp|png)$/i.test(name)) {
    sendJson(res, { ok: false, error: 'not found' }, 404)
    return
  }
  const file = path.join(ASSETS_DIR, name)
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) throw new Error('not a file')
    const ext = path.extname(name).toLowerCase()
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'public, max-age=86400',
    })
    fs.createReadStream(file).pipe(res)
  } catch {
    sendJson(res, { ok: false, error: 'not found' }, 404)
  }
}

function serveVoice(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const name = path.basename(url.pathname)
  if (!VOICE_FILE_RE.test(name)) {
    sendJson(res, { ok: false, error: 'not found' }, 404)
    return
  }
  const file = path.join(VOICE_DIR, name)
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) throw new Error('not a file')
    const ext = name.split('.').pop().toLowerCase()
    res.writeHead(200, {
      'Content-Type': VOICE_MIME_BY_EXT[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    })
    fs.createReadStream(file).pipe(res)
  } catch {
    sendJson(res, { ok: false, error: 'not found' }, 404)
  }
}

function serveSprite(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const name = path.basename(url.pathname)
  if (!SPRITE_FILE_RE.test(name)) {
    sendJson(res, { ok: false, error: 'not found' }, 404)
    return
  }
  const file = path.join(SPRITE_DIR, name)
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) throw new Error('not a file')
    const ext = name.split('.').pop().toLowerCase()
    res.writeHead(200, {
      'Content-Type': SPRITE_MIME_BY_EXT[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    })
    fs.createReadStream(file).pipe(res)
  } catch {
    sendJson(res, { ok: false, error: 'not found' }, 404)
  }
}

/* ------------------------------------------------------------------ 主体 */

export function apply(ctx) {
  const ws = ctx.webServer
  if (!ws || typeof ws.register !== 'function') return

  try { ensureStoredSpriteLoops() } catch (error) {}

  const getBalance = makeBalanceService(ctx)
  const turnAggs = new Map()

  // 每轮消耗：assistant/message 带真实 usage，turn/end 结算
  ctx.effect(() => ctx.on('session/event', (session, event) => {
    try {
      const sid = session && session.id ? String(session.id) : 'default'
      const type = event && event.type
      const data = event && event.data
      if (!data || typeof data !== 'object') return
      if (type === 'assistant/message') {
        const turn = Number(data.turn)
        const usage = data.usage
        if (!usage || typeof usage !== 'object' || !Number.isFinite(turn)) return
        const model = data.message && data.message.source ? data.message.source.model : ''
        const { cost, tokens } = costOfUsage(usage, model, Math.floor(Date.now() / 1000))
        let agg = turnAggs.get(sid)
        if (!agg || agg.turn !== turn) {
          agg = { turn, cost: 0, tokens: 0 }
          turnAggs.set(sid, agg)
        }
        agg.cost = round6(agg.cost + cost)
        agg.tokens += tokens
        return
      }
      if (type === 'turn/end') {
        const agg = turnAggs.get(sid)
        if (!agg || agg.cost <= 0) return
        turnAggs.delete(sid)
        const ledger = readLedger()
        ledger.turnSeq = (ledger.turnSeq || 0) + 1
        ledger.lastTurn = {
          seq: ledger.turnSeq,
          turn: agg.turn,
          amount: round6(agg.cost),
          tokens: agg.tokens,
          at: Date.now(),
        }
        ledger.events.push({ ts: Date.now(), cost: round6(agg.cost), tokens: agg.tokens })
        if (ledger.events.length > 500) ledger.events = ledger.events.slice(-500)
        writeLedger(ledger)
      }
    } catch {}
  }))

  ctx.effect(() => ws.register({
    kind: 'prefix',
    path: `${ROUTE}/asset`,
    handler(req, res) {
      if (!loopbackOnly(req)) return deny(res)
      serveAsset(req, res)
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/meta.json`,
    handler(req, res) {
      if (!loopbackOnly(req)) return deny(res)
      try {
        sendJson(res, metaPayload())
      } catch (error) {
        sendJson(res, { ok: false, error: String((error && error.message) || error) }, 500)
      }
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/status.json`,
    handler: async (req, res) => {
      if (!loopbackOnly(req)) return deny(res)
      try {
        const force = new URL(req.url || '/', 'http://localhost').searchParams.get('refresh') === '1'
        const balance = await getBalance(force)
        const ledger = readLedger()
        const today = beijingDay()
        const config = readConfig()
        const used = todayUsageOf(ledger, today)
        const nowSec = Math.floor(Date.now() / 1000)
        const peakNow = isPeakTime(nowSec)
        const nextAt = nextPeakChangeAt(nowSec)
        const budget = config.budget
        const budgetOn = config.budgetOn
        const balanceValue = balance && Number.isFinite(Number(balance.totalBalance))
          ? Number(balance.totalBalance) : null
        sendJson(res, {
          ok: balanceValue !== null,
          at: Date.now(),
          balance: balanceValue,
          currency: (balance && balance.currency) || ledger.currency || 'CNY',
          todayUsage: used,
          usageCurrency: ledger.currency || 'CNY',
          day: today,
          stale: Boolean(balance && balance.stale),
          error: balance && !balance.ok ? String(balance.error || '余额读取失败') : (balance && balance.stale ? String(balance.error || '') : ''),
          source: 'deepseek',
          peak: {
            isPeak: peakNow,
            label: peakNow ? '峰时' : '谷时',
            nextChangeAt: nextAt,
            nextChangeLabel: nextAt ? `${bjClock(nextAt)} 转${peakNow ? '谷' : '峰'}` : '',
          },
          budget: {
            on: budgetOn,
            amount: budget,
            used,
            ratio: budgetOn && budget > 0 ? Math.min(1.5, used / budget) : null,
            over: budgetOn && budget > 0 && used >= budget,
            remaining: budgetOn && budget > 0 ? Math.max(0, budget - used) : null,
          },
          alert: {
            on: config.alertOn,
            below: config.alertBelow,
            hit: balanceValue !== null && config.alertOn && balanceValue < config.alertBelow,
          },
          config: {
            budget: config.budget,
            budgetOn: config.budgetOn,
            alertBelow: config.alertBelow,
            alertOn: config.alertOn,
            turnBubble: config.turnBubble,
          },
        })
      } catch (error) {
        sendJson(res, { ok: false, error: String((error && error.message) || error).slice(0, 240) }, 500)
      }
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/last-turn.json`,
    handler(req, res) {
      if (!loopbackOnly(req)) return deny(res)
      const ledger = readLedger()
      const last = ledger.lastTurn
      sendJson(res, {
        ok: true,
        seq: Number(ledger.turnSeq) || 0,
        turn: last ? last.turn : null,
        amount: last ? last.amount : null,
        tokens: last ? last.tokens : null,
        at: last ? last.at : null,
      })
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'prefix',
    path: `${ROUTE}/sprite`,
    handler(req, res) {
      if (!loopbackOnly(req)) return deny(res)
      serveSprite(req, res)
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/sprite/manage`,
    handler: async (req, res) => {
      if (!loopbackOnly(req)) return deny(res)
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST' })
        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }))
        return
      }
      try {
        const url = new URL(req.url || '/', 'http://localhost')
        const rawState = url.searchParams.get('state') || ''
        // 大文件直接走二进制 body，避免 base64 膨胀
        if (rawState) {
          const state = String(rawState)
          const name = String(url.searchParams.get('name') || 'sprite')
          const mime = String(req.headers['content-type'] || '')
          const bytes = await readRawBody(req, MAX_SPRITE_BYTES)
          const stored = storeSprite(state, name, mime, bytes)
          const sprites = readConfig().sprites
          const saved = writeSprites({ ...sprites, [state]: stored.info })
          sendJson(res, { ok: true, sprites: saved.sprites, note: stored.note })
          return
        }

        const input = JSON.parse(await readBody(req, MAX_SPRITE_BODY))
        if (!input || typeof input !== 'object') throw new Error('请求内容无效')
        const action = String(input.action || '')
        const sprites = readConfig().sprites
        let next = sprites
        let note = ''

        if (action === 'uploadSprite') {
          const state = String(input.state || '')
          let data = String(input.data || '')
          const comma = data.indexOf(',')
          if (data.startsWith('data:') && comma > 0) data = data.slice(comma + 1)
          const bytes = Buffer.from(data, 'base64')
          const stored = storeSprite(state, input.name, input.mime, bytes)
          note = stored.note
          next = { ...sprites, [state]: stored.info }
        } else if (action === 'deleteSprite') {
          const state = String(input.state || '')
          const current = sprites[state]
          if (!current) throw new Error('这个状态没有自定义形象')
          try { fs.unlinkSync(path.join(SPRITE_DIR, current.file)) } catch {}
          next = { ...sprites }
          delete next[state]
        } else {
          throw new Error('未知的形象操作')
        }

        const saved = writeSprites(next)
        sendJson(res, { ok: true, sprites: saved.sprites, note })
      } catch (error) {
        sendJson(res, { ok: false, error: String((error && error.message) || error).slice(0, 240) }, 400)
      }
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'prefix',
    path: `${ROUTE}/voice`,
    handler(req, res) {
      if (!loopbackOnly(req)) return deny(res)
      serveVoice(req, res)
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/voice/manage`,
    handler: async (req, res) => {
      if (!loopbackOnly(req)) return deny(res)
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST' })
        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }))
        return
      }
      try {
        const input = JSON.parse(await readBody(req, MAX_VOICE_BODY))
        if (!input || typeof input !== 'object') throw new Error('请求内容无效')
        const action = String(input.action || '')
        const voices = readConfig().voices
        let next = voices

        if (action === 'upload') {
          const mime = String(input.mime || '').toLowerCase()
          let ext = VOICE_EXT_BY_MIME[mime]
          if (!ext) {
            const match = /\.([a-z0-9]{2,5})$/i.exec(String(input.name || ''))
            const guess = match ? match[1].toLowerCase() : ''
            if (!VOICE_MIME_BY_EXT[guess]) throw new Error('仅支持 mp3 / wav / ogg / m4a / aac / webm / flac')
            ext = guess
          }
          let data = String(input.data || '')
          const comma = data.indexOf(',')
          if (data.startsWith('data:') && comma > 0) data = data.slice(comma + 1)
          const bytes = Buffer.from(data, 'base64')
          if (bytes.length === 0) throw new Error('语音文件为空')
          if (bytes.length > MAX_VOICE_BYTES) throw new Error('单个语音不能超过 12MB')
          const id = 'v_' + createHash('sha1').update(bytes).digest('hex').slice(0, 16)
          const file = id + '.' + ext
          fs.mkdirSync(VOICE_DIR, { recursive: true })
          fs.writeFileSync(path.join(VOICE_DIR, file), bytes)
          next = {
            ...voices,
            clips: voices.clips
              .filter((clip) => clip.id !== id)
              .concat([{
                id,
                name: clampName(input.name, 80) || ('语音 ' + id.slice(1, 6)),
                file,
                mime: VOICE_MIME_BY_EXT[ext],
                size: bytes.length,
                at: Date.now(),
              }]),
          }
        } else if (action === 'deleteClip') {
          const id = String(input.id || '')
          const clip = voices.clips.find((item) => item.id === id)
          if (!clip) throw new Error('没有这条语音')
          try { fs.unlinkSync(path.join(VOICE_DIR, clip.file)) } catch {}
          next = {
            ...voices,
            clips: voices.clips.filter((item) => item.id !== id),
            bootVoiceId: voices.bootVoiceId === id ? '' : voices.bootVoiceId,
          }
        } else if (action === 'setBoot') {
          const clipId = String(input.clipId || '')
          next = {
            ...voices,
            bootVoiceId: voices.clips.some((clip) => clip.id === clipId) ? clipId : '',
          }
        } else if (action === 'setVolume') {
          const volume = Number(input.volume)
          next = { ...voices, volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : voices.volume }
        } else {
          throw new Error('未知的语音操作')
        }

        const saved = writeVoices(next)
        sendJson(res, { ok: true, voices: saved.voices })
      } catch (error) {
        sendJson(res, { ok: false, error: String((error && error.message) || error).slice(0, 240) }, 400)
      }
    },
  }))


  // 客户端崩了但是控制台看不到时，让它把错误丢到这里，便于排查
  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/client-error`,
    handler: async (req, res) => {
      if (!loopbackOnly(req)) return deny(res)
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST' })
        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }))
        return
      }
      try {
        const text = await readBody(req, 96000)
        const line = `[${new Date().toISOString()}] ${String(text || '').slice(0, 60000)}\n`
        fs.appendFileSync(path.join(DSH_HOME, 'reed-pet-client-error.log'), line)
        sendJson(res, { ok: true })
      } catch (error) {
        sendJson(res, { ok: false }, 400)
      }
    },
  }))

  ctx.effect(() => ws.register({
    kind: 'exact',
    path: `${ROUTE}/config.json`,
    handler: async (req, res) => {
      if (!loopbackOnly(req)) return deny(res)
      try {
        if (req.method === 'PUT' || req.method === 'POST') {
          const raw = await readBody(req)
          const input = JSON.parse(raw)
          if (!input || typeof input !== 'object') throw new Error('设置内容无效')
          const saved = writeConfig(input)
          sendJson(res, { ok: true, config: saved, lines: saved.lines })
          return
        }
        if (req.method !== undefined && req.method !== 'GET') {
          res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'GET, PUT' })
          res.end(JSON.stringify({ ok: false, error: '不支持的请求方法' }))
          return
        }
        const config = readConfig()
        sendJson(res, { ok: true, config, lines: config.lines })
      } catch (error) {
        sendJson(res, { ok: false, error: String((error && error.message) || error).slice(0, 240) }, 400)
      }
    },
  }))
}

// 迁移放在模块加载时：第一次启动就把鲸鱼账本接过来
migrateFromWhale()

