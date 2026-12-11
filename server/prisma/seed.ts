import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const SAMPLE_DOC_ID = "seed-welcome-doc";

const sampleContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome to Ajaia Docs" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This is a " },
        { type: "text", marks: [{ type: "bold" }], text: "sample document" },
        { type: "text", text: " with " },
        { type: "text", marks: [{ type: "italic" }], text: "rich text" },
        { type: "text", text: " formatting." },
      ],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Things to try" }] },
    {
      type: "bulletList",
      content: ["Edit this document", "Share it with Bob or Carol", "Create a new document"].map((text) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
  ],
};

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);
  const users = [
    { email: "alice@demo.com", name: "Alice" },
    { email: "bob@demo.com", name: "Bob" },
    { email: "carol@demo.com", name: "Carol" },
  ];

  const [alice] = await Promise.all(
    users.map((u) =>
      prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash } }),
    ),
  );

  await prisma.document.upsert({
    where: { id: SAMPLE_DOC_ID },
    update: {},
    create: { id: SAMPLE_DOC_ID, title: "Welcome to Ajaia Docs", content: sampleContent, ownerId: alice.id },
  });

  console.log("Seeded 3 users and 1 document.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
