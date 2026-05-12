import {
  DynamoDBDocumentClient,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import { Loaders } from "./loaders";

interface Context {
  loaders: Loaders;
}

const Tables = () => ({
  books: process.env.TABLE_BOOKS!,
  authors: process.env.TABLE_AUTHORS!,
  patrons: process.env.TABLE_PATRONS!,
  loans: process.env.TABLE_LOANS!,
  reviews: process.env.TABLE_REVIEWS!,
  sections: process.env.TABLE_SECTIONS!,
});

// SOLUTION: All child resolvers use ctx.loaders (DataLoader) instead of direct DDB.
// List queries (patrons, books) still need Scan - can't batch what we don't know yet.
// But once IDs are known, every child resolution is batched automatically.
export function buildResolvers(ddb: DynamoDBDocumentClient) {
  const T = Tables();

  return {
    Query: {
      patrons: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: T.patrons }));
        return result.Items ?? [];
      },
      patron: async (_: unknown, { id }: { id: string }, ctx: Context) => {
        return ctx.loaders.patronLoader.load(id);
      },
      books: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: T.books }));
        return result.Items ?? [];
      },
      book: async (_: unknown, { id }: { id: string }, ctx: Context) => {
        return ctx.loaders.bookLoader.load(id);
      },
      authors: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: T.authors }));
        return result.Items ?? [];
      },
      author: async (_: unknown, { id }: { id: string }, ctx: Context) => {
        return ctx.loaders.authorLoader.load(id);
      },
      sections: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: T.sections }));
        return result.Items ?? [];
      },
      loans: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: T.loans }));
        return result.Items ?? [];
      },
      libraryStats: async () => {
        const [books, patrons, loans] = await Promise.all([
          ddb.send(new ScanCommand({ TableName: T.books, Select: "COUNT" })),
          ddb.send(new ScanCommand({ TableName: T.patrons, Select: "COUNT" })),
          ddb.send(new ScanCommand({ TableName: T.loans })),
        ]);
        const allLoans = loans.Items ?? [];
        const now = new Date().toISOString();
        return {
          totalBooks: books.Count ?? 0,
          totalPatrons: patrons.Count ?? 0,
          totalLoans: allLoans.length,
          overdueLoans: allLoans.filter(
            (l: any) => !l.returnedAt && l.dueDate < now
          ).length,
          popularBooksIds: allLoans.reduce((acc: Record<string, number>, l: any) => {
            acc[l.bookId] = (acc[l.bookId] ?? 0) + 1;
            return acc;
          }, {}),
        };
      },
    },

    LibraryStats: {
      popularBooks: async (
        parent: { popularBooksIds: Record<string, number> },
        _: unknown,
        ctx: Context
      ) => {
        const topIds = Object.entries(parent.popularBooksIds)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 5)
          .map(([id]) => id);
        // SOLUTION: one BatchGetItem for all popular books
        return ctx.loaders.bookLoader.loadMany(topIds);
      },
    },

    Book: {
      // SOLUTION: .load() defers until event loop tick ends, then batches ALL pending IDs
      author: async (book: { authorId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.authorLoader.load(book.authorId),
      section: async (book: { sectionId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.sectionLoader.load(book.sectionId),
      loans: async (book: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.loansByBookLoader.load(book.id),
      reviews: async (book: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.reviewsByBookLoader.load(book.id),
    },

    Author: {
      books: async (author: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.booksByAuthorLoader.load(author.id),
    },

    Section: {
      books: async (section: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.booksBySectionLoader.load(section.id),
    },

    Patron: {
      loans: async (patron: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.loansByPatronLoader.load(patron.id),
      reviews: async (patron: { id: string }, _: unknown, ctx: Context) =>
        ctx.loaders.reviewsByPatronLoader.load(patron.id),
    },

    Loan: {
      book: async (loan: { bookId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.bookLoader.load(loan.bookId),
      patron: async (loan: { patronId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.patronLoader.load(loan.patronId),
      isOverdue: (loan: { returnedAt?: string; dueDate: string }) => {
        if (loan.returnedAt) return false;
        return new Date(loan.dueDate) < new Date();
      },
    },

    Review: {
      book: async (review: { bookId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.bookLoader.load(review.bookId),
      patron: async (review: { patronId: string }, _: unknown, ctx: Context) =>
        ctx.loaders.patronLoader.load(review.patronId),
    },
  };
}
