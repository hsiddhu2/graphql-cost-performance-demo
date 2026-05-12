import DataLoader from "dataloader";
import {
  DynamoDBDocumentClient,
  BatchGetCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

const Tables = {
  books: process.env.TABLE_BOOKS!,
  authors: process.env.TABLE_AUTHORS!,
  patrons: process.env.TABLE_PATRONS!,
  loans: process.env.TABLE_LOANS!,
  reviews: process.env.TABLE_REVIEWS!,
  sections: process.env.TABLE_SECTIONS!,
};

// SOLUTION: DataLoader collects all IDs requested during a single tick,
// then fires ONE BatchGetItem instead of N individual GetItem calls.
// The efficient librarian writes down all titles, walks to shelf ONCE.

function createBatchLoader(ddb: DynamoDBDocumentClient, tableName: string) {
  return new DataLoader<string, Record<string, unknown> | null>(
    async (ids: readonly string[]) => {
      const uniqueIds = [...new Set(ids)];

      // DynamoDB BatchGetItem limit = 100 items per call
      const chunks: string[][] = [];
      for (let i = 0; i < uniqueIds.length; i += 100) {
        chunks.push(uniqueIds.slice(i, i + 100));
      }

      const results = new Map<string, Record<string, unknown>>();

      await Promise.all(
        chunks.map(async (chunk) => {
          const response = await ddb.send(
            new BatchGetCommand({
              RequestItems: {
                [tableName]: {
                  Keys: chunk.map((id) => ({ id })),
                },
              },
            })
          );
          const items = response.Responses?.[tableName] ?? [];
          items.forEach((item) => results.set(item.id as string, item));
        })
      );

      // DataLoader requires returning results in same order as input keys
      return ids.map((id) => results.get(id) ?? null);
    },
    { cache: true } // cache within single request - free deduplication
  );
}

function createQueryLoader(
  ddb: DynamoDBDocumentClient,
  tableName: string,
  indexName: string,
  keyAttribute: string
) {
  return new DataLoader<string, Record<string, unknown>[]>(
    async (parentIds: readonly string[]) => {
      // Query each parent ID - could be further optimized with batch writes
      // but DynamoDB doesn't support batch queries across partition keys
      const results = await Promise.all(
        parentIds.map(async (parentId) => {
          const result = await ddb.send(
            new QueryCommand({
              TableName: tableName,
              IndexName: indexName,
              KeyConditionExpression: `${keyAttribute} = :val`,
              ExpressionAttributeValues: { ":val": parentId },
            })
          );
          return result.Items ?? [];
        })
      );
      return results;
    },
    { cache: true }
  );
}

export function createLoaders(ddb: DynamoDBDocumentClient) {
  return {
    bookLoader: createBatchLoader(ddb, Tables.books),
    authorLoader: createBatchLoader(ddb, Tables.authors),
    patronLoader: createBatchLoader(ddb, Tables.patrons),
    sectionLoader: createBatchLoader(ddb, Tables.sections),
    loansByBookLoader: createQueryLoader(ddb, Tables.loans, "bookId-index", "bookId"),
    loansByPatronLoader: createQueryLoader(ddb, Tables.loans, "patronId-index", "patronId"),
    reviewsByBookLoader: createQueryLoader(ddb, Tables.reviews, "bookId-index", "bookId"),
    reviewsByPatronLoader: createQueryLoader(ddb, Tables.reviews, "patronId-index", "patronId"),
    booksByAuthorLoader: createQueryLoader(ddb, Tables.books, "authorId-index", "authorId"),
    booksBySectionLoader: createQueryLoader(ddb, Tables.books, "sectionId-index", "sectionId"),
  };
}

export type Loaders = ReturnType<typeof createLoaders>;
