import type { NoteTemplateId } from "@/types/clinical";

export const DEFAULT_SPECIALTY = "Otorrinolaringología";

export interface NoteTemplateDefinition {
  id: NoteTemplateId;
  label: string;
  shortLabel: string;
  description: string;
  sectionTitles: string[];
  promptGuidance: string;
}

export const NOTE_TEMPLATES: NoteTemplateDefinition[] = [
  {
    id: "orl_general",
    label: "Consulta General ORL",
    shortLabel: "General ORL",
    description:
      "Evaluación integral de oído, nariz, garganta y cuello con examen físico ORL estructurado.",
    sectionTitles: [
      "Motivo de Consulta y Enfermedad Actual",
      "Antecedentes Relevantes (Historia Previa)",
      "Examen Físico ORL (Otoscopía, Rinoscopía, Orofaringe, Cuello)",
      "Impresión Diagnóstica",
      "Plan Terapéutico y Estudios",
    ],
    promptGuidance:
      "Estructura la nota clínica de Otorrinolaringología general en 5 secciones en lenguaje médico técnico formal (sin lenguaje coloquial en ningún ítem): Anamnesis detallada y cronológica (motivo de consulta, tiempo de evolución, lateralidad OD/OI, síntomas acompañantes, negaciones pertinentes, respuesta a tratamientos previos y escalas aplicadas), Antecedentes relevantes sintetizados de la historia previa, Examen físico ORL organizado por sub-áreas (Otoscopía OD/OI, Rinoscopía anterior, Orofaringe/cavidad oral y Cuello), Impresión diagnóstica con códigos ICD-10-CM, y Plan terapéutico (medicación con dosis/vía/duración, estudios complementarios y control).",
  },
  {
    id: "orl_rinologia",
    label: "Rinología / Rinosinusitis y Obstrucción Nasal",
    shortLabel: "Rinología",
    description:
      "Obstrucción nasal, rinosinusitis aguda/crónica, rinitis alérgica y endoscopía nasal.",
    sectionTitles: [
      "Motivo de Consulta y Síntomas Nasosinusales",
      "Antecedentes Rinológicos y Alérgicos",
      "Rinoscopía Anterior y Endoscopía Nasal",
      "Impresión Diagnóstica y Estudios (TC SPN)",
      "Plan Médico / Quirúrgico e Indicaciones",
    ],
    promptGuidance:
      "Redacta toda la nota en terminología rinológica formal (sin lenguaje coloquial). Desarrolla una anamnesis detallada de los síntomas cardinales nasosinusales (obstrucción nasal uni/bilateral, rinorrea anterior y descarga retronasal, hiposmia/anosmia, algia o plenitud facial, estornudos, prurito nasal, cronología, tratamientos previos y resultados de SNOT-22/NOSE), antecedentes rinológicos/alérgicos/quirúrgicos, hallazgos detallados de rinoscopía y endoscopía nasal (tabique, cornetes inferiores/medios, meato medio, pólipos, secreción), diagnóstico con ICD-10-CM, correlación con TC de senos paranasales si se menciona, y plan (lavados nasales, corticoides tópicos, antibióticos o indicación quirúrgica).",
  },
  {
    id: "orl_laringologia",
    label: "Laringología / Disfonía y Nasofibrolaringoscopía (NFL)",
    shortLabel: "Laringología / NFL",
    description:
      "Disfonía, patología vocal, reflujo faringolaríngeo e informe de nasofibrolaringoscopía.",
    sectionTitles: [
      "Motivo de Consulta y Anamnesis Vocal",
      "Antecedentes (Uso Vocal, RFL, Hábitos)",
      "Nasofibrolaringoscopía (NFL) y Examen ORL",
      "Impresión Diagnóstica Laríngea",
      "Plan Terapéutico, Higiene Vocal y Fonoaudiología",
    ],
    promptGuidance:
      "Redacta toda la nota en terminología laringológica formal (sin lenguaje coloquial). Desarrolla una anamnesis vocal detallada: inicio y tiempo de evolución de la disfonía, fluctuación diaria y fatiga vocal, demanda vocal profesional, síntomas de reflujo faringolaríngeo (carraspeo crónico, globus faríngeo, tos irritativa), hábitos (tabaquismo), evolución respecto a historia previa y resultados de VHI-10/RSI. En la sección de NFL estructura claramente: rinofaringe, base de lengua, epiglotis, bandas ventriculares, cuerdas vocales (movilidad bilateral, borde libre, lesiones, cierre glótico) y aritenoides. Incluye diagnóstico con ICD-10-CM, medicación, pautas de higiene vocal y derivación a fonoaudiología o control.",
  },
  {
    id: "orl_pediatrica",
    label: "ORL Pediátrica (OMA, Adenoamigdalitis, SAHOS)",
    shortLabel: "ORL Pediátrica",
    description:
      "Otitis media, hipertrofia adenoamigdalina, respiración bucal y apneas del sueño infantil.",
    sectionTitles: [
      "Motivo de Consulta y Anamnesis",
      "Antecedentes Pediátricos, Alergias y Episodios Previos",
      "Examen Físico ORL Pediátrico",
      "Impresión Diagnóstica",
      "Plan Terapéutico, Criterios Quirúrgicos y Pautas de Alarma",
    ],
    promptGuidance:
      "Redacta el Motivo de Consulta y Anamnesis en formato médico formal en tercera persona (NO transcribas ni cites textualmente lo dicho por los padres; tradúcelo a semiología ORL precisa: edad y peso si constan, frecuencia anual de episodios de OMA/amigdalitis, ronquido habitual, apneas/pausas respiratorias presenciadas, respiración bucal, repercusión auditiva y resultados de escalas como PSQ). En examen físico detalla Otoscopía OD/OI (membrana timpánica, líquido en oído medio), respiración nasal, amígdalas (grado de Brodsky I-IV) y adenopatías cervicales. Incluye dosis pediátricas mencionadas, estudios (radiografía cavum, polisomnografía/audiometría) y signos de alarma.",
  },
  {
    id: "orl_postop",
    label: "Control Postoperatorio ORL",
    shortLabel: "Postoperatorio ORL",
    description:
      "Seguimiento de cirugías ORL (amigdalectomía, septoplastia, CENS, timpanoplastia, tubos).",
    sectionTitles: [
      "Procedimiento Realizado y Día Postoperatorio",
      "Evolución Clínica Postquirúrgica",
      "Examen Físico del Sitio Quirúrgico",
      "Curaciones y Conducta en Consultorio",
      "Indicaciones, Cuidados y Próximo Control",
    ],
    promptGuidance:
      "Extrae de la historia previa o la consulta el tipo de cirugía, fecha/día postoperatorio y lateralidad. Documenta evolución de dolor, sangrado, fiebre, tolerancia oral/respiración/audición, estado del sitio quirúrgico (cicatrización, costras, férulas/tapones, exudados, ausencia de signos de infección), maniobras realizadas en consultorio (aspiración, retiro de tapones o puntos), ajustes de medicación, reposo y fecha del próximo control.",
  },
  {
    id: "orl_disfagia_infantil",
    label: "Disfagia Infantil",
    shortLabel: "Disfagia Infantil",
    description:
      "Evaluación de trastornos de la deglución en lactantes y niños, FEES y plan multidisciplinario.",
    sectionTitles: [
      "Motivo de Consulta y Anamnesis (Perinatal / Alimentaria)",
      "Síntomas de Disfagia y Seguridad Deglutoria",
      "Examen Físico ORL, Orofacial y Evaluación Funcional (FEES)",
      "Impresión Diagnóstica y Riesgo de Aspiración",
      "Plan Multidisciplinario, Consistencias y Seguimiento",
    ],
    promptGuidance:
      "Redacta la anamnesis en formato médico formal en tercera persona (NO transcribas frases literales de los padres; sintetiza edad, antecedentes perinatales de prematurez/intubación/patología neurológica o respiratoria, vía de alimentación, consistencias toleradas, tiempos de ingesta, curva ponderal, infecciones respiratorias recurrentes y resultados de Pedi-EAT-10). Detalla en semiología clínica los signos de disfagia (tos/atragantamiento con líquidos o sólidos, voz húmeda post-deglución, rechazo alimentario, regurgitación nasal, fatiga, sialorrea). En examen físico describe cavidad oral, paladar, frenillo lingual, orofaringe, manejo de secreciones y hallazgos de FEES (Murray, penetración/aspiración PAS, residuo Yale) si se realizó. Incluye plan con adaptación de consistencias/espesantes, terapia fonoaudiológica deglutoria, estudios (FEES / videodeglución), coordinación nutricional y pautas de alarma.",
  },
];

export function getTemplateById(id: NoteTemplateId): NoteTemplateDefinition {
  return NOTE_TEMPLATES.find((t) => t.id === id) ?? NOTE_TEMPLATES[0];
}
