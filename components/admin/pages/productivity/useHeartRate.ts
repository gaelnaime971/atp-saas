'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { parseHeartRate, type LiveSample } from '@/lib/productivity/heart-rate'

/**
 * Cœur en direct (Web Bluetooth, service standard Heart Rate). Lancé
 * seulement sur un clic. Chrome ou Edge, sur ordinateur et Android.
 * Les mesures restent en mémoire (4 h), rien n'est enregistré.
 */

// Types minimaux de Web Bluetooth (absents de la bibliothèque DOM de TypeScript).
interface BtCharacteristic extends EventTarget {
  value?: DataView
  startNotifications(): Promise<BtCharacteristic>
}
interface BtServer {
  connected: boolean
  connect(): Promise<BtServer>
  disconnect(): void
  getPrimaryService(s: string): Promise<{ getCharacteristic(c: string): Promise<BtCharacteristic> }>
}
interface BtDevice extends EventTarget {
  gatt?: BtServer
}
interface BtNavigator {
  bluetooth?: {
    requestDevice(o: { filters: { services: string[] }[] }): Promise<BtDevice>
    getAvailability?(): Promise<boolean>
  }
}

export type HeartStatus = 'unsupported' | 'idle' | 'connecting' | 'on' | 'lost' | 'error'

// Assez pour couvrir une session (résumé moyenne et pic), en mémoire seulement.
const KEEP_MS = 4 * 3_600_000
const noop = () => () => {}
const hasBluetooth = () => typeof navigator !== 'undefined' && !!(navigator as Navigator & BtNavigator).bluetooth

export function useHeartRate() {
  const supported = useSyncExternalStore(noop, hasBluetooth, () => true)
  const [status, setStatus] = useState<Exclude<HeartStatus, 'unsupported'>>('idle')
  const [samples, setSamples] = useState<LiveSample[]>([])
  const device = useRef<BtDevice | null>(null)
  const chr = useRef<BtCharacteristic | null>(null)
  const leaving = useRef(false)

  const onValue = useCallback((e: Event) => {
    const v = (e.target as BtCharacteristic).value
    const bpm = v ? parseHeartRate(v) : null
    if (bpm == null) return
    const ms = Date.now()
    setSamples(s => [...s.filter(x => x.ms > ms - KEEP_MS), { ms, bpm }])
  }, [])

  const onLost = useCallback(() => {
    if (!leaving.current) setStatus('lost')
  }, [])

  const subscribe = useCallback(async (d: BtDevice) => {
    const server = await d.gatt!.connect()
    const svc = await server.getPrimaryService('heart_rate')
    const c = await svc.getCharacteristic('heart_rate_measurement')
    chr.current?.removeEventListener('characteristicvaluechanged', onValue)
    chr.current = c
    c.addEventListener('characteristicvaluechanged', onValue)
    await c.startNotifications()
    setStatus('on')
  }, [onValue])

  /** Sur un clic seulement : le navigateur ouvre sa fenêtre de choix du bracelet. */
  const connect = useCallback(async () => {
    const bt = (navigator as Navigator & BtNavigator).bluetooth
    if (!bt) return
    leaving.current = false
    setStatus('connecting')
    try {
      const d = await bt.requestDevice({ filters: [{ services: ['heart_rate'] }] })
      device.current?.removeEventListener('gattserverdisconnected', onLost)
      device.current = d
      d.addEventListener('gattserverdisconnected', onLost)
      await subscribe(d)
    } catch (e) {
      // Fenêtre fermée sans choisir : retour au bouton, sans message d'erreur.
      setStatus(e instanceof DOMException && e.name === 'NotFoundError' ? 'idle' : 'error')
    }
  }, [onLost, subscribe])

  /** Connexion perdue : même bracelet, sans repasser par la fenêtre de choix. */
  const reconnect = useCallback(async () => {
    const d = device.current
    if (!d?.gatt) return connect()
    leaving.current = false
    setStatus('connecting')
    try {
      await subscribe(d)
    } catch {
      setStatus('lost')
    }
  }, [connect, subscribe])

  const disconnect = useCallback(() => {
    leaving.current = true
    chr.current?.removeEventListener('characteristicvaluechanged', onValue)
    if (device.current?.gatt?.connected) device.current.gatt.disconnect()
    setStatus('idle')
  }, [onValue])

  useEffect(() => () => {
    leaving.current = true
    chr.current?.removeEventListener('characteristicvaluechanged', onValue)
    device.current?.removeEventListener('gattserverdisconnected', onLost)
    if (device.current?.gatt?.connected) device.current.gatt.disconnect()
  }, [onValue, onLost])

  return {
    status: (supported ? status : 'unsupported') as HeartStatus,
    bpm: samples.length ? samples[samples.length - 1].bpm : null,
    samples,
    connect, reconnect, disconnect,
  }
}
