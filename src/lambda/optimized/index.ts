import { ApolloServer } from "@apollo/server";
import { startServerAndCreateLambdaHandler } from "@as-integrations/aws-lambda";
import ApolloServerPluginResponseCache from "@apollo/server-plugin-response-cache";
import { readFileSync } from "fs";
import { join } from "path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import depthLimit from "graphql-depth-limit";
import {
  fieldExtensionsEstimator,
  simpleEstimator,
  getComplexity,
} from "graphql-query-complexity";
import { GraphQLError } from "graphql";
import { createLoaders } from "../dataloader/loaders";
import { buildResolvers } from "../dataloader/resolvers";

const client = new DynamoDBClient({ region: process.env.AWS_REGION });
const ddb = DynamoDBDocumentClient.from(client);

const typeDefs = readFileSync(join(__dirname, "schema.graphql"), "utf-8");
const resolvers = buildResolvers(ddb);

const MAX_DEPTH = parseInt(process.env.MAX_QUERY_DEPTH ?? "7");
const MAX_COMPLEXITY = parseInt(process.env.MAX_QUERY_COMPLEXITY ?? "200");

// SOLUTION: All four guardrails active
const server = new ApolloServer({
  typeDefs,
  resolvers,
  validationRules: [depthLimit(MAX_DEPTH)],
  plugins: [
    {
      async requestDidStart() {
        return {
          async didResolveOperation({ request, document, schema }) {
            const complexity = getComplexity({
              schema,
              operationName: request.operationName,
              query: document,
              variables: request.variables,
              estimators: [
                fieldExtensionsEstimator(),
                simpleEstimator({ defaultComplexity: 1 }),
              ],
            });
            if (complexity > MAX_COMPLEXITY) {
              throw new GraphQLError(
                `Query complexity ${complexity} exceeds limit ${MAX_COMPLEXITY}`,
                { extensions: { code: "QUERY_TOO_COMPLEX", complexity, limit: MAX_COMPLEXITY } }
              );
            }
          },
        };
      },
    },
    ApolloServerPluginResponseCache({
      ttl: parseInt(process.env.CACHE_TTL_SECONDS ?? "60"),
    }),
  ],
});

export const handler = startServerAndCreateLambdaHandler(server, {
  context: async () => ({
    loaders: createLoaders(ddb),
  }),
});
