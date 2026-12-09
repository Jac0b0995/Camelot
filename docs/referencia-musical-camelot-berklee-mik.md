# Referencia musical verificada — Rueda Camelot, armonía funcional y cabina

Base de conocimiento de la Épica 3. El contenido numérico (notas compartidas, intervalos, % de tempo) se **calcula por algoritmo** en `src/data/theory/`; aquí queda la tabla de referencia contra la que los tests lo verifican. Los textos pedagógicos (emoción, técnica de EQ) son redacción propia y deben revisarse contra las fuentes.

## 1. Fórmulas

- Tónica (pitch class, Do = 0) de `nB` = `(11 + 7·(n−1)) mod 12`. Ejemplo: 8B → 0 (Do), 1B → 11 (Si), 3B → 1 (Do♯/Re♭).
- Tónica de `nA` = tónica de `nB` − 3 (relativa menor). Ejemplo: 8A → 9 (La), 1A → 8 (Sol♯/La♭).
- Mayor = {0,2,4,5,7,9,11}; menor natural = {0,2,3,5,7,8,10}, transpuestas a la tónica.
- Notas compartidas = tamaño de la intersección de los dos conjuntos de 7 notas.
- Intervalo ascendente de la tónica para un salto de `Δn` números = `(7·Δn) mod 12` semitonos.
- Tempo: `%tempo = 2^(s/12) − 1`; 1 semitono = 5,95 % ≈ 6 %. Un `+7` en la rueda = `7·7 mod 12` = +1 semitono.

## 2. Matriz definitiva de 10 movimientos (verificada)

Ejemplos desde 8B (Do mayor) salvo indicación. «Letra» = cambio A↔B.

| # | Movimiento | Δn | Letra | Destino (8B) | Notas compartidas | Intervalo entre tónicas | Riesgo |
|---|---|---|---|---|---|---|---|
| 1 | Misma tonalidad | 0 | igual | 8B | 7/7 | unísono | bajo |
| 2 | Relativa (A↔B) | 0 | cambia | 8A | 7/7 | tercera menor descendente (Do→La) | bajo |
| 3 | +1 (Dominante) | +1 | igual | 9B | 6/7 | quinta justa ascendente | bajo |
| 4 | −1 (Subdominante) | −1 | igual | 7B | 6/7 | cuarta justa ascendente | bajo |
| 5 | Diagonal +1 | +1 | cambia | 9A | 6/7 | tercera mayor ascendente | bajo |
| 6 | Diagonal −1 | −1 | cambia | 7A | 6/7 | segunda mayor ascendente | bajo |
| 7 | +2 Energy Boost | +2 | igual | 10B | 5/7 | segunda mayor ascendente | medio |
| 8 | Paralela / Intercambio modal | +3 si A→B, −3 si B→A | cambia | 5A (Do menor) | 4/7 | misma tónica (unísono) | medio-alto |
| 9 | −3 Tercera menor ascendente | −3 | igual | 5B (ej. 8A → 5A) | 4/7 | tercera menor ascendente | medio-alto |
| 10 | +7 Modulación cromática | +7 | igual | 3B | 2/7 | semitono ascendente | alto |

Comprobado por script desde 8B, 8A, 3A y 11B: los recuentos son idénticos para cualquier base (7,7,6,6,6,6,5,4,4,2). Ejemplos del movimiento 8: 8A (La menor) → 11B (La mayor); 8B (Do) → 5A (Do menor).

Clasificación calculada por umbral: ≥ 6/7 = mezcla larga; 5/7 = energía; ≤ 4/7 = requiere EQ, corte de frase o stems.

## 3. Armonía funcional (Berklee Harmony 1–4 / 201–301)

- **Dial de tensión:** Tónica (reposo) = I, iii, vi · Subdominante (movimiento) = IV, ii · Dominante (tensión) = V, vii°.
- **Menor natural / armónica / melódica:** natural = b3 b6 b7; armónica = 7.ª elevada (V pasa a mayor, aparece el sensible); melódica (ascendente) = 6.ª y 7.ª elevadas.
- **Cadencias:** Auténtica V→I (conclusión), Plagal IV→I (suave, «amén»), Semicadencia →V (suspensión), Rota V→vi (sorpresa).
- **Intercambio modal:** tomar prestados acordes del modo paralelo (p. ej. iv o bVI en mayor); en la rueda corresponde al movimiento 8.
- **Modos (calculados, solo en vista Teoría):** Dórico (6.ª mayor), Mixolidio (b7), Lidio (#4), Frigio (b2). Cada modo comparte armadura con otra tonalidad de la rueda; se destaca su nota característica.

## 4. Guía táctica de cabina

- **Key Lock / Master Tempo:** con Key Lock activo cambiar tempo no cambia la tonalidad; con Key Lock apagado, ~6 % de tempo = 1 semitono = `+7` en la rueda.
- **Phrasing:** mezclar en límites de frase de 8, 16 o 32 compases.
- **Break:** tres reglas por definir con la fuente (ver PRD, pregunta abierta).
- **Rescate en 3 segundos ante choque armónico:** el bajo manda; recalcular desde el track activo.
- **Estancamiento armónico:** si pasan 20–30 min en el mismo vecindario de la rueda, forzar un movimiento de energía.
- **Tonalidades lejanas:** usar EQ (recortar graves de uno), stems (solo percusión/acapella) y cortes de frase.

## 5. Convención de nombres (enarmonía)

Principal: la de Mixed In Key (p. ej. 1A = A♭m, 2A = E♭m, 3A = B♭m, 1B = B, 2B = F♯, 3B = D♭). Secundaria: la enarmónica (1A = G♯m, 3B = C♯). Se muestra la secundaria entre paréntesis.

## 6. Referencias

- Berklee College of Music, *Harmony 1–4* (cursos 201–301): funciones armónicas, cadencias, escalas menores, modos, intercambio modal.
- Mixed In Key, sistema Camelot Wheel / Harmonic Mixing: numeración 1–12 + A/B.
- Verificación: tests Vitest de `src/data/theory/` (Ola 1) y `src/data/moves.ts` (Ola 2).
