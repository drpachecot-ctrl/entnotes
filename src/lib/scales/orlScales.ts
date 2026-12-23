export type ScaleCategory =
  | "sueno"
  | "rinologia"
  | "laringologia"
  | "disfagia"
  | "pediatrica";

export type ScaleSeverity = "normal" | "mild" | "moderate" | "severe";

export interface ScaleOption {
  value: number;
  label: string;
  shortLabel?: string;
}

export interface ScaleItem {
  id: string;
  text: string;
  subscale?: string;
}

export interface ScaleCalculationResult {
  answeredCount: number;
  totalItems: number;
  rawScore: number;
  scoreDisplay: string;
  maxDisplay: string;
  severity: ScaleSeverity;
  severityLabel: string;
  interpretation: string;
  subscales?: Array<{ label: string; display: string }>;
}

export interface OrlScaleDefinition {
  id: string;
  acronym: string;
  title: string;
  category: ScaleCategory;
  categoryLabel: string;
  description: string;
  referenceNote: string;
  inputType: "likert" | "yes_no" | "yes_no_unknown";
  options: ScaleOption[];
  items: ScaleItem[];
  calculate: (answers: Record<string, number>) => ScaleCalculationResult;
}

const LIKERT_0_3_EPWORTH: ScaleOption[] = [
  { value: 0, label: "0 — Nunca cabecearía", shortLabel: "0" },
  { value: 1, label: "1 — Poca probabilidad", shortLabel: "1" },
  { value: 2, label: "2 — Moderada probabilidad", shortLabel: "2" },
  { value: 3, label: "3 — Alta probabilidad", shortLabel: "3" },
];

const LIKERT_0_4_FREQ: ScaleOption[] = [
  { value: 0, label: "0 — Nunca", shortLabel: "0" },
  { value: 1, label: "1 — Casi nunca", shortLabel: "1" },
  { value: 2, label: "2 — A veces", shortLabel: "2" },
  { value: 3, label: "3 — Casi siempre", shortLabel: "3" },
  { value: 4, label: "4 — Siempre", shortLabel: "4" },
];

const LIKERT_0_4_PROBLEM: ScaleOption[] = [
  { value: 0, label: "0 — Sin problema", shortLabel: "0" },
  { value: 1, label: "1 — Muy leve", shortLabel: "1" },
  { value: 2, label: "2 — Moderado", shortLabel: "2" },
  { value: 3, label: "3 — Bastante severo", shortLabel: "3" },
  { value: 4, label: "4 — Problema severo", shortLabel: "4" },
];

const LIKERT_0_5_PROBLEM: ScaleOption[] = [
  { value: 0, label: "0 — Sin problema", shortLabel: "0" },
  { value: 1, label: "1 — Muy leve", shortLabel: "1" },
  { value: 2, label: "2 — Leve", shortLabel: "2" },
  { value: 3, label: "3 — Moderado", shortLabel: "3" },
  { value: 4, label: "4 — Grave", shortLabel: "4" },
  { value: 5, label: "5 — Lo peor posible", shortLabel: "5" },
];

const YES_NO_OPTIONS: ScaleOption[] = [
  { value: 1, label: "Sí", shortLabel: "Sí" },
  { value: 0, label: "No", shortLabel: "No" },
];

const YES_NO_UNKNOWN_OPTIONS: ScaleOption[] = [
  { value: 1, label: "Sí", shortLabel: "Sí" },
  { value: 0, label: "No", shortLabel: "No" },
  { value: -1, label: "No sabe", shortLabel: "NS" },
];

export const ORL_SCALES: OrlScaleDefinition[] = [
  // 1. EPWORTH (ESS)
  {
    id: "epworth",
    acronym: "ESS",
    title: "Escala de Somnolencia de Epworth",
    category: "sueno",
    categoryLabel: "Sueño / SAHOS",
    description:
      "Evalúa la probabilidad de quedarse dormido en 8 situaciones cotidianas. Estándar en evaluación de ronquido y SAHOS en adultos.",
    referenceNote:
      "Punto de corte clínico: ≤10 Normal | 11–12 Leve | 13–15 Moderada | ≥16 Severa (Johns MW, 1991).",
    inputType: "likert",
    options: LIKERT_0_3_EPWORTH,
    items: [
      { id: "ess-1", text: "Sentado y leyendo" },
      { id: "ess-2", text: "Viendo televisión" },
      {
        id: "ess-3",
        text: "Sentado e inactivo en un lugar público (ej. teatro o reunión)",
      },
      {
        id: "ess-4",
        text: "Como pasajero en un automóvil durante una hora sin descanso",
      },
      {
        id: "ess-5",
        text: "Acostado descansando por la tarde cuando las circunstancias lo permiten",
      },
      { id: "ess-6", text: "Sentado y conversando con alguien" },
      {
        id: "ess-7",
        text: "Sentado tranquilamente después de una comida sin alcohol",
      },
      {
        id: "ess-8",
        text: "En un automóvil, detenido unos minutos por el tráfico",
      },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);
      let severity: ScaleSeverity = "normal";
      let severityLabel = "Somnolencia normal";
      let interpretation =
        "Puntaje dentro de rango normal (0–10). Baja probabilidad de hipersomnia diurna patológica.";

      if (sum >= 16) {
        severity = "severe";
        severityLabel = "Somnolencia diurna severa";
        interpretation =
          "Hipersomnia diurna severa (≥16). Alta sospecha clínica de SAHOS u otro trastorno del sueño; se recomienda polisomnografía.";
      } else if (sum >= 13) {
        severity = "moderate";
        severityLabel = "Somnolencia diurna moderada";
        interpretation =
          "Somnolencia diurna excesiva moderada (13–15). Correlacionar con examen ORL y considerar estudio de sueño.";
      } else if (sum >= 11) {
        severity = "mild";
        severityLabel = "Somnolencia diurna leve";
        interpretation =
          "Somnolencia diurna leve (11–12). Valorar higiene del sueño y síntomas obstructivos nocturnos.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 8,
        rawScore: sum,
        scoreDisplay: `${sum} / 24`,
        maxDisplay: "24 puntos",
        severity,
        severityLabel,
        interpretation,
      };
    },
  },

  // 2. PSQ (Pediatric Sleep Questionnaire - Chervin 22 ítems)
  {
    id: "psq",
    acronym: "PSQ",
    title: "Cuestionario de Sueño Pediátrico (PSQ — 22 ítems)",
    category: "pediatrica",
    categoryLabel: "ORL Pediátrica / SAHOS",
    description:
      "Cuestionario validado de Chervin (SRBD) para screening de Trastorno Respiratorio del Sueño y SAHOS infantil en niños de 2 a 18 años.",
    referenceNote:
      "Cálculo oficial: total de respuestas 'Sí' dividido entre respuestas válidas ('Sí' + 'No', excluyendo 'No sabe'). Corte positivo ≥ 0.33 (33%).",
    inputType: "yes_no_unknown",
    options: YES_NO_UNKNOWN_OPTIONS,
    items: [
      { id: "psq-1", subscale: "Respiración", text: "¿Ronca más de la mitad del tiempo mientras duerme?" },
      { id: "psq-2", subscale: "Respiración", text: "¿Ronca siempre que duerme?" },
      { id: "psq-3", subscale: "Respiración", text: "¿Ronca fuerte?" },
      { id: "psq-4", subscale: "Respiración", text: "¿Tiene respiración ruidosa o agitada mientras duerme?" },
      { id: "psq-5", subscale: "Respiración", text: "¿Tiene dificultad para respirar o lucha por respirar mientras duerme?" },
      { id: "psq-6", subscale: "Respiración", text: "¿Alguna vez lo ha visto dejar de respirar (pausas/apneas) durante la noche?" },
      { id: "psq-7", subscale: "Respiración", text: "¿Tiende a respirar por la boca durante el día?" },
      { id: "psq-8", subscale: "Respiración", text: "¿Se despierta con la boca seca por la mañana?" },
      { id: "psq-9", subscale: "Respiración", text: "¿Moja la cama ocasionalmente (enuresis)?" },
      { id: "psq-10", subscale: "Somnolencia", text: "¿Se despierta sin sentirse descansado por la mañana?" },
      { id: "psq-11", subscale: "Somnolencia", text: "¿Tiene problemas de somnolencia durante el día?" },
      { id: "psq-12", subscale: "Somnolencia", text: "¿Algún maestro o cuidador ha comentado que el niño parece somnoliento durante el día?" },
      { id: "psq-13", subscale: "Somnolencia", text: "¿Es difícil despertarlo por la mañana?" },
      { id: "psq-14", subscale: "Somnolencia", text: "¿Se despierta con dolor de cabeza por la mañana?" },
      { id: "psq-15", subscale: "Somnolencia", text: "¿Ha dejado de crecer normalmente en algún momento desde el nacimiento?" },
      { id: "psq-16", subscale: "Somnolencia", text: "¿El niño tiene sobrepeso?" },
      { id: "psq-17", subscale: "Conducta", text: "¿A menudo no parece escuchar cuando se le habla directamente?" },
      { id: "psq-18", subscale: "Conducta", text: "¿Tiene dificultad para organizar tareas y actividades?" },
      { id: "psq-19", subscale: "Conducta", text: "¿Se distrae fácilmente con estímulos externos?" },
      { id: "psq-20", subscale: "Conducta", text: "¿Mueve en exceso manos o pies o se remueve en el asiento?" },
      { id: "psq-21", subscale: "Conducta", text: "¿Está 'en marcha' o actúa como si tuviera un motor?" },
      { id: "psq-22", subscale: "Conducta", text: "¿Interrumpe o se entromete en las actividades de otros?" },
    ],
    calculate: (answers) => {
      let yesCount = 0;
      let validCount = 0;
      let respYes = 0;
      let somnYes = 0;
      let condYes = 0;

      for (const [id, val] of Object.entries(answers)) {
        if (val === 1 || val === 0) {
          validCount += 1;
          if (val === 1) {
            yesCount += 1;
            const num = Number(id.replace("psq-", ""));
            if (num <= 9) respYes += 1;
            else if (num <= 16) somnYes += 1;
            else condYes += 1;
          }
        }
      }

      const ratio = validCount > 0 ? yesCount / validCount : 0;
      const pct = Math.round(ratio * 100);
      const ratioStr = ratio.toFixed(2);

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Screening negativo (< 0.33)";
      let interpretation =
        "Proporción inferior a 0.33. Riesgo bajo de Trastorno Respiratorio del Sueño (SAHOS pediátrico).";

      if (validCount > 0 && ratio >= 0.5) {
        severity = "severe";
        severityLabel = "Screening fuertemente positivo (≥ 0.50)";
        interpretation =
          "Alta probabilidad de SAHOS pediátrico (≥50% de ítems positivos). Evaluar hipertrofia adenoamigdalina, polisomnografía o indicación quirúrgica ORL.";
      } else if (validCount > 0 && ratio >= 0.33) {
        severity = "moderate";
        severityLabel = "Screening positivo (≥ 0.33)";
        interpretation =
          "Supera el punto de corte validado (≥0.33). Sugestivo de Trastorno Respiratorio del Sueño infantil; correlacionar con examen físico ORL (Brodsky/cavum).";
      }

      return {
        answeredCount: Object.keys(answers).length,
        totalItems: 22,
        rawScore: Number(ratioStr),
        scoreDisplay: `${ratioStr} (${pct}%)`,
        maxDisplay: `${yesCount} Sí / ${validCount} válidos`,
        severity,
        severityLabel,
        interpretation,
        subscales: [
          { label: "Respiración / Ronquido", display: `${respYes} / 9 Sí` },
          { label: "Somnolencia", display: `${somnYes} / 7 Sí` },
          { label: "Conducta / Inatención", display: `${condYes} / 6 Sí` },
        ],
      };
    },
  },

  // 3. STOP-BANG
  {
    id: "stop_bang",
    acronym: "STOP-BANG",
    title: "Cuestionario STOP-BANG (Riesgo de SAHOS Adultos)",
    category: "sueno",
    categoryLabel: "Sueño / SAHOS",
    description:
      "Checklist rápido de 8 ítems para estratificar riesgo de apnea obstructiva del sueño en adultos en consultorio o prequirúrgico.",
    referenceNote:
      "0–2: Riesgo bajo | 3–4: Riesgo intermedio | 5–8: Riesgo alto de SAHOS moderado-severo (Chung F et al.).",
    inputType: "yes_no",
    options: YES_NO_OPTIONS,
    items: [
      { id: "sb-1", text: "S (Snoring) — ¿Ronca fuerte (más fuerte que hablar o audible a través de puertas cerradas)?" },
      { id: "sb-2", text: "T (Tired) — ¿Se siente cansado, fatigado o somnoliento durante el día con frecuencia?" },
      { id: "sb-3", text: "O (Observed) — ¿Alguien ha observado que deja de respirar o se ahoga mientras duerme?" },
      { id: "sb-4", text: "P (Pressure) — ¿Tiene o recibe tratamiento para hipertensión arterial?" },
      { id: "sb-5", text: "B (BMI) — ¿Índice de masa corporal (IMC) mayor a 35 kg/m²?" },
      { id: "sb-6", text: "A (Age) — ¿Edad mayor a 50 años?" },
      { id: "sb-7", text: "N (Neck) — ¿Circunferencia de cuello mayor a 40 cm?" },
      { id: "sb-8", text: "G (Gender) — ¿Sexo masculino?" },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);
      let severity: ScaleSeverity = "normal";
      let severityLabel = "Riesgo bajo de SAHOS";
      let interpretation =
        "Puntaje 0–2: baja probabilidad de apnea obstructiva del sueño moderada o severa.";

      if (sum >= 5) {
        severity = "severe";
        severityLabel = "Riesgo alto de SAHOS";
        interpretation =
          "Puntaje 5–8: alto riesgo de SAHOS moderado-severo. Se sugiere estudio de sueño (polisomnografía / poligrafía respiratoria).";
      } else if (sum >= 3) {
        severity = "moderate";
        severityLabel = "Riesgo intermedio de SAHOS";
        interpretation =
          "Puntaje 3–4: riesgo intermedio de SAHOS. Correlacionar con escala de Epworth y anatomía de vía aérea superior.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 8,
        rawScore: sum,
        scoreDisplay: `${sum} / 8`,
        maxDisplay: "8 puntos",
        severity,
        severityLabel,
        interpretation,
      };
    },
  },

  // 4. SNOT-22
  {
    id: "snot22",
    acronym: "SNOT-22",
    title: "Sino-Nasal Outcome Test (SNOT-22)",
    category: "rinologia",
    categoryLabel: "Rinología",
    description:
      "Cuestionario de referencia internacional para cuantificar la carga sintomática y calidad de vida en rinosinusitis crónica.",
    referenceNote:
      "0–20 Leve | 21–50 Moderado | >50 Severo. Cambio clínicamente significativo (MCID): ≥ 8.9 puntos.",
    inputType: "likert",
    options: LIKERT_0_5_PROBLEM,
    items: [
      { id: "sn-1", subscale: "Nasal", text: "Necesidad de sonarse la nariz" },
      { id: "sn-2", subscale: "Nasal", text: "Estornudos" },
      { id: "sn-3", subscale: "Nasal", text: "Secreción nasal (rinorrea anterior)" },
      { id: "sn-4", subscale: "Nasal", text: "Obstrucción nasal / nariz tapada" },
      { id: "sn-5", subscale: "Nasal", text: "Disminución del olfato o del gusto" },
      { id: "sn-6", subscale: "Nasal", text: "Tos" },
      { id: "sn-7", subscale: "Nasal", text: "Descarga retronasal (moco hacia la garganta)" },
      { id: "sn-8", subscale: "Nasal", text: "Secreción nasal espesa" },
      { id: "sn-9", subscale: "Otológico/Facial", text: "Sensación de oídos tapados / plenitud ótica" },
      { id: "sn-10", subscale: "Otológico/Facial", text: "Mareos" },
      { id: "sn-11", subscale: "Otológico/Facial", text: "Dolor de oído" },
      { id: "sn-12", subscale: "Otológico/Facial", text: "Dolor o presión facial" },
      { id: "sn-13", subscale: "Sueño", text: "Dificultad para conciliar el sueño" },
      { id: "sn-14", subscale: "Sueño", text: "Despertarse durante la noche" },
      { id: "sn-15", subscale: "Sueño", text: "Falta de sueño reparador" },
      { id: "sn-16", subscale: "Sueño", text: "Despertarse cansado" },
      { id: "sn-17", subscale: "Sueño", text: "Fatiga durante el día" },
      { id: "sn-18", subscale: "Emocional/Funcional", text: "Disminución de la productividad" },
      { id: "sn-19", subscale: "Emocional/Funcional", text: "Disminución de la concentración" },
      { id: "sn-20", subscale: "Emocional/Funcional", text: "Frustración, inquietud o irritabilidad" },
      { id: "sn-21", subscale: "Emocional/Funcional", text: "Tristeza" },
      { id: "sn-22", subscale: "Emocional/Funcional", text: "Vergüenza por los síntomas" },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);

      const nasal = [1, 2, 3, 4, 5, 6, 7, 8].reduce(
        (acc, n) => acc + (answers[`sn-${n}`] ?? 0),
        0
      );
      const oto = [9, 10, 11, 12].reduce(
        (acc, n) => acc + (answers[`sn-${n}`] ?? 0),
        0
      );
      const sleep = [13, 14, 15, 16, 17].reduce(
        (acc, n) => acc + (answers[`sn-${n}`] ?? 0),
        0
      );
      const emo = [18, 19, 20, 21, 22].reduce(
        (acc, n) => acc + (answers[`sn-${n}`] ?? 0),
        0
      );

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Impacto leve (0–20)";
      let interpretation =
        "Afectación leve de la calidad de vida nasosinusal. Controlable habitualmente con tratamiento médico tópico.";

      if (sum > 50) {
        severity = "severe";
        severityLabel = "Impacto severo (> 50)";
        interpretation =
          "Compromiso severo de calidad de vida (>50). Si persiste tras terapia médica máxima, apoya considerar CENS / biológicos según fenotipo.";
      } else if (sum > 20) {
        severity = "moderate";
        severityLabel = "Impacto moderado (21–50)";
        interpretation =
          "Impacto moderado (21–50). Optimizar lavados nasales, corticoides intranasales y reevaluar con endoscopía / TC SPN.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 22,
        rawScore: sum,
        scoreDisplay: `${sum} / 110`,
        maxDisplay: "110 puntos",
        severity,
        severityLabel,
        interpretation,
        subscales: [
          { label: "Dominio Nasal", display: `${nasal} / 40` },
          { label: "Otológico / Facial", display: `${oto} / 20` },
          { label: "Sueño / Fatiga", display: `${sleep} / 25` },
          { label: "Funcional / Emocional", display: `${emo} / 25` },
        ],
      };
    },
  },

  // 5. NOSE
  {
    id: "nose",
    acronym: "NOSE",
    title: "Escala NOSE (Evaluación de Obstrucción Nasal)",
    category: "rinologia",
    categoryLabel: "Rinología",
    description:
      "Cuantifica la severidad de la obstrucción nasal en los últimos 30 días (ideal para desviación septal, hipertrofia de cornetes y pre/post septoplastia).",
    referenceNote:
      "Cálculo oficial: suma de los 5 ítems (0–20) × 5 = 0–100. Leve (5–25), Moderada (30–50), Severa (55–75), Extrema (80–100).",
    inputType: "likert",
    options: LIKERT_0_4_PROBLEM,
    items: [
      { id: "nose-1", text: "Congestión nasal o sensación de nariz llena" },
      { id: "nose-2", text: "Obstrucción o bloqueo nasal" },
      { id: "nose-3", text: "Dificultad para respirar por la nariz" },
      { id: "nose-4", text: "Dificultad para dormir por la obstrucción nasal" },
      {
        id: "nose-5",
        text: "Incapacidad para tomar suficiente aire por la nariz durante ejercicio o esfuerzo",
      },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const raw = vals.reduce((a, b) => a + b, 0);
      const scaled = raw * 5;

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Sin obstrucción / Mínima";
      let interpretation = "Obstrucción nasal ausente o mínima (0–25).";

      if (scaled >= 80) {
        severity = "severe";
        severityLabel = "Obstrucción nasal extrema (80–100)";
        interpretation =
          "Obstrucción extrema (≥80). Fuerte repercusión funcional; valorar corrección anatómica (septoplastia / turbinoplastia / válvula nasal).";
      } else if (scaled >= 55) {
        severity = "severe";
        severityLabel = "Obstrucción nasal severa (55–75)";
        interpretation =
          "Obstrucción severa (55–75). Correlacionar con rinoscopía/endoscopía nasal para definir conducta médico-quirúrgica.";
      } else if (scaled >= 30) {
        severity = "moderate";
        severityLabel = "Obstrucción nasal moderada (30–50)";
        interpretation =
          "Obstrucción moderada (30–50). Iniciar o ajustar tratamiento médico tópico y reevaluar respuesta.";
      } else if (scaled >= 5) {
        severity = "mild";
        severityLabel = "Obstrucción nasal leve (5–25)";
        interpretation = "Obstrucción leve (5–25). Manejo conservador habitual.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 5,
        rawScore: scaled,
        scoreDisplay: `${scaled} / 100`,
        maxDisplay: `Suma ${raw} × 5`,
        severity,
        severityLabel,
        interpretation,
      };
    },
  },

  // 6. VHI-10
  {
    id: "vhi10",
    acronym: "VHI-10",
    title: "Voice Handicap Index (VHI-10 — Incapacidad Vocal)",
    category: "laringologia",
    categoryLabel: "Laringología / Voz",
    description:
      "Índice abreviado validado de 10 ítems para medir el impacto funcional, físico y emocional de la disfonía.",
    referenceNote:
      "Punto de corte patológico validado: > 11 puntos indica incapacidad vocal clínicamente significativa (Arffa RE et al.).",
    inputType: "likert",
    options: LIKERT_0_4_FREQ,
    items: [
      { id: "vhi-1", text: "La gente tiene dificultad para oírme debido a mi voz" },
      { id: "vhi-2", text: "La gente tiene dificultad para entenderme en lugares ruidosos" },
      { id: "vhi-3", text: "Mis problemas de voz restringen mi vida personal y social" },
      { id: "vhi-4", text: "Me siento excluido de las conversaciones por mi voz" },
      { id: "vhi-5", text: "Mi problema de voz me hace perder ingresos o afecta mi trabajo" },
      { id: "vhi-6", text: "Siento que tengo que hacer un esfuerzo para producir la voz" },
      { id: "vhi-7", text: "La claridad de mi voz es impredecible" },
      { id: "vhi-8", text: "Mi problema de voz me molesta o me frustra" },
      { id: "vhi-9", text: "Mi voz me hace sentir limitado o discapacitado" },
      { id: "vhi-10", text: "La gente me pregunta: '¿Qué le pasa a tu voz?'" },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Dentro de límites normales (≤ 11)";
      let interpretation =
        "Puntaje ≤ 11: impacto vocal dentro de parámetros normales.";

      if (sum >= 25) {
        severity = "severe";
        severityLabel = "Incapacidad vocal severa (≥ 25)";
        interpretation =
          "Incapacidad vocal severa. Requiere evaluación laríngea completa (NFL/estroboscopía) y rehabilitación fonoaudiológica prioritaria.";
      } else if (sum > 11) {
        severity = "moderate";
        severityLabel = "Incapacidad vocal significativa (> 11)";
        interpretation =
          "Supera el umbral patológico (>11). Justifica evaluación laríngea con NFL y plan de higiene/rehabilitación vocal.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 10,
        rawScore: sum,
        scoreDisplay: `${sum} / 40`,
        maxDisplay: "40 puntos",
        severity,
        severityLabel,
        interpretation,
      };
    },
  },

  // 7. RSI (Reflux Symptom Index)
  {
    id: "rsi",
    acronym: "RSI",
    title: "Índice de Síntomas de Reflujo (RSI — Belafsky)",
    category: "laringologia",
    categoryLabel: "Laringología / RFL",
    description:
      "Cuestionario autoadministrado de 9 ítems para detectar y cuantificar síntomas de Reflujo Faringolaríngeo (RFL) en el último mes.",
    referenceNote:
      "Punto de corte validado: > 13 puntos (≥ 14) es altamente sugestivo de Reflujo Faringolaríngeo (Belafsky PC et al., 2002).",
    inputType: "likert",
    options: LIKERT_0_5_PROBLEM,
    items: [
      { id: "rsi-1", text: "Ronquera o algún problema con su voz" },
      { id: "rsi-2", text: "Necesidad de aclarar la garganta (carraspeo frecuente)" },
      { id: "rsi-3", text: "Exceso de mucosidad en la garganta o goteo retronasal" },
      { id: "rsi-4", text: "Dificultad para tragar alimentos, líquidos o pastillas" },
      { id: "rsi-5", text: "Tos después de comer o al acostarse" },
      { id: "rsi-6", text: "Dificultad para respirar o episodios de ahogo / espasmo laríngeo" },
      { id: "rsi-7", text: "Tos molesta o persistente" },
      { id: "rsi-8", text: "Sensación de cuerpo extraño o nudo en la garganta (globus)" },
      { id: "rsi-9", text: "Acidez, ardor en el pecho, indigestión o regurgitación ácida" },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Negativo para RFL (≤ 13)";
      let interpretation =
        "Puntaje ≤ 13: baja sospecha sintomática de Reflujo Faringolaríngeo.";

      if (sum >= 25) {
        severity = "severe";
        severityLabel = "RFL severo / fuertemente positivo (≥ 25)";
        interpretation =
          "Puntaje elevado (≥25). Alta probabilidad de RFL sintomático; correlacionar con hallazgos de NFL (RFS) e indicar medidas antirreflujo / IBP o alginatos.";
      } else if (sum > 13) {
        severity = "moderate";
        severityLabel = "Positivo para RFL (> 13)";
        interpretation =
          "Supera el punto de corte (>13). Altamente sugestivo de Reflujo Faringolaríngeo; considerar tratamiento antirreflujo y reevaluación.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 9,
        rawScore: sum,
        scoreDisplay: `${sum} / 45`,
        maxDisplay: "45 puntos",
        severity,
        severityLabel,
        interpretation,
      };
    },
  },

  // 8. Pedi-EAT-10 (Disfagia Infantil)
  {
    id: "pedi_eat10",
    acronym: "Pedi-EAT-10",
    title: "Pedi-EAT-10 (Evaluación de Disfagia Pediátrica)",
    category: "disfagia",
    categoryLabel: "Disfagia Infantil",
    description:
      "Herramienta validada de 10 ítems completada por padres/cuidadores para screening de disfagia infantil y riesgo de penetración/aspiración.",
    referenceNote:
      "Punto de corte pediátrico validado: ≥ 4 puntos indica sospecha de disfagia y riesgo de aspiración (Serel Arslan S et al.).",
    inputType: "likert",
    options: LIKERT_0_4_PROBLEM,
    items: [
      { id: "peat-1", text: "Mi hijo/a no gana peso debido a sus problemas para tragar" },
      { id: "peat-2", text: "El problema para tragar interfiere con nuestra capacidad de salir a comer" },
      { id: "peat-3", text: "Tragar líquidos requiere un esfuerzo extra para mi hijo/a" },
      { id: "peat-4", text: "Tragar alimentos sólidos requiere un esfuerzo extra para mi hijo/a" },
      { id: "peat-5", text: "Mi hijo/a tiene arcadas o náuseas al tragar" },
      { id: "peat-6", text: "Mi hijo/a parece sentir dolor o molestia al tragar" },
      { id: "peat-7", text: "Mi hijo/a no quiere comer debido a sus problemas para tragar" },
      { id: "peat-8", text: "La comida se le queda atascada en la garganta y se atraganta" },
      { id: "peat-9", text: "Mi hijo/a tose mientras come o bebe" },
      { id: "peat-10", text: "Comer y tragar resulta estresante para mi hijo/a" },
    ],
    calculate: (answers) => {
      const vals = Object.values(answers);
      const sum = vals.reduce((a, b) => a + b, 0);

      let severity: ScaleSeverity = "normal";
      let severityLabel = "Screening negativo (0–3)";
      let interpretation =
        "Puntaje 0–3: bajo riesgo de disfagia orofaríngea reportada por los padres.";

      if (sum >= 12) {
        severity = "severe";
        severityLabel = "Alto riesgo de disfagia / aspiración (≥ 12)";
        interpretation =
          "Puntaje ≥ 12: alto riesgo de penetración/aspiración y compromiso nutricional. Priorizar evaluación instrumental (FEES / videodeglución), ajuste de consistencias y fonoaudiología.";
      } else if (sum >= 4) {
        severity = "moderate";
        severityLabel = "Screening positivo de disfagia pediátrica (≥ 4)";
        interpretation =
          "Supera el punto de corte pediátrico (≥4). Sugestivo de disfagia infantil; indicar evaluación funcional de la deglución (FEES/videodeglución) y valoración multidisciplinaria.";
      }

      return {
        answeredCount: vals.length,
        totalItems: 10,
        rawScore: sum,
        scoreDisplay: `${sum} / 40`,
        maxDisplay: "40 puntos",
        severity,
        severityLabel,
        interpretation,
      };
    },
  },
];

export function formatScaleSummaryForChart(
  scale: OrlScaleDefinition,
  result: ScaleCalculationResult,
  patientLabel?: string
): string {
  const dateStr = new Date().toLocaleDateString("es-ES");
  const subscalesLine = result.subscales?.length
    ? `\n- Subescalas: ${result.subscales
        .map((s) => `${s.label}: ${s.display}`)
        .join(" | ")}`
    : "";

  return `ESCALA ${scale.acronym} — ${scale.title} (${dateStr})${
    patientLabel ? `\n- Paciente: ${patientLabel}` : ""
  }
- Puntaje final: ${result.scoreDisplay} (${result.answeredCount}/${result.totalItems} ítems respondidos)
- Resultado: ${result.severityLabel}${subscalesLine}
- Interpretación clínica: ${result.interpretation}`;
}
