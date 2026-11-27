/**
 * dsh-reed-pet —— 明日方舟小人桌宠（浏览器半边）
 *
 * 挂在 shell.overlay 的整帧浮层里：
 *   - 站在 [data-composer-card] 的上边框上，可走动/坐下/躺下/待机；
 *   - 点一下是互动动作 + 一句台词；
 *   - 输入框左边缘有一枚菜单按钮，打开后编辑台词、今日预算与余额预警。
 */
// 客户端整块崩掉时先把栈送回宿主，避免只能看到“桌宠不见了”
;(function () {
  const report = (message) => {
    try {
      fetch('/dsh-reed-pet/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: String(message || 'unknown error').slice(0, 60000),
      })
    } catch (error) {}
  }
  window.addEventListener('error', (event) => {
    const error = event && event.error
    report((error && error.stack) || (event && event.message) || 'unknown error')
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event && event.reason
    report((reason && reason.stack) || String(reason))
  })
})()

window.__ModuleLoader__.load({
  id: 'dsh-reed-pet',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const ROUTE = '/dsh-reed-pet'

    const CSS = `
.dshrp-root{position:absolute;inset:0;pointer-events:none;z-index:30;font-family:inherit;-webkit-user-select:none;user-select:none}
.dshrp-stage{position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none}
.dshrp-mover{position:absolute;left:0;top:0;pointer-events:none;opacity:1;transition:opacity .16s ease;z-index:1}
.dshrp-mover.is-fading{opacity:0}
.dshrp-pet{position:absolute;inset:0;display:block;margin:0;padding:0;border:0;background:transparent;pointer-events:auto;cursor:pointer;outline:none}
.dshrp-pet img{display:block;width:100%;height:100%;pointer-events:none;-webkit-user-drag:none;user-select:none}
.dshrp-pet.is-flip{transform:scaleX(-1)}
.dshrp-custom{position:absolute;inset:0;overflow:visible}
.dshrp-custom img{max-width:none;max-height:none;pointer-events:none;image-rendering:auto}
.dshrp-shadow{position:absolute;left:50%;bottom:-2px;width:52%;height:9px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse at center,rgba(0,0,0,.30) 0%,rgba(0,0,0,0) 72%);opacity:.55;pointer-events:none}
.dshrp-mover[data-pose="sleep"] .dshrp-shadow{width:78%}
.dshrp-mover[data-pose="sit"] .dshrp-shadow{display:none}
.dshrp-bubble{position:absolute;left:50%;bottom:calc(100% + 10px);transform:translateX(-50%);min-width:110px;max-width:min(320px,46vw);padding:8px 11px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));box-shadow:0 8px 24px rgba(0,0,0,.18);color:var(--dsw-alias-label-primary,#1f2328);font-size:12px;line-height:1.5;text-align:left;pointer-events:none;animation:dshrp-pop .13s ease-out}
.dshrp-bubble:after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;background:var(--dsw-alias-bg-layer-1,#fff);border-right:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-bottom:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));transform:translateX(-50%) rotate(45deg)}
.dshrp-bubble.is-below{bottom:auto;top:calc(100% + 10px)}
.dshrp-bubble.is-below:after{bottom:auto;top:-5px;border-right:0;border-bottom:0;border-left:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-top:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14))}
.dshrp-line{white-space:pre-wrap;word-break:break-word;text-align:center}
.dshrp-stats{display:flex;flex-direction:column;gap:4px}
.dshrp-line + .dshrp-stats{margin-top:7px;padding-top:6px;border-top:1px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.14))}
.dshrp-srow{display:flex;justify-content:space-between;gap:12px;white-space:nowrap}
.dshrp-srow b{font-weight:600}
.dshrp-sub{color:var(--dsw-alias-label-secondary,#6b7280);font-size:11px}
.dshrp-warn{color:#d97706;font-weight:600}
.dshrp-bar{height:4px;border-radius:2px;background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.08));overflow:hidden;margin-top:2px}
.dshrp-bar>i{display:block;height:100%;border-radius:2px;background:var(--dsw-alias-brand-primary,#2f6fed);transition:width .2s ease}
.dshrp-bar.is-over>i{background:#d97706}
.dshrp-peak{display:flex;justify-content:space-between;gap:10px;color:var(--dsw-alias-label-secondary,#6b7280);font-size:11px}
.dshrp-tab{position:absolute;z-index:2;display:flex;align-items:center;justify-content:center;width:24px;height:44px;padding:0;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-right:0;border-radius:8px 0 0 8px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;pointer-events:auto;box-shadow:-2px 0 8px rgba(0,0,0,.06);outline:none;transition:background .12s ease,color .12s ease}
.dshrp-tab:hover{background:var(--dsw-alias-bg-layer-2,#f2f2f2);color:var(--dsw-alias-label-primary,#1f2328)}
.dshrp-tab.is-open{background:var(--dsw-alias-bg-layer-2,#f2f2f2);color:var(--dsw-alias-label-primary,#1f2328)}
.dshrp-menu{position:absolute;z-index:60;width:320px;max-height:min(62vh,560px);display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-radius:12px;box-shadow:0 18px 48px rgba(0,0,0,.28);color:var(--dsw-alias-label-primary,#1f2328);font-size:12px;pointer-events:auto;text-align:left}
.dshrp-menu-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.dshrp-menu-title{font-size:13px;font-weight:600;flex:1}
.dshrp-menu-ver{color:var(--dsw-alias-label-secondary,#6b7280);font-size:10px}
.dshrp-iconbtn{width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;font-size:14px;line-height:1;padding:0}
.dshrp-iconbtn:hover{background:var(--dsw-alias-bg-layer-2,#f2f2f2);color:var(--dsw-alias-label-primary,#1f2328)}
.dshrp-menu-body{overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:14px}
.dshrp-sec-title{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary,#6b7280);letter-spacing:.02em;margin-bottom:6px}
.dshrp-line-row{display:flex;gap:6px;align-items:center;margin-bottom:5px}
.dshrp-menu input[type=text],.dshrp-menu input[type=number],.dshrp-menu textarea{width:100%;box-sizing:border-box;background:var(--dsw-alias-bg-base,#f7f7f7);color:var(--dsw-alias-label-primary,#1f2328);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-radius:6px;padding:4px 7px;font-size:12px;font-family:inherit;outline:none;transition:border-color .12s ease}
.dshrp-menu input:focus,.dshrp-menu textarea:focus{border-color:var(--dsw-alias-brand-primary,#2f6fed)}
.dshrp-menu textarea{resize:vertical;min-height:52px;line-height:1.5}
.dshrp-menu select{background:var(--dsw-alias-bg-base,#f7f7f7);color:var(--dsw-alias-label-primary,#1f2328);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));border-radius:6px;padding:4px 6px;font-size:11px;font-family:inherit;outline:none;max-width:110px}
.dshrp-lineselect{flex:none;width:88px}
.dshrp-clip{display:flex;align-items:center;gap:6px;padding:3px 0;border-bottom:1px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.dshrp-clipname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshrp-clipsize{flex:none;font-size:10px;color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-subhead{margin:10px 0 4px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-group{border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));border-radius:8px;padding:6px;margin-bottom:6px}
.dshrp-chips{display:flex;flex-wrap:wrap;gap:4px 8px;margin-top:4px}
.dshrp-chip{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--dsw-alias-label-secondary,#6b7280);max-width:100%}
.dshrp-chip input{accent-color:var(--dsw-alias-brand-primary,#2f6fed);flex:none}
.dshrp-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshrp-sprite{border-bottom:1px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.1));padding:4px 0}
.dshrp-sprite-row{display:flex;align-items:center;gap:6px}
.dshrp-spritelabel{flex:none;width:34px;font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-sprite-adjust{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:2px 0 3px 40px;font-size:10.5px;color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-sprite-adjust label{display:inline-flex;align-items:center;gap:4px}
.dshrp-sprite-adjust input[type=range]{width:104px;accent-color:var(--dsw-alias-brand-primary,#2f6fed)}
.dshrp-sprite-adjust input[type=number]{width:58px;padding:2px 4px;font-size:11px}
.dshrp-menu .dshrp-num{width:92px;flex:none}
.dshrp-menu .dshrp-field{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}
.dshrp-menu .dshrp-field span{color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-menu .dshrp-check{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary,#6b7280);margin-bottom:6px}
.dshrp-menu .dshrp-check input{accent-color:var(--dsw-alias-brand-primary,#2f6fed)}
.dshrp-menu .dshrp-hint{font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary,#6b7280)}
.dshrp-menu-foot{display:flex;align-items:center;gap:8px;padding:9px 12px;border-top:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.dshrp-menu-foot .dshrp-msg{flex:1;font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshrp-btn{border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));background:var(--dsw-alias-bg-layer-2,#f2f2f2);color:var(--dsw-alias-label-primary,#1f2328);border-radius:6px;padding:4px 12px;font-size:12px;cursor:pointer;font-family:inherit;line-height:1.5}
.dshrp-btn:hover{border-color:var(--dsw-alias-brand-primary,#2f6fed)}
.dshrp-btn:disabled{opacity:.5;cursor:default}
.dshrp-btn.primary{background:var(--dsw-alias-button-primary-fill,#2f6fed);border-color:var(--dsw-alias-button-primary-fill,#2f6fed);color:var(--dsw-alias-label-primary-foreground,#fff)}
.dshrp-btn.primary:hover{background:var(--dsw-alias-button-primary-hover,#245fd0);border-color:var(--dsw-alias-button-primary-hover,#245fd0)}
.dshrp-x{flex:none;width:24px;height:24px;border:1px solid transparent;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;font-size:14px;line-height:1;padding:0}
.dshrp-x:hover{background:var(--dsw-alias-bg-layer-2,#f2f2f2);color:var(--dsw-alias-label-primary,#1f2328)}
@keyframes dshrp-pop{from{opacity:0;transform:translateX(-50%) translateY(3px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
@media (prefers-reduced-motion:reduce){.dshrp-mover{transition:none}.dshrp-bubble{animation:none}}
/* 自定义配色：只在有值时覆盖主题变量 */
.dshrp-tab{background:var(--dshrp-surface,var(--dsw-alias-bg-layer-1,#fff));color:var(--dshrp-ink,var(--dsw-alias-label-secondary,#6b7280))}
.dshrp-tab:hover,.dshrp-tab.is-open{background:var(--dshrp-surface,var(--dsw-alias-bg-layer-2,#f2f2f2));color:var(--dshrp-ink,var(--dsw-alias-label-primary,#1f2328))}
.dshrp-menu{background:var(--dshrp-surface,var(--dsw-alias-bg-layer-1,#fff));color:var(--dshrp-ink,var(--dsw-alias-label-primary,#1f2328))}
.dshrp-bubble{background:var(--dshrp-surface,var(--dsw-alias-bg-layer-1,#fff));color:var(--dshrp-ink,var(--dsw-alias-label-primary,#1f2328))}
.dshrp-bubble:after{background:var(--dshrp-surface,var(--dsw-alias-bg-layer-1,#fff))}
.dshrp-bar>i{background:var(--dshrp-accent,var(--dsw-alias-brand-primary,#2f6fed))}
.dshrp-menu input:focus,.dshrp-menu textarea:focus{border-color:var(--dshrp-accent,var(--dsw-alias-brand-primary,#2f6fed))}
.dshrp-menu .dshrp-check input,.dshrp-chip input{accent-color:var(--dshrp-accent,var(--dsw-alias-brand-primary,#2f6fed))}
.dshrp-btn:hover{border-color:var(--dshrp-accent,var(--dsw-alias-brand-primary,#2f6fed))}
.dshrp-btn.primary{background:var(--dshrp-accent,var(--dsw-alias-button-primary-fill,#2f6fed));border-color:var(--dshrp-accent,var(--dsw-alias-button-primary-fill,#2f6fed))}
.dshrp-pet{cursor:grab}
.dshrp-pet.is-dragging{cursor:grabbing}
.dshrp-theme-dot{width:18px;height:18px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.14));padding:0;background:transparent;cursor:pointer}
`

    function money(value, currency) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '—'
      const symbol = String(currency || 'CNY').toUpperCase() === 'USD' ? '$' : '¥'
      return symbol + n.toFixed(2)
    }

    function fmtTokens(value) {
      const n = Number(value) || 0
      if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
      if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
      return String(Math.round(n))
    }

    // ---- 峰谷规则（与 dsh-whale-widget 同源；法定节假日表每年要补一次）----
    const PEAK_HOURS = [[9, 12], [14, 18]]
    const WEEKEND_VALLEY_FROM_SEC = Math.floor(Date.UTC(2026, 7, 22, 16, 0, 0) / 1000)
    const HOLIDAY_VALLEY_FROM_SEC = Math.floor(Date.UTC(2026, 8, 18, 16, 0, 0) / 1000)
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

    function bjClock(timeSec) {
      const bj = new Date(timeSec * 1000 + 8 * 3600 * 1000)
      return String(bj.getUTCHours()).padStart(2, '0') + ':' + String(bj.getUTCMinutes()).padStart(2, '0')
    }

    // ---- 可替换的小人形象 ----
    const SPRITE_STATES = [
      ['default', '默认'],
      ['relax', '常态'],
      ['move', '走动'],
      ['sit', '坐下'],
      ['sleep', '睡觉'],
      ['interact', '互动'],
      ['special', '特殊'],
    ]

    function normalizeClientSprites(input) {
      const source = input && typeof input === 'object' ? input : {}
      const sprites = {}
      for (const [state] of SPRITE_STATES) {
        const item = source[state]
        if (!item || typeof item !== 'object' || !item.file) continue
        sprites[state] = {
          file: String(item.file),
          name: String(item.name || item.file),
          mime: String(item.mime || ''),
          at: Number(item.at) || 0,
          duration: Math.max(0, Math.min(600000, Number(item.duration) || 0)),
          loops: item.loops === true,
        }
      }
      return sprites
    }

    // ---- 本机设置 ----
    const STORE_KEY = 'dsh-reed-pet:config:v1'

    function normalizeClientLines(input, fallbackLines, clipIds) {
      const source = Array.isArray(input) ? input : (Array.isArray(fallbackLines) ? fallbackLines : [])
      const valid = clipIds instanceof Set ? clipIds : new Set()
      const lines = []
      for (const item of source) {
        const text = typeof item === 'string'
          ? item.trim()
          : (item && typeof item === 'object' ? String(item.text || '').trim() : '')
        if (!text) continue
        const voiceId = item && typeof item === 'object' ? String(item.voiceId || '') : ''
        lines.push({
          text: text.slice(0, 200),
          voiceId: valid.has(voiceId) ? voiceId : '',
        })
        if (lines.length >= 300) break
      }
      return lines
    }

    function normalizeClientVoices(input) {
      const source = input && typeof input === 'object' ? input : {}
      const clips = (Array.isArray(source.clips) ? source.clips : [])
        .filter((clip) => clip && typeof clip === 'object' && clip.id && clip.file)
        .map((clip) => ({
          id: String(clip.id),
          name: String(clip.name || clip.file),
          file: String(clip.file),
          mime: String(clip.mime || ''),
          size: Number(clip.size) || 0,
        }))
      const ids = new Set(clips.map((clip) => clip.id))
      const boot = String(source.bootVoiceId || '')
      const volume = Number(source.volume)
      return {
        clips,
        bootVoiceId: ids.has(boot) ? boot : '',
        volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.9,
      }
    }

    function normalizeClientColor(value) {
      const text = String(value === undefined || value === null ? '' : value).trim()
      return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : ''
    }

    function normalizeClientTheme(input) {
      const source = input && typeof input === 'object' ? input : {}
      return {
        accent: normalizeClientColor(source.accent),
        surface: normalizeClientColor(source.surface),
        ink: normalizeClientColor(source.ink),
      }
    }

    function normalizeClientPosition(input) {
      const source = input && typeof input === 'object' ? input : {}
      const dx = Number(source.dx)
      const dy = Number(source.dy)
      return {
        dx: Number.isFinite(dx) ? Math.max(-10000, Math.min(10000, Math.round(dx))) : 0,
        dy: Number.isFinite(dy) ? Math.max(-10000, Math.min(10000, Math.round(dy))) : 0,
      }
    }

    function normalizeConfig(input, fallbackLines) {
      const source = input && typeof input === 'object' ? input : {}
      const budget = Number(source.budget)
      const alert = Number(source.alertBelow)
      const voices = normalizeClientVoices(source.voices)
      const clipIds = new Set(voices.clips.map((clip) => clip.id))
      return {
        lines: normalizeClientLines(source.lines, fallbackLines, clipIds),
        budget: Number.isFinite(budget) && budget >= 0 ? budget : 10,
        budgetOn: source.budgetOn !== false,
        alertBelow: Number.isFinite(alert) && alert >= 0 ? alert : 5,
        alertOn: source.alertOn !== false,
        turnBubble: source.turnBubble !== false,
        voices,
        sprites: normalizeClientSprites(source.sprites),
        theme: normalizeClientTheme(source.theme),
        position: normalizeClientPosition(source.position),
      }
    }

    function readLocalConfig() {
      try {
        const raw = window.localStorage.getItem(STORE_KEY)
        return raw ? JSON.parse(raw) : null
      } catch (error) {
        return null
      }
    }

    function writeLocalConfig(config) {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(config))
      } catch (error) {}
    }

    function pickVisibleComposer() {
      let best = null
      let bestScore = -Infinity
      const cards = document.querySelectorAll('[data-composer-card]')
      for (const card of cards) {
        const rect = card.getBoundingClientRect()
        if (rect.width < 240 || rect.height < 24) continue
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        const score = rect.bottom * 2 - Math.abs((rect.left + rect.right) / 2 - window.innerWidth / 2) * 0.3
        if (score > bestScore) { bestScore = score; best = rect }
      }
      return best
    }

    function ReedPet() {
      const [meta, setMeta] = React.useState(null)
      const [anchor, setAnchor] = React.useState(null)
      const [pose, setPoseState] = React.useState('default')
      const [fading, setFading] = React.useState(false)
      const [x, setX] = React.useState(0)
      const [flip, setFlip] = React.useState(false)
      const [playId, setPlayId] = React.useState(0)
      const [line, setLine] = React.useState('')
      const [bubbleOpen, setBubbleOpen] = React.useState(false)
      const [hovering, setHovering] = React.useState(false)
      const [status, setStatus] = React.useState(null)
      const [notice, setNotice] = React.useState('')
      const [cfg, setCfg] = React.useState(null)
      const [menuOpen, setMenuOpen] = React.useState(false)
      const [draft, setDraft] = React.useState(null)
      const [bulk, setBulk] = React.useState('')
      const [saving, setSaving] = React.useState(false)
      const [saveMsg, setSaveMsg] = React.useState('')
      const [voiceBusy, setVoiceBusy] = React.useState(false)
      const [voiceMsg, setVoiceMsg] = React.useState('')
      const [spriteSizes, setSpriteSizes] = React.useState({})
      const [spriteBusy, setSpriteBusy] = React.useState(false)
      const [spriteMsg, setSpriteMsg] = React.useState('')
      const [configLoaded, setConfigLoaded] = React.useState(false)
      const [loopTick, setLoopTick] = React.useState(0)
      const [dragging, setDragging] = React.useState(false)
      const [dragPos, setDragPos] = React.useState({ dx: 0, dy: 0 })
      const rootRef = React.useRef(null)
      const moverRef = React.useRef(null)
      const menuRef = React.useRef(null)
      const tabRef = React.useRef(null)
      const fileInputRef = React.useRef(null)
      const spriteInputRef = React.useRef(null)
      const spriteTargetRef = React.useRef('')
      const lineVoiceInputRef = React.useRef(null)
      const lineVoiceTargetRef = React.useRef(0)
      const audioRef = React.useRef(null)
      const pendingPlayRef = React.useRef(null)
      const playVoiceRef = React.useRef(() => {})
      const metaRef = React.useRef(null)
      const anchorRef = React.useRef(null)
      const cfgRef = React.useRef(null)
      const xRef = React.useRef(null)
      const poseRef = React.useRef('default')
      const timersRef = React.useRef(new Set())
      const rafRef = React.useRef(0)
      const lineTimerRef = React.useRef(0)
      const noticeTimerRef = React.useRef(0)
      const turnSeqRef = React.useRef(null)
      const bootTimerRef = React.useRef(0)
      const fadeTimerRef = React.useRef(0)
      const fadeRafRef = React.useRef(0)
      const statusAtRef = React.useRef(0)
      const bubbleOpenRef = React.useRef(false)
      const hoveringRef = React.useRef(false)
      const menuOpenRef = React.useRef(false)
      const bootedRef = React.useRef(false)
      const idleAtRef = React.useRef(Date.now())
      const dragRef = React.useRef(null)
      const suppressClickRef = React.useRef(false)
      const offsetRef = React.useRef({ dx: 0, dy: 0 })
      // 当前姿势可见图像的左右边界（相对 mover 中心），用于把自动走动限制在输入框内。
      const activityRef = React.useRef({ leftRel: -80, rightRel: 80 })

      metaRef.current = meta
      anchorRef.current = anchor
      cfgRef.current = cfg
      menuOpenRef.current = menuOpen

      const displayScale = (meta && meta.display && Number(meta.display.scale)) || 1.5
      const sitRatio = (meta && meta.display && Number(meta.display.sitOffsetRatio)) || 0.23
      // 内置各姿势首帧人物在 1000 画布空间里的高度，用作“人物大小一致”的基准。
      const CHAR_HEIGHT_1000 = {
        default: 442.2,
        relax: 442.2,
        move: 442.2,
        interact: 442.2,
        special: 442.2,
        sit: 417.2,
        sleep: 262.5,
      }

      const setPose = (next) => {
        poseRef.current = next
        setPoseState(next)
      }

      const clearTimers = () => {
        for (const id of timersRef.current) clearTimeout(id)
        timersRef.current.clear()
      }

      const later = (ms, fn) => {
        const id = setTimeout(() => {
          timersRef.current.delete(id)
          fn()
        }, ms)
        timersRef.current.add(id)
        return id
      }

      const clearFade = () => {
        clearTimeout(fadeTimerRef.current)
        cancelAnimationFrame(fadeRafRef.current)
        setFading(false)
      }

      // 只有“常态 ↔ 坐下/躺下”走渐隐渐显，其余状态切换保持即时
      const changePose = (next) => {
        const current = poseRef.current
        if (current === next) return
        const soft = ((current === 'relax' || current === 'move') && (next === 'sit' || next === 'sleep'))
          || ((current === 'sit' || current === 'sleep') && next === 'relax')
        if (!soft) { setPose(next); return }
        clearTimeout(fadeTimerRef.current)
        cancelAnimationFrame(fadeRafRef.current)
        setFading(true)
        fadeTimerRef.current = setTimeout(() => {
          setPose(next)
          fadeRafRef.current = requestAnimationFrame(() => {
            fadeRafRef.current = requestAnimationFrame(() => setFading(false))
          })
        }, (metaRef.current && metaRef.current.timings && metaRef.current.timings.fadeMs) || 160)
      }

      const loadStatus = React.useCallback(async (force) => {
        if (!force && Date.now() - statusAtRef.current < 12000) return
        statusAtRef.current = Date.now()
        try {
          const response = await fetch(ROUTE + '/status.json', { cache: 'no-store' })
          const data = await response.json()
          setStatus(data)
        } catch (error) {
          setStatus({ ok: false, error: '余额读取失败' })
        }
      }, [])

      const say = () => {
        const current = metaRef.current
        const configured = cfgRef.current && Array.isArray(cfgRef.current.lines) ? cfgRef.current.lines : []
        const fallback = current && Array.isArray(current.lines)
          ? current.lines.map((text) => ({ text: String(text), voiceId: '' }))
          : []
        const lines = configured.length > 0 ? configured : fallback
        if (lines.length === 0) return null
        let picked = lines[Math.floor(Math.random() * lines.length)]
        if (lines.length > 1 && picked && picked.text === line) {
          picked = lines[(lines.indexOf(picked) + 1) % lines.length]
        }
        const text = typeof picked === 'string' ? picked : String((picked && picked.text) || '')
        if (!text) return null
        setLine(text)
        setBubbleOpen(true)
        bubbleOpenRef.current = true
        clearTimeout(lineTimerRef.current)
        const hold = (current && current.timings && current.timings.bubbleHold) || 7000
        lineTimerRef.current = setTimeout(() => {
          setBubbleOpen(false)
          bubbleOpenRef.current = false
        }, hold)
        return { text, voiceId: picked && typeof picked === 'object' ? String(picked.voiceId || '') : '' }
      }

      const playClip = (clip) => {
        if (!clip) return
        const voices = (cfgRef.current && cfgRef.current.voices) || null
        try {
          if (audioRef.current) {
            try { audioRef.current.pause() } catch {}
          }
          const audio = new Audio(ROUTE + '/voice/' + clip.file)
          audio.volume = Math.min(1, Math.max(0, Number(voices && voices.volume) || 0.9))
          audioRef.current = audio
          const result = audio.play()
          if (result && typeof result.catch === 'function') {
            result.catch(() => { pendingPlayRef.current = clip })
          }
        } catch (error) {}
      }

      const playVoice = (voiceId) => {
        if (!voiceId) return
        const voices = cfgRef.current && cfgRef.current.voices
        if (!voices) return
        const clip = voices.clips.find((item) => item.id === voiceId)
        if (clip) playClip(clip)
      }
      playVoiceRef.current = playVoice

      const startIdle = (delay) => {
        const current = metaRef.current
        if (!current) return
        const range = (current.timings && current.timings.lookAround) || [7000, 15000]
        const wait = delay != null ? delay : range[0] + Math.random() * Math.max(0, range[1] - range[0])
        later(wait, () => {
          if (!metaRef.current) return
          nextAction()
        })
      }

      const walkTo = (target, done) => {
        const from = xRef.current
        if (from == null) { done(); return }
        if (Math.abs(target - from) < 4) { done(); return }
        setFlip(target < from)
        changePose('move')
        const current = metaRef.current
        const speed = Math.max(30, Number(current && current.timings && current.timings.walkSpeed) || 74)
        const duration = Math.max(800, (Math.abs(target - from) / speed) * 1000)
        const started = performance.now()
        cancelAnimationFrame(rafRef.current)
        const step = (now) => {
          const k = Math.min(1, (now - started) / duration)
          const nx = from + (target - from) * k
          xRef.current = nx
          if (moverRef.current) moverRef.current.style.left = Math.round(nx + offsetRef.current.dx - moverRef.current.offsetWidth / 2) + 'px'
          if (k < 1) {
            rafRef.current = requestAnimationFrame(step)
          } else {
            setX(nx)
            done()
          }
        }
        rafRef.current = requestAnimationFrame(step)
      }

      const sit = (ms) => {
        changePose('sit')
        later(ms, () => {
          if (poseRef.current !== 'sit') return
          changePose('relax')
          startIdle(8000 + Math.random() * 8000)
        })
      }

      const doze = (ms) => {
        changePose('sleep')
        later(ms, () => {
          if (poseRef.current !== 'sleep') return
          changePose('relax')
          startIdle(7000 + Math.random() * 7000)
        })
      }

      const nextAction = () => {
        const area = anchorRef.current
        if (!area) return
        if (poseRef.current !== 'relax') return
        const roll = Math.random()
        if (roll < 0.52) {
          // 自动活动范围也限制在输入框内：按当前可见图像的左右边界留边，而不只是 mover 宽度。
          const limits = activityRef.current
          const shift = (offsetRef.current && offsetRef.current.dx) || 0
          const minX = Math.max(0, -limits.leftRel)
          const maxX = Math.min(area.width, area.width - limits.rightRel)
          const lo = Math.min(minX, maxX) - shift
          const hi = Math.max(minX, maxX) - shift
          const target = lo + Math.random() * Math.max(0, hi - lo)
          walkTo(target, () => {
            if (Math.random() < 0.42) sit(6000 + Math.random() * 8000)
            else { setPose('relax'); startIdle(6000 + Math.random() * 7000) }
          })
        } else if (roll < 0.8) {
          sit(12000 + Math.random() * 16000)
        } else {
          doze(22000 + Math.random() * 26000)
        }
      }

      const stateDuration = (state) => {
        const cfgSprite = cfgRef.current && cfgRef.current.sprites && cfgRef.current.sprites[state]
        const configured = cfgSprite ? Number(cfgSprite.duration) : 0
        if (configured > 0) return configured
        const current = metaRef.current
        const asset = current && current.assets && current.assets[state]
        return (asset && Number(asset.duration)) || 0
      }

      const specialCheck = () => {
        const current = metaRef.current
        if (!current) return
        if (document.visibilityState !== 'visible') return
        if (hoveringRef.current || bubbleOpenRef.current || menuOpenRef.current) return
        const after = (current.timings && current.timings.specialAfterIdle) || 80000
        if (Date.now() - idleAtRef.current < after) return
        if (poseRef.current !== 'relax' && poseRef.current !== 'sit') return
        clearTimers()
        clearFade()
        setPose('special')
        idleAtRef.current = Date.now()
        const duration = stateDuration('special') || 14400
        later(duration, () => {
          setPose('relax')
          startIdle(6000)
        })
      }

      const interact = () => {
        const current = metaRef.current
        clearTimers()
        cancelAnimationFrame(rafRef.current)
        clearFade()
        setX(xRef.current == null ? 0 : xRef.current)
        setPose('interact')
        setPlayId((value) => value + 1)
        idleAtRef.current = Date.now()
        const spoken = say()
        if (spoken) playVoice(spoken.voiceId)
        loadStatus()
        const duration = stateDuration('interact') || 4200
        later(duration, () => {
          setPose('relax')
          startIdle(5000 + Math.random() * 4000)
        })
      }

      const openMenu = () => {
        const fallback = status && status.config
          ? Object.assign({}, status.config, { lines: (metaRef.current && metaRef.current.lines) || [] })
          : null
        const base = cfgRef.current || fallback
        const lines = base && Array.isArray(base.lines)
          ? base.lines.map((item) => ({ text: String(item.text || ''), voiceId: String(item.voiceId || '') }))
          : ((metaRef.current && metaRef.current.lines) || []).map((text) => ({ text: String(text), voiceId: '' }))
        setDraft({
          lines: lines.length > 0 ? lines : [{ text: '', voiceId: '' }],
          budget: base ? String(base.budget) : '10',
          budgetOn: base ? Boolean(base.budgetOn) : true,
          alertBelow: base ? String(base.alertBelow) : '5',
          alertOn: base ? Boolean(base.alertOn) : true,
          turnBubble: base ? base.turnBubble !== false : true,
          theme: normalizeClientTheme(base && base.theme),
        })
        setBulk('')
        setSaveMsg('')
        setVoiceMsg('')
        setMenuOpen(true)
      }

      const closeMenu = () => {
        setMenuOpen(false)
        setDraft(null)
        setSaveMsg('')
      }

      const saveMenu = async () => {
        if (!draft || saving) return
        const lines = draft.lines
          .map((item) => (typeof item === 'string'
            ? { text: item.trim(), voiceId: '' }
            : { text: String((item && item.text) || '').trim(), voiceId: String((item && item.voiceId) || '') }))
          .filter((item) => item.text)
        if (lines.length === 0) { setSaveMsg('台词至少保留一条'); return }
        setSaving(true)
        setSaveMsg('')
        const config = normalizeConfig({
          lines,
          budget: Number(draft.budget),
          budgetOn: Boolean(draft.budgetOn),
          alertBelow: Number(draft.alertBelow),
          alertOn: Boolean(draft.alertOn),
          turnBubble: Boolean(draft.turnBubble),
          voices: cfgRef.current ? cfgRef.current.voices : undefined,
          sprites: cfgRef.current ? cfgRef.current.sprites : undefined,
          theme: draft.theme,
          position: cfgRef.current ? cfgRef.current.position : undefined,
        })
        writeLocalConfig(config)
        setCfg(config)
        cfgRef.current = config
        try {
          // 宿主有新接口时顺便落一份；旧宿主 404 不影响本机保存
          await fetch(ROUTE + '/config.json', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config),
          })
        } catch (error) {}
        setSaveMsg('已保存')
        loadStatus(true)
        setSaving(false)
        setTimeout(() => { setMenuOpen(false); setDraft(null) }, 700)
      }

      const setDraftLine = (index, value) => {
        setDraft((prev) => {
          if (!prev) return prev
          const lines = prev.lines.slice()
          lines[index] = Object.assign({}, lines[index], { text: value })
          return Object.assign({}, prev, { lines })
        })
      }

      const setDraftLineVoice = (index, voiceId) => {
        setDraft((prev) => {
          if (!prev) return prev
          const lines = prev.lines.slice()
          lines[index] = Object.assign({}, lines[index], { voiceId })
          return Object.assign({}, prev, { lines })
        })
      }

      const setDraftTheme = (key, value) => {
        setDraft((prev) => {
          if (!prev) return prev
          return Object.assign({}, prev, { theme: Object.assign({}, prev.theme, { [key]: value }) })
        })
      }

      const resetDraftTheme = () => {
        setDraft((prev) => (prev ? Object.assign({}, prev, { theme: { accent: '', surface: '', ink: '' } }) : prev))
      }

      const removeDraftLine = (index) => {
        setDraft((prev) => {
          if (!prev) return prev
          const lines = prev.lines.slice()
          lines.splice(index, 1)
          return Object.assign({}, prev, { lines: lines.length ? lines : [{ text: '', voiceId: '' }] })
        })
      }

      const appendBulk = () => {
        const extras = bulk.split('\n').map((item) => item.trim()).filter(Boolean)
        if (extras.length === 0) return
        setDraft((prev) => {
          if (!prev) return prev
          const lines = prev.lines.filter((item) => String(item.text || '').trim() !== '')
            .concat(extras.map((text) => ({ text, voiceId: '' })))
            .slice(0, 300)
          return Object.assign({}, prev, { lines })
        })
        setBulk('')
      }

      const fileToBase64 = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const text = String(reader.result || '')
          const comma = text.indexOf(',')
          resolve(comma >= 0 ? text.slice(comma + 1) : '')
        }
        reader.onerror = () => reject(new Error('读取文件失败'))
        reader.readAsDataURL(file)
      })

      const manageVoice = async (payload) => {
        setVoiceBusy(true)
        setVoiceMsg('')
        try {
          const response = await fetch(ROUTE + '/voice/manage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          const data = await response.json()
          if (!data || !data.ok) throw new Error((data && data.error) || '语音操作失败')
          const voices = normalizeClientVoices(data.voices)
          const current = cfgRef.current
          if (current) {
            const clipIds = new Set(voices.clips.map((clip) => clip.id))
            const next = Object.assign({}, current, {
              voices,
              lines: normalizeClientLines(current.lines, [], clipIds),
            })
            cfgRef.current = next
            setCfg(next)
            writeLocalConfig(next)
          }
          return voices
        } catch (error) {
          setVoiceMsg(String((error && error.message) || error).slice(0, 90))
          return null
        } finally {
          setVoiceBusy(false)
        }
      }

      const onPickVoices = async (event) => {
        const files = event.target.files ? Array.from(event.target.files) : []
        event.target.value = ''
        for (const file of files) {
          if (file.size > 12 * 1024 * 1024) {
            setVoiceMsg(file.name + ' 超过 12MB，跳过')
            continue
          }
          try {
            const data = await fileToBase64(file)
            await manageVoice({ action: 'upload', name: file.name, mime: file.type, data })
          } catch (error) {
            setVoiceMsg('导入失败: ' + String((error && error.message) || error).slice(0, 70))
          }
        }
      }

      const deleteVoiceClip = async (clip) => {
        await manageVoice({ action: 'deleteClip', id: clip.id })
      }

      const setBootVoice = async (clipId) => {
        await manageVoice({ action: 'setBoot', clipId })
      }

      const pickLineVoice = (index) => {
        lineVoiceTargetRef.current = index
        setVoiceMsg('')
        if (lineVoiceInputRef.current) lineVoiceInputRef.current.click()
      }

      const onPickLineVoice = async (event) => {
        const file = event.target.files && event.target.files[0]
        event.target.value = ''
        const index = lineVoiceTargetRef.current
        if (!file) return
        if (file.size > 12 * 1024 * 1024) { setVoiceMsg('这段语音超过 12MB'); return }
        try {
          const data = await fileToBase64(file)
          const voices = await manageVoice({ action: 'upload', name: file.name, mime: file.type, data })
          if (!voices) return
          const clip = voices.clips.length > 0 ? voices.clips[voices.clips.length - 1] : null
          if (!clip) return
          setDraft((prev) => {
            if (!prev || !prev.lines[index]) return prev
            const lines = prev.lines.slice()
            lines[index] = Object.assign({}, lines[index], { voiceId: clip.id })
            return Object.assign({}, prev, { lines })
          })
          setVoiceMsg('已配给第 ' + (index + 1) + ' 条台词，点“保存”生效')
        } catch (error) {
          setVoiceMsg('导入失败: ' + String((error && error.message) || error).slice(0, 70))
        }
      }

      const manageSprite = async (payload) => {
        setSpriteBusy(true)
        setSpriteMsg('')
        try {
          const response = await fetch(ROUTE + '/sprite/manage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          const data = await response.json()
          if (!data || !data.ok) throw new Error((data && data.error) || '形象操作失败')
          const sprites = normalizeClientSprites(data.sprites)
          const current = cfgRef.current
          if (current) {
            const next = Object.assign({}, current, { sprites })
            cfgRef.current = next
            setCfg(next)
            writeLocalConfig(next)
          }
          if (data.note) setSpriteMsg(String(data.note))
          return sprites
        } catch (error) {
          setSpriteMsg(String((error && error.message) || error).slice(0, 90))
          return null
        } finally {
          setSpriteBusy(false)
        }
      }

      const pickSprite = (state) => {
        spriteTargetRef.current = state
        setSpriteMsg('')
        if (spriteInputRef.current) spriteInputRef.current.click()
      }

      const onPickSprite = async (event) => {
        const file = event.target.files && event.target.files[0]
        event.target.value = ''
        const state = spriteTargetRef.current
        if (!file || !state) return
        if (file.size > 160 * 1024 * 1024) { setSpriteMsg('这张图超过 160MB'); return }
        try {
          setSpriteSizes((prev) => {
            const next = Object.assign({}, prev)
            delete next[state]
            return next
          })
          setSpriteBusy(true)
          setSpriteMsg('')
          const url = ROUTE + '/sprite/manage?state=' + encodeURIComponent(state)
            + '&name=' + encodeURIComponent(file.name)
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file,
          })
          const data = await response.json()
          if (!data || !data.ok) throw new Error((data && data.error) || '形象导入失败')
          const sprites = normalizeClientSprites(data.sprites)
          const current = cfgRef.current
          if (current) {
            const next = Object.assign({}, current, { sprites })
            cfgRef.current = next
            setCfg(next)
            writeLocalConfig(next)
          }
          setSpriteMsg(data.note || '已替换')
        } catch (error) {
          setSpriteMsg('导入失败: ' + String((error && error.message) || error).slice(0, 70))
        } finally {
          setSpriteBusy(false)
        }
      }

      const deleteSprite = async (state) => {
        await manageSprite({ action: 'deleteSprite', state })
        setSpriteSizes((prev) => {
          const next = Object.assign({}, prev)
          delete next[state]
          return next
        })
      }

      // 元数据、余额、设置：挂载时各取一次
      React.useEffect(() => {
        let alive = true
        fetch(ROUTE + '/meta.json', { cache: 'no-store' })
          .then((response) => response.json())
          .then((data) => {
            if (!alive || !data || !data.ok) return
            setMeta(data)
            for (const asset of Object.values(data.assets || {})) {
              if (asset && asset.url) {
                const img = new Image()
                img.src = asset.url
              }
            }
          })
          .catch(() => {})
        const local = readLocalConfig()
        if (local) {
          const config = normalizeConfig(local)
          setCfg(config)
          cfgRef.current = config
        }
        let settled = false
        const markLoaded = () => {
          if (!alive || settled) return
          settled = true
          clearTimeout(loadedTimer)
          setConfigLoaded(true)
        }
        const loadedTimer = setTimeout(markLoaded, 3000)
        const loadHostConfig = (attempt) => {
          fetch(ROUTE + '/config.json', { cache: 'no-store' })
            .then((response) => response.json())
            .then((data) => {
              if (!alive) return
              if (!data || !data.ok) throw new Error('bad config')
              const hostConfig = normalizeConfig(data.config)
              setCfg((prev) => {
                if (!prev) {
                  cfgRef.current = hostConfig
                  writeLocalConfig(hostConfig)
                  return hostConfig
                }
                const next = Object.assign({}, hostConfig, {
                  lines: hostConfig.lines.length > 0 ? hostConfig.lines : prev.lines,
                })
                cfgRef.current = next
                writeLocalConfig(next)
                return next
              })
              markLoaded()
            })
            .catch(() => {
              if (!alive || settled) return
              if (attempt < 5) setTimeout(() => loadHostConfig(attempt + 1), 400)
              else markLoaded()
            })
        }
        loadHostConfig(0)
        loadStatus()
        return () => { alive = false; clearTimeout(loadedTimer) }
      }, [loadStatus])

      // 自定义形象：只记原图尺寸，位置和大小完全按内置姿势的裁切框来算
      React.useEffect(() => {
        const sprites = (cfg && cfg.sprites) || {}
        const entries = Object.entries(sprites)
        if (entries.length === 0) return undefined
        let alive = true
        for (const [state, info] of entries) {
          const url = ROUTE + '/sprite/' + info.file + (info.at ? '?v=' + info.at : '')
          const img = new Image()
          img.onload = () => {
            if (!alive) return
            const w = img.naturalWidth || 1
            const h = img.naturalHeight || 1
            let top = -1
            let bottom = -1
            try {
              const canvas = document.createElement('canvas')
              canvas.width = w
              canvas.height = h
              const context = canvas.getContext('2d')
              context.clearRect(0, 0, w, h)
              context.drawImage(img, 0, 0)
              const pixels = context.getImageData(0, 0, w, h).data
              for (let y = 0; y < h && top < 0; y += 1) {
                for (let x = 0; x < w; x += 1) {
                  if (pixels[(y * w + x) * 4 + 3] > 16) { top = y; break }
                }
              }
              for (let y = h - 1; y >= 0 && bottom < 0; y -= 1) {
                for (let x = 0; x < w; x += 1) {
                  if (pixels[(y * w + x) * 4 + 3] > 16) { bottom = y; break }
                }
              }
            } catch (error) {}
            setSpriteSizes((prev) => {
              const old = prev[state]
              if (old && old.file === info.file && old.w === w && old.h === h && old.top === top && old.bottom === bottom) return prev
              return Object.assign({}, prev, { [state]: { file: info.file, w, h, top, bottom } })
            })
          }
          img.src = url
        }
        return () => { alive = false }
      }, [cfg && cfg.sprites])

      // 定位：跟踪输入框卡片的上边框，同时记住卡片的宽高与浮层尺寸
      React.useEffect(() => {
        let disposed = false
        const measure = () => {
          if (disposed) return
          const root = rootRef.current
          if (!root) return
          const card = pickVisibleComposer()
          if (!card) {
            setAnchor((prev) => (prev === null ? prev : null))
            return
          }
          const base = root.getBoundingClientRect()
          const next = {
            left: Math.round(card.left - base.left),
            top: Math.round(card.top - base.top),
            width: Math.round(card.width),
            height: Math.round(card.height),
            rootW: Math.round(base.width),
            rootH: Math.round(base.height),
          }
          setAnchor((prev) => (
            prev && prev.left === next.left && prev.top === next.top
              && prev.width === next.width && prev.height === next.height
              ? prev
              : next
          ))
        }
        measure()
        const timer = setInterval(measure, 500)
        window.addEventListener('resize', measure)
        return () => {
          disposed = true
          clearInterval(timer)
          window.removeEventListener('resize', measure)
        }
      }, [])

      // 首次拿到锚点后，把桌宠放在右侧偏中；输入框变窄时收回范围
      React.useEffect(() => {
        if (!anchor) return
        if (xRef.current == null) {
          xRef.current = anchor.width * 0.62
          setX(xRef.current)
        } else {
          const half = Math.max(24, (moverRef.current ? moverRef.current.offsetWidth : 120) / 2)
          const minX = Math.min(half, anchor.width / 2)
          const maxX = Math.max(minX, anchor.width - minX)
          if (xRef.current < minX || xRef.current > maxX) {
            const next = Math.max(minX, Math.min(maxX, xRef.current))
            xRef.current = next
            setX(next)
          }
        }
      }, [anchor])

      // 位移只走命令式，避免 React 重渲染把走动中的 left 拽回去
      React.useLayoutEffect(() => {
        if (moverRef.current && xRef.current != null) {
          moverRef.current.style.left = Math.round(xRef.current + offsetRef.current.dx - moverRef.current.offsetWidth / 2) + 'px'
        }
      }, [x, pose, anchor, dragging, dragPos])

      // 主循环：等元数据和锚点都齐了再开始
      React.useEffect(() => {
        if (!meta || !configLoaded) return undefined
        let cancelled = false
        const boot = () => {
          if (cancelled || bootedRef.current) return
          if (!anchorRef.current) {
            setTimeout(boot, 300)
            return
          }
          bootedRef.current = true
          idleAtRef.current = Date.now()
          setPose('relax')
          startIdle(3500 + Math.random() * 3500)
          bootTimerRef.current = setInterval(specialCheck, 4000)
        }
        boot()
        return () => {
          cancelled = true
          bootedRef.current = false
          clearTimers()
          cancelAnimationFrame(rafRef.current)
          clearTimeout(lineTimerRef.current)
          clearTimeout(fadeTimerRef.current)
          cancelAnimationFrame(fadeRafRef.current)
          if (bootTimerRef.current) clearInterval(bootTimerRef.current)
          bootTimerRef.current = 0
        }
      }, [meta, configLoaded])

      // 余额定时刷新（页面可见时）
      React.useEffect(() => {
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadStatus()
        }, 30000)
        return () => clearInterval(timer)
      }, [loadStatus])

      // 菜单打开时，点外面 / Esc 关闭
      React.useEffect(() => {
        if (!menuOpen) return undefined
        const onDown = (event) => {
          if (menuRef.current && menuRef.current.contains(event.target)) return
          if (tabRef.current && tabRef.current.contains(event.target)) return
          closeMenu()
        }
        const onKey = (event) => { if (event.key === 'Escape') closeMenu() }
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [menuOpen])

      // 每轮消耗：轮询 seq，新的一轮就冒个泡
      React.useEffect(() => {
        let alive = true
        const poll = async () => {
          if (!alive || document.visibilityState !== 'visible') return
          try {
            const response = await fetch(ROUTE + '/last-turn.json', { cache: 'no-store' })
            const data = await response.json()
            if (!alive || !data || !data.ok) return
            if (turnSeqRef.current === null) { turnSeqRef.current = data.seq; return }
            if (data.seq > turnSeqRef.current) {
              turnSeqRef.current = data.seq
              const current = cfgRef.current
              if (current && current.turnBubble === false) return
              const amount = Number(data.amount)
              const tokenText = data.tokens ? ' · ' + fmtTokens(data.tokens) : ''
              setNotice('本轮 ' + money(amount, 'CNY') + tokenText)
              clearTimeout(noticeTimerRef.current)
              noticeTimerRef.current = setTimeout(() => setNotice(''), 6500)
            }
          } catch (error) {}
        }
        poll()
        const timer = setInterval(poll, 3000)
        return () => {
          alive = false
          clearInterval(timer)
          clearTimeout(noticeTimerRef.current)
        }
      }, [])

      // 开机语音：每次启动只放一次（sessionStorage 标记），自动播放被拦时等第一次点击补放
      React.useEffect(() => {
        const bootId = cfg && cfg.voices && cfg.voices.bootVoiceId
        if (!bootId) return undefined
        let played = false
        try { played = window.sessionStorage.getItem('dsh-reed-pet:boot') === '1' } catch {}
        if (played) return undefined
        try { window.sessionStorage.setItem('dsh-reed-pet:boot', '1') } catch {}
        const timer = setTimeout(() => playVoiceRef.current(bootId), 800)
        return () => clearTimeout(timer)
      }, [cfg && cfg.voices && cfg.voices.bootVoiceId])

      React.useEffect(() => {
        const unlock = () => {
          const clip = pendingPlayRef.current
          if (!clip) return
          pendingPlayRef.current = null
          try {
            const voices = cfgRef.current && cfgRef.current.voices
            const audio = new Audio(ROUTE + '/voice/' + clip.file)
            audio.volume = Math.min(1, Math.max(0, Number(voices && voices.volume) || 0.9))
            audioRef.current = audio
            audio.play().catch(() => {})
          } catch (error) {}
        }
        document.addEventListener('pointerdown', unlock, true)
        return () => {
          document.removeEventListener('pointerdown', unlock, true)
          if (audioRef.current) {
            try { audioRef.current.pause() } catch (error) {}
          }
        }
      }, [])

      // 非 Special/Interact 的动作：自定义图若只播一次，就按它的真实时长重新挂一次 img
      React.useEffect(() => {
        if (!meta || !configLoaded) return undefined
        if (pose === 'special' || pose === 'interact') return undefined
        const info = cfg && cfg.sprites ? cfg.sprites[pose] : null
        const loops = info ? info.loops !== false : true
        const duration = stateDuration(pose)
        if (loops || !duration) return undefined
        const timer = setInterval(() => setLoopTick((value) => value + 1), duration)
        return () => clearInterval(timer)
      }, [pose, cfg && cfg.sprites, meta, configLoaded])

      const onPointerEnter = () => {
        hoveringRef.current = true
        setHovering(true)
        loadStatus()
      }

      const onPointerLeave = () => {
        hoveringRef.current = false
        setHovering(false)
      }

      const offset = dragging ? dragPos : ((cfg && cfg.position) || { dx: 0, dy: 0 })
      offsetRef.current = offset

      const savePosition = (position) => {
        const current = cfgRef.current
        if (!current) return
        const next = Object.assign({}, current, { position })
        cfgRef.current = next
        setCfg(next)
        writeLocalConfig(next)
        fetch(ROUTE + '/config.json', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        }).catch(() => {})
      }

      const clampDrag = (dx, dy) => {
        const area = anchorRef.current
        if (!area) return { dx, dy }
        const baseLeft = xRef.current || 0
        const def = metaRef.current && metaRef.current.assets && metaRef.current.assets.default
        const defH = def ? (def.h / 2) * displayScale : baseHeight
        const limits = activityRef.current
        const minX = Math.max(0, -limits.leftRel)
        const maxX = Math.min(area.width, area.width - limits.rightRel)
        const lo = Math.min(minX, maxX)
        const hi = Math.max(minX, maxX)
        const cx = Math.max(lo, Math.min(hi, baseLeft + dx))
        const minDy = Math.min(0, defH - area.top)
        const outDy = Math.max(minDy, Math.min(0, dy))
        return { dx: Math.round(cx - baseLeft), dy: Math.round(outDy) }
      }

      const onDragMove = (event) => {
        const state = dragRef.current
        if (!state) return
        const moved = Math.abs(event.clientX - state.x0) + Math.abs(event.clientY - state.y0)
        if (!state.moved) {
          if (moved < 4) return
          state.moved = true
          suppressClickRef.current = true
          setTimeout(() => { suppressClickRef.current = false }, 600)
          const def = metaRef.current && metaRef.current.assets && metaRef.current.assets.default
          const defH = def ? (def.h / 2) * displayScale : baseHeight
          state.dy += defH - baseHeight
          setDragging(true)
          changePose('default')
        }
        const next = clampDrag(state.dx + (event.clientX - state.x0), state.dy + (event.clientY - state.y0))
        state.last = next
        setDragPos(next)
      }

      const endDrag = () => {
        const state = dragRef.current
        dragRef.current = null
        window.removeEventListener('pointermove', onDragMove)
        window.removeEventListener('pointerup', endDrag)
        window.removeEventListener('pointercancel', endDrag)
        setDragging(false)
        if (state && state.moved) {
          const position = { dx: (state.last || offsetRef.current).dx, dy: 0 }
          savePosition(position)
          idleAtRef.current = Date.now()
          changePose('relax')
          startIdle(6000 + Math.random() * 5000)
        }
      }

      const onPetPointerDown = (event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        cancelAnimationFrame(rafRef.current)
        dragRef.current = {
          x0: event.clientX,
          y0: event.clientY,
          dx: offsetRef.current.dx,
          dy: offsetRef.current.dy,
          moved: false,
          last: offsetRef.current,
        }
        window.addEventListener('pointermove', onDragMove)
        window.addEventListener('pointerup', endDrag)
        window.addEventListener('pointercancel', endDrag)
      }

      const onClick = (event) => {
        event.preventDefault()
        event.stopPropagation()
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        interact()
      }

      const dims = meta && meta.assets && meta.assets[pose] ? meta.assets[pose] : null
      const sprite = (cfg && cfg.sprites && cfg.sprites[pose]) || null
      const spriteSize = sprite
        ? (spriteSizes[pose] && spriteSizes[pose].file === sprite.file
            ? spriteSizes[pose]
            : { file: sprite.file, w: 1000, h: 1000 })
        : null
      const baseWidth = dims ? (dims.w / 2) * displayScale : 0
      const baseHeight = dims ? (dims.h / 2) * displayScale : 0
      // 不再裁剪自定义图：只按内置姿势的裁切框算落点，整张图原样铺在下面。
      // 图比 1000 画布大时，按“人物中心不变”处理——多出来的画布向两侧对称摊开。
      let art = null
      if (dims && Array.isArray(dims.box) && dims.box.length === 4) {
        const [bx, by, br, bb] = dims.box
        const cropW = Math.max(1, br - bx)
        const cropH = Math.max(1, bb - by)
        const dpr = Math.max(1, Number(window.devicePixelRatio) || 1)
        const snapPx = (v) => Math.round(v * dpr) / dpr
        if (sprite && spriteSize) {
          const canvasW = spriteSize.w
          const canvasH = spriteSize.h
          const ox = (canvasW - 1000) / 2
          const oy = (canvasH - 1000) / 2
          // 按首帧人物的实际像素高度归一化：同一套图里 special / interact 不应比别的动作小一圈。
          const rawCharH = (spriteSize && spriteSize.bottom > spriteSize.top) ? spriteSize.bottom - spriteSize.top : 0
          const targetCharPx = (CHAR_HEIGHT_1000[pose] || 442.2) * (canvasW / 1000)
          const charBoost = rawCharH > 0 ? Math.min(2.2, Math.max(0.6, targetCharPx / rawCharH)) : 1
          const k = (baseHeight / cropH) * charBoost
          const artW = snapPx(cropW * k)
          const artH = snapPx(cropH * k)
          const foot = spriteSize && spriteSize.bottom > 0 ? spriteSize.bottom : bb
          art = {
            url: ROUTE + '/sprite/' + sprite.file + (sprite.at ? '?v=' + sprite.at : ''),
            width: artW,
            height: artH,
            inner: {
              width: snapPx(canvasW * k),
              height: snapPx(canvasH * k),
              left: snapPx(-(ox + bx) * k),
              top: snapPx(artH - foot * k),
            },
          }
        } else if (!sprite && dims.url) {
          const factor = (Array.isArray(dims.canvas) ? dims.canvas[0] : 640) / 1000
          const k = baseHeight / (cropH * factor)
          art = {
            url: dims.url,
            width: snapPx(cropW * factor * k),
            height: snapPx(cropH * factor * k),
            inner: {
              width: snapPx((Array.isArray(dims.canvas) ? dims.canvas[0] : 640) * k),
              height: snapPx((Array.isArray(dims.canvas) ? dims.canvas[1] : 640) * k),
              left: snapPx(-bx * factor * k),
              top: snapPx(-by * factor * k),
            },
          }
        }
      }
      const ready = Boolean(anchor && dims && configLoaded)
      const width = art ? art.width : baseWidth
      const height = art ? art.height : baseHeight
      // 记录当前姿势下整张可见素材（含透明画布）的左右边界，并在姿势/尺寸变化后把站位收回框内。
      React.useLayoutEffect(() => {
        if (!anchor) return
        const half = width / 2
        let leftRel = -half
        let rightRel = half
        if (sprite && art) {
          leftRel = -half + art.inner.left
          rightRel = leftRel + art.inner.width
        }
        activityRef.current = { leftRel, rightRel }
        const shift = (offsetRef.current && offsetRef.current.dx) || 0
        const minX = Math.max(0, -leftRel) - shift
        const maxX = Math.min(anchor.width, anchor.width - rightRel) - shift
        if (maxX < minX) {
          const fallback = anchor.width / 2 - shift
          xRef.current = fallback
          setX(fallback)
          return
        }
        const current = xRef.current
        if (current == null) return
        if (current < minX || current > maxX) {
          const next = Math.max(minX, Math.min(maxX, current))
          xRef.current = next
          setX(next)
        }
      }, [pose, width, height, anchor, sprite && sprite.file, art && art.url, offset.dx])
      const sitOffset = (pose === 'sit' ? height * sitRatio : 0) + offsetRef.current.dy
      const showNotice = notice !== ''
      const showSpeech = !showNotice && bubbleOpen && line !== ''
      const showStat = Boolean(status && !showNotice && (showSpeech || hovering))
      const bubbleVisible = showNotice || showSpeech || Boolean(hovering && status)
      const below = anchor ? anchor.top - sitOffset < height + 96 : false

      const nowSec = Math.floor(Date.now() / 1000)
      const peakNow = isPeakTime(nowSec)
      const nextAt = nextPeakChangeAt(nowSec)
      const peak = {
        isPeak: peakNow,
        label: peakNow ? '峰时' : '谷时',
        nextChangeLabel: nextAt ? bjClock(nextAt) + ' 转' + (peakNow ? '谷' : '峰') : '',
      }
      const budgetOn = cfg ? cfg.budgetOn !== false : true
      const budgetAmount = cfg && Number.isFinite(Number(cfg.budget)) ? Number(cfg.budget) : 10
      const alertOn = cfg ? cfg.alertOn !== false : true
      const alertBelow = cfg && Number.isFinite(Number(cfg.alertBelow)) ? Number(cfg.alertBelow) : 5
      const todayUsed = status && Number.isFinite(Number(status.todayUsage)) ? Number(status.todayUsage) : 0
      const alert = {
        on: alertOn,
        below: alertBelow,
        hit: Boolean(status && status.ok && status.balance !== null && status.balance !== undefined
          && alertOn && Number(status.balance) < alertBelow),
      }
      const budget = {
        on: budgetOn,
        amount: budgetAmount,
        used: todayUsed,
        over: budgetOn && budgetAmount > 0 && todayUsed >= budgetAmount,
      }

      let statsNode = null
      if (showStat) {
        if (!status.ok) {
          statsNode = h('div', { className: 'dshrp-stats' },
            h('div', { className: 'dshrp-srow' },
              h('span', null, '余额'),
              h('b', null, '—')),
            h('div', { className: 'dshrp-sub' }, status.error || '正在读取余额…'))
        } else {
          const used = todayUsed
          const pct = budget && budget.on && budget.amount > 0
            ? Math.min(100, Math.round((used / budget.amount) * 100))
            : null
          statsNode = h('div', { className: 'dshrp-stats' },
            h('div', { className: 'dshrp-srow' },
              h('span', null, '余额'),
              h('b', { className: alert && alert.hit ? 'dshrp-warn' : undefined },
                money(status.balance, status.currency),
                alert && alert.hit ? ' ⚠' : '')),
            budget && budget.on
              ? h('div', null,
                  h('div', { className: 'dshrp-srow' },
                    h('span', { className: 'dshrp-sub' }, '今日'),
                    h('span', { className: 'dshrp-sub' },
                      money(used, status.usageCurrency) + ' / ' + money(budget.amount, status.usageCurrency))),
                  pct === null ? null : h('div', { className: 'dshrp-bar' + (budget.over ? ' is-over' : '') },
                    h('i', { style: { width: pct + '%' } })))
              : h('div', { className: 'dshrp-srow' },
                  h('span', { className: 'dshrp-sub' }, '今日'),
                  h('span', { className: 'dshrp-sub' }, money(used, status.usageCurrency))),
            peak
              ? h('div', { className: 'dshrp-peak' },
                  h('span', null, peak.label + (peak.isPeak ? ' · 高峰价' : ' · 谷价')),
                  h('span', null, peak.nextChangeLabel || ''))
              : null)
        }
      }

      const tabTop = anchor ? Math.max(6, anchor.top + anchor.height / 2 - 22) : 0
      const tabLeft = anchor ? Math.max(0, anchor.left - 25) : 0
      const menuLeft = anchor ? Math.min(Math.max(8, anchor.left + 30), Math.max(8, anchor.rootW - 332)) : 0
      const menuBottom = anchor ? Math.max(8, anchor.rootH - anchor.top + 14) : 0
      const menuMaxH = anchor ? Math.max(220, Math.min(560, anchor.top - 24)) : 420
      const voiceClips = (cfg && cfg.voices && cfg.voices.clips) || []

      const menuNode = menuOpen && draft && anchor
        ? h('div', {
            className: 'dshrp-menu',
            ref: menuRef,
            role: 'dialog',
            'aria-label': '明日方舟小人桌宠设置',
            style: { left: menuLeft + 'px', bottom: menuBottom + 'px', maxHeight: menuMaxH + 'px' },
            onPointerDown: (event) => event.stopPropagation(),
          },
            h('div', { className: 'dshrp-menu-head' },
              h('div', { className: 'dshrp-menu-title' }, '明日方舟小人桌宠'),
              h('span', { className: 'dshrp-menu-ver' }, meta.version || ''),
              h('button', { type: 'button', className: 'dshrp-iconbtn', onClick: closeMenu, 'aria-label': '关闭' }, '×')),
            h('div', { className: 'dshrp-menu-body' },
              h('div', null,
                h('div', { className: 'dshrp-sec-title' },
                  h('span', null, '台词'),
                  h('span', null, draft.lines.length + ' 条')),
                h('input', {
                  ref: lineVoiceInputRef,
                  type: 'file',
                  accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm,.flac',
                  style: { display: 'none' },
                  onChange: onPickLineVoice,
                }),
                draft.lines.map((item, index) => h('div', { className: 'dshrp-line-row', key: index },
                  h('input', {
                    type: 'text',
                    value: item.text,
                    maxLength: 200,
                    placeholder: '点她时说的话',
                    onChange: (event) => setDraftLine(index, event.target.value),
                  }),
                  h('select', {
                    className: 'dshrp-lineselect',
                    value: item.voiceId || '',
                    title: '这条台词配哪段语音',
                    onChange: (event) => setDraftLineVoice(index, event.target.value),
                  },
                    h('option', { value: '' }, '无语音'),
                    voiceClips.map((clip) => h('option', { key: clip.id, value: clip.id }, clip.name))),
                  h('button', {
                    type: 'button',
                    className: 'dshrp-x',
                    title: '为这条台词导入语音',
                    onClick: () => pickLineVoice(index),
                  }, '♪'),
                  h('button', {
                    type: 'button',
                    className: 'dshrp-x',
                    title: '删除这条',
                    onClick: () => removeDraftLine(index),
                  }, '×'))),
                h('div', { className: 'dshrp-line-row' },
                  h('button', {
                    type: 'button',
                    className: 'dshrp-btn',
                    onClick: () => setDraft((prev) => prev ? Object.assign({}, prev, { lines: prev.lines.concat([{ text: '', voiceId: '' }]) }) : prev),
                  }, '+ 新增一条')),
                h('div', { className: 'dshrp-hint', style: { margin: '8px 0 4px' } }, '批量追加（每行一条）'),
                h('textarea', {
                  value: bulk,
                  placeholder: '把台词按行粘进来，再点“追加到列表”',
                  onChange: (event) => setBulk(event.target.value),
                }),
                h('div', { className: 'dshrp-line-row', style: { marginTop: '5px' } },
                  h('button', { type: 'button', className: 'dshrp-btn', onClick: appendBulk }, '追加到列表'))),
              h('div', null,
                h('div', { className: 'dshrp-sec-title' },
                  h('span', null, '小人形象'),
                  h('span', null, '按姿势替换')),
                h('input', {
                  ref: spriteInputRef,
                  type: 'file',
                  accept: 'image/gif,image/webp,image/png,image/jpeg',
                  style: { display: 'none' },
                  onChange: onPickSprite,
                }),
                spriteMsg ? h('div', { className: 'dshrp-hint', style: { color: '#d97706' } }, spriteMsg) : null,
                h('div', { className: 'dshrp-hint', style: { marginBottom: '4px' } },
                  '默认用内置的苇草。每个姿势可单独换 gif / webp / png，位置和大小沿用内置姿势，只用同一尺寸的整套图替换。'),
                SPRITE_STATES.map(([state, label]) => {
                  const info = cfg && cfg.sprites ? cfg.sprites[state] : null
                  return h('div', { className: 'dshrp-sprite', key: state },
                    h('div', { className: 'dshrp-sprite-row' },
                      h('span', { className: 'dshrp-spritelabel' }, label),
                      h('span', { className: 'dshrp-clipname', title: info ? info.name : '内置' }, info ? info.name : '内置'),
                      h('button', {
                        type: 'button',
                        className: 'dshrp-btn',
                        disabled: spriteBusy,
                        onClick: () => pickSprite(state),
                      }, info ? '替换…' : '上传…'),
                      info
                        ? h('button', { type: 'button', className: 'dshrp-x', title: '恢复内置', onClick: () => deleteSprite(state) }, '↺')
                        : null))
                })),
              h('div', null,
                h('div', { className: 'dshrp-sec-title' },
                  h('span', null, '菜单配色'),
                  h('span', null, '留空跟随主题')),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '主色'),
                  h('input', {
                    type: 'color',
                    value: (draft.theme && draft.theme.accent) || '#2f6fed',
                    onChange: (event) => setDraftTheme('accent', event.target.value),
                  })),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '面板底色'),
                  h('input', {
                    type: 'color',
                    value: (draft.theme && draft.theme.surface) || '#ffffff',
                    onChange: (event) => setDraftTheme('surface', event.target.value),
                  })),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '文字色'),
                  h('input', {
                    type: 'color',
                    value: (draft.theme && draft.theme.ink) || '#1f2328',
                    onChange: (event) => setDraftTheme('ink', event.target.value),
                  })),
                h('div', { className: 'dshrp-line-row' },
                  h('button', { type: 'button', className: 'dshrp-btn', onClick: resetDraftTheme }, '恢复跟随主题')),
                h('div', { className: 'dshrp-hint' }, '改完点保存；只影响桌宠自己的按钮、面板和气泡。')),
              h('div', null,
                h('div', { className: 'dshrp-sec-title' },
                  h('span', null, '语音库'),
                  h('span', null, voiceClips.length + ' 条')),
                h('div', { className: 'dshrp-line-row' },
                  h('button', {
                    type: 'button',
                    className: 'dshrp-btn',
                    disabled: voiceBusy,
                    onClick: () => { if (fileInputRef.current) fileInputRef.current.click() },
                  }, voiceBusy ? '导入中…' : '导入语音…'),
                  h('input', {
                    ref: fileInputRef,
                    type: 'file',
                    accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm,.flac',
                    multiple: true,
                    style: { display: 'none' },
                    onChange: onPickVoices,
                  })),
                voiceMsg ? h('div', { className: 'dshrp-hint', style: { color: '#d97706' } }, voiceMsg) : null,
                voiceClips.length === 0
                  ? h('div', { className: 'dshrp-hint' }, '还没有语音。支持 mp3 / wav / ogg / m4a / aac / webm / flac，单个不超过 12MB。')
                  : voiceClips.map((clip) => h('div', { className: 'dshrp-clip', key: clip.id },
                      h('span', { className: 'dshrp-clipname', title: clip.name }, clip.name),
                      h('span', { className: 'dshrp-clipsize' }, Math.max(1, Math.round(clip.size / 1024)) + 'KB'),
                      h('button', { type: 'button', className: 'dshrp-x', title: '试听', onClick: () => playClip(clip) }, '▶'),
                      h('button', { type: 'button', className: 'dshrp-x', title: '删除', onClick: () => deleteVoiceClip(clip) }, '×'))),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '开机语音'),
                  h('select', {
                    value: (cfg && cfg.voices && cfg.voices.bootVoiceId) || '',
                    onChange: (event) => setBootVoice(event.target.value),
                  },
                    h('option', { value: '' }, '不播放'),
                    voiceClips.map((clip) => h('option', { key: clip.id, value: clip.id }, clip.name)))),
                h('div', { className: 'dshrp-hint', style: { marginTop: '6px' } },
                  '每段台词在“台词”栏单独选语音；点 ♪ 可以直接为那一条导入新语音。')),
              h('div', null,
                h('div', { className: 'dshrp-sec-title' }, h('span', null, '余额与时段')),
                h('label', { className: 'dshrp-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(draft.budgetOn),
                    onChange: (event) => setDraft((prev) => prev ? Object.assign({}, prev, { budgetOn: event.target.checked }) : prev),
                  }),
                  '启用今日预算'),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '今日预算'),
                  h('input', {
                    type: 'number',
                    className: 'dshrp-num',
                    min: 0,
                    step: '0.01',
                    value: draft.budget,
                    onChange: (event) => setDraft((prev) => prev ? Object.assign({}, prev, { budget: event.target.value }) : prev),
                  })),
                h('div', { className: 'dshrp-field' },
                  h('span', null, '余额预警线'),
                  h('input', {
                    type: 'number',
                    className: 'dshrp-num',
                    min: 0,
                    step: '0.01',
                    value: draft.alertBelow,
                    onChange: (event) => setDraft((prev) => prev ? Object.assign({}, prev, { alertBelow: event.target.value }) : prev),
                  })),
                h('label', { className: 'dshrp-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(draft.alertOn),
                    onChange: (event) => setDraft((prev) => prev ? Object.assign({}, prev, { alertOn: event.target.checked }) : prev),
                  }),
                  '余额低于预警线时标红'),
                h('label', { className: 'dshrp-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(draft.turnBubble),
                    onChange: (event) => setDraft((prev) => prev ? Object.assign({}, prev, { turnBubble: event.target.checked }) : prev),
                  }),
                  '每轮结束弹消耗提示'),
                h('div', { className: 'dshrp-hint' },
                  '余额与今日已用由本插件直接查 DeepSeek 接口并记在本地账本；峰谷按工作日 9–12、14–18 计算，周末与法定节假日全天谷价。'))),
            h('div', { className: 'dshrp-menu-foot' },
              h('span', { className: 'dshrp-msg' }, saveMsg),
              h('button', { type: 'button', className: 'dshrp-btn', onClick: closeMenu }, '取消'),
              h('button', { type: 'button', className: 'dshrp-btn primary', disabled: saving, onClick: saveMenu }, saving ? '保存中…' : '保存')))
        : null

      const theme = (cfg && cfg.theme) || {}
      return h('div', {
        className: 'dshrp-root',
        ref: rootRef,
        style: {
          pointerEvents: 'none',
          '--dshrp-accent': theme.accent || undefined,
          '--dshrp-surface': theme.surface || undefined,
          '--dshrp-ink': theme.ink || undefined,
        },
      },
        h('style', null, CSS),
        ready
          ? h(React.Fragment, null,
              h('div', {
                className: 'dshrp-stage',
                style: { left: anchor.left + 'px', top: anchor.top + 'px' },
              },
                h('button', {
                  ref: tabRef,
                  type: 'button',
                  className: 'dshrp-tab' + (menuOpen ? ' is-open' : ''),
                  style: { left: (tabLeft - anchor.left) + 'px', top: (tabTop - anchor.top) + 'px' },
                  title: '明日方舟小人桌宠设置',
                  'aria-label': '明日方舟小人桌宠设置',
                  onPointerDown: (event) => event.stopPropagation(),
                  onClick: (event) => { event.stopPropagation(); menuOpen ? closeMenu() : openMenu() },
                },
                  h('svg', { viewBox: '0 0 12 24', width: 12, height: 24, 'aria-hidden': true },
                    h('circle', { cx: 6, cy: 5, r: 1.5, fill: 'currentColor' }),
                    h('circle', { cx: 6, cy: 12, r: 1.5, fill: 'currentColor' }),
                    h('circle', { cx: 6, cy: 19, r: 1.5, fill: 'currentColor' }))),
                h('div', {
                  ref: moverRef,
                  className: 'dshrp-mover' + (fading ? ' is-fading' : ''),
                  'data-pose': pose,
                  style: { width: width + 'px', height: height + 'px', top: Math.round(sitOffset - height) + 'px' },
                },
                  h('div', { className: 'dshrp-shadow' }),
                  h('button', {
                    type: 'button',
                    className: 'dshrp-pet' + (flip ? ' is-flip' : '') + (dragging ? ' is-dragging' : ''),
                    'aria-label': '明日方舟小人桌宠',
                    title: '苇草',
                    onPointerEnter,
                    onPointerLeave,
                    onPointerDown: onPetPointerDown,
                    onClick,
                  },
                    art
                      ? h('div', { className: 'dshrp-custom' },
                          h('img', {
                            key: pose + '-' + playId + '-' + (sprite ? sprite.file + '-' + (sprite.at || 0) : 'builtin') + '-' + loopTick,
                            src: art.url,
                            alt: '',
                            draggable: false,
                            style: {
                              position: 'absolute',
                              left: art.inner.left + 'px',
                              top: art.inner.top + 'px',
                              width: art.inner.width + 'px',
                              height: art.inner.height + 'px',
                            },
                          }))
                      : null),
                  bubbleVisible
                    ? h('div', { className: 'dshrp-bubble' + (below ? ' is-below' : '') },
                        showNotice
                          ? h('div', { className: 'dshrp-line' }, notice)
                          : (showSpeech ? h('div', { className: 'dshrp-line' }, line) : null),
                        statsNode)
                    : null)),
              menuNode)
          : null)
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        if (!ctx || !ctx.slots) return
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'reed-pet',
          order: 40,
        }, ReedPet))
      },
    }
  },
})
