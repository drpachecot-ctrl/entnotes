# ClínicaScribe AI — Notas Clínicas con Amazon Comprehend Medical

Aplicación web estilo **Heidi Health** para la toma de notas médicas durante la consulta, construida en **Next.js (TypeScript + App Router)** con integración completa al ecosistema clínico de **AWS** y un **Modo Demo local** listo para probar al instante sin credenciales.

## Arquitectura del Pipeline AWS (Español → Comprehend Medical → Nota SOAP)

Dado que **Amazon Comprehend Medical** trabaja de forma nativa en inglés (`en-US`), esta aplicación implementa el patrón oficial recomendado por AWS para consultas en español:

```text
Audio / Micrófono en consulta (ES)
        │
        ▼
[1] Amazon Transcribe + S3 (diarización Médico/Paciente + borrado zero-retention)
    (o dictado en vivo en navegador con Web Speech API)
        │
        ▼
[2] Amazon Translate (ES → EN)
        │
        ▼
[3] Amazon Comprehend Medical (en paralelo):
    • DetectEntitiesV2  → Condiciones, Medicamentos, Dosis, Frecuencia, Anatomía, Procedimientos, Negaciones
    • InferICD10CM      → Códigos diagnósticos ICD-10-CM
    • InferRxNorm       → Códigos farmacológicos RxNorm
    • InferSNOMEDCT     → Conceptos clínicos SNOMED CT
    • DetectPHI         → Detección de datos sensibles (HIPAA) para anonimización opcional
        │
        ▼
[4] Amazon Bedrock (Converse API — Claude / Amazon Nova)
    • Redacción de Nota SOAP, Historia Inicial, Evolución, Derivación o Resumen para Paciente en español
    • Extracción de tareas/órdenes clínicas y Asistente interactivo ("Preguntar a ClínicaScribe")
```

## Inicio rápido

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Sin variables de entorno, la aplicación arranca en **Modo Demo** con 3 casos clínicos realistas en español (Cardiología, Medicina Interna y Traumatología) y soporte para dictado por micrófono en vivo.

## Activar AWS Live

1. Copia `.env.example` a `.env.local`:
   ```bash
   copy .env.example .env.local
   ```
2. Completa tus credenciales IAM (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`), un bucket S3 privado (`AWS_TRANSCRIBE_S3_BUCKET`) para Amazon Transcribe y el modelo habilitado en Amazon Bedrock (`AWS_BEDROCK_MODEL_ID`).
3. Asegúrate de habilitar el acceso al modelo en la consola de **Amazon Bedrock** en la misma región.
4. Reinicia `npm run dev` y selecciona **AWS Live** en el encabezado.

## Consideraciones de privacidad y cumplimiento

- Los archivos de audio enviados a **Amazon Transcribe** se eliminan automáticamente del bucket S3 y del historial de trabajos en un bloque `finally` inmediatamente después de obtener la transcripción (política *zero-retention*).
- La detección `DetectPHI` permite ocultar identificadores personales con un clic al copiar o exportar la nota.
- Para uso productivo con pacientes reales, firma un **BAA (Business Associate Agreement)** con AWS, habilita cifrado KMS en S3, autenticación médica y almacenamiento cifrado en base de datos en lugar de `localStorage`.
