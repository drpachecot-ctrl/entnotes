import type {
  AnalysisResponse,
  ClinicalNote,
  ClinicalNoteSection,
  ClinicalTask,
  CompletedScaleRecord,
  ComprehendMedicalResult,
  ConsultationLanguage,
  ICD10Concept,
  MedicalEntity,
  NoteTemplateId,
  PHIEntity,
  RxNormConcept,
  SNOMEDConcept,
} from "@/types/clinical";
import { DEFAULT_SPECIALTY, getTemplateById } from "@/lib/templates";

interface ConditionRule {
  pattern: RegExp;
  en: string;
  es: string;
  icd10Code: string;
  icd10Desc: string;
  snomedCode: string;
  snomedDesc: string;
  defaultTrait: "DIAGNOSIS" | "SYMPTOM" | "SIGN";
}

interface MedicationRule {
  pattern: RegExp;
  en: string;
  es: string;
  rxNormCode: string;
  rxNormDesc: string;
}

interface ProcedureRule {
  pattern: RegExp;
  en: string;
  es: string;
  snomedCode: string;
  snomedDesc: string;
}

interface AnatomyRule {
  pattern: RegExp;
  en: string;
  es: string;
}

const CONDITION_RULES: ConditionRule[] = [
  {
    pattern: /otitis\s+media\s+con\s+efusi[oó]n|otitis\s+media\s+serosa|ocupaci[oó]n\s+de\s+o[ií]do\s+medio/i,
    en: "otitis media with effusion",
    es: "Otitis media con efusión",
    icd10Code: "H65.93",
    icd10Desc: "Unspecified nonsuppurative otitis media, bilateral",
    snomedCode: "65363002",
    snomedDesc: "Otitis media with effusion",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /otitis\s+media\s+aguda|\boma\b/i,
    en: "acute otitis media",
    es: "Otitis media aguda",
    icd10Code: "H66.90",
    icd10Desc: "Otitis media, unspecified, unspecified ear",
    snomedCode: "3110003",
    snomedDesc: "Acute otitis media",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /hipertrofia\s+adenoamigdalina|hipertrofia\s+amigdalina|hipertrofia\s+adenoidea/i,
    en: "adenotonsillar hypertrophy",
    es: "Hipertrofia adenoamigdalina",
    icd10Code: "J35.3",
    icd10Desc: "Hypertrophy of tonsils with hypertrophy of adenoids",
    snomedCode: "195682008",
    snomedDesc: "Hypertrophy of tonsils and adenoids",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /apnea\s+obstructiva\s+del\s+sue[ñn]o|\bsahos\b|pausas\s+(?:en\s+la\s+respiraci[oó]n|respiratorias)/i,
    en: "obstructive sleep apnea",
    es: "Síndrome de apnea obstructiva del sueño (SAHOS)",
    icd10Code: "G47.33",
    icd10Desc: "Obstructive sleep apnea (adult) (pediatric)",
    snomedCode: "78275009",
    snomedDesc: "Obstructive sleep apnea syndrome",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /ronquido|roncar/i,
    en: "snoring",
    es: "Ronquido habitual",
    icd10Code: "R06.83",
    icd10Desc: "Snoring",
    snomedCode: "72863001",
    snomedDesc: "Snoring",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /respiraci[oó]n\s+bucal/i,
    en: "mouth breathing",
    es: "Respiración bucal",
    icd10Code: "R06.5",
    icd10Desc: "Mouth breathing",
    snomedCode: "248549005",
    snomedDesc: "Mouth breathing",
    defaultTrait: "SIGN",
  },
  {
    pattern: /rinosinusitis\s+cr[oó]nica|sinusitis\s+cr[oó]nica/i,
    en: "chronic rhinosinusitis",
    es: "Rinosinusitis crónica",
    icd10Code: "J32.9",
    icd10Desc: "Chronic sinusitis, unspecified",
    snomedCode: "40055000",
    snomedDesc: "Chronic sinusitis",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /poliposis|p[oó]lipos?\s+(?:nasales|grado)/i,
    en: "nasal polyposis",
    es: "Poliposis nasal",
    icd10Code: "J33.9",
    icd10Desc: "Nasal polyp, unspecified",
    snomedCode: "736500007",
    snomedDesc: "Polyp of nasal cavity",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /desviaci[oó]n\s+(?:septal|del\s+tabique)/i,
    en: "deviated nasal septum",
    es: "Desviación del tabique nasal",
    icd10Code: "J34.2",
    icd10Desc: "Deviated nasal septum",
    snomedCode: "126658009",
    snomedDesc: "Deviation of nasal septum",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /rinitis\s+al[eé]rgica/i,
    en: "allergic rhinitis",
    es: "Rinitis alérgica",
    icd10Code: "J30.9",
    icd10Desc: "Allergic rhinitis, unspecified",
    snomedCode: "61582004",
    snomedDesc: "Allergic rhinitis",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /obstrucci[oó]n\s+nasal/i,
    en: "nasal obstruction",
    es: "Obstrucción nasal",
    icd10Code: "J34.89",
    icd10Desc: "Other specified disorders of nose and nasal sinuses",
    snomedCode: "232209000",
    snomedDesc: "Nasal obstruction",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /hiposmia|anosmia|no\s+siento\s+los\s+olores/i,
    en: "hyposmia",
    es: "Hiposmia / anosmia",
    icd10Code: "R43.1",
    icd10Desc: "Parosmia / Hyposmia",
    snomedCode: "83152002",
    snomedDesc: "Hyposmia",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /n[oó]dulos?\s+(?:vocales|de\s+cuerdas?\s+vocales)/i,
    en: "vocal fold nodules",
    es: "Nódulos vocales bilaterales",
    icd10Code: "J38.2",
    icd10Desc: "Nodules of vocal cords",
    snomedCode: "195740005",
    snomedDesc: "Vocal cord nodule",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /disfon[ií]a|disf[oó]nic[ao]|sin\s+voz/i,
    en: "dysphonia",
    es: "Disfonía",
    icd10Code: "R49.0",
    icd10Desc: "Dysphonia",
    snomedCode: "47004009",
    snomedDesc: "Hoarseness / Dysphonia",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /reflujo\s+faringolar[ií]ngeo|reflujo\s+gastroesof[aá]gico|\brfl\b|\berge\b/i,
    en: "laryngopharyngeal reflux",
    es: "Reflujo faringolaríngeo (RFL)",
    icd10Code: "K21.9",
    icd10Desc: "Gastro-esophageal reflux disease without esophagitis",
    snomedCode: "235595009",
    snomedDesc: "Gastroesophageal / Laryngopharyngeal reflux",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /disfagia(?:\s+orofar[ií]ngea)?(?:\s+infantil)?|trastorno\s+de\s+la\s+degluci[oó]n/i,
    en: "pediatric oropharyngeal dysphagia",
    es: "Disfagia orofaríngea infantil",
    icd10Code: "R13.12",
    icd10Desc: "Dysphagia, oropharyngeal phase",
    snomedCode: "40739000",
    snomedDesc: "Oropharyngeal dysphagia",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /microaspiraci[oó]n|aspiraci[oó]n\s+silente|penetraci[oó]n\s+lar[ií]ngea|neumon[ií]a\s+aspirativa/i,
    en: "laryngeal penetration and aspiration risk",
    es: "Penetración laríngea / riesgo de aspiración",
    icd10Code: "J69.0",
    icd10Desc: "Pneumonitis due to inhalation of food and vomit (aspiration risk)",
    snomedCode: "129007004",
    snomedDesc: "Aspiration of liquid / food",
    defaultTrait: "SIGN",
  },
  {
    pattern: /sialorrea|babeo/i,
    en: "sialorrhea",
    es: "Sialorrea",
    icd10Code: "K11.7",
    icd10Desc: "Disturbances of salivary secretion (sialorrhea)",
    snomedCode: "53827007",
    snomedDesc: "Excessive salivation / Sialorrhea",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /hipoacusia|p[eé]rdida\s+auditiva/i,
    en: "hearing loss",
    es: "Hipoacusia",
    icd10Code: "H91.90",
    icd10Desc: "Unspecified hearing loss",
    snomedCode: "15188001",
    snomedDesc: "Hearing loss",
    defaultTrait: "DIAGNOSIS",
  },
  {
    pattern: /epistaxis|sangrado\s+nasal/i,
    en: "epistaxis",
    es: "Epistaxis",
    icd10Code: "R04.0",
    icd10Desc: "Epistaxis",
    snomedCode: "249366005",
    snomedDesc: "Bleeding from nose",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /fiebre/i,
    en: "fever",
    es: "Fiebre",
    icd10Code: "R50.9",
    icd10Desc: "Fever, unspecified",
    snomedCode: "386661006",
    snomedDesc: "Fever",
    defaultTrait: "SIGN",
  },
  {
    pattern: /otalgia|dolor\s+de\s+o[ií]do/i,
    en: "otalgia",
    es: "Otalgia",
    icd10Code: "H92.09",
    icd10Desc: "Otalgia, unspecified ear",
    snomedCode: "16001004",
    snomedDesc: "Otalgia",
    defaultTrait: "SYMPTOM",
  },
  {
    pattern: /asma/i,
    en: "asthma",
    es: "Asma",
    icd10Code: "J45.909",
    icd10Desc: "Unspecified asthma, uncomplicated",
    snomedCode: "195967001",
    snomedDesc: "Asthma",
    defaultTrait: "DIAGNOSIS",
  },
];

const MEDICATION_RULES: MedicationRule[] = [
  {
    pattern: /mometasona/i,
    en: "mometasone furoate nasal spray",
    es: "Mometasona nasal",
    rxNormCode: "1797907",
    rxNormDesc: "mometasone furoate 0.05 MG/ACTUAT nasal spray",
  },
  {
    pattern: /fluticasona/i,
    en: "fluticasone propionate nasal spray",
    es: "Fluticasona nasal",
    rxNormCode: "1797876",
    rxNormDesc: "fluticasone propionate nasal spray",
  },
  {
    pattern: /budesonida/i,
    en: "budesonide nasal",
    es: "Budesonida nasal",
    rxNormCode: "19831",
    rxNormDesc: "budesonide suspension / nasal",
  },
  {
    pattern: /amoxicilina(?:\s+con\s+[aá]cido|\s+)clavul[aá]nico/i,
    en: "amoxicillin-clavulanate",
    es: "Amoxicilina / ácido clavulánico",
    rxNormCode: "19711",
    rxNormDesc: "amoxicillin / clavulanate oral tablet",
  },
  {
    pattern: /amoxicilina(?!\s+(?:con|clavul))/i,
    en: "amoxicillin",
    es: "Amoxicilina",
    rxNormCode: "723",
    rxNormDesc: "amoxicillin oral",
  },
  {
    pattern: /cetirizina/i,
    en: "cetirizine",
    es: "Cetirizina",
    rxNormCode: "20610",
    rxNormDesc: "cetirizine hydrochloride oral tablet",
  },
  {
    pattern: /esomeprazol/i,
    en: "esomeprazole",
    es: "Esomeprazol",
    rxNormCode: "283742",
    rxNormDesc: "esomeprazole delayed release oral capsule",
  },
  {
    pattern: /omeprazol/i,
    en: "omeprazole",
    es: "Omeprazol",
    rxNormCode: "7646",
    rxNormDesc: "omeprazole delayed release oral capsule",
  },
  {
    pattern: /ciprofloxacino/i,
    en: "ciprofloxacin otic",
    es: "Ciprofloxacino",
    rxNormCode: "2551",
    rxNormDesc: "ciprofloxacin otic solution",
  },
  {
    pattern: /lidoca[ií]na/i,
    en: "lidocaine topical",
    es: "Lidocaína tópica",
    rxNormCode: "6387",
    rxNormDesc: "lidocaine topical spray",
  },
  {
    pattern: /ibuprofeno/i,
    en: "ibuprofen",
    es: "Ibuprofeno",
    rxNormCode: "5640",
    rxNormDesc: "ibuprofen oral",
  },
  {
    pattern: /paracetamol/i,
    en: "acetaminophen",
    es: "Paracetamol",
    rxNormCode: "161",
    rxNormDesc: "acetaminophen oral",
  },
  {
    pattern: /soluci[oó]n\s+(?:salina|fisiol[oó]gica)|lavados?\s+nasales/i,
    en: "saline nasal irrigation",
    es: "Lavados nasales con solución salina",
    rxNormCode: "313002",
    rxNormDesc: "sodium chloride 0.9% nasal irrigation",
  },
];

const PROCEDURE_RULES: ProcedureRule[] = [
  {
    pattern: /otoscop[ií]a/i,
    en: "otoscopy",
    es: "Otoscopía bilateral",
    snomedCode: "18094008",
    snomedDesc: "Otoscopy",
  },
  {
    pattern: /endoscop[ií]a\s+nasal/i,
    en: "nasal endoscopy",
    es: "Endoscopía nasal rígida",
    snomedCode: "274074002",
    snomedDesc: "Endoscopy of nasal cavity",
  },
  {
    pattern: /nasofibrolaringoscop[ií]a|\bnfl\b/i,
    en: "flexible nasopharyngolaryngoscopy",
    es: "Nasofibrolaringoscopía flexible (NFL)",
    snomedCode: "445643003",
    snomedDesc: "Fiberoptic nasopharyngolaryngoscopy",
  },
  {
    pattern: /fibroendoscop[ií]a\s+de\s+la\s+degluci[oó]n|\bfees\b/i,
    en: "fiberoptic endoscopic evaluation of swallowing (FEES)",
    es: "Fibroendoscopía de la deglución (FEES)",
    snomedCode: "439676007",
    snomedDesc: "Fiberoptic endoscopic evaluation of swallowing",
  },
  {
    pattern: /videodegluci[oó]n/i,
    en: "videofluoroscopic swallowing study",
    es: "Videodeglución",
    snomedCode: "241078004",
    snomedDesc: "Videofluoroscopy of swallowing",
  },
  {
    pattern: /audiometr[ií]a/i,
    en: "pure-tone / pediatric audiometry",
    es: "Audiometría",
    snomedCode: "164713001",
    snomedDesc: "Audiometry",
  },
  {
    pattern: /impedanciometr[ií]a|timpanometr[ií]a/i,
    en: "tympanometry / impedancemetry",
    es: "Impedanciometría",
    snomedCode: "252599004",
    snomedDesc: "Tympanometry",
  },
  {
    pattern: /(?:tc|tomograf[ií]a)\s+de\s+senos\s+paranasales/i,
    en: "CT scan of paranasal sinuses",
    es: "TC de senos paranasales",
    snomedCode: "241530005",
    snomedDesc: "CT of paranasal sinuses",
  },
  {
    pattern: /radiograf[ií]a\s+de\s+cavum/i,
    en: "lateral nasopharynx X-ray (cavum)",
    es: "Radiografía de cavum",
    snomedCode: "168597009",
    snomedDesc: "Radiography of nasopharynx",
  },
  {
    pattern: /adenoamigdalectom[ií]a/i,
    en: "adenotonsillectomy",
    es: "Adenoamigdalectomía",
    snomedCode: "28913000",
    snomedDesc: "Tonsillectomy and adenoidectomy",
  },
  {
    pattern: /tubos\s+de\s+ventilaci[oó]n/i,
    en: "bilateral tympanostomy tube insertion",
    es: "Colocación de tubos de ventilación",
    snomedCode: "172676009",
    snomedDesc: "Myringotomy and insertion of tympanic ventilation tube",
  },
  {
    pattern: /septoplastia|cirug[ií]a\s+endosc[oó]pica\s+nasosinusal|\bcens\b/i,
    en: "septoplasty / endoscopic sinus surgery",
    es: "Septoplastia / Cirugía endoscópica nasosinusal",
    snomedCode: "50871005",
    snomedDesc: "Septoplasty / Functional endoscopic sinus surgery",
  },
  {
    pattern: /fonoaudiolog[ií]a|rehabilitaci[oó]n\s+vocal|terapia\s+fonoaudiol[oó]gica/i,
    en: "speech and swallowing therapy",
    es: "Terapia fonoaudiológica",
    snomedCode: "5154007",
    snomedDesc: "Speech / swallowing rehabilitation therapy",
  },
];

const ANATOMY_RULES: AnatomyRule[] = [
  { pattern: /membrana\s+timp[aá]nica|o[ií]do\s+(?:derecho|izquierdo|medio)/i, en: "tympanic membrane / middle ear", es: "Membrana timpánica / oído medio" },
  { pattern: /tabique\s+nasal|fosa\s+nasal|cornete|meato\s+medio/i, en: "nasal septum / turbinates / middle meatus", es: "Fosa nasal / tabique / cornetes" },
  { pattern: /senos?\s+maxilares?|celdas\s+etmoidales|senos\s+paranasales/i, en: "paranasal sinuses", es: "Senos paranasales" },
  { pattern: /am[ií]gdalas|orofaringe|adenoides|cavum/i, en: "tonsils / adenoids / oropharynx", es: "Amígdalas / adenoides / orofaringe" },
  { pattern: /cuerdas?\s+vocales?|gl[oó]tico|aritenoides|epiglotis|lar[ií]ngea/i, en: "vocal folds / larynx", es: "Cuerdas vocales / laringe" },
  { pattern: /senos\s+piriformes|valecular|paladar|frenillo\s+lingual/i, en: "hypopharynx / palate / tongue", es: "Hipofaringe / cavidad oral" },
];

function isNegatedAround(fullText: string, matchIndex: number): boolean {
  const windowStart = Math.max(0, matchIndex - 55);
  const before = fullText.slice(windowStart, matchIndex).toLowerCase();
  const after = fullText.slice(matchIndex, matchIndex + 40).toLowerCase();
  return (
    /(?:no\s+tuve|no\s+tuvo|niega|sin\s+|no\s+tengo|no\s+presenta|sin\s+signos|no\s+hay|ni\s+)\s*[^.\n]{0,25}$/i.test(
      before
    ) || /^[^.\n]{0,20}(?:no\s+tuve|no\s+tuvo|negativ[ao]|ausente)/i.test(after)
  );
}

function extractMedicationDetails(
  fullText: string,
  matchIndex: number
): { dosage?: string; frequency?: string; duration?: string } {
  const snippet = fullText.slice(matchIndex, matchIndex + 120);
  const dosageMatch = snippet.match(/(\d+(?:\/\d+)?(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|puff|disparos?))/i);
  const freqMatch = snippet.match(
    /(cada\s+\d+\s+horas|una\s+vez\s+al\s+d[ií]a|dos\s+veces\s+al\s+d[ií]a|por\s+la\s+noche|en\s+ayunas|1\s+puff\s+por\s+fosa)/i
  );
  const durationMatch = snippet.match(/(?:durante|por)\s+(\d+\s+(?:d[ií]as|semanas|meses))/i);
  return {
    dosage: dosageMatch?.[1],
    frequency: freqMatch?.[1],
    duration: durationMatch ? `por ${durationMatch[1]}` : undefined,
  };
}

function detectPhiEntities(text: string): PHIEntity[] {
  const phi: PHIEntity[] = [];
  let idx = 1;

  const greetingName = text.match(
    /(?:buenos\s+d[ií]as|buenas\s+tardes|hola|pap[aá]s\s+de),?\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/
  );
  if (greetingName?.[1] && !/mam[aá]|doctor/i.test(greetingName[1])) {
    phi.push({
      id: `phi-${idx++}`,
      text: greetingName[1],
      type: "NAME",
      score: 0.96,
    });
  }

  const ageMatch = text.match(/(\d{1,2}\s*(?:a[ñn]os|meses))/i);
  if (ageMatch?.[1]) {
    phi.push({
      id: `phi-${idx++}`,
      text: ageMatch[1],
      type: "AGE",
      score: 0.94,
    });
  }

  return phi;
}

function simulateEnglishTranslation(
  transcript: string,
  contextNotes: string,
  conditions: ConditionRule[],
  meds: MedicationRule[],
  procs: ProcedureRule[]
): string {
  const condList = conditions.map((c) => c.en).join(", ") || "general ENT symptoms";
  const medList = meds.map((m) => m.en).join(", ") || "none specified";
  const procList = procs.map((p) => p.en).join(", ") || "ENT physical examination";

  return `[Simulated Amazon Translate ES -> EN output for Amazon Comprehend Medical]
ENT (Otolaryngology) clinical encounter translated to US English:
- Prior clinical history included: ${contextNotes.trim() ? "Yes (" + contextNotes.trim().length + " chars)" : "No"}
- Conditions & symptoms detected: ${condList}.
- Medications discussed: ${medList}.
- ENT exams & procedures: ${procList}.
- Dialogue length: ${transcript.length} characters.`;
}

function extractSentencesMatching(text: string, regex: RegExp, fallback: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const hits = lines.filter((l) => regex.test(l));
  if (hits.length === 0) return fallback;
  return hits.map((h) => `- ${h.replace(/^(Médico|Paciente|Madre|Padre):\s*/i, "")}`).join("\n");
}

function buildSimulatedOrlNote(params: {
  transcript: string;
  contextNotes: string;
  completedScales?: CompletedScaleRecord[];
  templateId: NoteTemplateId;
  comprehend: ComprehendMedicalResult;
  matchedConditions: Array<{ rule: ConditionRule; negated: boolean }>;
  matchedMeds: Array<{
    rule: MedicationRule;
    dosage?: string;
    frequency?: string;
    duration?: string;
  }>;
  matchedProcs: ProcedureRule[];
}): ClinicalNote {
  const template = getTemplateById(params.templateId);
  const priorHistorySummary = params.contextNotes.trim()
    ? params.contextNotes.trim()
    : "Sin historia previa pegada para esta consulta.";

  const positiveDiagnoses = params.matchedConditions.filter(
    (c) => !c.negated && c.rule.defaultTrait === "DIAGNOSIS"
  );
  const positiveSymptoms = params.matchedConditions.filter(
    (c) => !c.negated && c.rule.defaultTrait !== "DIAGNOSIS"
  );
  const negatedFindings = params.matchedConditions.filter((c) => c.negated);

  const diagBullets =
    positiveDiagnoses.length > 0
      ? positiveDiagnoses
          .map(
            (d) =>
              `- ${d.rule.es} — ICD-10-CM: ${d.rule.icd10Code} (${d.rule.icd10Desc})`
          )
          .join("\n")
      : "- Cuadro ORL en estudio; completar diagnóstico principal.";

  const primaryDiagShort =
    positiveDiagnoses.map((d) => `${d.rule.es} (${d.rule.icd10Code})`).join(", ") ||
    "Evaluación ORL";

  const symptomsBlock =
    positiveSymptoms.length > 0
      ? positiveSymptoms.map((s) => `- ${s.rule.es}`).join("\n")
      : "- Motivo de consulta documentado en la transcripción.";

  const negatedLine =
    negatedFindings.length > 0
      ? `Niega / sin evidencia de: ${negatedFindings
          .map((n) => n.rule.es.toLowerCase())
          .join(", ")}.`
      : "";

  const medsBullets =
    params.matchedMeds.length > 0
      ? params.matchedMeds
          .map((m) => {
            const parts = [m.rule.es, m.dosage, m.frequency, m.duration].filter(
              Boolean
            );
            return `- ${parts.join(" ")} [RxNorm: ${m.rule.rxNormCode}]`;
          })
          .join("\n")
      : "- Sin farmacoterapia específica registrada.";

  const procsBullets =
    params.matchedProcs.length > 0
      ? params.matchedProcs
          .map((p) => `- ${p.es} [SNOMED: ${p.snomedCode}]`)
          .join("\n")
      : "- Examen físico ORL de consultorio.";

  const examFindings = extractSentencesMatching(
    params.transcript,
    /(otoscop|rinoscop|endoscop|nasofibro|fees|orofaringe|am[ií]gdala|cuerda|tabique|cornete|paladar|cuello|membrana\s+timp)/i,
    "- Examen físico ORL documentado en consulta."
  );

  const planSentences = extractSentencesMatching(
    params.transcript,
    /(indicar|solicitar|plan|control|cirug|urgencias|espesante|fonoaudiolog|lavados|continuamos|suspender)/i,
    "- Seguimiento clínico ORL según evolución."
  );

  const scalesList = params.completedScales ?? [];
  const scalesAnamnesisBlock =
    scalesList.length > 0
      ? `\n\nCuestionarios y escalas aplicadas en consulta:\n${scalesList
          .map(
            (s) =>
              `- ${s.acronym} (${s.title}): ${s.scoreDisplay} — ${s.interpretation}`
          )
          .join("\n")}`
      : "";

  const scalesDiagnosisHint =
    scalesList.length > 0
      ? `\n\nCorrelación con cuestionarios y escalas:\n${scalesList
          .map((s) => `- ${s.acronym}: ${s.scoreDisplay} (${s.interpretation})`)
          .join("\n")}`
      : "";

  const sections: ClinicalNoteSection[] = template.sectionTitles.map(
    (title, idx) => {
      if (idx === 0) {
        const formalSymptoms =
          positiveSymptoms.length > 0
            ? positiveSymptoms.map((s) => s.rule.es.toLowerCase()).join(", ")
            : positiveDiagnoses.length > 0
            ? positiveDiagnoses.map((d) => d.rule.es.toLowerCase()).join(", ")
            : "evaluación clínica ORL";
        return {
          id: `sec-${idx + 1}`,
          title,
          content: `Paciente que acude a control de Otorrinolaringología por cuadro clínico caracterizado por ${formalSymptoms}.${
            negatedLine ? ` ${negatedLine}` : ""
          }${scalesAnamnesisBlock}`,
        };
      }
      if (idx === 1) {
        return {
          id: `sec-${idx + 1}`,
          title,
          content:
            params.templateId === "orl_disfagia_infantil"
              ? `Signos clínicos deglutorios referidos:\n${symptomsBlock}${negatedLine ? `\n${negatedLine}` : ""}\n\nAntecedentes de historia previa:\n${priorHistorySummary}`
              : priorHistorySummary,
        };
      }
      if (idx === 2) {
        return {
          id: `sec-${idx + 1}`,
          title,
          content: examFindings,
        };
      }
      if (idx === 3) {
        return {
          id: `sec-${idx + 1}`,
          title,
          content: `${diagBullets}${scalesDiagnosisHint}\n\nEstudios / procedimientos vinculados:\n${procsBullets}`,
        };
      }
      return {
        id: `sec-${idx + 1}`,
        title,
        content: `Medicación:\n${medsBullets}\n\nConducta, estudios y seguimiento:\n${planSentences}`,
      };
    }
  );

  const tasks: ClinicalTask[] = [];
  let taskIdx = 1;
  for (const med of params.matchedMeds.slice(0, 4)) {
    const desc = [med.rule.es, med.dosage, med.frequency, med.duration]
      .filter(Boolean)
      .join(" ");
    tasks.push({
      id: `task-${taskIdx++}`,
      text: `Indicar / confirmar receta: ${desc}`,
      category: "rx",
      completed: false,
    });
  }
  for (const proc of params.matchedProcs.slice(0, 4)) {
    if (/otoscop/i.test(proc.es)) continue;
    tasks.push({
      id: `task-${taskIdx++}`,
      text: `Orden / coordinación: ${proc.es}`,
      category: /fonoaudiolog/i.test(proc.es) ? "referral" : "lab",
      completed: false,
    });
  }
  tasks.push({
    id: `task-${taskIdx++}`,
    text: "Confirmar pautas de alarma y fecha de próximo control ORL",
    category: "followup",
    completed: false,
  });

  return {
    templateId: template.id,
    templateLabel: template.label,
    title: `${template.label} — ${
      positiveDiagnoses[0]?.rule.es || DEFAULT_SPECIALTY
    }`,
    summary: `Otorrinolaringología (${template.shortLabel}): ${primaryDiagShort}.${
      params.contextNotes.trim()
        ? " Integrado con historia previa del paciente."
        : ""
    }`,
    sections,
    tasks,
    generatedAt: new Date().toISOString(),
    modelUsed: "Modo Demo Local ORL (Simulación Comprehend Medical + Bedrock)",
  };
}

export function runDemoAnalysisPipeline(params: {
  transcript: string;
  contextNotes?: string;
  completedScales?: CompletedScaleRecord[];
  specialty?: string;
  language: ConsultationLanguage;
  templateId: NoteTemplateId;
  includeOntologies?: boolean;
  detectPhi?: boolean;
}): AnalysisResponse {
  const scalesText = (params.completedScales ?? [])
    .map((s) => `${s.acronym} ${s.scoreDisplay} ${s.interpretation}`)
    .join("\n");
  const combined = `${params.contextNotes ?? ""}\n${scalesText}\n${params.transcript}`;

  const matchedConditions: Array<{ rule: ConditionRule; negated: boolean }> = [];
  const entities: MedicalEntity[] = [];
  const icd10: ICD10Concept[] = [];
  const rxNorm: RxNormConcept[] = [];
  const snomedCt: SNOMEDConcept[] = [];

  let entityCounter = 1;

  for (const rule of CONDITION_RULES) {
    const match = combined.match(rule.pattern);
    if (!match || match.index === undefined) continue;
    const negated = isNegatedAround(combined, match.index);
    matchedConditions.push({ rule, negated });

    const traits: Array<{ name: string; score: number }> = [
      { name: rule.defaultTrait, score: 0.93 },
    ];
    if (negated) {
      traits.push({ name: "NEGATION", score: 0.96 });
    }

    entities.push({
      id: `ent-${entityCounter++}`,
      text: rule.en,
      category: "MEDICAL_CONDITION",
      type: "DX_NAME",
      score: negated ? 0.94 : 0.97,
      traits,
      attributes: [],
    });

    if (params.includeOntologies !== false) {
      icd10.push({
        entityText: rule.en,
        code: rule.icd10Code,
        description: rule.icd10Desc,
        score: negated ? 0.89 : 0.95,
        traits: traits.map((t) => t.name),
      });
      snomedCt.push({
        entityText: rule.en,
        category: "MEDICAL_CONDITION",
        code: rule.snomedCode,
        description: rule.snomedDesc,
        score: 0.93,
      });
    }
  }

  const matchedMeds: Array<{
    rule: MedicationRule;
    dosage?: string;
    frequency?: string;
    duration?: string;
  }> = [];

  for (const rule of MEDICATION_RULES) {
    const match = combined.match(rule.pattern);
    if (!match || match.index === undefined) continue;
    const details = extractMedicationDetails(combined, match.index);
    matchedMeds.push({ rule, ...details });

    const attributes = [];
    if (details.dosage) {
      attributes.push({
        type: "STRENGTH",
        text: details.dosage,
        score: 0.96,
        relationshipType: "STRENGTH",
      });
    }
    if (details.frequency) {
      attributes.push({
        type: "FREQUENCY",
        text: details.frequency,
        score: 0.92,
        relationshipType: "FREQUENCY",
      });
    }
    if (details.duration) {
      attributes.push({
        type: "DURATION",
        text: details.duration,
        score: 0.91,
        relationshipType: "DURATION",
      });
    }

    entities.push({
      id: `ent-${entityCounter++}`,
      text: rule.en,
      category: "MEDICATION",
      type: "GENERIC_NAME",
      score: 0.98,
      traits: [],
      attributes,
    });

    if (params.includeOntologies !== false) {
      rxNorm.push({
        entityText: rule.en,
        code: rule.rxNormCode,
        description: rule.rxNormDesc,
        score: 0.96,
        dosage: details.dosage,
        frequency: details.frequency,
      });
    }
  }

  const matchedProcs: ProcedureRule[] = [];
  for (const rule of PROCEDURE_RULES) {
    if (!rule.pattern.test(combined)) continue;
    matchedProcs.push(rule);
    entities.push({
      id: `ent-${entityCounter++}`,
      text: rule.en,
      category: "TEST_TREATMENT_PROCEDURE",
      type: "TEST_NAME",
      score: 0.94,
      traits: [],
      attributes: [],
    });
    if (params.includeOntologies !== false) {
      snomedCt.push({
        entityText: rule.en,
        category: "TEST_TREATMENT_PROCEDURE",
        code: rule.snomedCode,
        description: rule.snomedDesc,
        score: 0.91,
      });
    }
  }

  for (const rule of ANATOMY_RULES) {
    if (!rule.pattern.test(combined)) continue;
    entities.push({
      id: `ent-${entityCounter++}`,
      text: rule.en,
      category: "ANATOMY",
      type: "SYSTEM_ORGAN_SITE",
      score: 0.92,
      traits: [],
      attributes: [],
    });
  }

  const phi = params.detectPhi !== false ? detectPhiEntities(combined) : [];
  const translatedTextEn = simulateEnglishTranslation(
    params.transcript,
    params.contextNotes ?? "",
    matchedConditions.map((m) => m.rule),
    matchedMeds.map((m) => m.rule),
    matchedProcs
  );

  const comprehend: ComprehendMedicalResult = {
    sourceLanguage: "es",
    translatedTextEn,
    entities,
    icd10,
    rxNorm,
    snomedCt,
    phi,
  };

  const note = buildSimulatedOrlNote({
    transcript: params.transcript,
    contextNotes: params.contextNotes ?? "",
    completedScales: params.completedScales ?? [],
    templateId: params.templateId,
    comprehend,
    matchedConditions,
    matchedMeds,
    matchedProcs,
  });

  return {
    modeUsed: "demo",
    comprehend,
    note,
    telemetry: [
      {
        step: "translate",
        service: "Amazon Translate (ES → EN)",
        status: "simulated",
        durationMs: 130,
        detail: "Traducción simulada (Transcripción + Historia Previa) hacia en-US",
      },
      {
        step: "comprehend_medical",
        service: "Amazon Comprehend Medical",
        status: "simulated",
        durationMs: 240,
        detail: `${entities.length} entidades ORL, ${icd10.length} ICD-10-CM, ${rxNorm.length} RxNorm, ${snomedCt.length} SNOMED CT`,
      },
      {
        step: "bedrock",
        service: "Amazon Bedrock (Nota ORL)",
        status: "simulated",
        durationMs: 290,
        detail: `Plantilla: ${note.templateLabel}`,
      },
    ],
    warnings: [
      "Modo Demo ORL activo. Agrega tus credenciales de AWS en .env.local para ejecutar Amazon Translate, Comprehend Medical y Bedrock en vivo.",
    ],
  };
}

export function runDemoAskAssistant(params: {
  question: string;
  transcript: string;
  note?: ClinicalNote | null;
  comprehend?: ComprehendMedicalResult | null;
}): string {
  const q = params.question.toLowerCase();
  const meds = params.comprehend?.rxNorm ?? [];
  const icd10 = params.comprehend?.icd10 ?? [];

  if (q.includes("receta") || q.includes("medic")) {
    if (meds.length === 0) {
      return "BORRADOR DE RECETA ORL\nNo se detectaron medicamentos aún. Ejecuta primero Generar Nota Clínica.";
    }
    return `BORRADOR DE RECETA ORL\n\n${meds
      .map(
        (m, i) =>
          `${i + 1}. ${m.entityText} ${m.dosage ?? ""} - ${
            m.frequency ?? "según indicación médica"
          } (RxNorm: ${m.code})`
      )
      .join("\n")}\n\nVerificar peso pediátrico, alergias y firma antes de emitir.`;
  }

  if (q.includes("fono") || q.includes("deriv") || q.includes("interconsulta")) {
    return `DERIVACIÓN / INTERCONSULTA ORL\n\nEstimado/a colega:\n\nDerivo paciente para valoración y seguimiento conjunto.\n- Resumen: ${
      params.note?.summary || "Ver nota ORL adjunta."
    }\n- Códigos ICD-10-CM: ${
      icd10.map((c) => `${c.code} (${c.description})`).join(" | ") || "Pendiente"
    }\n\nAgradezco devolución con evolución y recomendaciones.`;
  }

  if (q.includes("paciente") || q.includes("padres") || q.includes("indicacion")) {
    return `INDICACIONES PARA PACIENTE / PADRES\n\n- Resumen de hoy: ${
      params.note?.summary || "Evaluación de Otorrinolaringología."
    }\n- Medicación:\n${
      meds.length > 0
        ? meds
            .map(
              (m) =>
                `  - ${m.entityText} ${m.dosage ?? ""} (${m.frequency ?? "según receta"})`
            )
            .join("\n")
        : "  - Seguir indicaciones conversadas en consulta."
    }\n- Cuándo consultar de urgencia: fiebre alta persistente, sangrado activo, dificultad para respirar o episodios de ahogo.`;
  }

  return `ASISTENTE ORL\n\n- Nota actual: ${
    params.note?.summary || "Aún no generada."
  }\n- Comprehend Medical: ${
    params.comprehend?.entities.length ?? 0
  } entidades (${icd10.length} ICD-10-CM, ${meds.length} RxNorm).`;
}
