'use client'

import { memo, useEffect, useRef, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import {
  createChartSim, formatSimPrice, INITIAL_LAST_PRICE, PLAN_LEVELS, PRICE_TICKS, priceToPct, SIM_CANDLES,
} from '@/lib/login/chart-sim'
import s from '@/app/login/login.module.css'

/** Une bougie toutes les 12 images de 160 ms, comme la maquette. */
const FRAME_MS = 160

interface Palette { up: string; down: string; wickDown: string; volUp: string; volDown: string; glowUp: string; glowDown: string }

function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  return {
    up: v('--login-candle-up', '#C9A574'),
    down: v('--login-candle-down', '#3F3F46'),
    wickDown: v('--login-wick-down', '#71717A'),
    volUp: v('--login-vol-up', 'rgba(201,165,116,0.35)'),
    volDown: v('--login-vol-down', 'rgba(113,113,122,0.3)'),
    glowUp: v('--login-glow-up', 'rgba(201,165,116,0.8)'),
    glowDown: v('--login-glow-down', 'rgba(161,161,170,0.6)'),
  }
}

/** Ajuste la taille du canvas à son conteneur (écrans haute densité compris). */
function fit(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const bw = Math.round(w * dpr)
  const bh = Math.round(h * dpr)
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return { ctx, w, h }
}

/**
 * Graphique animé de la colonne gauche : bougies sur données fictives
 * (graine fixe), dernier prix, zone d'entrée, stop, objectif 2R, volumes.
 * Rendu canvas, taille fixée par la mise en page (aucun saut).
 * Pause quand l'onglet est caché ; fixe avec prefers-reduced-motion.
 * Entièrement décoratif : masqué aux lecteurs d'écran.
 */
function LoginChart({ overlay }: { overlay?: ReactNode }) {
  const candlesRef = useRef<HTMLCanvasElement>(null)
  const volRef = useRef<HTMLCanvasElement>(null)
  const lastLineRef = useRef<HTMLDivElement>(null)
  const lastTagRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const candleCanvas = candlesRef.current
    const volCanvas = volRef.current
    if (!candleCanvas || !volCanvas) return
    const sim = createChartSim()
    const pal = readPalette(candleCanvas)

    const draw = () => {
      const { candles } = sim
      const n = candles.length
      const main = fit(candleCanvas)
      if (main) {
        const { ctx, w, h } = main
        const y = (p: number) => (priceToPct(p) / 100) * h
        const minH = 0.006 * h
        for (let i = 0; i < n; i += 1) {
          const c = candles[i]
          const up = c.c >= c.o
          const x = ((i + 0.18) / SIM_CANDLES) * w
          const wd = (0.64 / SIM_CANDLES) * w
          // Mèche
          ctx.fillStyle = up ? pal.up : pal.wickDown
          ctx.fillRect(x + wd / 2 - 0.5, y(c.h), 1, Math.max(minH, y(c.l) - y(c.h)))
          // Corps (lueur sur la dernière bougie)
          const top = y(Math.max(c.o, c.c))
          const bottom = y(Math.min(c.o, c.c))
          const isLast = i === n - 1
          if (isLast) { ctx.shadowColor = up ? pal.glowUp : pal.glowDown; ctx.shadowBlur = 16 }
          ctx.fillStyle = up ? pal.up : pal.down
          ctx.fillRect(x, top, wd, Math.max(minH, bottom - top))
          if (isLast) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0 }
        }
      }
      const vol = volCanvas.clientHeight > 0 ? fit(volCanvas) : null
      if (vol) {
        const { ctx, w, h } = vol
        let maxV = 1
        for (const c of candles) if (c.v > maxV) maxV = c.v
        for (let i = 0; i < n; i += 1) {
          const c = candles[i]
          const x = ((i + 0.18) / SIM_CANDLES) * w
          const wd = (0.64 / SIM_CANDLES) * w
          const bh = Math.max(0.04, c.v / maxV) * h
          ctx.fillStyle = c.c >= c.o ? pal.volUp : pal.volDown
          ctx.fillRect(x, h - bh, wd, bh)
        }
      }
      const last = candles[n - 1].c
      const top = `${priceToPct(last).toFixed(3)}%`
      if (lastLineRef.current) lastLineRef.current.style.top = top
      if (lastTagRef.current) {
        lastTagRef.current.style.top = top
        lastTagRef.current.textContent = formatSimPrice(last)
      }
    }

    draw()
    const ro = new ResizeObserver(() => draw())
    ro.observe(candleCanvas)
    ro.observe(volCanvas)

    if (prefersReducedMotion()) return () => ro.disconnect()

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      sim.advance()
      draw()
    }, FRAME_MS)
    return () => { window.clearInterval(timer); ro.disconnect() }
  }, [])

  const initialTop = `${priceToPct(INITIAL_LAST_PRICE).toFixed(3)}%`

  return (
    <div className={`${s.chartBox} ${s.pad}`}>
      <div className={s.chartArea}>
        <div className={s.plot}>
          <div aria-hidden="true">
            <div className={s.zone} style={{ top: `${PLAN_LEVELS.entryTop}%`, height: `${PLAN_LEVELS.entryHeight}%` }} />
            <div className={s.levelTarget} style={{ top: `${PLAN_LEVELS.target}%` }} />
            <div className={s.levelStop} style={{ top: `${PLAN_LEVELS.stop}%` }} />
            <canvas ref={candlesRef} className={s.canvas} />
            <div className={s.labels}>
              <span className={`${s.tag} ${s.tagTarget}`} style={{ top: `${PLAN_LEVELS.target}%` }}>OBJECTIF 2R</span>
              <span className={`${s.tag} ${s.tagEntry}`} style={{ top: `${PLAN_LEVELS.entryTop + PLAN_LEVELS.entryHeight / 2}%` }}>ZONE D&apos;ENTRÉE</span>
              <span className={`${s.tag} ${s.tagStop}`} style={{ top: `${PLAN_LEVELS.stop}%` }}>STOP</span>
            </div>
            <div ref={lastLineRef} className={s.lastLine} style={{ top: initialTop }} />
          </div>
          {overlay}
        </div>
        <div className={s.axis} aria-hidden="true">
          {PRICE_TICKS.map(t => <span key={t.label} style={{ top: `${t.top}%` }}>{t.label}</span>)}
          <span ref={lastTagRef} className={s.lastTag} style={{ top: initialTop }}>{formatSimPrice(INITIAL_LAST_PRICE)}</span>
        </div>
      </div>
      <div className={s.vol} aria-hidden="true">
        <canvas ref={volRef} className={s.canvas} />
      </div>
      <p className={s.caption}>GRAPHIQUE ANIMÉ · DONNÉES FICTIVES</p>
    </div>
  )
}

export default memo(LoginChart)
