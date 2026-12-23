import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import type { ConsultationRecord } from "@/types/clinical";
import { getAwsClientOptions, getAwsRuntimeConfig } from "./config";

function getDocClient() {
  const raw = new DynamoDBClient(getAwsClientOptions());
  return DynamoDBDocumentClient.from(raw, {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  });
}

export function isDynamoDbConfigured(): boolean {
  const cfg = getAwsRuntimeConfig();
  return cfg.hasCredentials && cfg.hasDynamoDb;
}

export async function listConsultationsFromDynamo(
  username: string
): Promise<ConsultationRecord[]> {
  const cfg = getAwsRuntimeConfig();
  if (!cfg.dynamoDbTable) return [];

  const doc = getDocClient();
  const res = await doc.send(
    new QueryCommand({
      TableName: cfg.dynamoDbTable,
      KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
      ExpressionAttributeValues: {
        ":pk": `USER#${username}`,
        ":prefix": "CONSULT#",
      },
    })
  );

  const records = (res.Items ?? [])
    .map((item) => item.consultation as ConsultationRecord | undefined)
    .filter((c): c is ConsultationRecord => Boolean(c && c.id));

  records.sort(
    (a, b) =>
      new Date(b.updatedAt || 0).getTime() -
      new Date(a.updatedAt || 0).getTime()
  );

  return records;
}

export async function saveConsultationToDynamo(
  username: string,
  record: ConsultationRecord
): Promise<void> {
  const cfg = getAwsRuntimeConfig();
  if (!cfg.dynamoDbTable) return;

  const doc = getDocClient();
  await doc.send(
    new PutCommand({
      TableName: cfg.dynamoDbTable,
      Item: {
        pk: `USER#${username}`,
        sk: `CONSULT#${record.id}`,
        updatedAt: record.updatedAt || new Date().toISOString(),
        consultation: record,
      },
    })
  );
}

export async function deleteConsultationFromDynamo(
  username: string,
  consultationId: string
): Promise<void> {
  const cfg = getAwsRuntimeConfig();
  if (!cfg.dynamoDbTable) return;

  const doc = getDocClient();
  await doc.send(
    new DeleteCommand({
      TableName: cfg.dynamoDbTable,
      Key: {
        pk: `USER#${username}`,
        sk: `CONSULT#${consultationId}`,
      },
    })
  );
}
