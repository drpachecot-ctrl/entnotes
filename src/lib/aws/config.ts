import type { AwsStatusResponse } from "@/types/clinical";

export interface AwsRuntimeConfig {
  region: string;
  hasCredentials: boolean;
  hasS3Bucket: boolean;
  s3Bucket: string;
  hasDynamoDb: boolean;
  dynamoDbTable: string;
  bedrockModelId: string;
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
  };
}

/**
 * Soporta variables con prefijo ENTNOTES_AWS_* (necesario en AWS Amplify,
 * donde el prefijo AWS_* está reservado) y también AWS_* (en .env.local).
 */
export function getAwsRuntimeConfig(): AwsRuntimeConfig {
  const region =
    process.env.ENTNOTES_AWS_REGION?.trim() ||
    process.env.AWS_REGION?.trim() ||
    "us-east-2";

  const accessKeyId =
    process.env.ENTNOTES_AWS_ACCESS_KEY_ID?.trim() ||
    process.env.AWS_ACCESS_KEY_ID?.trim() ||
    "";

  const secretAccessKey =
    process.env.ENTNOTES_AWS_SECRET_ACCESS_KEY?.trim() ||
    process.env.AWS_SECRET_ACCESS_KEY?.trim() ||
    "";

  const sessionToken =
    process.env.ENTNOTES_AWS_SESSION_TOKEN?.trim() ||
    process.env.AWS_SESSION_TOKEN?.trim() ||
    undefined;

  const s3Bucket =
    process.env.ENTNOTES_TRANSCRIBE_S3_BUCKET?.trim() ||
    process.env.AWS_TRANSCRIBE_S3_BUCKET?.trim() ||
    "";

  const dynamoDbTable =
    process.env.ENTNOTES_DYNAMODB_TABLE?.trim() ||
    process.env.AWS_DYNAMODB_TABLE?.trim() ||
    "";

  const bedrockModelId =
    process.env.ENTNOTES_BEDROCK_MODEL_ID?.trim() ||
    process.env.AWS_BEDROCK_MODEL_ID?.trim() ||
    "us.anthropic.claude-sonnet-4-6";

  const hasCredentials = Boolean(accessKeyId && secretAccessKey);

  return {
    region,
    hasCredentials,
    hasS3Bucket: Boolean(s3Bucket),
    s3Bucket,
    hasDynamoDb: Boolean(dynamoDbTable),
    dynamoDbTable,
    bedrockModelId,
    credentials: hasCredentials
      ? {
          accessKeyId,
          secretAccessKey,
          ...(sessionToken ? { sessionToken } : {}),
        }
      : undefined,
  };
}

export function getAwsStatus(): AwsStatusResponse {
  const cfg = getAwsRuntimeConfig();
  const hasDeepgram = Boolean(
    process.env.ENTNOTES_DEEPGRAM_API_KEY?.trim() ||
      process.env.DEEPGRAM_API_KEY?.trim()
  );

  return {
    configured: cfg.hasCredentials,
    region: cfg.region,
    hasCredentials: cfg.hasCredentials,
    hasS3Bucket: cfg.hasS3Bucket,
    hasDynamoDb: cfg.hasDynamoDb,
    dynamoDbTable: cfg.dynamoDbTable,
    bedrockModelId: cfg.bedrockModelId,
    services: {
      comprehendMedical: cfg.hasCredentials,
      translate: cfg.hasCredentials,
      transcribe: cfg.hasCredentials && cfg.hasS3Bucket,
      deepgram: hasDeepgram,
      bedrock: cfg.hasCredentials,
      dynamodb: cfg.hasCredentials && cfg.hasDynamoDb,
    },
  };
}

export function getAwsClientOptions() {
  const cfg = getAwsRuntimeConfig();
  return {
    region: cfg.region,
    ...(cfg.credentials ? { credentials: cfg.credentials } : {}),
  };
}
