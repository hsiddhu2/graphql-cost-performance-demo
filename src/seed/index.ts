import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  BatchWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const REGION = process.env.AWS_REGION ?? "us-east-1";
const client = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(client);

const Tables = {
  books: process.env.TABLE_BOOKS ?? "library-books",
  authors: process.env.TABLE_AUTHORS ?? "library-authors",
  patrons: process.env.TABLE_PATRONS ?? "library-patrons",
  loans: process.env.TABLE_LOANS ?? "library-loans",
  reviews: process.env.TABLE_REVIEWS ?? "library-reviews",
  sections: process.env.TABLE_SECTIONS ?? "library-sections",
};

// Seed sizes - realistic enough to show dramatic N+1 numbers
const AUTHOR_COUNT = 20;
const BOOKS_PER_AUTHOR = 5; // 100 books total
const PATRON_COUNT = 100;
const LOANS_PER_PATRON = 3; // 300 loans total
const REVIEWS_PER_BOOK = 5; // 500 reviews total

async function batchWrite(tableName: string, items: Record<string, unknown>[]) {
  const chunks: Record<string, unknown>[][] = [];
  for (let i = 0; i < items.length; i += 25) {
    chunks.push(items.slice(i, i + 25));
  }
  for (const chunk of chunks) {
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: {
          [tableName]: chunk.map((item) => ({ PutRequest: { Item: item } })),
        },
      })
    );
  }
  console.log(`  Wrote ${items.length} items to ${tableName}`);
}

const SECTIONS = [
  { id: "sec-1", name: "Fiction", genre: "fiction" },
  { id: "sec-2", name: "Science & Nature", genre: "science" },
  { id: "sec-3", name: "History & Biography", genre: "history" },
  { id: "sec-4", name: "Technology", genre: "technology" },
  { id: "sec-5", name: "Philosophy & Society", genre: "philosophy" },
];

const AUTHOR_NAMES = [
  "Elena Vasquez", "Marcus Chen", "Priya Nair", "James Okafor", "Sofia Lindqvist",
  "Ravi Sharma", "Catherine Dubois", "David Okonkwo", "Yuki Tanaka", "Amelia Johansson",
  "Carlos Rivera", "Fatima Al-Hassan", "Thomas Bergmann", "Amara Diallo", "Isabel Ferreira",
  "Kenji Nakamura", "Layla Ahmed", "Bruno Martini", "Zoe Petrov", "Kwame Mensah",
];

const NATIONALITIES = [
  "Mexican", "Chinese", "Indian", "Nigerian", "Swedish",
  "Indian", "French", "Kenyan", "Japanese", "Swedish",
  "Brazilian", "Egyptian", "German", "Senegalese", "Portuguese",
  "Japanese", "Moroccan", "Italian", "Russian", "Ghanaian",
];

const PATRON_FIRST = ["Alice", "Bob", "Carol", "Dan", "Eve", "Frank", "Grace", "Henry", "Iris", "Jack"];
const PATRON_LAST = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Wilson", "Moore"];

function randomBetween(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString();
}

async function seed() {
  console.log("Seeding library data...\n");

  // Sections
  console.log("Writing sections...");
  await batchWrite(Tables.sections, SECTIONS);

  // Authors
  console.log("Writing authors...");
  const authors = AUTHOR_NAMES.map((name, i) => ({
    id: `author-${i + 1}`,
    name,
    nationality: NATIONALITIES[i],
    birthYear: randomBetween(1940, 1985),
    biography: `${name} is an acclaimed author known for their distinctive narrative voice and profound insights. Their work has been translated into multiple languages and has won several international awards.`,
  }));
  await batchWrite(Tables.authors, authors);

  // Books
  console.log("Writing books...");
  const books: Record<string, unknown>[] = [];
  const bookTitles = [
    "The Quiet Algorithm", "Echoes of Tomorrow", "The Last Variable", "Fragments of Light",
    "The Unseen Pattern", "Midnight Recursion", "Beyond the Schema", "The Weight of Data",
    "Whispers in the Stack", "The Infinite Loop", "Parallel Lives", "The Memory Palace",
    "Distributed Minds", "The Cache Dilemma", "Latency and Loss", "The Async Garden",
    "Cold Start Chronicles", "The Resolver's Path", "Bounded Contexts", "The Event Horizon",
    "Shards of Meaning", "The Batch Paradox", "Threshold States", "The Query Manifest",
    "Rivers of Throughput", "The Timeout Prophecy", "Streams of Consciousness", "The Node Speaks",
    "Cluster Theory", "The Lambda Principle", "Edge of Execution", "The Protocol Wars",
    "Migration Patterns", "The Service Mesh", "Orphaned Requests", "The Circuit Breaker",
    "Payload of Dreams", "The Idempotent Heart", "Retry Storm", "The Idempotency Key",
    "Saga of Transactions", "The Eventual Mind", "Consistent Hashing", "The Partition Theorem",
    "Leader Election", "The Consensus Protocol", "Snapshot Isolation", "The Raft Chronicles",
    "Byzantine Faults", "The Paxos Principle", "Write Amplification", "The Bloom Filter",
    "Compaction Season", "The LSM Tree", "Merkle's Forest", "The Skip List Sonata",
    "B-Tree Ballad", "The Index Diaries", "Seek and Scan", "The Column Family",
    "Row Level Locks", "The Vacuum Process", "MVCC Dreams", "The WAL Diaries",
    "Checkpoint Horizon", "The Replica Set", "Shard Cartography", "The Mongrel Query",
    "Aggregation Pipeline", "The Atlas Shrugged", "Time Series Blues", "The Retention Policy",
    "Downsampling Dreams", "The Cardinality Problem", "Label Sprawl", "The Metric Tsunami",
    "Alert Fatigue", "The Dashboard Illusion", "Trace Archaeology", "The Span Collector",
    "Baggage Claims", "The Context Propagator", "Sample Rate", "The Exporter's Tale",
    "Prometheus Rising", "The Grafana Chronicles", "Alert Manager", "The Runbook",
    "Incident Response", "The Postmortem", "Blameless Culture", "The SLO Contract",
    "Error Budget", "The SRE Way", "Toil and Trouble", "The On-Call Diaries",
    "Pager Duty", "The Escalation Policy", "Mean Time to Recovery", "The Chaos Monkey",
    "Fault Injection", "The Resilience Manifesto",
  ];

  for (let i = 0; i < AUTHOR_COUNT; i++) {
    const author = authors[i];
    const section = randomElement(SECTIONS);
    for (let j = 0; j < BOOKS_PER_AUTHOR; j++) {
      const titleIndex = i * BOOKS_PER_AUTHOR + j;
      books.push({
        id: `book-${titleIndex + 1}`,
        title: bookTitles[titleIndex] ?? `Book ${titleIndex + 1}`,
        isbn: `978-${randomBetween(1000000000, 9999999999)}`,
        publishedYear: randomBetween(1990, 2024),
        description: `A compelling work that explores the intersection of technology and humanity through the lens of ${section.genre}.`,
        availableCopies: randomBetween(1, 5),
        totalCopies: randomBetween(5, 10),
        authorId: author.id,
        sectionId: section.id,
      });
    }
  }
  await batchWrite(Tables.books, books);

  // Patrons
  console.log("Writing patrons...");
  const patrons = Array.from({ length: PATRON_COUNT }, (_, i) => ({
    id: `patron-${i + 1}`,
    name: `${randomElement(PATRON_FIRST)} ${randomElement(PATRON_LAST)}`,
    email: `patron${i + 1}@library.example.com`,
    memberSince: daysAgo(randomBetween(30, 1000)),
  }));
  await batchWrite(Tables.patrons, patrons);

  // Loans
  console.log("Writing loans...");
  const loans: Record<string, unknown>[] = [];
  for (const patron of patrons) {
    for (let i = 0; i < LOANS_PER_PATRON; i++) {
      const book = randomElement(books) as { id: string };
      const borrowedDaysAgo = randomBetween(1, 60);
      const dueInDays = 14 - borrowedDaysAgo; // negative = overdue
      const isReturned = Math.random() > 0.4;
      loans.push({
        id: `loan-${randomUUID()}`,
        patronId: patron.id,
        bookId: book.id,
        borrowedAt: daysAgo(borrowedDaysAgo),
        dueDate: daysFromNow(dueInDays),
        returnedAt: isReturned ? daysAgo(randomBetween(0, borrowedDaysAgo)) : undefined,
      });
    }
  }
  await batchWrite(Tables.loans, loans);

  // Reviews
  console.log("Writing reviews...");
  const reviews: Record<string, unknown>[] = [];
  for (const book of books) {
    const bookTyped = book as { id: string };
    for (let i = 0; i < REVIEWS_PER_BOOK; i++) {
      const patron = randomElement(patrons);
      const rating = randomBetween(1, 5);
      const comments = [
        "Absolutely loved this book. Couldn't put it down.",
        "Interesting premise but execution fell short of expectations.",
        "A masterpiece of modern literature. Highly recommend.",
        "Dense reading but worth every page. Changed my perspective.",
        "Average. Some brilliant moments but uneven overall.",
      ];
      reviews.push({
        id: `review-${randomUUID()}`,
        bookId: bookTyped.id,
        patronId: patron.id,
        rating,
        comment: comments[rating - 1],
        createdAt: daysAgo(randomBetween(1, 200)),
      });
    }
  }
  await batchWrite(Tables.reviews, reviews);

  console.log("\nSeed complete!");
  console.log("Summary:");
  console.log(`  Sections: ${SECTIONS.length}`);
  console.log(`  Authors:  ${authors.length}`);
  console.log(`  Books:    ${books.length}`);
  console.log(`  Patrons:  ${patrons.length}`);
  console.log(`  Loans:    ${loans.length}`);
  console.log(`  Reviews:  ${reviews.length}`);
  console.log("\nExpected DDB calls for naive patrons query:");
  console.log(`  1 (scan patrons) + ${PATRON_COUNT} (loans) + ${PATRON_COUNT * LOANS_PER_PATRON} (books) + ${PATRON_COUNT * LOANS_PER_PATRON} (authors)`);
  console.log(`  = ${1 + PATRON_COUNT + PATRON_COUNT * LOANS_PER_PATRON + PATRON_COUNT * LOANS_PER_PATRON} total DDB calls`);
  console.log("\nExpected DDB calls with DataLoader:");
  console.log(`  1 (scan patrons) + 1 (batch loans) + 1 (batch books) + 1 (batch authors)`);
  console.log(`  = 4 total DDB calls`);
}

seed().catch(console.error);
