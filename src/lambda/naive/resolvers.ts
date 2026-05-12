import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({ region: process.env.AWS_REGION });
const ddb = DynamoDBDocumentClient.from(client);

const Tables = {
  books: process.env.TABLE_BOOKS!,
  authors: process.env.TABLE_AUTHORS!,
  patrons: process.env.TABLE_PATRONS!,
  loans: process.env.TABLE_LOANS!,
  reviews: process.env.TABLE_REVIEWS!,
  sections: process.env.TABLE_SECTIONS!,
};

// ANTI-PATTERN: Every resolver makes individual DynamoDB call.
// 100 patrons = 100 loan queries = 300 book gets = 300 author gets = 701 DDB calls.
// This is the librarian walking to the shelf one book at a time.

export const resolvers = {
  Query: {
    patrons: async () => {
      const result = await ddb.send(new ScanCommand({ TableName: Tables.patrons }));
      return result.Items ?? [];
    },
    patron: async (_: unknown, { id }: { id: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.patrons, Key: { id } })
      );
      return result.Item;
    },
    books: async () => {
      const result = await ddb.send(new ScanCommand({ TableName: Tables.books }));
      return result.Items ?? [];
    },
    book: async (_: unknown, { id }: { id: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.books, Key: { id } })
      );
      return result.Item;
    },
    authors: async () => {
      const result = await ddb.send(new ScanCommand({ TableName: Tables.authors }));
      return result.Items ?? [];
    },
    author: async (_: unknown, { id }: { id: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.authors, Key: { id } })
      );
      return result.Item;
    },
    sections: async () => {
      const result = await ddb.send(new ScanCommand({ TableName: Tables.sections }));
      return result.Items ?? [];
    },
    loans: async () => {
      const result = await ddb.send(new ScanCommand({ TableName: Tables.loans }));
      return result.Items ?? [];
    },
    libraryStats: async () => {
      // ANTI-PATTERN: 4 separate scans to build stats - expensive!
      const [books, patrons, loans] = await Promise.all([
        ddb.send(new ScanCommand({ TableName: Tables.books, Select: "COUNT" })),
        ddb.send(new ScanCommand({ TableName: Tables.patrons, Select: "COUNT" })),
        ddb.send(new ScanCommand({ TableName: Tables.loans })),
      ]);
      const allLoans = loans.Items ?? [];
      const now = new Date().toISOString();
      const overdueLoans = allLoans.filter(
        (l) => !l.returnedAt && l.dueDate < now
      ).length;
      return {
        totalBooks: books.Count ?? 0,
        totalPatrons: patrons.Count ?? 0,
        totalLoans: allLoans.length,
        overdueLoans,
        popularBooksIds: allLoans
          .reduce((acc: Record<string, number>, l) => {
            acc[l.bookId] = (acc[l.bookId] ?? 0) + 1;
            return acc;
          }, {}),
      };
    },
  },

  LibraryStats: {
    popularBooks: async (parent: { popularBooksIds: Record<string, number> }) => {
      const sorted = Object.entries(parent.popularBooksIds)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([id]) => id);
      // ANTI-PATTERN: individual get per popular book
      return Promise.all(
        sorted.map((id) =>
          ddb
            .send(new GetCommand({ TableName: Tables.books, Key: { id } }))
            .then((r) => r.Item)
        )
      );
    },
  },

  Book: {
    // ANTI-PATTERN: called once per book in result set
    author: async (book: { authorId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.authors, Key: { id: book.authorId } })
      );
      return result.Item;
    },
    section: async (book: { sectionId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.sections, Key: { id: book.sectionId } })
      );
      return result.Item;
    },
    loans: async (book: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.loans,
          IndexName: "bookId-index",
          KeyConditionExpression: "bookId = :bookId",
          ExpressionAttributeValues: { ":bookId": book.id },
        })
      );
      return result.Items ?? [];
    },
    reviews: async (book: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.reviews,
          IndexName: "bookId-index",
          KeyConditionExpression: "bookId = :bookId",
          ExpressionAttributeValues: { ":bookId": book.id },
        })
      );
      return result.Items ?? [];
    },
  },

  Author: {
    // ANTI-PATTERN: scan all books and filter client-side
    books: async (author: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.books,
          IndexName: "authorId-index",
          KeyConditionExpression: "authorId = :authorId",
          ExpressionAttributeValues: { ":authorId": author.id },
        })
      );
      return result.Items ?? [];
    },
  },

  Section: {
    books: async (section: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.books,
          IndexName: "sectionId-index",
          KeyConditionExpression: "sectionId = :sectionId",
          ExpressionAttributeValues: { ":sectionId": section.id },
        })
      );
      return result.Items ?? [];
    },
  },

  Patron: {
    // ANTI-PATTERN: one query per patron
    loans: async (patron: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.loans,
          IndexName: "patronId-index",
          KeyConditionExpression: "patronId = :patronId",
          ExpressionAttributeValues: { ":patronId": patron.id },
        })
      );
      return result.Items ?? [];
    },
    reviews: async (patron: { id: string }) => {
      const result = await ddb.send(
        new QueryCommand({
          TableName: Tables.reviews,
          IndexName: "patronId-index",
          KeyConditionExpression: "patronId = :patronId",
          ExpressionAttributeValues: { ":patronId": patron.id },
        })
      );
      return result.Items ?? [];
    },
  },

  Loan: {
    // ANTI-PATTERN: one get per loan
    book: async (loan: { bookId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.books, Key: { id: loan.bookId } })
      );
      return result.Item;
    },
    patron: async (loan: { patronId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.patrons, Key: { id: loan.patronId } })
      );
      return result.Item;
    },
    isOverdue: (loan: { returnedAt?: string; dueDate: string }) => {
      if (loan.returnedAt) return false;
      return new Date(loan.dueDate) < new Date();
    },
  },

  Review: {
    book: async (review: { bookId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.books, Key: { id: review.bookId } })
      );
      return result.Item;
    },
    patron: async (review: { patronId: string }) => {
      const result = await ddb.send(
        new GetCommand({ TableName: Tables.patrons, Key: { id: review.patronId } })
      );
      return result.Item;
    },
  },
};
