import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma, HttpError, getDocumentAccess } from "./lib";
import { requireAuth } from "./auth";

const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };
const owner = { select: { id: true, name: true, email: true } } as const;

const idParams = z.object({ id: z.string().min(1) });
const shareParams = idParams.extend({ userId: z.string().min(1) });
const title = z.string().trim().min(1, "Title must be 1-200 characters").max(200, "Title must be 1-200 characters");
const tiptapDoc = z.looseObject({ type: z.literal("doc"), content: z.array(z.unknown()).optional() });

const createBody = z.object({ title: title.optional() });
const patchBody = z
  .object({ title: title.optional(), content: tiptapDoc.optional() })
  .refine((b) => b.title !== undefined || b.content !== undefined, "Provide title and/or content");
const shareBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  role: z.enum(["VIEWER", "EDITOR"]),
});

async function requireAccess(userId: string, documentId: string) {
  const access = await getDocumentAccess(userId, documentId);
  if (!access) throw new HttpError(404, "Document not found");
  return access;
}

async function requireOwner(userId: string, documentId: string) {
  if ((await requireAccess(userId, documentId)) !== "owner") {
    throw new HttpError(403, "Only the owner can do this");
  }
}

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

documentsRouter.get("/", async (req, res) => {
  const [owned, shares] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: req.userId },
      select: { id: true, title: true, updatedAt: true, owner },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.documentShare.findMany({
      where: { userId: req.userId },
      select: { role: true, document: { select: { id: true, title: true, updatedAt: true, owner } } },
      orderBy: { document: { updatedAt: "desc" } },
    }),
  ]);
  res.json({
    owned: owned.map((d) => ({ ...d, role: "owner" })),
    shared: shares.map((s) => ({ ...s.document, role: s.role === "EDITOR" ? "editor" : "viewer" })),
  });
});

documentsRouter.post("/", async (req, res) => {
  const { title } = createBody.parse(req.body ?? {});
  const doc = await prisma.document.create({
    data: { title, content: EMPTY_DOC, ownerId: req.userId },
    include: { owner },
  });
  res.status(201).json({ document: { ...doc, role: "owner" } });
});

documentsRouter.get("/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const role = await requireAccess(req.userId, id);
  const doc = await prisma.document.findUniqueOrThrow({
    where: { id },
    include: {
      owner,
      ...(role === "owner" && {
        shares: { select: { userId: true, role: true, createdAt: true, user: owner }, orderBy: { createdAt: "asc" } },
      }),
    },
  });
  res.json({ document: { ...doc, role } });
});

documentsRouter.patch("/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const body = patchBody.parse(req.body);
  const role = await requireAccess(req.userId, id);
  if (role === "viewer") throw new HttpError(403, "Read-only access");
  const doc = await prisma.document.update({
    where: { id },
    data: { title: body.title, content: body.content as Prisma.InputJsonValue | undefined },
    select: { id: true, title: true, updatedAt: true },
  });
  res.json({ document: doc });
});

documentsRouter.delete("/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  await requireOwner(req.userId, id);
  await prisma.document.delete({ where: { id } });
  res.status(204).end();
});

documentsRouter.post("/:id/shares", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { email, role } = shareBody.parse(req.body);
  await requireOwner(req.userId, id);
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new HttpError(404, "User not found");
  if (user.id === req.userId) throw new HttpError(400, "You already own this document");
  const share = await prisma.documentShare.upsert({
    where: { documentId_userId: { documentId: id, userId: user.id } },
    update: { role },
    create: { documentId: id, userId: user.id, role },
    select: { userId: true, role: true, createdAt: true, user: owner },
  });
  res.json({ share });
});

documentsRouter.delete("/:id/shares/:userId", async (req, res) => {
  const { id, userId } = shareParams.parse(req.params);
  await requireOwner(req.userId, id);
  const { count } = await prisma.documentShare.deleteMany({ where: { documentId: id, userId } });
  if (!count) throw new HttpError(404, "Share not found");
  res.status(204).end();
});
