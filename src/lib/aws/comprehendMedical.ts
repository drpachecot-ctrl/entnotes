import {
  ComprehendMedicalClient,
  DetectEntitiesV2Command,
  DetectPHICommand,
  InferICD10CMCommand,
  InferRxNormCommand,
  InferSNOMEDCTCommand,
} from "@aws-sdk/client-comprehendmedical";
import type {
  ComprehendMedicalResult,
  ConsultationLanguage,
  ICD10Concept,
  MedicalEntity,
  PHIEntity,
  RxNormConcept,
  SNOMEDConcept,
} from "@/types/clinical";
import { getAwsClientOptions } from "./config";

const MAX_ENTITIES_BYTES = 18500;
const MAX_ONTOLOGY_BYTES = 9500;

function truncateToBytes(text: string, maxBytes: number): {
  text: string;
  truncated: boolean;
} {
  const encoder = new TextEncoder();
  if (encoder.encode(text).length <= maxBytes) {
    return { text, truncated: false };
  }
  let end = text.length;
  while (end > 0 && encoder.encode(text.slice(0, end)).length > maxBytes) {
    end -= 200;
  }
  return {
    text: text.slice(0, Math.max(0, end)),
    truncated: true,
  };
}

export interface ComprehendRunOptions {
  sourceLanguage: ConsultationLanguage;
  includeOntologies?: boolean;
  detectPhi?: boolean;
}

export async function analyzeWithComprehendMedical(
  englishText: string,
  options: ComprehendRunOptions
): Promise<{ result: ComprehendMedicalResult; warnings: string[] }> {
  const warnings: string[] = [];
  const client = new ComprehendMedicalClient(getAwsClientOptions());

  const { text: entityInput, truncated: entityTruncated } = truncateToBytes(
    englishText,
    MAX_ENTITIES_BYTES
  );
  const { text: ontologyInput, truncated: ontologyTruncated } = truncateToBytes(
    englishText,
    MAX_ONTOLOGY_BYTES
  );

  if (entityTruncated) {
    warnings.push(
      "El texto superó el límite de 20 KB de Comprehend Medical DetectEntitiesV2 y fue truncado para el análisis."
    );
  }
  if (ontologyTruncated && options.includeOntologies !== false) {
    warnings.push(
      "Las llamadas de ontologías (ICD-10-CM, RxNorm, SNOMED CT) procesaron los primeros 10 KB del texto traducido."
    );
  }

  const runOntologies = options.includeOntologies !== false;
  const runPhi = options.detectPhi !== false;

  const [entitiesRes, icd10Res, rxNormRes, snomedRes, phiRes] =
    await Promise.allSettled([
      client.send(new DetectEntitiesV2Command({ Text: entityInput })),
      runOntologies
        ? client.send(new InferICD10CMCommand({ Text: ontologyInput }))
        : Promise.resolve(null),
      runOntologies
        ? client.send(new InferRxNormCommand({ Text: ontologyInput }))
        : Promise.resolve(null),
      runOntologies
        ? client.send(new InferSNOMEDCTCommand({ Text: ontologyInput }))
        : Promise.resolve(null),
      runPhi
        ? client.send(new DetectPHICommand({ Text: entityInput }))
        : Promise.resolve(null),
    ]);

  if (entitiesRes.status === "rejected") {
    throw new Error(
      `Error en Amazon Comprehend Medical (DetectEntitiesV2): ${
        entitiesRes.reason instanceof Error
          ? entitiesRes.reason.message
          : String(entitiesRes.reason)
      }`
    );
  }

  const entities: MedicalEntity[] = (entitiesRes.value.Entities ?? []).map(
    (ent, idx) => ({
      id: `ent-${ent.Id ?? idx}`,
      text: ent.Text ?? "",
      category: ent.Category ?? "MEDICAL_CONDITION",
      type: ent.Type ?? "UNKNOWN",
      score: ent.Score ?? 0,
      beginOffset: ent.BeginOffset,
      endOffset: ent.EndOffset,
      traits: (ent.Traits ?? []).map((tr) => ({
        name: tr.Name ?? "",
        score: tr.Score ?? 0,
      })),
      attributes: (ent.Attributes ?? []).map((attr) => ({
        type: attr.Type ?? "",
        text: attr.Text ?? "",
        score: attr.Score ?? 0,
        relationshipType: attr.RelationshipType,
      })),
    })
  );

  const icd10: ICD10Concept[] = [];
  if (icd10Res.status === "fulfilled" && icd10Res.value) {
    const seen = new Set<string>();
    for (const ent of icd10Res.value.Entities ?? []) {
      const top = ent.ICD10CMConcepts?.[0];
      if (!top?.Code) continue;
      const key = `${top.Code}-${ent.Text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      icd10.push({
        entityText: ent.Text ?? "",
        code: top.Code,
        description: top.Description ?? "",
        score: top.Score ?? 0,
        traits: (ent.Traits ?? [])
          .map((t) => t.Name ?? "")
          .filter(Boolean),
      });
    }
  } else if (icd10Res.status === "rejected") {
    warnings.push(
      `No se pudo ejecutar InferICD10CM: ${
        icd10Res.reason instanceof Error
          ? icd10Res.reason.message
          : String(icd10Res.reason)
      }`
    );
  }

  const rxNorm: RxNormConcept[] = [];
  if (rxNormRes.status === "fulfilled" && rxNormRes.value) {
    const seen = new Set<string>();
    for (const ent of rxNormRes.value.Entities ?? []) {
      const top = ent.RxNormConcepts?.[0];
      if (!top?.Code) continue;
      const key = `${top.Code}-${ent.Text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const dosageAttr = ent.Attributes?.find(
        (a) => a.Type === "DOSAGE" || a.Type === "STRENGTH"
      );
      const freqAttr = ent.Attributes?.find((a) => a.Type === "FREQUENCY");
      rxNorm.push({
        entityText: ent.Text ?? "",
        code: top.Code,
        description: top.Description ?? "",
        score: top.Score ?? 0,
        dosage: dosageAttr?.Text,
        frequency: freqAttr?.Text,
      });
    }
  } else if (rxNormRes.status === "rejected") {
    warnings.push(
      `No se pudo ejecutar InferRxNorm: ${
        rxNormRes.reason instanceof Error
          ? rxNormRes.reason.message
          : String(rxNormRes.reason)
      }`
    );
  }

  const snomedCt: SNOMEDConcept[] = [];
  if (snomedRes.status === "fulfilled" && snomedRes.value) {
    const seen = new Set<string>();
    for (const ent of snomedRes.value.Entities ?? []) {
      const top = ent.SNOMEDCTConcepts?.[0];
      if (!top?.Code) continue;
      const key = `${top.Code}-${ent.Text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      snomedCt.push({
        entityText: ent.Text ?? "",
        category: ent.Category ?? "MEDICAL_CONDITION",
        code: top.Code,
        description: top.Description ?? "",
        score: top.Score ?? 0,
      });
    }
  } else if (snomedRes.status === "rejected") {
    warnings.push(
      `No se pudo ejecutar InferSNOMEDCT: ${
        snomedRes.reason instanceof Error
          ? snomedRes.reason.message
          : String(snomedRes.reason)
      }`
    );
  }

  const phi: PHIEntity[] = [];
  if (phiRes.status === "fulfilled" && phiRes.value) {
    for (const [idx, ent] of (phiRes.value.Entities ?? []).entries()) {
      phi.push({
        id: `phi-${ent.Id ?? idx}`,
        text: ent.Text ?? "",
        type: ent.Type ?? "PHI",
        score: ent.Score ?? 0,
        beginOffset: ent.BeginOffset,
        endOffset: ent.EndOffset,
      });
    }
  } else if (phiRes.status === "rejected") {
    warnings.push(
      `No se pudo ejecutar DetectPHI: ${
        phiRes.reason instanceof Error
          ? phiRes.reason.message
          : String(phiRes.reason)
      }`
    );
  }

  return {
    result: {
      sourceLanguage: options.sourceLanguage,
      translatedTextEn: englishText,
      entities,
      icd10,
      rxNorm,
      snomedCt,
      phi,
    },
    warnings,
  };
}
