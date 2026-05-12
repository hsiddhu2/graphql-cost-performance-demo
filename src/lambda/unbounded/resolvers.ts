import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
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

// Same naive resolvers as the N+1 demo - but the key anti-pattern here
// is the LACK of any validation rules on the server.
// See index.ts: no depthLimit, no complexityLimit, no query whitelisting.
export function buildNaiveResolvers(ddb: DynamoDBDocumentClient) {
  return {
    Query: {
      patrons: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: Tables.patrons }));
        return result.Items ?? [];
      },
      patron: async (_: unknown, { id }: { id: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.patrons, Key: { id } }));
        return result.Item;
      },
      books: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: Tables.books }));
        return result.Items ?? [];
      },
      book: async (_: unknown, { id }: { id: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.books, Key: { id } }));
        return result.Item;
      },
      authors: async () => {
        const result = await ddb.send(new ScanCommand({ TableName: Tables.authors }));
        return result.Items ?? [];
      },
      author: async (_: unknown, { id }: { id: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.authors, Key: { id } }));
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
        const [books, patrons, loans] = await Promise.all([
          ddb.send(new ScanCommand({ TableName: Tables.books, Select: "COUNT" })),
          ddb.send(new ScanCommand({ TableName: Tables.patrons, Select: "COUNT" })),
          ddb.send(new ScanCommand({ TableName: Tables.loans })),
        ]);
        const allLoans = loans.Items ?? [];
        const now = new Date().toISOString();
        return {
          totalBooks: books.Count ?? 0,
          totalPatrons: patrons.Count ?? 0,
          totalLoans: allLoans.length,
          overdueLoans: allLoans.filter((l: any) => !l.returnedAt && l.dueDate < now).length,
          popularBooksIds: allLoans.reduce((acc: Record<string, number>, l: any) => {
            acc[l.bookId] = (acc[l.bookId] ?? 0) + 1;
            return acc;
          }, {}),
        };
      },
    },
    LibraryStats: {
      popularBooks: async (parent: { popularBooksIds: Record<string, number> }) => {
        const sorted = Object.entries(parent.popularBooksIds).sort(([, a], [, b]) => b - a).slice(0, 5).map(([id]) => id);
        return Promise.all(sorted.map((id) => ddb.send(new GetCommand({ TableName: Tables.books, Key: { id } })).then((r) => r.Item)));
      },
    },
    Book: {
      author: async (book: { authorId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.authors, Key: { id: book.authorId } }));
        return result.Item;
      },
      section: async (book: { sectionId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.sections, Key: { id: book.sectionId } }));
        return result.Item;
      },
      loans: async (book: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.loans, IndexName: "bookId-index", KeyConditionExpression: "bookId = :bookId", ExpressionAttributeValues: { ":bookId": book.id } }));
        return result.Items ?? [];
      },
      reviews: async (book: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.reviews, IndexName: "bookId-index", KeyConditionExpression: "bookId = :bookId", ExpressionAttributeValues: { ":bookId": book.id } }));
        return result.Items ?? [];
      },
    },
    Author: {
      books: async (author: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.books, IndexName: "authorId-index", KeyConditionExpression: "authorId = :authorId", ExpressionAttributeValues: { ":authorId": author.id } }));
        return result.Items ?? [];
      },
    },
    Section: {
      books: async (section: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.books, IndexName: "sectionId-index", KeyConditionExpression: "sectionId = :sectionId", ExpressionAttributeValues: { ":sectionId": section.id } }));
        return result.Items ?? [];
      },
    },
    Patron: {
      loans: async (patron: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.loans, IndexName: "patronId-index", KeyConditionExpression: "patronId = :patronId", ExpressionAttributeValues: { ":patronId": patron.id } }));
        return result.Items ?? [];
      },
      reviews: async (patron: { id: string }) => {
        const result = await ddb.send(new QueryCommand({ TableName: Tables.reviews, IndexName: "patronId-index", KeyConditionExpression: "patronId = :patronId", ExpressionAttributeValues: { ":patronId": patron.id } }));
        return result.Items ?? [];
      },
    },
    Loan: {
      book: async (loan: { bookId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.books, Key: { id: loan.bookId } }));
        return result.Item;
      },
      patron: async (loan: { patronId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.patrons, Key: { id: loan.patronId } }));
        return result.Item;
      },
      isOverdue: (loan: { returnedAt?: string; dueDate: string }) => {
        if (loan.returnedAt) return false;
        return new Date(loan.dueDate) < new Date();
      },
    },
    Review: {
      book: async (review: { bookId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.books, Key: { id: review.bookId } }));
        return result.Item;
      },
      patron: async (review: { patronId: string }) => {
        const result = await ddb.send(new GetCommand({ TableName: Tables.patrons, Key: { id: review.patronId } }));
        return result.Item;
      },
    },
  };
}
