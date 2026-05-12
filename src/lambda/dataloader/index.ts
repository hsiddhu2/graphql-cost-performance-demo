import { ApolloServer } from "@apollo/server";
import { startServerAndCreateLambdaHandler } from "@as-integrations/aws-lambda";
import { readFileSync } from "fs";
import { join } from "path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import depthLimit from "graphql-depth-limit";
import { createLoaders } from "./loaders";
import { buildResolvers } from "./resolvers";

const client = new DynamoDBClient({ region: process.env.AWS_REGION });
const ddb = DynamoDBDocumentClient.from(client);

const typeDefs = readFileSync(join(__dirname, "schema.graphql"), "utf-8");
const resolvers = buildResolvers(ddb);

const server = new ApolloServer({
  typeDefs,
  resolvers,
  validationRules: [depthLimit(7)],
});

export const handler = startServerAndCreateLambdaHandler(server, {
  context: async () => ({
    // Fresh DataLoader instance per request = correct batching scope
    loaders: createLoaders(ddb),
  }),
});
