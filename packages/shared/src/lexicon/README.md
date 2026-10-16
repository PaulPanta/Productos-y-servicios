# Especificación para ampliar el léxico de señas (LSP: Lengua de Señas Peruana)

Repo: /home/ronaldo/Ronaldo/Lenguaje-Señas (monorepo Bun). Paquete: packages/shared.

## Qué es una seña aquí
Cada seña es un objeto `LexiconSign` (ver packages/shared/src/lexicon-types.ts) que el avatar 3D ANIMA y
el reconocedor COMPARA. Lee primero:
- packages/shared/src/lexicon-types.ts (tipos, categorías permitidas, helper `sign`)
- packages/shared/src/lexicon/base.ts (41 señas existentes: ejemplos de estilo y palabras YA OCUPADAS)
- packages/shared/src/alphabet.ts (ids de configuraciones manuales válidas: ALL_SHAPES)
- packages/shared/src/translation/text-to-signs.ts (FUNCTION_WORDS: palabras que el traductor descarta; NO las uses)

Formato (usa el helper `sign` y el estilo de base.ts; Biome formatea con lineWidth 140):
```ts
import { type LexiconSign, sign } from "../lexicon-types"

export const XXX_SIGNS: readonly LexiconSign[] = [
  sign({
    gloss: "MAMA",                       // MAYÚSCULAS, sin tildes salvo Ñ, palabras unidas con "-" (BUENOS-DIAS)
    words: ["mama", "madre", "mami"],    // formas en español YA NORMALIZADAS: minúsculas, sin tildes, ñ→n, máx 3 palabras
    category: "familia",                 // una de SignCategory
    description: "Mano abierta toca la barbilla dos veces.",  // cómo se articula, en español, 1 frase
    dominant: { shape: "OPEN", location: "chin", motion: "tap" },
    durationMs: 900,                     // 500..1600
  }),
]
```
- shape: SOLO ids de ALL_SHAPES: letras A B C D E F G H I K L M N O P Q R S T U V W X Y Z y formas OPEN FLAT POINT BENT CLAW THUMB_UP.
- location: forehead | eyes | mouth | chin | cheek | chest | shoulder | neutral | waist
- motion: none | wave | tap | circle | forward | toward | down | up | side | shake | arc
- rotation opcional { tilt?, pitch?, roll? } en grados (tilt 90 = mano de lado; pitch 80 = palma hacia arriba).
- weak opcional: segunda mano (señas a dos manos), mismos campos.

## Reglas
1. `words`: pon la forma base (infinitivo para verbos; masculino singular para sustantivos/adjetivos con género)
   y sinónimos frecuentes del español peruano. NO hace falta listar conjugaciones, plurales ni femeninos:
   un lematizador los resuelve (digo→decir, niñas→niño, casitas→casa). Sí lista formas irregulares que no
   compartan raíz si son muy frecuentes, y frases fijas de hasta 3 palabras ("cuarto de bano").
2. Unicidad: cada glosa es única en TODO el léxico y cada palabra normalizada pertenece a UNA sola glosa.
   No reutilices glosas ni palabras de base.ts. Respeta tu dominio (lista abajo) para no chocar con otros
   agentes que trabajan en paralelo en otros archivos.
3. Articulación plausible: describe una seña razonable e icónica (deíctica para partes del cuerpo, inicializada
   con la letra del alfabeto cuando es común en señas hispanas, etc.). No podemos verificar cada seña LSP real:
   todo el léxico se documenta como aproximación a validar con la comunidad sorda peruana. Aun así, que sea
   coherente: ubicación según el significado (comida→mouth, pensar→forehead, ver→eyes, emociones→chest), y
   variedad de parámetros (no pongas 100 señas iguales, eso arruina el reconocimiento).
4. Nada de marcas comerciales ni nombres de personas.
5. Vocabulario pensado para conversación cotidiana en Perú.

## Validación (obligatoria antes de terminar)
```bash
cd /home/ronaldo/Ronaldo/Lenguaje-Señas && bunx biome check --write packages/shared/src/lexicon/<tu-archivo>.ts
cd packages/shared && bun test && bunx tsc --noEmit -p .
```
`test/lexicon.test.ts` valida unicidad, normalización y parámetros. Si aparece un duplicado entre TU archivo y
base.ts, corrige el tuyo. Si el duplicado es con el archivo de OTRO agente, quita la palabra del tuyo solo si
pertenece claramente al otro dominio; si no, déjala y repórtala. No edites archivos que no sean el tuyo.
Reporte final: nº de señas añadidas, categorías usadas, duplicados pendientes (si hay), resultado de tests.
