import type { CharacterDetail, EquipmentResponse } from '../api/types'
import { openKeyword } from '../stores/keywords'
import { sheetNumbers, type SheetNumber } from './sheetNumbers'

export function openNumberDetails(number: SheetNumber) {
  const key = '数值来源 · ' + number.key
  openKeyword(key, { key, title: number.label, summary: '数值 ' + number.display, content: '' }, number.sources)
}

export function inspectGearStat(card: CharacterDetail, key: 'ac' | 'speed', catalog?: EquipmentResponse) {
  const stat = sheetNumbers(card, catalog).combat.find(row => row.key === key)
  if (stat) openNumberDetails(stat)
}
