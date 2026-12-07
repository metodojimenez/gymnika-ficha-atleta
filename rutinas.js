/* ====================== RUTINAS (PANEL DEL COACH) ======================
   Fuente: Macrociclo Gymnika · Documento Master 2026-2027.
   Vista general para el equipo: qué rutinas R1-R5 tocan en la semana del macrociclo, con su dosis.
   R1, R2 y R3 son el 1.º, 2.º y 3.º día de la semana de cada persona; R4 y R5 se reparten según
   cuántos días viene (tabla "Reparto según los días de asistencia").
   Desde el 7 dic 2026 rige la nueva programación (más abajo, "NUEVA PROGRAMACIÓN"); las semanas anteriores
   conservan la de antes (RUTINAS_V1, SESIONES, BLOQUES_R4...). */

const RUTINAS = {
  R1: { titulo: "Empuje: sentadilla + press" },
  R2: { titulo: "Arrastre: bisagra + jalón" },
  R3: { titulo: "Rotación y anti-rotación" },
  R4: { titulo: "La contraria a la fase" },
  R5: { titulo: "Descarga: rotaciones, equilibrio y respiración" }
};
/* Títulos de la programación anterior (hasta la semana 13 del primer ciclo) */
const RUTINAS_V1 = {
  R1: { titulo: "Empuje inferior (sentadilla) + jalón superior" },
  R2: { titulo: "Bisagra + empuje superior" },
  R3: { titulo: "Empuje y arrastre con trineo + unilateral + resistir rotación" },
  R4: { titulo: "Movilidad y descompresión" },
  R5: { titulo: "Propiocepción, equilibrio y SNC" }
};

/* Reparto de la semana (semana 1, 2 y 3 del bloque de 3 semanas) según los días de asistencia */
const REPARTO = {
  3: [["R1", "R2", "R3"], ["R1", "R2", "R4"], ["R1", "R2", "R5"]],
  4: [["R1", "R2", "R3", "R4"], ["R1", "R2", "R3", "R5"], ["R1", "R2", "R3", "R4"]],
  5: [["R1", "R2", "R3", "R4", "R5"], ["R1", "R2", "R3", "R4", "R5"], ["R1", "R2", "R3", "R4", "R5"]]
};
/* Semanas de descarga (6 y 20): prioridad a 2 rutinas R4; "r" = reducida */
const REPARTO_DESCARGA = {
  3: ["R4", "R1r", "R4"],
  4: ["R4", "R1r", "R4", "R2r"], 5: ["R4", "R1r", "R4", "R2r", "R5"]
};

/* Bloque 1 · Calentamiento: dos subcategorías, el coach elige 2 de cada una.
   Movilidad: todo lo que antes era pre-calentamiento + dead bug, inchworm y cosaca.
   Activación: lo de activación + el menú Gymnika. [ejercicio, dosis, regresión] */
const DOSIS_MOVILIDAD = "45-60'' o 6-8 por lado";
const CAL_MOVILIDAD = [
  ["Gatos", DOSIS_MOVILIDAD, ""],
  ["Zancada con un pie a la altura de la mano, alternando", DOSIS_MOVILIDAD, ""],
  ["Aperturas de cadera", DOSIS_MOVILIDAD, ""],
  ["Aperturas de cadera en L", DOSIS_MOVILIDAD, ""],
  ["90-90", DOSIS_MOVILIDAD, ""],
  ["World's greatest stretch", DOSIS_MOVILIDAD, ""],
  ["Círculos con palo adelante y atrás, por encima y por debajo de la cabeza", DOSIS_MOVILIDAD, ""],
  ["Loaded beast con pierna extendida", DOSIS_MOVILIDAD, ""],
  ["Rotaciones de nadador", DOSIS_MOVILIDAD, ""],
  ["Amarrocados", DOSIS_MOVILIDAD, ""],
  ["Halos con poca resistencia", DOSIS_MOVILIDAD, ""],
  ["Pulpos (rotación externa e interna de hombros, cada hombro independiente del otro)", DOSIS_MOVILIDAD, ""],
  ["Dead bug con exhalación", "6 c/l", "Solo piernas"],
  ["Inchworm con rotación torácica", "4", "Caminar manos desde cajón"],
  ["Sentadilla cosaca sin carga", "4 c/l", "Rango parcial, con apoyo"]
];
const MENU_GYMNIKA = ["Ranas", "San José", "Aperturas en L", "El 4 (estiramiento de glúteo)", "Hinge de cadera", "Good morning", "Pivoteos de cadera"];
const ROTACIONES_CADERA = ["Patada de Ballet", "Caballero", "Cachetadas", "Señoritas", "Libro abierto y cerrado"];
const CAL_ACTIVACION = [
  ["Bear crawl", "2 × 10 m", "Cuadrupedia estática 20''"],
  ["Puente de glúteo con marcha", "8 c/l", "Puente bilateral"],
  ["Band pull-apart + push-up escapular", "12 + 8", "Push-up escapular en pared"],
  ...MENU_GYMNIKA.map(x => [x + " · menú Gymnika", "30-45'' o 6-8 por lado", ""])
];

/* Bloque 2 · Aproximación: ejercicios que complementan el patrón del día; se eligen 3 que activen todo el cuerpo.
   La rotación es un patrón de movimiento más dentro de este banco. */
const APROXIMACION = [
  ["Tren superior", "Tríceps · Pecho · Hombros · Bíceps · Cuello · Escapulares · Dorsales · Trapecios"],
  ["Bisagras", "Bisagra · Bisagras unipodales: lunges, búlgaras"],
  ["Estabilidad", "Isometría en bosu · Catch pos · Catch pos a 1 pie · Bosu a 1 pie · Bosu a 2 pies"],
  ["Carries", "Farmer · Suitcase · Clean · Press"]
];

/* Banco Gymnika: ejercicios propios del centro, elegibles en Aproximación (bloque 2) y Principales (bloque 3) de R1-R3 */
const BANCO_GYMNIKA = [
  ["Piernas", ["Deep squat", "Pistol squat", "Sumo squat", "Switch lunge", "Lunges cortos", "Lunges normales", "Lunges isométricos", "Lunges con salto", "Halo + deep squat"]],
  ["Potencia", ["Clean", "Snatch", "Box jump", "Drop box"]],
  ["Hombro y tren superior", ["Letras W-T-Y", "Rotadores de hombro con mancuerna", "Rotadores de hombro con elástico", "Rutina madre de hombros con loop", "Tiger push-up", "Paralelas", "Remo con rotación (liga)"]],
  ["Core y rotación", ["TGU", "Renegade", "Windmill", "Windmill en zancada", "Patada lateral"]],
  ["Palo asimétrico", ["Palo asimétrico: empuje", "Palo asimétrico: jalón", "Palo asimétrico: golpe de costado", "Palo asimétrico: golpe de arriba"]]
];

/* Bloque 4 · Complementarios del crusher: baja la carga y sube la energía para terminar de fatigar */
const COMPLEMENTARIOS_CRUSHER = ["Sprints con resistencia", "Parado a echado boca arriba", "Parado a echado boca abajo", "Parado a sentado", "Echado a sentado", "Sprawls"];

/* e(nombre, series, reps, intensidad, descanso, claves, regresión, principal) */
function e(n, s, r, i, d, c, g, p){ return { n, s, r, i, d, c, g, p: !!p }; }

const SESIONES = {
  F1: {
    R1: [
      e("Sentadilla frontal", "4", "4-6", "RPE 7 → 9", "2'30-3'", "Codos altos, tronco vertical, rodilla sigue al pie", "Goblet squat", 1),
      e("Dominada lastrada", "4", "3-6", "RPE 7 → 9", "2'30-3'", "Escápulas abajo antes de tirar, sin balanceo", "Dominada con banda", 1),
      e("Búlgara con KB en rack", "3", "6 c/l", "RIR 2", "90''", "Pie delantero completo, pelvis nivelada", "Split squat"),
      e("Pallof con pausa semi-arrodillado", "3", "8 c/l, pausa 3''", "RIR 2", "60''", "Costillas abajo, cadera fija", "Pallof de pie, banda ligera")
    ],
    R2: [
      e("Peso muerto con barra", "4", "3-5", "RPE 7 → 9", "3'", "Barra pegada, columna neutra, empujar el piso", "PM con KB", 1),
      e("Press landmine 1 brazo semi-arrodillado", "4", "5-6 c/l", "RPE 7 → 9", "2'", "Glúteo de la rodilla apoyada activo, sin arquear", "Press landmine 2 manos", 1),
      e("Remo Meadows", "3", "6-8 c/l", "RIR 2", "90''", "Codo hacia la cadera, tronco quieto", "Remo con mancuerna apoyado"),
      e("Carrera de maleta pesada", "3", "20-30 m c/l", "RPE 8", "90''", "Hombros nivelados, paso normal", "15 m, carga ligera")
    ],
    R3: [
      e("Empuje de trineo pesado", "5", "15 m", "RPE 8", "2'", "Línea hombro-cadera-tobillo, pasos cortos", "Trineo ligero", 1),
      e("Fondos lastrados", "4", "4-6", "RPE 7 → 9", "2'30", "Hombro bajo control, rango sin dolor", "Fondos en banco", 1),
      e("PMR 1 pierna con KB contralateral", "3", "6 c/l", "RIR 2", "90''", "Cadera cuadrada, espalda larga", "PMR 1 pierna con apoyo de mano"),
      e("Arrastre de trineo hacia atrás", "4", "20 m", "RPE 7-8", "90''", "Talones que empujan, tronco inclinado", "Carga ligera"),
      e("Remo renegado", "3", "6 c/l", "RIR 2", "60''", "Pies separados, cadera sin girar", "Desde rodillas")
    ]
  },
  F2: {
    R1: [
      e("Goblet squat con pausa 2''", "3→4", "10-12", "RIR 2-3", "60-90''", "Pausa abajo sin rebote", "Goblet a cajón", 1),
      e("Remo invertido TRX pies elevados", "3→4", "10-15", "RIR 2-3", "60-90''", "Cuerpo en tabla, pecho a las manos", "TRX más vertical", 1),
      e("Zancada inversa con chaleco", "3", "10 c/l", "RIR 2", "60''", "Rodilla trasera cerca del piso, tronco alto", "Sin chaleco, con apoyo"),
      e("Plank pull-through con KB", "3", "8 c/l", "RIR 2", "45''", "Cadera quieta al arrastrar", "Desde rodillas")
    ],
    R2: [
      e("KB swing ruso", "3→4", "15", "RIR 2-3", "60-90''", "Bisagra, no sentadilla; brazos pasivos", "PMR con KB", 1),
      e("Push-up con chaleco o en déficit", "3→4", "10-15", "RIR 2", "60-90''", "Cuerpo en bloque, codos a 45°", "Manos en cajón", 1),
      e("Remo con mancuerna a 1 brazo apoyado en banco", "3", "10 c/l", "RIR 2", "60''", "Mano y rodilla apoyadas, columna neutra", "Remo con elásticos"),
      e("Farmer asimétrico", "3", "30 m", "RPE 7", "45''", "Tronco recto con cargas distintas", "Simétrico ligero")
    ],
    R3: [
      e("Step-up alto con mancuernas", "3", "10 c/l", "RIR 2", "60''", "Sube la pierna de arriba, sin impulso de la de abajo", "Cajón bajo", 1),
      e("Press landmine de pie", "3", "12 c/l", "RIR 2", "60''", "Costillas abajo, empuje hacia adelante y arriba", "Semi-arrodillado 2 manos", 1),
      e("Hip thrust 1 pierna", "3", "12 c/l", "RIR 2", "60''", "Pelvis nivelada arriba", "Puente bilateral"),
      e("Trineo adelante/atrás", "4", "20 + 20 m", "RPE 7", "60''", "Ritmo constante", "Carga ligera"),
      e("Bear crawl con chaleco", "3", "20 m", "RPE 7", "45''", "Rodillas a 2 cm del piso, espalda plana", "Sin chaleco, 10 m")
    ]
  },
  F3: {
    R1: [
      e("Sentadilla frontal → salto a cajón", "3-4 pares", "3 + 4", "RPE 8 + máxima intención", "60-90'' / 2'30-3'", "Aterrizar suave en el cajón y bajar caminando", "Goblet → sentarse y levantarse rápido con med ball", 1),
      e("Dominada lastrada → slam de med ball", "3 pares", "3 + 5", "RPE 8 + máxima", "60-90'' / 2'30", "Slam con todo el cuerpo, no solo brazos", "Dominada con banda → slam ligero", 1),
      e("Pallof explosivo", "3", "6 c/l", "Salida rápida, pausa 1''", "60''", "Cadera fija durante la salida", "Pallof con pausa")
    ],
    R2: [
      e("Peso muerto → KB swing explosivo", "3-4 pares", "3 + 5", "RPE 8 + máxima", "60-90'' / 3'", "Swing con cadera que «chasquea»", "PM con KB → PMR con KB rápido", 1),
      e("Press landmine pesado → pase de pecho med ball", "3 pares", "3 c/l + 5", "RPE 8 + máxima", "60-90'' / 2'30", "Pase de pie, soltar al final del empuje", "Landmine 2 manos → pase ligero", 1),
      e("Carrera de maleta", "3", "20 m c/l", "RPE 7-8", "60''", "Hombros nivelados", "Carga ligera")
    ],
    R3: [
      e("Sprint con trineo ligero", "6", "10-15 m", "Carga que permita postura de sprint", "2'", "Inclinación desde el tobillo, brazos activos", "Trineo en marcha rápida", 1),
      e("Landmine push press", "4", "3-4 c/l", "Carga moderada, máxima velocidad", "2'", "Impulso de piernas y extensión completa", "Landmine 2 manos rápido", 1),
      e("Clean de KB", "4", "4-5 c/l", "Moderada, máxima velocidad", "2'", "KB cerca del cuerpo, recepción suave", "High pull KB", 1),
      e("High pull KB", "3", "5", "Moderada", "90''", "Codos altos, cadera explosiva", "Swing corto")
    ]
  }
};
/* Fase 3 (explosiva): en R1 y R2 los principales son un contraste de 4 partes; con 3 partes se elimina el asistido.
   Isometría: sostener la posición 10-30''. Asistido: banda elástica a favor del movimiento, que ayuda al atleta.
   R3 no lleva contraste. */
const CONTRASTE_F3 = {
  R1: [
    { patron: "Sentadilla", partes: ["Sentadilla pesada, cualquier variante · 5 reps", "Sentadilla isométrica: sostener la posición 10-30''", "Saltos al cajón, saltos con peso o drop jumps", "Saltos asistidos con banda elástica a favor del movimiento"] },
    { patron: "Jalón", partes: ["Dominada lastrada pesada · 5 reps", "Dominada isométrica: sostener la posición 10-30''", "Slam de med ball", "Jalón explosivo asistido con banda elástica a favor del movimiento"] }
  ],
  R2: [
    { patron: "Bisagra", partes: ["Peso muerto pesado · 5 reps", "Peso muerto isométrico: sostener la posición 10-30''", "KB swing explosivo", "Bisagra explosiva asistida con banda elástica a favor del movimiento"] },
    { patron: "Empuje", partes: ["Press landmine pesado · 5 reps", "Press landmine isométrico: sostener la posición 10-30''", "Pase de pecho con med ball", "Empuje explosivo asistido con banda elástica a favor del movimiento"] }
  ]
};
const PLIO_EXTENSIVA = [
  e("Pogos", "3", "10-15 contactos", "Baja, rítmica", "60''", "Tobillo rígido, contacto corto, rodilla casi recta", "Pogos sin despegar (talones)"),
  e("Saltos de tobillo adelante/atrás y laterales sobre línea", "3", "10 c/dirección", "Baja", "60''", "Silenciosos, mirada al frente", "Paso rápido sin salto"),
  e("Saltos con minivallas continuos", "3", "6-8 contactos", "Baja-media", "90''", "Rebote corto, brazos coordinados", "Pasar caminando rápido"),
  e("Saltos laterales con estabilización", "3", "5 c/l", "Media, aterrizaje 2''", "60''", "Rodilla sobre el pie, cadera atrás", "Paso lateral con freno"),
  e("Push-up pliométrico a cajón", "3", "5-6", "Media", "90''", "Manos elevadas, recepción suave", "Push-up rápido en pared")
];
const PLIO_INTENSIVA = [
  e("Drop jump desde cajón 30-45 cm", "3-4", "4-5 contactos", "Máxima, contacto mínimo", "2'", "Caer, rebotar rápido y alto; si se hunde, bajar el cajón", "Extensiva", 1),
  e("Saltos continuos con vallas", "3", "5 contactos", "Máxima", "2'", "Rodillas arriba, sin pausa entre vallas", "Minivallas", 1),
  e("Bounds alternos", "3", "6 contactos", "Alta", "2'", "Empuje horizontal largo, brazos opuestos", "Skips largos", 1),
  e("Skater reactivo", "3", "4 c/l", "Alta", "90''", "Rebote inmediato al lado contrario", "Salto lateral con estabilización"),
  e("Drop push-up", "3", "4-5", "Alta", "2'", "Caer desde cajones bajos y empujar al instante", "Push-up pliométrico a cajón"),
  e("Pase de rebote med ball a pared", "3", "8", "Alta", "90''", "Recibir y soltar sin pausa", "Pase normal")
];
const MANTENIMIENTO = {
  R1: e("Mantenimiento: sentadilla frontal + dominada lastrada", "2-3", "3", "RPE 7-8", "2'", "Igual que en la Fase 1", "Regresión de la Fase 1", 1),
  R2: e("Mantenimiento: peso muerto + press landmine", "2-3", "3", "RPE 7-8", "2'", "Igual que en la Fase 1", "Regresión de la Fase 1", 1)
};

/* Dosis de la semana (progresión de cada fase): aptos · no aptos · qué cambia */
const DOSIS_SEMANA = {
  1: ["3 × 5-6, RPE 7", "2-3 × 8, RIR 3-4", "Cargas de referencia y técnica"],
  2: ["4 × 5-6, RPE 7-7,5", "3 × 8, RIR 3", "+1 serie"],
  3: ["4 × 4-5, RPE 8", "3 × 6-8, RIR 3", "+carga"],
  4: ["4 × 4-5, RPE 8-8,5", "3 × 6-8, RIR 2-3", "+carga"],
  5: ["4 × 3-4, RPE 8,5-9 (pico)", "3 × 6, RIR 2", "+carga; prueba de fuerza"],
  6: ["Descarga: 2 rutinas R4 y el resto reducidas", "Igual", "Volumen reducido antes de la Fase 2"],
  7: ["3 series, RIR 3", "2 series, RIR 3-4", "Adaptación; crusher de 5' a ritmo cómodo"],
  8: ["4 series, RIR 2", "3 series, RIR 3", "+1 serie; crusher de 5' a ritmo alto"],
  9: ["3 pares, pesado RPE 7,5", "2-3 pares, RPE ≤7; explosivos con med ball", "Técnica del par"],
  10: ["4 pares, RPE 8", "3 pares", "+1 par"],
  11: ["4 pares, RPE 8-8,5", "3 pares", "+carga en el pesado"],
  12: ["4 pares, RPE 8,5; med ball +1-2 kg", "3 pares", "+carga en el explosivo"],
  13: ["3 pares, RPE 8", "2-3 pares", "Consolidación y pruebas antes de la Fase 4"],
  14: ["60 contactos, baja altura", "30-40 contactos", "Inicio extensiva"],
  15: ["80 contactos", "40-50 contactos", "+contactos"],
  16: ["100 contactos; evaluación de criterios", "50-60 contactos", "+contactos"],
  17: ["Intensiva: 30-40 contactos, cajón 30 cm", "Extensiva 50-60", "Cambio a alta intensidad"],
  18: ["Intensiva: 40-50 contactos, cajón hasta 45 cm", "Extensiva 50-60", "+contactos y altura"],
  19: ["Pruebas: saltos primero (R1), fuerza después (R2-R3); resto de la sesión a RPE 6", "Igual", "Registrar todo y reclasificar por patrón"],
  20: ["Transición: 2 rutinas R4 + técnica de los principales de la Fase 1 a RPE 5-6", "Igual", "Fijar cargas de referencia de la semana 1"]
};
const PRUEBAS = [
  { sem: [5, 19], txt: "3-5 RM estimado (aptos) o reps a carga fija (no aptos) en sentadilla, peso muerto, dominada y press landmine" },
  { sem: [5, 19], txt: "Push-up máximas con técnica y dominadas máximas" },
  { sem: [7, 8, 19], txt: "Rondas del crusher estándar en 5'" },
  { sem: [9, 13, 16, 19], txt: "Salto vertical con alcance en pared (3 intentos, el mejor)" },
  { sem: [9, 13, 19], txt: "Salto horizontal con aterrizaje estabilizado (3 intentos)" },
  { sem: [17, 18, 19], txt: "Triple salto horizontal desde parado (solo quienes hacen intensiva)" }
];
const CRUSHER = {
  F1: ["KTB complex pesado y corto · Farmer carry pesado 30 m + arrastre de trineo 20 m", "KTB complex ligero · Farmer moderado 20 m", "3 rondas, descanso libre. Carga alta, técnica simple, sin fallo"],
  F2: ["KTB complex por rondas · Bear crawl complex · EMOM: KB swing 10 + goblet squat 8 + push-up 8 + remo TRX 10", "Mismos formatos con regresiones y 60-70% de las reps", "AMRAP o EMOM de 5'. Poca pausa, técnica estable"],
  F3: ["Piques con resistencia · Saltos con resistencia de liga · Slam de med ball × 5", "Marcha rápida con resistencia · Slam ligero", "5-6 series de 5-8'', descanso completo. Se corta si la velocidad cae"],
  F4: ["Saltos largos, altos y laterales · Skater jump", "Saltos laterales con estabilización · Farmer + bear crawl", "3-4 series; los saltos se suman a los contactos del día"]
};
/* Rutinas de rotación: cada fila va de lo más fácil a lo más difícil; las regresiones son para no aptos */
const ROT_OPCIONES = {
  pallof: ["Resistir", "Pallof", "Pallof isométrico arrodillado con banda ligera → Pallof press semi-arrodillado", "Pallof press de pie, pies paralelos", "Pallof en zancada estática con pausa 3'' → Pallof con elevación sobre la cabeza"],
  zancada: ["Rotar", "Zancada con rotación", "Split squat estático con rotación, sin carga y con apoyo → Zancada inversa con rotación sin carga", "Zancada inversa con rotación, med ball al frente", "Zancada caminando con rotación → Zancada con rotación contra banda o landmine"],
  renegade: ["Resistir", "Renegade row", "Plancha alta con toques de hombro → Renegade row desde rodillas o con manos en banco", "Renegade row con pies anchos", "Renegade row con pies juntos y pausa 2'' → Renegade row + push-up"],
  lanzamiento: ["Rotar", "Lanzamiento rotacional de med ball", "Giro y pase lento a un compañero → Lanzamiento rotacional semi-arrodillado con balón ligero", "Lanzamiento rotacional de med ball a pared, de pie", "Lanzamiento con paso previo → Lanzamiento con rebote y recepción continua"],
  presslandmine: ["Rotar", "Press landmine con rotación", "Press landmine a 2 manos semi-arrodillado con giro corto → Press landmine a 1 brazo semi-arrodillado con rotación", "Press landmine a 1 brazo de pie con rotación", "Press con rotación e impulso de piernas → Press con rotación y paso"],
  plancha: ["Resistir", "Plancha frontal", "Plancha con manos en banco → Plancha en antebrazos desde rodillas", "Plancha frontal en antebrazos, 30-40''", "Plancha con antebrazos en pelota de yoga → Círculos con los antebrazos en la pelota"],
  lateral: ["Resistir", "Plancha lateral", "Plancha lateral desde rodillas → Plancha lateral con pies escalonados", "Plancha lateral en antebrazo, 20-30''", "Plancha lateral con elevación de pierna → Plancha lateral con remo de banda"],
  marcha: ["Resistir", "Marcha estática", "Marcha estática sin carga con apoyo en pared → Marcha estática sin carga, pausa 2'' arriba", "Marcha estática con KB en una mano", "Marcha estática con KB en rack a un lado → Marcha estática con KB sobre la cabeza"],
  halo: ["Resistir", "Halo", "Halo sentado con disco ligero → Halo arrodillado con disco ligero", "Halo de pie con KB", "Halo semi-arrodillado con KB más pesada → Halo en zancada estática"],
  chop: ["Rotar", "Chop", "Chop arrodillado con banda ligera → Chop semi-arrodillado con banda", "Chop wood de pie con banda, de arriba hacia abajo", "Chop de abajo hacia arriba con pivote → Chop con med ball a velocidad"],
  pressuni: ["Rotar", "Press unilateral con rotación", "Press unilateral sentado sin rotación → Press unilateral semi-arrodillado con giro corto", "Press de hombro unilateral de pie con rotación", "Press unilateral con KB invertida y rotación → Push press unilateral con rotación"],
  suitcase: ["Resistir", "Marcha suitcase", "Sostén suitcase estático 20-30'' → Marcha suitcase 10-15 m con carga ligera", "Marcha suitcase 20 m, carga moderada", "Marcha suitcase pesada 30 m → Marcha suitcase con KB invertida"],
  windmill: ["Rotar", "Windmill", "Windmill sin carga, mano deslizando por la pierna → Windmill semi-arrodillado sin carga", "Windmill de pie con KB en la mano de abajo", "Windmill con KB arriba → Windmill con 2 KB"],
  cadera: ["Rotar", "Rotación de cadera", "Rotación de cadera de pie con apoyo en pared → Patada lateral en cuadrupedia con manos en el piso", "Rotación de cadera con el pecho apoyado en la pelota de yoga", "En la pelota con pausa 2'' arriba → En la pelota con banda sobre las rodillas"],
  silla: ["Resistir", "Silla romana", "Bird-dog → Isometría frontal en silla romana 15-20''", "Silla romana: extensión frontal hasta la línea neutra", "Isometría lateral en silla romana → Extensión lateral en silla romana"],
  barra: ["Resistir", "Barra asimétrica", "Sostén suitcase con KB → Barra asimétrica con poca carga, 15''", "Barra asimétrica sostenida de pie, 20-30''", "Barra asimétrica en zancada estática → Marcha estática con barra asimétrica"]
};
/* Qué se elige en cada fase (tabla "Fase · Énfasis · De dónde elegir") */
const ROTACION = {
  F1: ["Control lento con pausa", ["pallof", "chop", "windmill", "halo", "suitcase", "barra"]],
  F2: ["Más repeticiones y tiempo bajo tensión", ["plancha", "lateral", "renegade", "zancada", "marcha", "silla"]],
  F3: ["Rotación con velocidad", ["lanzamiento", "presslandmine", "pressuni", "chop"]],
  F4: ["Rotación reactiva y control", ["lanzamiento", "cadera", "pallof"]],
  C: ["Variantes medias a baja intensidad (libre)", Object.keys(ROT_OPCIONES)]
};
const BLOQUES_R4 = [
  ["Respiración", "5'", "Cucarachas y variantes", "2 × 5 respiraciones"],
  ["Movilidad de columna y cadera", "15'", "Gatos · Zancada con un pie a la altura de la mano · Aperturas de cadera · Aperturas de cadera en L · 90-90", "2 rondas, 6-8 por lado"],
  ["Movilidad escapular", "10'", "Círculos con palo · Rotaciones de nadador · Amarrocados · Halos con poca resistencia", "2 rondas, 8 repeticiones"],
  ["Rotaciones Gymnika", "10'", "Caballero · Cachetadas · Patada de Ballet", "8 repeticiones cada una"],
  ["Descompresión", "15'", "Ranas · San José · El 4 · Hinge de cadera · Good morning · Pivoteos de cadera · Cucarachas", "45-60'' por lado"],
  ["Respiración final", "5'", "Activación parasimpática", "2-3' y salida suave"]
];
const BLOQUES_R5 = [
  ["Pre-calentamiento de estabilidad", "5'", "Loaded beast con pierna extendida · Rotaciones de nadador · Halos con poca resistencia", "1 ronda"],
  ["Equilibrio estático", "12'", "Marcha estática · Barra asimétrica en isometría · Plancha lateral", "3 × 20-30'' por lado"],
  ["Equilibrio dinámico a 1 pierna", "15'", "PMR 1 pierna · Step-up alto lento · Windmill · Balance a una pierna en bosu · Catch en posición a una pierna · Air plane", "3 × 6 por lado, sin llegar a la fatiga"],
  ["Propiocepción en pelota", "10'", "Plancha con antebrazos en pelota de yoga · Rotación de cadera en pelota de yoga · Balance · Patadas laterales", "3 × 20-30'' u 8 por lado"],
  ["SNC", "13'", "Ejercicios con pelotas en equilibrio, coordinando movimientos distintos de brazos y piernas · Ejercicios posturales", "Series de 20-40'' con calidad, sin llegar a la fatiga"],
  ["Compensación", "5'", "Menú Gymnika", "3-4 ejercicios"]
];

/* ====================== NUEVA PROGRAMACIÓN ======================
   Rige desde el lunes 7 dic 2026 (semana 14 del primer ciclo) y en los ciclos siguientes.
   Semana del programa (p, 1 a 21): 1-6 Fase 1 · 7-9 Fase 2 · 10-14 Fase 3 · 15-17 pliometría extensiva ·
   18-19 intensiva · 20 pruebas · 21 transición. El primer ciclo (20 semanas) entra en p = semana + 1.
   R1 (empuje) y R2 (arrastre) siguen el enfoque de la fase; R3 es rotación y anti-rotación con el mismo enfoque;
   R4 es la contraria a la fase; R5 es de descarga.
   En R1-R3 hay dos principales fijos por fase (los que se prueban) y un principal que cambia cada semana. */
const NUEVA_DESDE = "2026-12-07";
const NUEVA_DESDE_ABS = 13;
function faseP(p){ return p <= 6 ? "F1" : p <= 9 ? "F2" : p <= 14 ? "F3" : p <= 17 ? "F4a" : p <= 19 ? "F4b" : "C"; }

/* Semanas de descarga (6 y 21): prioridad a 2 rutinas R5; "r" = reducida */
const REPARTO_DESCARGA_NUEVA = {
  3: ["R5", "R1r", "R5"],
  4: ["R5", "R1r", "R5", "R2r"], 5: ["R5", "R1r", "R5", "R2r", "R3r"]
};

/* Fijos: [nombre, claves, regresión] */
const FIJOS = {
  R1: [["Sentadilla frontal", "Codos altos, tronco vertical, rodilla sigue al pie", "Goblet squat"],
       ["Press landmine a 1 brazo", "Glúteo de la rodilla apoyada activo, sin arquear", "Press landmine 2 manos"]],
  R2: [["Peso muerto con barra", "Barra pegada, columna neutra, empujar el piso", "PM con KB"],
       ["Dominada lastrada", "Escápulas abajo antes de tirar, sin balanceo", "Dominada con banda"]],
  R3: [["Chop de pie con banda fuerte", "Giro desde el tronco, brazos largos, control al volver", "Chop semi-arrodillado con banda"],
       ["Marcha suitcase pesada", "Hombros nivelados, paso normal", "Marcha suitcase con carga ligera"]],
  R3F2: [["Zancada inversa con rotación y med ball", "Rodilla trasera cerca del piso, gira hacia la pierna de adelante", "Split squat estático con rotación, sin carga"],
         ["Renegade row", "Pies separados, cadera sin girar", "Desde rodillas"]]
};
/* Dosis de los fijos por semana del programa: [series, reps, intensidad] */
const DOSIS_FIJOS = {
  1: ["3", "5", "RPE 7 (~79 %)"], 2: ["4", "5", "RPE 7,5 (~80 %)"], 3: ["4", "4-5", "RPE 8 (~83 %)"],
  4: ["4", "4", "RPE 8,5 (~85 %)"], 5: ["4", "3", "RPE 9 (~89 %) · prueba 3-5 RM"], 6: ["2", "3-4", "Descarga: RPE 6-7"],
  7: ["3", "10", "70 % del 1RM estimado en la semana 5"], 8: ["4", "10", "70 %, mismo peso"], 9: ["4", "12", "70 %, mismo peso"]
};
const DOSIS_FIJOS_R3 = {
  1: ["3", "6", "RPE 7"], 2: ["4", "6", "Más carga"], 3: ["4", "5", "Más carga"], 4: ["4", "5", "Más carga"],
  5: ["4", "4", "Carga pico"], 6: ["2", "5", "Descarga: ligero"],
  7: ["3", "10", "3 en reserva"], 8: ["4", "10", "3 en reserva"], 9: ["4", "12", "3 en reserva"]
};
/* Fase 2: el peso muerto lleva menos repeticiones y la dominada se hace con banda o en jalón */
const REPS_PM_F2 = { 7: "8", 8: "8", 9: "10" };
/* Principal que cambia: una sola cosa por semana (posición de la carga, apoyo o rango) */
const VARIABLE = {
  R1: {
    F1: { t: "Familia búlgara", s: "3", r: "6 por lado", i: "2 en reserva", d: "90''",
      xs: ["Split squat con 2 mancuernas", "Búlgara con 2 mancuernas", "Búlgara con pesa en una mano (lado contrario)", "Búlgara con KB en rack de un lado", "Búlgara con 2 mancuernas, más pesada que en la semana 2", "Split squat ligero"] },
    F2: { t: "Familia zancada", s: "3", r: "10 por lado", i: "2-3 en reserva", d: "60''",
      xs: ["Zancada inversa con 2 mancuernas", "Zancada inversa con pesa en una mano", "Zancada inversa con KB en rack de un lado"] }
  },
  R2: {
    F1: { t: "Familia peso muerto rumano a 1 pierna", s: "3", r: "6 por lado", i: "2 en reserva", d: "90''",
      xs: ["PMR en postura escalonada con 2 mancuernas", "PMR a 1 pierna, una mano apoyada y KB en la otra", "PMR a 1 pierna con KB en la mano contraria, sin apoyo", "PMR a 1 pierna con KB en la mano del mismo lado", "PMR a 1 pierna con 2 KB", "PMR en postura escalonada, ligero"] },
    F2: { t: "Familia hip thrust a 1 pierna", s: "3", r: "12 por lado", i: "2-3 en reserva", d: "60''",
      xs: ["Hip thrust a 1 pierna", "Hip thrust a 1 pierna con pausa de 2'' arriba", "Hip thrust a 1 pierna con carga sobre la cadera"] }
  },
  R3: {
    F1: { t: "Familia Pallof", s: "3", r: "8 por lado", i: "Control lento", d: "60''",
      xs: ["Pallof semi-arrodillado con pausa de 3''", "Pallof de pie, pies paralelos", "Pallof en zancada estática con pausa de 3''", "Pallof con elevación sobre la cabeza", "Pallof en zancada con banda más fuerte", "Pallof de pie ligero"] },
    F2: { t: "Familia plancha lateral", s: "3", r: "30'' por lado", i: "Sin llegar al fallo", d: "45''",
      xs: ["Plancha lateral en antebrazo", "Plancha lateral con elevación de pierna", "Plancha lateral con remo de banda"] }
  }
};
/* Fase 3: contraste francés por patrón: pesado → isométrico → explosivo → asistido (anti-rotación va en 3 partes) */
const CONTRASTE_NUEVO = {
  R1: [
    { patron: "Sentadilla", partes: ["Sentadilla frontal pesada · 3 reps", "Sentadilla isométrica · 10''", "Squat jump · 3", "Squat jump asistido con banda · 3"] },
    { patron: "Empuje", partes: ["Press landmine pesado · 3 por lado", "Press isométrico contra tope · 10''", "Push-up con despegue · 3", "Push-up con despegue asistido con banda · 3"] }
  ],
  R2: [
    { patron: "Bisagra", partes: ["Peso muerto pesado · 3 reps", "Tirón isométrico contra barra fija · 10''", "Salto horizontal · 3", "Salto horizontal asistido con banda · 3"] },
    { patron: "Jalón", partes: ["Dominada lastrada · 3 reps", "Dominada isométrica (sostener arriba) · 10''", "Dominada explosiva sin lastre · 3", "Dominada explosiva asistida con banda · 3"] }
  ],
  R3: [
    { patron: "Rotación", partes: ["Chop pesado · 3 por lado", "Chop isométrico a mitad del recorrido · 10''", "Lanzamiento rotacional de med ball · 3 por lado", "Lanzamiento con balón más liviano · 3 por lado"] },
    { patron: "Anti-rotación", partes: ["Pallof press pesado · 3 por lado", "Pallof isométrico · 10''", "Pallof explosivo · 3 por lado"] }
  ]
};
/* [rondas, intensidad del pesado, qué cambia] */
const CONTRASTE_SEMANA = {
  10: ["3", "RPE 7,5", "técnica del contraste"], 11: ["4", "RPE 8", "una ronda más"], 12: ["4", "RPE 8-8,5", "más carga en el pesado"],
  13: ["4", "RPE 8,5", "carga ligera en el explosivo (chaleco o mancuernas)"], 14: ["3", "RPE 8", "consolidación, sin carga extra en el explosivo"]
};
/* Fase 4: R1 vertical y lateral + empuje de brazos · R2 horizontal y lineal + jalón · R3 rotación reactiva y giros */
const PLIO_NUEVA = {
  R1: {
    15: ["Pogos en el sitio", "Saltos laterales sobre línea", "Push-up pliométrico a cajón"],
    16: ["Pogos avanzando y retrocediendo", "Saltos laterales con frenado de 2''", "Minivallas continuas"],
    17: ["Minivallas con cambio de dirección lateral", "Skater continuo", "Desplazamiento lateral 5 m con frenado"],
    18: ["Drop jump", "Skater reactivo", "Drop push-up"],
    19: ["Drop jump con salto lateral al caer", "Vallas continuas", "Corte a 45° tras 5 m"]
  },
  R2: {
    15: ["Saltos de tobillo adelante y atrás", "Salto horizontal estabilizado", "Slam de med ball"],
    16: ["Skips largos", "Salto horizontal doble", "Aceleración 5 m con frenado"],
    17: ["Bounds alternos suaves", "Ida y vuelta 5-5 m con giro de 180°", "Slam con desplazamiento"],
    18: ["Bounds alternos", "Ida y vuelta 5-10-5", "Slam de med ball"],
    19: ["Bounds en zigzag", "Salida a la señal del coach", "Slam de med ball"]
  },
  R3: {
    15: ["Lanzamiento rotacional con rebote y recepción continua", "Saltos con giro de 90° estabilizados", "Pallof con salida rápida"],
    16: ["Lanzamiento rotacional con paso previo", "Saltos con giro de 90° continuos", "Desplazamiento lateral cruzando piernas"],
    17: ["Lanzamiento rotacional alternando lados", "Saltos con giro de 180° estabilizados", "Zigzag entre conos"],
    18: ["Skater reactivo con giro", "Lanzamiento rotacional máximo con paso", "Corte y giro de 180° tras 5 m"],
    19: ["Salto lateral sobre valla con giro de 90°", "Lanzamiento reactivo (recibe y devuelve)", "Giro a la señal del coach"]
  }
};
function contactosP(base, p){
  if(p === 15) return "60 contactos";
  if(p === 16) return "80 contactos";
  if(p === 17) return "100 contactos · evaluación de criterios";
  if(base === "R2") return "50-60 contactos";
  return p === 18 ? "30-40 contactos" + (base === "R1" ? ", cajón de 30 cm" : "") : "40-50 contactos" + (base === "R1" ? ", cajón hasta 45 cm" : "");
}
const PRUEBAS_RUTINA = {
  R1: ["Salto vertical con alcance en pared (3 intentos, el mejor)", "3-5 RM estimado de sentadilla frontal y press landmine", "Push-up máximas con técnica"],
  R2: ["Salto horizontal con aterrizaje estabilizado (3 intentos)", "3-5 RM estimado de peso muerto", "Dominadas máximas"],
  R3: ["Rondas del crusher estándar en 5'"]
};
/* Resumen de la semana: [qué toca, "Igual", qué cambia] (misma forma que DOSIS_SEMANA) */
const DOSIS_NUEVA = {
  1: ["Fijos 3 × 5 a RPE 7 (~79 %)", "Igual", "Cargas de referencia y técnica"],
  2: ["Fijos 4 × 5 a RPE 7,5 (~80 %)", "Igual", "+1 serie"],
  3: ["Fijos 4 × 4-5 a RPE 8 (~83 %)", "Igual", "+carga"],
  4: ["Fijos 4 × 4 a RPE 8,5 (~85 %)", "Igual", "+carga"],
  5: ["Fijos 4 × 3 a RPE 9 (~89 %): pico", "Igual", "+carga; prueba de 3-5 RM"],
  6: ["Descarga: fijos 2 × 3-4 a RPE 6-7 y dos rutinas R5", "Igual", "Volumen reducido antes de la Fase 2"],
  7: ["Fijos 3 × 10 al 70 % del 1RM estimado en la semana 5", "Igual", "Inicio del volumen"],
  8: ["Fijos 4 × 10 al 70 %", "Igual", "+1 serie, mismo peso"],
  9: ["Fijos 4 × 12 al 70 %", "Igual", "+repeticiones, mismo peso"],
  10: ["Contraste: 3 rondas, pesado a RPE 7,5", "Igual", "Técnica del contraste"],
  11: ["Contraste: 4 rondas, pesado a RPE 8", "Igual", "+1 ronda"],
  12: ["Contraste: 4 rondas, pesado a RPE 8-8,5", "Igual", "+carga en el pesado"],
  13: ["Contraste: 4 rondas, pesado a RPE 8,5", "Igual", "+carga ligera en el explosivo"],
  14: ["Contraste: 3 rondas, pesado a RPE 8", "Igual", "Consolidación y pruebas de salto"],
  15: ["Pliometría extensiva: 60 contactos · mantenimiento 2 × 3 al ~80 %", "Igual", "Inicio de la extensiva"],
  16: ["Pliometría extensiva: 80 contactos · mantenimiento 2 × 3 al ~80 %", "Igual", "+contactos"],
  17: ["Pliometría extensiva: 100 contactos · evaluación de criterios", "Igual", "+contactos"],
  18: ["Intensiva en R1 y R3: 30-40 contactos, cajón de 30 cm · R2 sigue en extensiva (50-60)", "Igual", "Cambio a alta intensidad"],
  19: ["Intensiva en R1 y R3: 40-50 contactos, cajón hasta 45 cm · R2 sigue en extensiva (50-60)", "Igual", "+contactos y altura"],
  20: ["Pruebas: saltos primero, fuerza después; el resto de la sesión a RPE 6", "Igual", "Registrar todo y reclasificar por patrón"],
  21: ["Transición: dos rutinas R5 y técnica de los fijos de la Fase 1 a RPE 5-6", "Igual", "Fijar cargas de referencia de la semana 1"]
};
const PRUEBAS_NUEVA = [
  { sem: [5, 20], txt: "3-5 RM estimado en sentadilla frontal, peso muerto, dominada y press landmine" },
  { sem: [14, 20], txt: "Salto vertical con alcance en pared (3 intentos, el mejor)" },
  { sem: [14, 20], txt: "Salto horizontal con aterrizaje estabilizado (3 intentos)" }
];
/* Bloques de R4 y R5 en la nueva programación (el número de bloque no cambia de una fase a otra) */
const TITULOS_R4_NUEVA = ["Contraste de 3 partes", "Circuito explosivo", "Fuerza máxima sin progresión"];
const TITULOS_R5_NUEVA = ["Respiración", "Rotaciones Gymnika", "Pliometría extensiva", "Equilibrio", "Coordinación", "Respiración final"];
const PESADO_R4 = { "Sentadilla": "Sentadilla frontal", "Jalón": "Dominada sin lastre o con banda", "Bisagra": "Peso muerto", "Empuje": "Press landmine" };
const CIRCUITO_R4 = ["KB swing × 8", "Slam de med ball × 5", "Salto a cajón × 3", "Lanzamiento rotacional × 4 por lado"];
const EQUILIBRIO_R5 = ["A 1 pie en el piso (marcha estática, air plane)", "A 1 pie en bosu", "A 1 pie atrapando una pelota"];
const CONTACTOS_R5 = { 10: 40, 11: 50, 12: 60, 13: 60, 14: 40 };

/* Bloque con ejercicios para elegir y número de bloque fijo (R4 y R5 nuevas) */
function bloqueNumHTML(num, titulo, dosis, items, meta, extra){
  return `<li class="rt-bloque" data-bloque="${num}"><div class="rt-ej-top"><span class="rt-ej-n">${esc(titulo)}<span class="rt-cuenta" hidden></span></span><span class="rt-ej-dosis num">${esc(dosis)}</span></div>
    ${chipsSel(num, items)}${extra || ""}<p class="rt-ej-meta"><span>${esc(meta)}</span></p></li>`;
}
function fijosDe(base, fase){ return base === "R3" && fase === "F2" ? FIJOS.R3F2 : FIJOS[base]; }
/* Fijos de la semana como ejercicios con su dosis */
function fijosSemana(base, p){
  const fase = faseP(p);
  const d = (base === "R3" ? DOSIS_FIJOS_R3 : DOSIS_FIJOS)[p];
  const descanso = fase === "F2" ? "60-90''" : base === "R3" ? "90''" : "2'30-3'";
  return fijosDe(base, fase).map(([n, c, g], k) => {
    let nombre = n, reps = d[1], inten = d[2];
    if(base === "R3") reps = fase === "F1" && k === 1 ? "20 m por lado" : d[1] + " por lado";
    if(base === "R1" && k === 1) reps = d[1] + " por lado";
    if(base === "R2" && fase === "F2"){
      if(k === 0){ reps = REPS_PM_F2[p]; inten = "70 % · reiniciando en el piso"; }
      else { nombre = "Dominada con banda o en jalón"; inten = "70 %"; }
    }
    return e(nombre, d[0], reps, inten, descanso, c, g, 1);
  });
}
function variableSemana(base, p){
  const fase = faseP(p);
  const v = VARIABLE[base][fase];
  const k = fase === "F1" ? p - 1 : p - 7;
  return { v, ej: e(v.xs[k], p === 6 ? "2" : v.s, v.r, p === 6 ? "Ligero" : v.i, v.d, "Cambia una sola cosa respecto de la semana anterior", "La versión de la semana anterior", 1) };
}
function contrasteNuevoHTML(base, p){
  const [rondas, rpe, cambio] = CONTRASTE_SEMANA[p];
  const txtCambio = p === 13 && base === "R3" ? "balón 1-2 kg más pesado en el lanzamiento"
    : p === 14 && base !== "R3" ? cambio + " · prueba de salto " + (base === "R1" ? "vertical" : "horizontal") : cambio;
  return `<p><strong>${rondas} rondas</strong> · pesado a ${esc(rpe)} · 2'30-3' de descanso entre rondas. <strong>Esta semana:</strong> ${esc(txtCambio)}.</p>
    <p class="muted">Las partes van una tras otra: pesado → isométrico → explosivo → asistido con banda a favor del movimiento.</p>
    <ol class="rt-lista">${CONTRASTE_NUEVO[base].map(c => `<li class="rt-ej principal"${selAttr(3, "Contraste · " + c.patron)}><div class="rt-ej-top"><span class="rt-ej-n"><span class="rt-star" aria-label="Principal">★</span> Contraste · ${esc(c.patron)}</span>
          <span class="rt-ej-dosis num">${rondas} rondas</span></div>
        <ol class="rt-contraste">${c.partes.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
        ${c.partes.length === 3 ? `<p class="rt-ej-claves">Contraste de 3 partes: al resistir un giro no hay versión asistida.</p>` : ""}</li>`).join("")}</ol>`;
}
function contenidoR4Nueva(p){
  const fase = faseP(p);
  if(p === 6 || p >= 20) return `<p class="rt-nota">Esta semana no se hace R4: la reemplaza R5 (descarga).</p>`;
  if(fase === "F1" || fase === "F2"){
    const patrones = p % 2 === 1 ? ["Sentadilla", "Jalón"] : ["Bisagra", "Empuje"];
    const todos = [...CONTRASTE_NUEVO.R1, ...CONTRASTE_NUEVO.R2];
    const detalle = patrones.map(pt => {
      const c = todos.find(x => x.patron === pt);
      return `<p class="rt-grupo">${esc(pt)}</p><ol class="rt-contraste"><li>${esc(PESADO_R4[pt])} al ~65-70 % · 3 reps a máxima velocidad</li><li>${esc(c.partes[1])}</li><li>${esc(c.partes[2])}</li></ol>`;
    }).join("");
    return `
      <p class="rt-nota">Fuerza explosiva a menor intensidad que en la Fase 3. Máximo 20 saltos por sesión. La serie se corta si la velocidad cae.</p>
      <ol class="rt-lista">
        ${bloqueNumHTML(1, TITULOS_R4_NUEVA[0], "3 rondas", patrones.map(pt => "Contraste · " + pt), "Sin la parte asistida. Semanas impares: sentadilla + jalón; semanas pares: bisagra + empuje.", detalle)}
        ${bloqueNumHTML(2, TITULOS_R4_NUEVA[1], "3 vueltas", CIRCUITO_R4, "Descanso completo entre vueltas.")}
      </ol>`;
  }
  return `
    <p class="rt-nota">Fuerza máxima sin progresión: pocas repeticiones, lejos del fallo. Sin crusher.</p>
    <ol class="rt-lista">
      ${bloqueNumHTML(3, TITULOS_R4_NUEVA[2], "3 × 3 al ~80 % del 1RM", [...FIJOS.R1, ...FIJOS.R2].map(x => x[0]), "Descanso 2-3'. Mismo peso todas las semanas: no se sube la carga.")}
    </ol>`;
}
function contenidoR5Nueva(p){
  const contactos = CONTACTOS_R5[p];
  return `
    <p class="rt-nota">Descarga: sin principales pesados ni crusher.${p === 6 || p === 21 ? " Semana de descarga: va dos veces." : ""}${contactos ? " En la Fase 3 suma pliometría extensiva, antes del equilibrio." : ""}</p>
    <ol class="rt-lista">
      ${bloqueNumHTML(1, TITULOS_R5_NUEVA[0], "5'", ["Cucarachas y variantes"], "2 × 5 respiraciones")}
      ${bloqueNumHTML(2, TITULOS_R5_NUEVA[1], "10'", ROTACIONES_CADERA, "Elige 3 por semana, rotando · 8 por lado")}
      ${contactos ? bloqueNumHTML(3, TITULOS_R5_NUEVA[2], "10'", ["Pogos", "Saltos de tobillo sobre línea", "Minivallas"], contactos + " contactos de baja intensidad") : ""}
      ${bloqueNumHTML(4, TITULOS_R5_NUEVA[3], "12'", [EQUILIBRIO_R5[(p - 1) % 3]], "3 × 20-30'' por lado · cada semana sube un paso: piso → bosu → atrapando una pelota")}
      ${bloqueNumHTML(5, TITULOS_R5_NUEVA[4], "10'", ["Pelotas en equilibrio coordinando brazos y piernas", "Patadas laterales"], "Series de 20-40'', sin llegar a la fatiga")}
      ${bloqueNumHTML(6, TITULOS_R5_NUEVA[5], "3'", ["Salida suave"], "2-3'")}
    </ol>`;
}
/* Contenido de una rutina de la nueva programación para la semana p del programa */
function contenidoNueva(base, p){
  if(base === "R4") return contenidoR4Nueva(p);
  if(base === "R5") return contenidoR5Nueva(p);
  const fase = faseP(p);
  const fBase = fase === "F4a" || fase === "F4b" ? "F4" : fase;
  const lista = (xs, b = 3)=> `<ul class="rt-lista">${xs.map(x => ejercicioHTML(x, b)).join("")}</ul>`;
  const sub = (t)=> `<p class="rt-sub">${t}</p>`;
  const nombresFijos = FIJOS[base].map(x => x[0].toLowerCase()).join(" + ");
  const notas = [];
  let principales = "";
  if(fase === "F1" || fase === "F2"){
    const { v, ej } = variableSemana(base, p);
    principales = sub("Fijos de la fase") + lista(fijosSemana(base, p))
      + sub(`Principal que cambia esta semana · ${esc(v.t)}`) + lista([ej]);
    if(fase === "F1") notas.push(p === 6 ? "Descarga: mismos fijos con menos series, a RPE 6-7 y sin crusher." : "Nadie trabaja al fallo en esta fase. La carga de los fijos sube cada semana.");
    else notas.push("El peso se mantiene en el 70 %; cada semana suben las series o las repeticiones.");
  } else if(fase === "F3"){
    principales = contrasteNuevoHTML(base, p);
    notas.push("Máximo 25 saltos por sesión. La serie se corta si la velocidad cae a simple vista.");
  } else if(fBase === "F4"){
    const intensiva = fase === "F4b" && base !== "R2";
    principales = sub(`Pliometría ${intensiva ? "intensiva" : "extensiva"} (con el cuerpo fresco) · ${esc(contactosP(base, p))}`) + chipsSel(3, PLIO_NUEVA[base][p])
      + sub("Mantenimiento de fuerza") + lista([e("Mantenimiento: " + nombresFijos, "2", "3", "~80 % del 1RM", "2'", "Mismo peso todas las semanas", "", 1)]);
    if(intensiva) notas.push("Intensiva solo para quien cumple los criterios de ingreso; quien no, sigue en extensiva (50-60 contactos) con progresión de complejidad.");
    if(fase === "F4b" && base === "R2") notas.push("La pliometría intensiva va solo en R1 y R3, con al menos 48 h entre ellas.");
    notas.push("Si el contacto con el suelo se alarga o el aterrizaje se vuelve ruidoso, termina la serie. Dolor >2/10 en articulaciones de carga: vuelve a la extensiva esa semana.");
  } else if(p === 20){
    principales = sub("Pruebas") + `<ul class="rt-pruebas">${PRUEBAS_RUTINA[base].map(t => `<li>${esc(t)}</li>`).join("")}</ul><p class="muted">El resto de la sesión, a RPE 6.</p>`;
    if(base === "R1") notas.push("Los saltos van primero. Quien arrastra dolor o fatiga de la Fase 4 no hace las pruebas de salto esta semana.");
  } else {
    principales = lista(FIJOS[base].map(([n, c, g]) => e(n, "2", "3", "RPE 5-6", "2'", c, g, 1)));
    notas.push("Transición: técnica de los fijos de la Fase 1 a RPE 5-6.");
  }
  const cr = CRUSHER[fBase === "C" ? "F1" : fBase];
  const crusher = p === 21 ? `<p>Carries ligeros o ninguno.</p>`
    : p === 20 ? (base === "R3" ? `<p>Va como prueba: crusher estándar de 5'.</p>` : `<p class="muted">Sin crusher: semana de pruebas.</p>`)
    : p === 6 ? `<p class="muted">Sin crusher en la semana de descarga.</p>`
    : `<p>Baja la carga y sube la energía para terminar de fatigar.</p>
       <p class="rt-grupo">Aptos</p>${chipsSel(4, cr[0].split(" · "))}<p class="rt-grupo">No aptos</p>${chipsSel(4, cr[1].split(" · "))}<p class="muted">${esc(cr[2])}</p>
       ${sub("Complementarios")}${chipsSel(4, COMPLEMENTARIOS_CRUSHER)}`;
  return `
    ${notas.length ? `<p class="rt-nota">${notas.map(esc).join(" ")}</p>` : ""}
    ${seccionHTML(1, "Calentamiento", "13'", calentamientoHTML(fBase))}
    ${seccionHTML(2, "Aproximación", "13'", aproximacionHTML(RUTINAS[base].titulo, fBase === "C" ? "C" : fBase, []))}
    ${seccionHTML(3, "Principales ★", "24'", principales + bancoGymnikaHTML(3))}
    ${seccionHTML(4, "Crusher y complementarios", "5'", crusher)}
    ${seccionHTML(5, "Compensación", "5'", compensacionHTML())}`;
}

/* ---------- Cálculo ---------- */
function faseDeSemana(s){
  return s <= 6 ? "F1" : s <= 8 ? "F2" : s <= 13 ? "F3" : s <= 16 ? "F4a" : s <= 18 ? "F4b" : "C";
}
const FASE_NOMBRE = { F1: "Fase 1 · Miofibrilar", F2: "Fase 2 · Sarcoplasmático", F3: "Fase 3 · Fuerza Explosiva", F4a: "Fase 4 · Pliometría extensiva", F4b: "Fase 4 · Pliometría intensiva", C: "Cierre" };

/* ---------- Pintado ---------- */
const rutinaUI = { tab: "R1", desfase: 0, dia: null };
/* Cada ejercicio que se puede elegir lleva data-sel="<bloque>|<nombre>" */
const selAttr = (b, n)=> ` data-sel="${esc(b + "|" + n)}" tabindex="0" role="button" aria-pressed="false"`;
const chipsSel = (b, items)=> `<p class="rt-opciones">${items.map(x => `<span${selAttr(b, x)}>${esc(x)}</span>`).join("")}</p>`;

function ejercicioHTML(x, b){
  return `
    <li class="rt-ej${x.p ? " principal" : ""}"${b ? selAttr(b, x.n) : ""}>
      <div class="rt-ej-top">
        <span class="rt-ej-n">${x.p ? '<span class="rt-star" aria-label="Principal">★</span> ' : ""}${esc(x.n)}</span>
        <span class="rt-ej-dosis num">${esc(x.s)} × ${esc(x.r)}</span>
      </div>
      <p class="rt-ej-meta"><span>${esc(x.i)}</span><span>Descanso ${esc(x.d)}</span></p>
      <p class="rt-ej-claves">${esc(x.c)}</p>
      ${x.g ? `<p class="rt-ej-reg"><span>Reg.</span> ${esc(x.g)}</p>` : ""}
    </li>`;
}
function bloqueHTML(b, i){
  return `<li class="rt-bloque" data-bloque="${i + 1}"><div class="rt-ej-top"><span class="rt-ej-n">${esc(b[0])}<span class="rt-cuenta" hidden></span></span><span class="rt-ej-dosis num">${esc(b[1])}</span></div>
    ${chipsSel(i + 1, b[2].split(" · "))}<p class="rt-ej-meta"><span>${esc(b[3])}</span></p></li>`;
}
function seccionHTML(num, titulo, tiempo, cuerpo){
  return `<section class="rt-bloque-sesion" data-bloque="${num}"><h4 class="rt-h"><span class="rt-num">${num}</span>${titulo}<span class="rt-cuenta" hidden></span>${tiempo ? `<span class="rt-tiempo">${tiempo}</span>` : ""}</h4>${cuerpo}</section>`;
}
function rotacionHTML(fBase){
  const [enfasis, claves] = ROTACION[fBase];
  return `
    <details class="rt-rot-det">
      <summary><strong>Rotación</strong> · ${esc(enfasis)} <span class="muted">(${claves.length === Object.keys(ROT_OPCIONES).length ? "todas" : claves.length + " opciones"})</span></summary>
      <ul class="rt-lista rt-rot">${claves.map(k => {
        const o = ROT_OPCIONES[k];
        return `<li class="rt-ej"${selAttr(2, o[1])}><div class="rt-ej-top"><span class="rt-ej-n">${esc(o[1])}</span><span class="rt-tipo">${esc(o[0])}</span></div>
          <p class="rt-ej-reg"><span>Reg.</span> ${esc(o[2])}</p>
          <p class="rt-ej-claves"><strong>Media:</strong> ${esc(o[3])}</p>
          <p class="rt-ej-reg"><span>Prog.</span> ${esc(o[4])}</p></li>`;
      }).join("")}</ul>
      <p class="muted">${fBase === "F1" || fBase === "F2" ? "Los lanzamientos a velocidad entran desde la Fase 3; antes solo van las versiones lentas. " : ""}Windmill con carga y extensión lateral en silla romana: solo aptos.</p>
    </details>`;
}
function bancoGymnikaHTML(b){
  const n = BANCO_GYMNIKA.reduce((a, g) => a + g[1].length, 0);
  return `<details class="rt-rot-det rt-banco">
      <summary><strong>Banco Gymnika</strong> <span class="muted">(${n} ejercicios)</span></summary>
      ${BANCO_GYMNIKA.map(([g, xs]) => `<p class="rt-grupo">${esc(g)}</p>${chipsSel(b, xs)}`).join("")}
    </details>`;
}
function tablaCalHTML(titulo, filas){
  return `<p class="rt-sub">${titulo} <span class="muted">· elige 2</span></p>
    <ul class="rt-cal">${filas.map(c => `<li${selAttr(1, c[0])}><strong>${esc(c[0])}</strong><span class="rt-cal-dosis num">${esc(c[1])}</span>${c[2] ? `<span class="rt-cal-reg"><span>Reg.</span> ${esc(c[2])}</span>` : ""}</li>`).join("")}</ul>`;
}
function contrasteHTML(base, ses){
  const pares = ses.filter(x => x.p);
  return `<p>Contraste de 4 partes, una tras otra. <strong>Con 3 partes se elimina el asistido.</strong>
    Isometría: sostener la posición 10-30''. Asistido: banda elástica a favor del movimiento, que ayuda al atleta.</p>
    <ol class="rt-lista">${CONTRASTE_F3[base].map((c, k) => {
      const ref = pares[k] || {};
      return `<li class="rt-ej principal"${selAttr(3, "Contraste · " + c.patron)}><div class="rt-ej-top"><span class="rt-ej-n"><span class="rt-star" aria-label="Principal">★</span> Contraste · ${esc(c.patron)}</span>
          ${ref.s ? `<span class="rt-ej-dosis num">${esc(String(ref.s).replace("pares", "rondas"))}</span>` : ""}</div>
        <ol class="rt-contraste">${c.partes.map((t, i) => `<li${i === 3 ? ' class="opcional"' : ""}>${esc(t)}${i === 3 ? ' <span class="muted">(se quita en contraste de 3)</span>' : ""}</li>`).join("")}</ol>
        ${ref.d ? `<p class="rt-ej-meta"><span>Descanso ${esc(ref.d)}</span></p>` : ""}
        ${ref.c ? `<p class="rt-ej-claves">${esc(ref.c)}</p>` : ""}</li>`;
    }).join("")}</ol>`;
}

/* Bloques que comparten la programación anterior y la nueva */
function calentamientoHTML(fBase){
  return `
    ${tablaCalHTML("Movilidad", CAL_MOVILIDAD)}
    ${tablaCalHTML("Activación", CAL_ACTIVACION)}
    ${fBase === "F3" ? `<p class="muted">Fase 3: al final, + 2 × 5 pogos suaves y 2 saltos submáximos a cajón.</p>`
      : fBase === "F4" ? `<p class="muted">Fase 4: al final, + 2 × 10 pogos y 2 × 10 m de skips; esos contactos cuentan en el total pliométrico del día.</p>` : ""}`;
}
function aproximacionHTML(titulo, fBase, sugeridos){
  return `
    <p>Elige <strong>3 ejercicios</strong> que complementen el patrón del día (${esc(titulo.toLowerCase())}) y activen todo el cuerpo.</p>
    ${sugeridos && sugeridos.length ? `<p class="rt-sub">Sugeridos para esta rutina</p><ul class="rt-lista">${sugeridos.map(x => ejercicioHTML(x, 2)).join("")}</ul>` : ""}
    <p class="rt-sub">Banco de aproximación</p>
    ${APROXIMACION.map(a => `<p class="rt-grupo">${esc(a[0])}</p>${chipsSel(2, a[1].split(" · "))}`).join("")}
    ${bancoGymnikaHTML(2)}
    ${rotacionHTML(fBase)}`;
}
function compensacionHTML(){
  return `<p>Elige 2 del menú Gymnika + 1 rotación de cadera: 30-45'' o 6-8 repeticiones por lado.</p>
    <p class="rt-grupo">Menú Gymnika</p>${chipsSel(5, MENU_GYMNIKA)}<p class="rt-grupo">Rotaciones de cadera</p>${chipsSel(5, ROTACIONES_CADERA)}`;
}

/* Contenido de una rutina (R1-R5) de la programación anterior, en el orden de la plantilla de sesión */
function contenidoRutina(base, semana, reducida){
  const fase = faseDeSemana(semana);
  if(base === "R4" || base === "R5"){
    return `
      <p class="rt-nota">${base === "R4" ? "Sin principales pesados ni crusher." : "Misma estructura en todas las fases."} No aptos: ${base === "R4"
        ? "mismo contenido en rango sin dolor."
        : "apoyo de una mano en pared en los ejercicios a 1 pierna, propiocepción sin pelota y, en el bloque SNC, coordinación sentado en la pelota o de pie en el piso."}</p>
      <ol class="rt-lista">${(base === "R4" ? BLOQUES_R4 : BLOQUES_R5).map((b, i) => bloqueHTML(b, i)).join("")}</ol>`;
  }

  const fBase = fase === "F4a" || fase === "F4b" ? "F4" : fase;
  const lista = (xs, b = 3)=> `<ul class="rt-lista">${xs.map(x => ejercicioHTML(x, b)).join("")}</ul>`;
  const sub = (t)=> `<p class="rt-sub">${t}</p>`;
  const notas = [];
  let principales = "", sugeridos = [];
  if(fase === "C" && semana === 19){
    const fuerza = PRUEBAS.filter(p => p.sem.includes(19) && /RM|Push-up/.test(p.txt));
    const saltos = PRUEBAS.filter(p => p.sem.includes(19) && /[Ss]alto/.test(p.txt));
    principales = sub(base === "R1" ? "Pruebas de salto (van primero)" : "Pruebas de fuerza")
      + `<ul class="rt-pruebas">${(base === "R1" ? saltos : fuerza).map(p => `<li>${esc(p.txt)}</li>`).join("")}</ul><p class="muted">El resto de la sesión, a RPE 6.</p>`;
    if(base === "R1") notas.push("Quien arrastra dolor o fatiga de la Fase 4 no hace las pruebas de salto esta semana; quien faltó a más de la mitad de la Fase 4 no hace el triple salto.");
  } else if(fase === "C" || (semana === 6 && reducida)){
    principales = lista(SESIONES.F1[base].filter(x => x.p));
    notas.push(semana === 20
      ? "Transición: técnica de los principales de la Fase 1 a RPE 5-6."
      : "Reducida: los mismos principales con la mitad de las series, a RPE 6-7 y sin crusher.");
  } else if(fBase === "F4"){
    const intensiva = fase === "F4b" && (base === "R1" || base === "R3");
    const plio = fase === "F4b" && base === "R2" ? [] : intensiva ? PLIO_INTENSIVA : PLIO_EXTENSIVA;
    if(plio.length) principales += sub(`Pliometría ${intensiva ? "intensiva" : "extensiva"} (con el cuerpo fresco)`) + lista(plio, 3);
    principales += sub("Mantenimiento de fuerza") + (MANTENIMIENTO[base] ? lista([MANTENIMIENTO[base]]) : `<p class="muted">Según la sesión: 2-3 × 3 a RPE 7-8.</p>`);
    if(intensiva) notas.push("Intensiva solo para quien cumple los criterios de ingreso; quien no, sigue en extensiva (50-60 contactos) con progresión de complejidad.");
    if(fase === "F4b" && base === "R2") notas.push("La pliometría intensiva va solo en R1 y R3, con al menos 48 h entre ellas.");
    notas.push("Si el contacto con el suelo se alarga o el aterrizaje se vuelve ruidoso, termina la serie. Dolor >2/10 en articulaciones de carga: vuelve a la extensiva esa semana.");
  } else {
    const ses = SESIONES[fase][base];
    principales = fase === "F3" && CONTRASTE_F3[base] ? contrasteHTML(base, ses) : lista(ses.filter(x => x.p));
    sugeridos = ses.filter(x => !x.p);
    if(fase === "F3") notas.push("En R1-R3 los saltos totales por sesión no pasan de 25. La serie se corta si la velocidad cae a simple vista.");
    if(fase === "F1") notas.push("Nadie trabaja al fallo en esta fase.");
  }

  const calentamiento = calentamientoHTML(fBase);
  const aproximacion = aproximacionHTML(RUTINAS_V1[base].titulo, fBase, sugeridos);
  const cr = CRUSHER[fBase];
  const crusher = semana === 20 ? `<p>Carries ligeros o ninguno.</p>`
    : semana === 19 ? (base === "R3" ? `<p>Test de capacidad: crusher de la Fase 2, 5'.</p>` : `<p class="muted">Sin crusher: semana de pruebas.</p>`)
    : reducida ? `<p class="muted">Sin crusher en la rutina reducida.</p>`
    : `<p>Baja la carga y sube la energía para terminar de fatigar.</p>
       <p class="rt-grupo">Aptos</p>${chipsSel(4, cr[0].split(" · "))}<p class="rt-grupo">No aptos</p>${chipsSel(4, cr[1].split(" · "))}<p class="muted">${esc(cr[2])}</p>
       ${sub("Complementarios")}${chipsSel(4, COMPLEMENTARIOS_CRUSHER)}`;
  const comp = compensacionHTML();

  return `
    ${notas.length ? `<p class="rt-nota">${notas.map(esc).join(" ")}</p>` : ""}
    ${seccionHTML(1, "Calentamiento", "13'", calentamiento)}
    ${seccionHTML(2, "Aproximación", "13'", aproximacion)}
    ${seccionHTML(3, "Principales ★", "24'", principales + bancoGymnikaHTML(3))}
    ${seccionHTML(4, "Crusher y complementarios", "5'", crusher)}
    ${seccionHTML(5, "Compensación", "5'", comp)}`;
}

/* Semana del macrociclo a mostrar: la actual, o la que el coach elige con las flechas */
function semanaRutinas(desfase){
  const est = macrocicloEstado();
  const hoy = parseFecha(todayStr());
  const actual = est.antes ? 0 : Math.floor((hoy - MACRO_START) / (7 * 86400000));
  const abs = Math.max(0, actual + desfase);
  const inicio = sumarDias(MACRO_START, abs * 7);
  const pos = macroPos(abs);
  /* p: semana de la nueva programación (null = programación anterior) */
  const p = abs >= NUEVA_DESDE_ABS ? (pos.ciclo === 1 ? pos.semana + 1 : pos.semana) : null;
  return { abs, semana: pos.semana, ciclo: pos.ciclo, total: pos.total, p, inicio, fin: sumarDias(inicio, 6), esActual: !est.antes && abs === actual, antes: est.antes };
}
const faseW = (w)=> w.p ? faseP(w.p) : faseDeSemana(w.semana);
const descargaW = (w)=> w.p ? (w.p === 6 || w.p === 21) : (w.semana === 6 || w.semana === 20);
/* Fila del reparto para quien viene f días (3, 4 o 5) */
function filaReparto(w, f){
  if(!w.p) return (w.semana === 6 || w.semana === 20) ? REPARTO_DESCARGA[f] : REPARTO[f][(w.semana - 1) % 3];
  if(w.p === 6 || w.p === 21) return REPARTO_DESCARGA_NUEVA[f];
  const fila = REPARTO[f][(w.p - 1) % 3];
  /* Semana de pruebas: R4 no se hace, la reemplaza R5 */
  return w.p === 20 ? fila.map(c => c === "R4" ? "R5" : c) : fila;
}
function repartoHTML(w){
  const descarga = descargaW(w);
  const filas = [3, 4, 5].map(n => filaReparto(w, n));
  return `
    <p class="rt-reparto-t">${descarga ? `Semana de descarga: cada persona prioriza 2 rutinas ${w.p ? "R5" : "R4"}.` : w.p === 20 ? "Semana de pruebas: R4 no se hace y la reemplaza R5." : "Qué rutina hace cada persona según cuántos días viene esta semana."}</p>
    <div class="table-wrap"><table class="rt-reparto">
      <thead><tr><th scope="col">Días</th>${[1, 2, 3, 4, 5].map(i => `<th scope="col">${i}.º</th>`).join("")}</tr></thead>
      <tbody>${filas.map((f, i) => `<tr><th scope="row">${i + 3}</th>${[0, 1, 2, 3, 4].map(j => {
        const c = f[j];
        return `<td>${c ? `<span class="rt-cod ${c.slice(0, 2)}">${c.slice(0, 2)}</span>${c.endsWith("r") ? `<span class="muted"> red.</span>` : ""}` : `<span class="muted">—</span>`}</td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
}

/* ---------- Rutina que toca hoy ----------
   R1, R2, R3… es el 1.º, 2.º, 3.º día que la persona entrena en la semana (lunes a domingo).
   Cuenta las veces que ya vino esta semana + sus reservas de hoy y de los próximos días para saber
   cuántos días viene (3, 4 o 5; con menos de 3 se usa la fila de 3, con más de 5 la de 5). */
function codigoRutina(w, total, n){
  const fila = filaReparto(w, Math.min(5, Math.max(3, total)));
  return fila[Math.min(n, fila.length) - 1];
}
async function cargarRutinasDeHoy(){
  const w = semanaRutinas(0);
  if(w.antes) return null;
  const hoy = todayStr();
  const lun = fechaISO(lunesDe(parseFecha(hoy)));
  const [horarios, { data, error }] = await Promise.all([
    cargarHorarios(),
    sb.from("reservas").select("*").gte("fecha", lun).lte("fecha", fechaISO(sumarDias(parseFecha(lun), 6)))
      .in("estado", ["confirmada", "asistio", "no_asistio"]).order("inicio"),
    cargarSeleccionSemana(lun)
  ]);
  if(error) return null;
  const fort = new Set(horarios.filter(h => h.categoria === "fortalecimiento").map(h => h.id));
  const porUsuario = {};
  (data || []).filter(r => fort.has(r.horario_id)).forEach(r => { (porUsuario[r.user_id] = porUsuario[r.user_id] || []).push(r); });
  const porReserva = {}, grupos = {};
  Object.entries(porUsuario).forEach(([uid, rs]) => {
    const antes = rs.filter(r => r.fecha < hoy && r.estado === "asistio").length;
    const deHoy = rs.filter(r => r.fecha === hoy && r.estado !== "no_asistio");
    const despues = rs.filter(r => r.fecha > hoy && r.estado === "confirmada").length;
    const total = antes + deHoy.length + despues;
    deHoy.forEach((r, i) => {
      const cod = codigoRutina(w, total, antes + i + 1);
      porReserva[r.id] = cod;
      (grupos[cod] = grupos[cod] || []).push(uid);
    });
  });
  return { semana: w.semana, total: w.total, fase: faseW(w), descarga: descargaW(w), porReserva, grupos, hoy };
}

/* ---------- Rutina del día: lo que el equipo elige en "Rutinas" ----------
   Se guarda por fecha y rutina (tabla rutina_dia). Si un día no tiene nada propio, usa lo último que se armó
   para esa rutina en la misma semana; al cambiar algo, se guarda solo para ese día. */
const rutinaSel = { semana: null, filas: {}, error: null, timers: {} };
async function cargarSeleccionSemana(lunes){
  const { data, error } = await sb.from("rutina_dia").select("*").gte("fecha", lunes).lte("fecha", fechaISO(sumarDias(parseFecha(lunes), 6)));
  rutinaSel.semana = lunes; rutinaSel.filas = {}; rutinaSel.error = error || null;
  (data || []).forEach(r => { rutinaSel.filas[r.fecha + "|" + r.rutina] = r; });
}
function seleccionEfectiva(fecha, rt){
  const propia = rutinaSel.filas[fecha + "|" + rt];
  if(propia) return { fila: propia, heredada: false };
  const previa = Object.values(rutinaSel.filas).filter(r => r.rutina === rt && r.fecha < fecha && (r.ejercicios || []).length)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return previa ? { fila: previa, heredada: true } : { fila: null, heredada: false };
}
const TITULOS_BLOQUE = ["Calentamiento", "Aproximación", "Principales", "Crusher y complementarios", "Compensación"];
function tituloBloque(rt, b, nueva){
  const n = Number(b);
  if(rt === "R4") return (nueva ? TITULOS_R4_NUEVA[n - 1] : (BLOQUES_R4[n - 1] || [])[0]) || "";
  if(rt === "R5") return (nueva ? TITULOS_R5_NUEVA[n - 1] : (BLOQUES_R5[n - 1] || [])[0]) || "";
  return TITULOS_BLOQUE[n - 1] || "";
}
/* Ejercicios elegidos agrupados por bloque, en el orden de la rutina. fecha: día para el que se armó
   (decide si los bloques de R4 y R5 son los de la nueva programación) */
function elegidosPorBloque(rt, ejercicios, fecha){
  const nueva = !!fecha && fecha >= NUEVA_DESDE;
  const g = {};
  (ejercicios || []).forEach(k => { const [b, ...n] = String(k).split("|"); (g[b] = g[b] || []).push(n.join("|")); });
  return Object.keys(g).sort((a, b) => Number(a) - Number(b)).map(b => [tituloBloque(rt, b, nueva), g[b]]);
}
function diaCorto(iso){
  const d = parseFecha(iso);
  return `${DIAS_SEMANA[isoDow(d)].toLowerCase()} ${d.getDate()}`;
}
function rutinaChipHTML(cod){
  return cod ? `<span class="rt-cod ${cod.slice(0, 2)}" title="${esc(RUTINAS[cod.slice(0, 2)].titulo)}${cod.endsWith("r") ? " (reducida)" : ""}">${cod.slice(0, 2)}${cod.endsWith("r") ? "<small>red.</small>" : ""}</span>` : "";
}
/* "Esta semana toca": las 5 rutinas de la semana como fichas pequeñas que se despliegan para leerlas enteras.
   Muestran lo que eligió el equipo (es la misma para todos los coaches): lo armado para hoy o antes en la semana;
   si todavía no hay nada hasta hoy, lo primero que se armó para los próximos días. */
function seleccionSemana(rt, hoy){
  const ef = seleccionEfectiva(hoy, rt);
  if(ef.fila && (ef.fila.ejercicios || []).length) return ef;
  const prox = Object.values(rutinaSel.filas).filter(r => r.rutina === rt && r.fecha > hoy && (r.ejercicios || []).length)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  return prox ? { fila: prox, heredada: false, futura: true } : { fila: null };
}
function rutinaSemanaCardHTML(rt, rh, personas, reducida, abierta){
  const { fila, futura } = seleccionSemana(rt, rh.hoy);
  const ejercicios = (fila || {}).ejercicios || [];
  const grupos = ejercicios.length ? elegidosPorBloque(rt, ejercicios, fila.fecha) : [];
  const cuando = !fila ? "" : fila.fecha === rh.hoy ? "armada para hoy" : futura ? `armada para el ${diaCorto(fila.fecha)}` : `armada el ${diaCorto(fila.fecha)}`;
  const resumen = ejercicios.length ? `${ejercicios.length === 1 ? "1 ejercicio" : ejercicios.length + " ejercicios"} · ${cuando}${fila.editado_por ? " por " + nombreAutor(fila.editado_por) : ""}` : "Todavía sin armar";
  const cod = rt + (reducida ? "r" : "");
  return `
    <article class="rt-hoy-card rt-sem-card${ejercicios.length ? "" : " vacia"}" data-rt-card="${rt}">
      <details${abierta ? " open" : ""}>
        <summary class="rt-hoy-card-h">${rutinaChipHTML(cod)}
          <span class="rt-hoy-txt"><strong>${esc(RUTINAS[rt].titulo)}${reducida ? " · reducida" : ""}</strong>
            <span class="muted">${esc(resumen)}</span>
            ${personas ? `<span class="muted rt-sem-hoy">Hoy: ${personas}</span>` : ""}</span>
          <span class="rt-sem-flecha" aria-hidden="true">▾</span></summary>
        ${grupos.length ? `<dl class="rt-hoy-sel">${grupos.map(([t, ns]) => `<div><dt>${esc(t)}</dt><dd>${ns.map(esc).join(" · ")}</dd></div>`).join("")}</dl>`
          : `<p class="muted rt-hoy-vacia">Todavía no se eligieron los ejercicios de esta rutina.</p>`}
        <div class="rt-hoy-acc">
          <button type="button" class="btn-outline sm" data-cambiar-rt="${rt}">${grupos.length ? "Cambiar rutina" : "Armar rutina"}</button>
          <button type="button" class="btn-link" data-ver-rt="${rt}">Ver completa</button>
        </div>
      </details>
    </article>`;
}
function rutinasHoyHTML(rh, abiertas){
  if(!rh) return `<p class="muted" style="margin:0">El macrociclo aún no comienza.</p>`;
  const nombre = (id)=> nombreCorto((state.athleteList.find(a => a.id === id) || {}).nombre);
  const cab = `<p class="rt-hoy-fase">Semana <strong>${rh.semana}</strong> de ${rh.total} · ${esc(FASE_NOMBRE[rh.fase])}${rh.descarga ? " · Descarga" : ""}</p>`;
  if(rutinaSel.error) return cab + `<p class="error">No se pudo cargar la rutina armada: ${esc(errorES(rutinaSel.error))}</p>`;
  const abiertasSet = abiertas || new Set();
  return cab + `<div class="rt-hoy-grid rt-sem-grid">${Object.keys(RUTINAS).map(rt => {
    const cods = Object.keys(rh.grupos).filter(c => c.slice(0, 2) === rt);
    const ids = cods.flatMap(c => rh.grupos[c]);
    const personas = ids.length ? `${plural(ids.length, "persona", "personas")} (${ids.map(id => esc(nombre(id))).join(", ")})` : "";
    const reducida = cods.length > 0 && cods.every(c => c.endsWith("r"));
    return rutinaSemanaCardHTML(rt, rh, personas, reducida, abiertasSet.has(rt));
  }).join("")}</div>`;
}
/* Repinta las fichas conservando las que estaban abiertas (se usa al elegir ejercicios) */
function repintarSemana(box, enRutinas, main){
  if(!box || !rutinaSel.rh) return;
  const abiertas = new Set([...box.querySelectorAll("[data-rt-card] details[open]")].map(d => d.closest("[data-rt-card]").dataset.rtCard));
  box.innerHTML = rutinasHoyHTML(rutinaSel.rh, abiertas);
  enlazarRutinasHoy(box, enRutinas, main);
}
function abrirRutina(cod, armar){
  rutinaUI.tab = cod.slice(0, 2); rutinaUI.desfase = 0; rutinaUI.elegida = true; rutinaUI.irATabs = true;
  if(armar) rutinaUI.dia = todayStr();
  if(location.hash === "#/rutinas") showCoachRoute(); else location.hash = "#/rutinas";
}
function enlazarRutinasHoy(box, enRutinas, main){
  box.querySelectorAll("[data-ver-rt], [data-cambiar-rt]").forEach(b => {
    b.onclick = ()=>{
      const rt = b.dataset.verRt || b.dataset.cambiarRt;
      if(enRutinas){
        rutinaUI.tab = rt; rutinaUI.elegida = true; rutinaUI.irATabs = true;
        if(b.dataset.cambiarRt) rutinaUI.dia = todayStr();
        renderCoachRutinas(main);
      } else abrirRutina(rt, !!b.dataset.cambiarRt);
    };
  });
}

/* Vista general "Rutinas" del panel del coach */
function renderCoachRutinas(main){
  const w = semanaRutinas(rutinaUI.desfase);
  const nueva = w.p != null;
  const fase = faseW(w);
  const descarga = descargaW(w);
  const dosis = nueva ? DOSIS_NUEVA[w.p] : DOSIS_SEMANA[w.semana];
  const pruebas = nueva ? PRUEBAS_NUEVA.filter(x => x.sem.includes(w.p) && w.p !== 20) : PRUEBAS.filter(p => p.sem.includes(w.semana) && w.semana !== 19);
  const tab = rutinaUI.tab;
  const mismoMes = w.inicio.getMonth() === w.fin.getMonth();
  const rango = `${w.inicio.getDate()}${mismoMes ? "" : " de " + MESES_LARGOS[w.inicio.getMonth()]} al ${w.fin.getDate()} de ${MESES_LARGOS[w.fin.getMonth()]}`;
  /* Día que se está armando: el elegido si cae en esta semana; si no, hoy (esta semana) o el lunes */
  const lunes = fechaISO(w.inicio), domingo = fechaISO(w.fin);
  if(!rutinaUI.dia || rutinaUI.dia < lunes || rutinaUI.dia > domingo) rutinaUI.dia = w.esActual ? todayStr() : lunes;
  const dia = rutinaUI.dia;
  const dias = Array.from({ length: 7 }, (_, i) => fechaISO(sumarDias(w.inicio, i)));
  main.innerHTML = `<div class="detail"><header class="detail-head">
    <a class="back" href="#/">← Atletas</a>
    <p class="eyebrow">Panel del coach</p><h1>Rutinas</h1>
    <p class="lede" style="margin-top:6px">Programación general de fortalecimiento según el macrociclo. Solo la ve el equipo.</p></header>
    <div class="agenda-bar rt-bar">
      <button type="button" class="icon-btn" id="rtPrev" aria-label="Semana anterior"${w.abs === 0 ? " disabled" : ""}>‹</button>
      <span class="agenda-day">Semana <span class="num">${w.semana}</span> de ${w.total} · ${rango}${w.esActual ? " · esta semana" : ""}</span>
      <button type="button" class="icon-btn" id="rtNext" aria-label="Semana siguiente">›</button>
      ${w.esActual ? "" : `<button type="button" class="btn-link" id="rtHoy">Esta semana</button>`}
    </div>
    ${w.antes ? "" : `<div class="rt-dias" role="group" aria-label="Día que estás armando"><span class="rt-dias-t">Armar la rutina del</span>
      ${dias.map(f => { const d = parseFecha(f); return `<button type="button" data-dia="${f}" aria-pressed="${f === dia}"${f === todayStr() ? ' class="es-hoy"' : ""}><span>${DIAS_SEMANA[isoDow(d)].slice(0, 3)}</span><strong class="num">${d.getDate()}</strong></button>`; }).join("")}</div>`}
    ${w.esActual ? `<section class="panel rt-hoy" aria-labelledby="rtHoyT"><div class="panel-head"><h2 id="rtHoyT">Esta semana toca</h2><span class="muted">Toca una rutina para leerla entera</span></div>
      <div id="rtHoyBox"><div class="skel skel-line" style="width:70%"></div></div></section>` : ""}
    <section class="panel rutina">
      <div class="panel-head"><div><p class="eyebrow">${esc(FASE_NOMBRE[fase])}${descarga ? " · Descarga" : ""}${w.ciclo > 1 ? " · Ciclo " + w.ciclo : ""}</p>
        <h2>${w.antes ? "El macrociclo aún no comienza" : esc(FASE_NOMBRE[fase].split(" · ").pop())}</h2></div></div>
      <div class="rt-dosis">
        <p><strong>Esta semana:</strong> ${esc(dosis[0])}${dosis[1] !== "Igual" ? ` <span class="muted">· No aptos: ${esc(dosis[1])}</span>` : ""}</p>
        <p class="muted">${esc(dosis[2])}</p>
        ${pruebas.length ? `<p><strong>Pruebas:</strong> ${pruebas.map(p => esc(p.txt)).join(" · ")}</p>` : ""}
      </div>
      ${repartoHTML(w)}
      <div class="seg rt-tabs" role="tablist" aria-label="Rutinas">
        ${Object.keys(RUTINAS).map(k => `<button type="button" role="tab" aria-selected="${k === tab}" data-rt="${k}">${k}</button>`).join("")}
      </div>
      <div class="rt-panel" role="tabpanel">
        <h3 class="rt-titulo">${tab} · ${esc((nueva ? RUTINAS : RUTINAS_V1)[tab].titulo)}</h3>
        ${w.antes ? "" : `<div class="rt-armar"><p><strong>Toca los ejercicios para elegirlos.</strong> Abajo se arma la fichita de la ${tab} del ${esc(fechaLarga(dia))}; cuando esté lista, toca <strong>«Seleccionar rutina»</strong>. El número de ejercicios por bloque es una sugerencia.</p>
          <p class="rt-armar-estado" id="rtSelEstado" aria-live="polite"></p>
          <button type="button" class="btn-link" id="rtLimpiar" hidden>Quitar todo lo elegido</button></div>`}
        ${nueva ? contenidoNueva(tab, w.p) : contenidoRutina(tab, w.semana, w.semana === 6 && (tab === "R1" || tab === "R2"))}
        ${w.antes ? "" : `<aside class="rt-ficha" id="rtFicha" aria-live="polite" hidden></aside>`}
      </div>
      <p class="rt-pie muted">★ principal · Reg. = regresión para no aptos en ese patrón. R1, R2 y R3 son el 1.º, 2.º y 3.º día de entrenamiento de cada persona en la semana; R4 y R5 se reparten según la tabla.</p>
    </section></div>`;
  const ir = (d)=>{ rutinaUI.desfase = d; rutinaUI.dia = null; renderCoachRutinas(main); };
  main.querySelector("#rtPrev").onclick = ()=> ir(rutinaUI.desfase - 1);
  main.querySelector("#rtNext").onclick = ()=> ir(rutinaUI.desfase + 1);
  const bh = main.querySelector("#rtHoy"); if(bh) bh.onclick = ()=> ir(0);
  main.querySelectorAll("[data-rt]").forEach(b => {
    b.onclick = ()=>{ rutinaUI.tab = b.dataset.rt; rutinaUI.elegida = true; renderCoachRutinas(main); };
  });
  main.querySelectorAll("[data-dia]").forEach(b => {
    b.onclick = ()=>{ rutinaUI.dia = b.dataset.dia; renderCoachRutinas(main); };
  });
  if(!w.antes) enlazarSeleccion(main, dia, tab, lunes);
  if(rutinaUI.irATabs){ rutinaUI.irATabs = false; main.querySelector(".rt-tabs").scrollIntoView({ block: "start" }); }
  if(w.esActual) cargarRutinasDeHoy().then(rh => {
    const box = main.querySelector("#rtHoyBox");
    if(!box) return;
    /* La primera vez se abre la rutina que más personas hacen hoy */
    const masComun = rh && Object.keys(rh.grupos).sort((a, b) => rh.grupos[b].length - rh.grupos[a].length)[0];
    if(masComun && !rutinaUI.elegida && masComun.slice(0, 2) !== rutinaUI.tab){ rutinaUI.tab = masComun.slice(0, 2); rutinaUI.elegida = true; renderCoachRutinas(main); return; }
    rutinaSel.rh = rh;
    box.innerHTML = rutinasHoyHTML(rh);
    enlazarRutinasHoy(box, true, main);
  });
}

/* Elegir ejercicios con un clic: quedan resaltados y se guardan solos para el día y la rutina que se están armando */
function enlazarSeleccion(main, dia, tab, lunes){
  const panel = main.querySelector(".rt-panel");
  if(!panel) return;
  const pintar = ()=> pintarSeleccion(main, dia, tab);
  if(rutinaSel.semana === lunes) pintar();
  else cargarSeleccionSemana(lunes).then(()=>{ if(main.contains(panel)) pintar(); });
  const alternar = (el)=>{
    if(rutinaSel.semana !== lunes) return;
    const actual = new Set((seleccionEfectiva(dia, tab).fila || {}).ejercicios || []);
    const k = el.dataset.sel;
    if(actual.has(k)) actual.delete(k); else actual.add(k);
    guardarSeleccion(main, dia, tab, [...actual]);
  };
  panel.addEventListener("click", (e)=>{
    if(e.target.closest("summary, a, button:not([data-sel])")) return;
    const el = e.target.closest("[data-sel]");
    if(el) alternar(el);
  });
  panel.addEventListener("keydown", (e)=>{
    const el = e.target.closest("[data-sel]");
    if(el && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); alternar(el); }
  });
  const limpiar = main.querySelector("#rtLimpiar");
  if(limpiar) limpiar.onclick = ()=> guardarSeleccion(main, dia, tab, []);
}
function pintarSeleccion(main, dia, tab){
  const estado = main.querySelector("#rtSelEstado");
  if(rutinaSel.error){ if(estado) estado.innerHTML = `<span class="error">No se pudo cargar lo elegido: ${esc(errorES(rutinaSel.error))}</span>`; return; }
  const { fila, heredada } = seleccionEfectiva(dia, tab);
  const set = new Set((fila || {}).ejercicios || []);
  main.querySelectorAll(".rt-panel [data-sel]").forEach(el => {
    const on = set.has(el.dataset.sel);
    el.classList.toggle("elegido", on);
    el.setAttribute("aria-pressed", String(on));
    if(on){ const det = el.closest("details"); if(det) det.open = true; }
  });
  main.querySelectorAll(".rt-panel [data-bloque]").forEach(b => {
    const n = b.querySelectorAll(".elegido").length;
    const c = b.querySelector(".rt-cuenta");
    if(c){ c.hidden = !n; c.textContent = n ? (n === 1 ? "1 elegido" : n + " elegidos") : ""; }
  });
  if(estado){
    estado.innerHTML = !set.size ? "Todavía no hay ejercicios elegidos para este día."
      : heredada ? `Se usa lo que se armó el <strong>${esc(diaCorto(fila.fecha))}</strong>. Si cambias algo, se guarda solo para este día.`
      : `<strong>${set.size} ${set.size === 1 ? "ejercicio elegido" : "ejercicios elegidos"}</strong>${fila.editado_por ? ` · guardado por ${esc(nombreAutor(fila.editado_por))}` : ""}${fila.guardando ? " · guardando…" : ""}`;
  }
  const limpiar = main.querySelector("#rtLimpiar");
  if(limpiar) limpiar.hidden = !set.size || heredada;
  pintarFicha(main, dia, tab, fila, heredada);
  /* Las fichas de «Esta semana toca» se actualizan con lo que se va eligiendo */
  const semanaBox = main.querySelector("#rtHoyBox");
  if(semanaBox && rutinaSel.rh && rutinaSel.semana === fechaISO(lunesDe(parseFecha(rutinaSel.rh.hoy)))) repintarSemana(semanaBox, true, main);
}
/* Fichita: la rutina tal como va quedando, con «Seleccionar rutina» para cerrarla */
function pintarFicha(main, dia, tab, fila, heredada){
  const box = main.querySelector("#rtFicha");
  if(!box) return;
  const ejercicios = (fila || {}).ejercicios || [];
  box.hidden = !ejercicios.length;
  if(!ejercicios.length){ box.innerHTML = ""; return; }
  const k = dia + "|" + tab;
  const lista = rutinaSel.seleccionadas || (rutinaSel.seleccionadas = new Set());
  const listaOk = !heredada && lista.has(k) && !fila.guardando;
  const grupos = elegidosPorBloque(tab, ejercicios, dia);
  const abierta = box.dataset.cerrada !== "1";
  box.innerHTML = `
    <div class="rt-ficha-h">
      <span class="rt-cod ${tab}">${tab}</span>
      <div class="rt-ficha-t"><strong>${esc((dia >= NUEVA_DESDE ? RUTINAS : RUTINAS_V1)[tab].titulo)}</strong>
        <span class="muted">${esc(fechaLarga(dia))} · ${ejercicios.length === 1 ? "1 ejercicio" : ejercicios.length + " ejercicios"}${heredada ? ` · armada el ${esc(diaCorto(fila.fecha))}` : ""}</span></div>
      <button type="button" class="icon-btn rt-ficha-plegar" data-ficha-plegar aria-expanded="${abierta}" aria-label="${abierta ? "Ocultar" : "Ver"} la rutina armada">${abierta ? "▾" : "▴"}</button>
    </div>
    ${abierta ? `<dl class="rt-hoy-sel rt-ficha-sel">${grupos.map(([t, ns]) => `<div><dt>${esc(t)}</dt><dd>${ns.map(esc).join(" · ")}</dd></div>`).join("")}</dl>` : ""}
    <div class="rt-ficha-acc">
      ${listaOk ? `<p class="rt-ficha-ok" role="status">✓ Rutina seleccionada para ${dia === todayStr() ? "hoy" : esc(diaCorto(dia))}</p>`
        : `<button type="button" class="btn-primary" data-ficha-sel${fila.guardando ? " disabled" : ""}>${fila.guardando ? "Guardando…" : "Seleccionar rutina"}</button>`}
    </div>`;
  box.querySelector("[data-ficha-plegar]").onclick = ()=>{ box.dataset.cerrada = abierta ? "1" : ""; pintarFicha(main, dia, tab, fila, heredada); };
  const sel = box.querySelector("[data-ficha-sel]");
  if(sel) sel.onclick = ()=> seleccionarRutina(main, dia, tab, sel);
}
/* Cierra el armado: guarda ya (sin esperar) la rutina para ese día; si era la de otro día, la copia a este */
async function seleccionarRutina(main, dia, tab, btn){
  const k = dia + "|" + tab;
  const { fila } = seleccionEfectiva(dia, tab);
  if(!fila || !(fila.ejercicios || []).length) return;
  clearTimeout((rutinaSel.timers || {})[k]);
  btn.disabled = true; btn.textContent = "Guardando…";
  const { data, error } = await sb.from("rutina_dia").upsert({ fecha: dia, rutina: tab, ejercicios: fila.ejercicios }, { onConflict: "fecha,rutina" }).select().maybeSingle();
  if(error){
    btn.disabled = false; btn.textContent = "Seleccionar rutina";
    const estado = main.querySelector("#rtSelEstado");
    if(estado) estado.innerHTML = `<span class="error">No se pudo guardar: ${esc(errorES(error))}</span>`;
    return;
  }
  rutinaSel.filas[k] = data || { ...fila, fecha: dia, rutina: tab, guardando: false };
  (rutinaSel.seleccionadas || (rutinaSel.seleccionadas = new Set())).add(k);
  if(dia === todayStr()){ location.hash = "#/hoy"; return; }
  if(main.querySelector(".rt-panel")) pintarSeleccion(main, dia, tab);
}
function guardarSeleccion(main, dia, tab, ejercicios){
  const k = dia + "|" + tab;
  if(rutinaSel.seleccionadas) rutinaSel.seleccionadas.delete(k);
  rutinaSel.filas[k] = { ...(rutinaSel.filas[k] || {}), fecha: dia, rutina: tab, ejercicios, editado_por: state.profile.id, guardando: true };
  pintarSeleccion(main, dia, tab);
  rutinaSel.timers = rutinaSel.timers || {};
  clearTimeout(rutinaSel.timers[k]);
  rutinaSel.timers[k] = setTimeout(async ()=>{
    const fila = rutinaSel.filas[k];
    const { data, error } = await sb.from("rutina_dia").upsert({ fecha: dia, rutina: tab, ejercicios: fila.ejercicios }, { onConflict: "fecha,rutina" }).select().maybeSingle();
    if(error){
      const estado = main.querySelector("#rtSelEstado");
      if(estado) estado.innerHTML = `<span class="error">No se pudo guardar: ${esc(errorES(error))}</span>`;
      return;
    }
    rutinaSel.filas[k] = data || { ...fila, guardando: false };
    if(main.querySelector(".rt-panel")) pintarSeleccion(main, dia, tab);
  }, 400);
}
