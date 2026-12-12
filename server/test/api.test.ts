import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { app } from "../src/app";
import { prisma } from "../src/lib";

// Every record here belongs to throwaway users; seeded data is never touched.
const run = randomUUID().slice(0, 8);
const PASSWORD = `pw-${randomUUID()}`;
const ROLES = ["owner", "editor", "viewer", "outsider"] as const;
type Who = (typeof ROLES)[number];

const users = {} as Record<Who, { id: string; email: string; token: string }>;
const api = () => request(app);
const auth = (who: Who) => ({ Authorization: `Bearer ${users[who].token}` });

const content = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(PASSWORD, 4); // low cost: test-only accounts
  for (const who of ROLES) {
    const email = `test-${run}-${who}@test.local`;
    const user = await prisma.user.create({ data: { email, name: `Test ${who}`, passwordHash } });
    const res = await api().post("/api/auth/login").send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    users[who] = { id: user.id, email, token: res.body.token };
  }
});

afterAll(async () => {
  const ids = Object.values(users).map((u) => u.id);
  if (ids.length) {
    await prisma.documentShare.deleteMany({ where: { userId: { in: ids } } });
    await prisma.document.deleteMany({ where: { ownerId: { in: ids } } }); // cascades their shares
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.$disconnect();
});

describe("access control", () => {
  let docId: string;

  beforeAll(async () => {
    const res = await api().post("/api/documents").set(auth("owner")).send({ title: "Access test" });
    expect(res.status).toBe(201);
    docId = res.body.document.id;
  });

  it("owner can read, update and share the document", async () => {
    const read = await api().get(`/api/documents/${docId}`).set(auth("owner"));
    expect(read.status).toBe(200);
    expect(read.body.document.role).toBe("owner");

    const update = await api().patch(`/api/documents/${docId}`).set(auth("owner")).send({ title: "Renamed by owner" });
    expect(update.status).toBe(200);
    expect(update.body.document.title).toBe("Renamed by owner");

    for (const [who, role] of [["editor", "EDITOR"], ["viewer", "VIEWER"]] as const) {
      const share = await api().post(`/api/documents/${docId}/shares`).set(auth("owner")).send({ email: users[who].email, role });
      expect(share.status).toBe(200);
      expect(share.body.share.role).toBe(role);
    }

    const withShares = await api().get(`/api/documents/${docId}`).set(auth("owner"));
    expect(withShares.body.document.shares).toHaveLength(2);
  });

  it("returns the same 404 to a user without access as for a missing document", async () => {
    const missing = await api().get("/api/documents/does-not-exist").set(auth("outsider"));
    expect(missing.status).toBe(404);

    const requests = [
      api().get(`/api/documents/${docId}`),
      api().patch(`/api/documents/${docId}`).send({ title: "Hijacked" }),
      api().delete(`/api/documents/${docId}`),
    ];
    for (const req of requests) {
      const res = await req.set(auth("outsider"));
      expect(res.status).toBe(404);
      expect(res.body).toEqual(missing.body); // { error: "Document not found" }: existence is not leaked
    }
  });

  it("viewer can read but gets 403 when editing", async () => {
    const read = await api().get(`/api/documents/${docId}`).set(auth("viewer"));
    expect(read.status).toBe(200);
    expect(read.body.document.role).toBe("viewer");
    expect(read.body.document.shares).toBeUndefined(); // share list is owner-only

    const edit = await api().patch(`/api/documents/${docId}`).set(auth("viewer")).send({ title: "Viewer edit" });
    expect(edit.status).toBe(403);
    expect(edit.body.error).toBe("Read-only access");
  });

  it("editor can change title and content but cannot share or delete", async () => {
    const edit = await api()
      .patch(`/api/documents/${docId}`)
      .set(auth("editor"))
      .send({ title: "  Edited by editor  ", content: content("Hello from the editor") });
    expect(edit.status).toBe(200);
    expect(edit.body.document.title).toBe("Edited by editor"); // trimmed

    const saved = await api().get(`/api/documents/${docId}`).set(auth("owner"));
    expect(saved.body.document.content).toEqual(content("Hello from the editor"));

    const share = await api().post(`/api/documents/${docId}/shares`).set(auth("editor")).send({ email: users.outsider.email, role: "VIEWER" });
    expect(share.status).toBe(403);

    const del = await api().delete(`/api/documents/${docId}`).set(auth("editor"));
    expect(del.status).toBe(403);
  });

  it("GET /documents separates owned and shared documents", async () => {
    const owner = await api().get("/api/documents").set(auth("owner"));
    expect(owner.body.owned.map((d: { id: string }) => d.id)).toContain(docId);
    expect(owner.body.shared).toEqual([]);

    const editor = await api().get("/api/documents").set(auth("editor"));
    expect(editor.body.owned).toEqual([]);
    const shared = editor.body.shared.find((d: { id: string }) => d.id === docId);
    expect(shared).toMatchObject({ role: "editor", owner: { id: users.owner.id } });
    expect(shared).not.toHaveProperty("content"); // list never carries content

    const outsider = await api().get("/api/documents").set(auth("outsider"));
    expect(outsider.body).toEqual({ owned: [], shared: [] });
  });

  it("removing a share revokes access (404 afterwards)", async () => {
    const remove = await api().delete(`/api/documents/${docId}/shares/${users.viewer.id}`).set(auth("owner"));
    expect(remove.status).toBe(204);

    const read = await api().get(`/api/documents/${docId}`).set(auth("viewer"));
    expect(read.status).toBe(404);
  });

  it("owner can delete the document", async () => {
    const del = await api().delete(`/api/documents/${docId}`).set(auth("owner"));
    expect(del.status).toBe(204);

    const read = await api().get(`/api/documents/${docId}`).set(auth("owner"));
    expect(read.status).toBe(404);
  });
});

describe("health check", () => {
  it("reports the API and the database as up", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: "up" });
  });
});

describe("validation and authentication", () => {
  it("rejects an invalid body with 400 and a readable error", async () => {
    const longTitle = await api().post("/api/documents").set(auth("owner")).send({ title: "x".repeat(201) });
    expect(longTitle.status).toBe(400);
    expect(longTitle.body.error).toBe("title: Title must be 1-200 characters");

    const doc = await api().post("/api/documents").set(auth("owner")).send({});
    const badRole = await api()
      .post(`/api/documents/${doc.body.document.id}/shares`)
      .set(auth("owner"))
      .send({ email: users.viewer.email, role: "ADMIN" });
    expect(badRole.status).toBe(400);
    expect(badRole.body.error).toMatch(/^role: /);

    const badEmail = await api().post("/api/auth/login").send({ email: "not-an-email", password: "x" });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error).toMatch(/^email: /);
  });

  it("returns 401 without a valid token", async () => {
    const noToken = await api().get("/api/documents");
    expect(noToken.status).toBe(401);
    expect(noToken.body.error).toBe("Authentication required");

    const badToken = await api().get("/api/documents").set("Authorization", "Bearer not-a-real-token");
    expect(badToken.status).toBe(401);
  });

  it("rate-limits login to 10 attempts per IP, then answers 429", async () => {
    // A unique client IP (via X-Forwarded-For, trusted proxy) keeps this test independent of the other logins.
    const attempt = () =>
      request(app).post("/api/auth/login").set("X-Forwarded-For", `203.0.113.${Number.parseInt(run, 16) % 250}`).send({ email: users.owner.email, password: "wrong" });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe("Too many login attempts, try again later");
  });

  it("rejects a wrong password with a generic message", async () => {
    const res = await api().post("/api/auth/login").send({ email: users.owner.email, password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });
});

describe("file import", () => {
  const upload = (name: string, body: string) =>
    api().post("/api/documents/import").set(auth("owner")).attach("file", Buffer.from(body), name);

  const nodeTypes = (node: { type: string; content?: unknown[] }): string[] => [
    node.type,
    ...((node.content ?? []) as (typeof node)[]).flatMap(nodeTypes),
  ];

  it("turns a .md file into TipTap JSON with a heading and a bullet list", async () => {
    const res = await upload("meeting notes.md", "# Agenda\n\nSome **bold** text.\n\n- first\n- second\n");
    expect(res.status).toBe(201);
    expect(res.body.document.title).toBe("meeting notes");
    const types = nodeTypes(res.body.document.content);
    expect(types).toContain("heading");
    expect(types).toContain("bulletList");
  });

  it("rejects an unsupported .pdf with 400", async () => {
    const res = await upload("report.pdf", "%PDF-1.4 fake");
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Unsupported file type. Use .txt, .md or .docx");
  });

  it("strips script tags and event handlers from imported HTML", async () => {
    const res = await upload("evil.md", '# Title\n\n<script>alert("xss")</script>\n\n<p onclick="alert(1)">Safe text</p>\n');
    expect(res.status).toBe(201);
    const stored = JSON.stringify(res.body.document.content);
    expect(stored).not.toMatch(/script|alert|onclick/i);
    expect(stored).toContain("Safe text");
  });
});
