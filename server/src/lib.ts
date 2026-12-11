import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type Access = "owner" | "editor" | "viewer" | null;

// Single source of truth for document permissions.
export async function getDocumentAccess(userId: string, documentId: string): Promise<Access> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { ownerId: true, shares: { where: { userId }, select: { role: true } } },
  });
  if (!doc) return null;
  if (doc.ownerId === userId) return "owner";
  const share = doc.shares[0];
  if (!share) return null;
  return share.role === "EDITOR" ? "editor" : "viewer";
}
