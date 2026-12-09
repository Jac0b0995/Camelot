---
title: "Epic PRD: Contexto musical profundo, armonía funcional y guía de cabina"
template: prd-epic
label: "Epic PRD"
version: 1.0.0
description: "Matriz de 10 movimientos, armonía funcional, modos y guía de cabina, calculados y 100 % offline."
agents: [bmad-agent-pm]
status: draft
created: "2026-12-08"
updated: "2026-12-08"
sources:
  - CLAUDE.md
  - docs/referencia-musical-camelot-berklee-mik.md
  - docs/documento_maestro_caso_de_negocio_y_arquitectura.md
  - _bmad-output/deferred-work.md
---

# Epic PRD: Contexto musical profundo, armonía funcional y guía de cabina

## Context

**Problema.** La app solo explica 4 movimientos por tonalidad con texto corto. Faltan notas compartidas, intervalos, armonía funcional, modos y guía de cabina. En móvil la tarjeta activa está densa y los consejos quedan bajo la rueda.

**Quién lo tiene.** El DJ en cabina (decisión en segundos) y el DJ que estudia (profundidad).

**Objetivo.** Dos niveles: **Cabina** (vista rápida) y **Teoría/Estudio** (ficha expandible), ambos sin conexión.

**Nombres compartidos.**

| Nombre | Significado |
|---|---|
| Movimiento | Salto desde una tonalidad definido por (Δnúmero, cambio de letra) |
| Notas compartidas | Tamaño (0–7) de la intersección de las escalas de dos tonalidades |
| Función T/S/D | Tónica / Subdominante / Dominante de un grado |
| Cabina | Vista rápida de decisión |
| Teoría | Vista de estudio con acordeones |

## Invariants

INV-1, INV-3, INV-6, INV-7 (ver épica) y la Definition of Done de `CLAUDE.md`.

## Journeys and flows

- **UJ-1 Cabina:** el DJ activa una tonalidad, ve 10 movimientos agrupados por riesgo con destino y `n/7`; toca uno y ve efecto y técnica de EQ en una línea.
- **UJ-2 Rescate:** ante un choque toca «Rescate 3 s» y ve 3 pasos (el bajo manda, recalcular desde el track activo, elegir un movimiento ≥ 6/7).
- **UJ-3 Estudio:** en Teoría abre un acordeón (matriz, armonía, cadencias, modos, física del audio).
- **UJ-4 Progresiones:** cada paso muestra su función T/S/D además de la energía curada; al tocar un paso no se pierde la progresión activa.

## Requirements

**S1 — Motor de teoría**
- **REQ-01** La app deberá calcular la tónica de cualquier `KeyId` con `(11 + 7·(n−1)) mod 12` (B) y −3 (A).
- **REQ-02** La app deberá calcular las notas compartidas entre cualquier par de las 24 tonalidades por intersección de escalas.
- **REQ-03** La app deberá calcular el intervalo ascendente en semitonos entre dos tonalidades.
- **REQ-04** La app deberá nombrar cada tonalidad con la convención Mixed In Key como principal y la enarmónica como secundaria.
- **REQ-05** El motor no deberá importar `services/`, `supabase` ni usar `fetch`, y no deberá añadir dependencias.

**S2 — Matriz de 10 movimientos**
- **REQ-06** La app deberá definir 10 movimientos por (Δnúmero, cambio de letra): misma, relativa, +1, −1, diagonal +1, diagonal −1, +2 Energy Boost, paralela/intercambio modal (+3 si A→B, −3 si B→A, cambia letra), −3 tercera menor ascendente, +7 modulación cromática.
- **REQ-07** Destino, notas compartidas e intervalo deberán derivarse por algoritmo; los tests fijarán los recuentos 7,7,6,6,6,6,5,4,4,2 en las 24 tonalidades.
- **REQ-08** Cada movimiento deberá tener efecto emocional y técnica de mezcla/EQ.
- **REQ-09** Los tipos `KeyData`, `PathType` y `buildPaths` existentes no deberán cambiar.

**S3 — Armonía funcional y modos**
- **REQ-10** La app deberá derivar los 7 acordes diatónicos y su función T (I, iii, vi), S (IV, ii), D (V, vii°).
- **REQ-11** La app deberá mostrar menor natural, armónica y melódica y qué notas cambian.
- **REQ-12** La app deberá modelar 4 cadencias: Auténtica V→I, Plagal IV→I, Semicadencia →V, Rota V→vi.
- **REQ-13** La app deberá explicar el intercambio modal ligado al movimiento paralela.
- **REQ-14** La app deberá calcular Dórico, Mixolidio, Lidio y Frigio con su nota característica (Berklee 301), solo en Teoría.

**S4 — Guía de cabina**
- **REQ-15** Key Lock/Master Tempo: ~6 % = 1 semitono = `+7` en la rueda, calculado con helpers.
- **REQ-16** Phrasing de 8/16/32 compases con duración calculada según BPM.
- **REQ-17** Las 3 reglas del Break (ver pregunta abierta).
- **REQ-18** Protocolo de rescate de 3 segundos: el bajo manda; recalcular desde el track activo.
- **REQ-19** Señales de estancamiento armónico (20–30 min).
- **REQ-20** Mezcla de tonalidades lejanas con EQ, stems y cortes de frase.

**S5 — UI móvil**
- **REQ-21** La tarjeta activa deberá mostrar los 10 movimientos agrupados por riesgo, con detalle inline al tocar.
- **REQ-22** Una pestaña Teoría deberá mostrar acordeones, uno abierto a la vez.
- **REQ-23** La navegación deberá soportar 5 pestañas a 375 px con etiquetas compactas o scroll horizontal limpio y targets ≥ 44 px.
- **REQ-24** Progresiones deberá mostrar la función T/S/D por paso, conservar `energy` curado y mantener el contexto al tocar un paso.
- **REQ-25** `<UpdateBanner />` deberá seguir sobre `<AuthGate>` y toda la lógica de vista deberá vivir en módulos puros testeables.

**S6 — Cierre**
- **REQ-26** `check-invariants` deberá fallar si `src/data/theory/**` o los datos de teoría importan `services/`, `supabase` o usan `fetch`.
- **REQ-27** `npm run verify` deberá terminar en verde.
- **REQ-28** Deberán existir retrospectiva y `deferred-work.md` actualizado.

## Rules, edge cases and failure modes

- Cualquier par de tonalidades debe dar 0–7 notas compartidas; nunca `NaN` ni valores fuera de rango.
- `wrap` de números: 12 +1 → 1; 1 −1 → 12.
- Etiquetas largas (modo classic/dual) no deben provocar scroll horizontal a 360–375 px.
- El contenido es estático y se precachea por `globPatterns`; no se añaden assets fuera de `src/`.

## Instrumentation

Guion manual: (1) `npm run dev`, DevTools a 375 px, abrir Cabina y Teoría; (2) `npm run build` + `npm run preview`, modo avión: todo carga; (3) tras actualizar el SW, la sesión y el pase offline siguen. Sin analítica ni red.

## Seams

Datos y motor (`src/data/`) ↔ view-models puros (`src/features/theory/`) ↔ componentes. Único punto de contacto con la app existente: `ActiveKeyCard`, `ProgressionsView` y una pestaña en `App.tsx`.

## Product specifics

Español, sin relleno; texto de detalle ≥ `text-sm`; contraste AA.

## Changes to the parent

`docs/documento_maestro_caso_de_negocio_y_arquitectura.md` no cambia; se añade `docs/referencia-musical-camelot-berklee-mik.md`.

## Chunky story slice map

S1 motor → S2 matriz → S3 armonía → S4 cabina → S5 UI → S6 cierre.

## Open questions

- Las **3 reglas del Break** no se definieron en la petición: el dueño debe aportarlas (o validar una redacción propuesta) antes de la Ola 4.
- Rango exacto de la clasificación de riesgo (propuesta: ≥6 bajo, 5 medio, ≤4 alto, 2 muy alto).
- Etiquetas compactas de 5 pestañas (propuesta: Rueda · Progres. · Teoría · Perfil · Admin).
