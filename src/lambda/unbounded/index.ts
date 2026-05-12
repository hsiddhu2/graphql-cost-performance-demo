import { ApolloServer } from "@apollo/server";
import { startServerAndCreateLambdaHandler } from "@as-integrations/aws-lambda";
import { readFileSync } from "fs";
import { join } from "path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { buildNaiveResolvers } from "./resolvers";

const client = new DynamoDBClient({ region: process.env.AWS_REGION });
const ddb = DynamoDBDocumentClient.from(client);

const typeDefs = readFileSync(join(__dirname, "schema.graphql"), "utf-8");

// ANTI-PATTERN: No depth limit, no complexity limit, no query cost analysis.
// Any query is accepted and executed regardless of potential cost.
const server = new ApolloServer({
  typeDefs,
  resolvers: buildNaiveResolvers(ddb),
});

export const handler = startServerAndCreateLambdaHandler(server);
