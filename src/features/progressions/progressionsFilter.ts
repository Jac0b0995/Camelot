import type { Difficulty, Progression } from '../../types'

export type Filtro = 'all' | Difficulty

export const FILTROS: { value: Filtro; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Media' },
  { value: 'hard', label: 'Difícil' },
]

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Fácil',
  medium: 'Media',
  hard: 'Difícil',
}

export function filtrarProgresiones(lista: Progression[], filtro: Filtro): Progression[] {
  return filtro === 'all' ? lista : lista.filter((p) => p.difficulty === filtro)
}
