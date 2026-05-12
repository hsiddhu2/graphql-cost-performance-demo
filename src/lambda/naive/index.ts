import { ApolloServer } from "@apollo/server";
import { startServerAndCreateLambdaHandler } from "@as-integrations/aws-lambda";
import { readFileSync } from "fs";
import { join } from "path";
import { resolvers } from "./resolvers";

const typeDefs = readFileSync(join(__dirname, "schema.graphql"), "utf-8");

// ANTI-PATTERN: No depth limit, no complexity limit, no caching, no batching.
// The inefficient librarian - walks to shelf once per book requested.
const server = new ApolloServer({ typeDefs, resolvers });

export const handler = startServerAndCreateLambdaHandler(server);
