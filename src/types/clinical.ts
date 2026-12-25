export type ConsultationLanguage = "es" | "en";

export type ExecutionMode = "auto" | "aws" | "demo";

export type NoteTemplateId =
  | "orl_general"
  | "orl_rinologia"
  | "orl_laringologia"
  | "orl_pediatrica"
  | "orl_postop"
  | "orl_disfagia_infantil";

export interface MedicalEntityTrait {
  name: string;
  score: number;
}

export interface MedicalEntityAttribute {
  type: string;
  text: string;
  score: number;
  relationshipType?: string;
}

export interface MedicalEntity {
  id: string;
  text: string;
  category:
    | "MEDICAL_CONDITION"
    | "MEDICATION"
    | "ANATOMY"
    | "TEST_TREATMENT_PROCEDURE"
    | "TIME_EXPRESSION"
    | "PROTECTED_HEALTH_INFORMATION"
    | "BEHAVIORAL_ENVIRONMENTAL_SOCIAL"
    | string;
  type: string;
  score: number;
  beginOffset?: number;
  endOffset?: number;
  traits: MedicalEntityTrait[];
  attributes: MedicalEntityAttribute[];
}

export interface ICD10Concept {
  entityText: string;
  code: string;
  description: string;
  score: number;
  traits: string[];
}

export interface RxNormConcept {
  entityText: string;
  code: string;
  description: string;
  score: number;
  dosage?: string;
  frequency?: string;
}

export interface SNOMEDConcept {
  entityText: string;
  category: string;
  code: string;
  description: string;
  score: number;
}

export interface PHIEntity {
  id: string;
  text: string;
  type: string;
  score: number;
  beginOffset?: number;
  endOffset?: number;
}

export interface ComprehendMedicalResult {
  sourceLanguage: ConsultationLanguage;
  translatedTextEn: string;
  entities: MedicalEntity[];
  icd10: ICD10Concept[];
  rxNorm: RxNormConcept[];
  snomedCt: SNOMEDConcept[];
  phi: PHIEntity[];
}

export interface ClinicalNoteSection {
  id: string;
  title: string;
  content: string;
}

export type ClinicalTaskCategory =
  | "rx"
  | "lab"
  | "followup"
  | "referral"
  | "education";

export interface ClinicalTask {
  id: string;
  text: string;
  category: ClinicalTaskCategory;
  completed: boolean;
}

export interface ClinicalNote {
  templateId: NoteTemplateId;
  templateLabel: string;
  title: string;
  summary: string;
  sections: ClinicalNoteSection[];
  tasks: ClinicalTask[];
  generatedAt: string;
  modelUsed: string;
}

export interface PipelineStepTelemetry {
  step: "transcribe" | "translate" | "comprehend_medical" | "bedrock";
  service: string;
  status: "completed" | "skipped" | "simulated" | "error";
  durationMs: number;
  detail: string;
}

export interface AnalysisResponse {
  modeUsed: "aws" | "demo";
  comprehend: ComprehendMedicalResult;
  note: ClinicalNote;
  telemetry: PipelineStepTelemetry[];
  warnings: string[];
}

export interface TranscribeResponse {
  modeUsed: "aws" | "demo";
  transcript: string;
  durationMs: number;
  speakerCount: number;
  warning?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface CompletedScaleRecord {
  id: string;
  scaleId: string;
  acronym: string;
  title: string;
  scoreDisplay: string;
  severity: "normal" | "mild" | "moderate" | "severe";
  interpretation: string;
  summaryText: string;
  completedAt: string;
}

export interface ConsultationRecord {
  id: string;
  patientLabel: string;
  specialty: string;
  language: ConsultationLanguage;
  templateId: NoteTemplateId;
  createdAt: string;
  updatedAt: string;
  durationSeconds: number;
  transcript: string;
  /** Historia clínica previa pegada para dar contexto a la IA sobre antecedentes, cirugías y estudios */
  contextNotes: string;
  analysis: AnalysisResponse | null;
  chatHistory: ChatMessage[];
  completedScales?: CompletedScaleRecord[];
}

export interface AwsStatusResponse {
  configured: boolean;
  region: string;
  hasCredentials: boolean;
  hasS3Bucket: boolean;
  hasDynamoDb: boolean;
  dynamoDbTable: string;
  bedrockModelId: string;
  services: {
    comprehendMedical: boolean;
    translate: boolean;
    transcribe: boolean;
    deepgram?: boolean;
    bedrock: boolean;
    dynamodb: boolean;
  };
}
