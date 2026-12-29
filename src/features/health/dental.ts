/** Borradores del editor del aparato dental: plantillas y campos del cambio de férula. */
import type { AlignerChange, DentalAction, Medication } from '../../data/types'
import { ALIGNER_DEFAULT_DAYS } from '../../lib/reminders'

export interface AlignerDraft {
  on: boolean
  everyDays: string
  since: string
  current: string
  total: string
}

export const alignerDraft = (change: AlignerChange | undefined, today: string): AlignerDraft => ({
  on: change !== undefined,
  everyDays: String(change?.everyDays ?? ALIGNER_DEFAULT_DAYS),
  since: change?.since ?? today,
  current: change?.current?.toString() ?? '',
  total: change?.total?.toString() ?? '',
})

const optional = (value: string) => (value.trim() === '' ? undefined : Number(value))

/** `healthRepo` valida los números. */
export const alignerFromDraft = (d: AlignerDraft): AlignerChange | undefined =>
  d.on ? { everyDays: Number(d.everyDays), since: d.since, current: optional(d.current), total: optional(d.total) } : undefined

type Template = Pick<Medication, 'name' | 'shape' | 'times' | 'days'> & { label: string; actions: DentalAction[] }

export const DENTAL_TEMPLATES: Template[] = [
  { label: 'Retenedor de noche', name: 'Retenedor de noche', shape: 'retainer', times: ['23:00', '08:00'], actions: ['put', 'remove'], days: [1, 2, 3, 4, 5, 6, 7] },
  { label: 'Férulas tras las comidas', name: 'Férulas', shape: 'aligner', times: ['14:45', '21:45'], actions: ['put', 'put'], days: [1, 2, 3, 4, 5, 6, 7] },
]
