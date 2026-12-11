import { Router, type RequestHandler } from "express";
import path from "node:path";
import multer from "multer";
import { marked } from "marked";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";
import { generateJSON } from "@tiptap/html/server";
import StarterKit from "@tiptap/starter-kit"; // same extensions as the client (v3 includes Underline)
import type { Prisma } from "@prisma/client";
import { prisma, HttpError } from "./lib";
import { requireAuth } from "./auth";

const MAX_BYTES = 2 * 1024 * 1024;
const SUPPORTED = new Set([".txt", ".md", ".docx"]);
const EMPTY = "File is empty";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } }).single("file");

// Turn multer's own errors into the API's { error } messages.
const receiveFile: RequestHandler = (req, res, next) =>
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      return next(new HttpError(400, err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 2 MB)" : "Upload a single file in the \"file\" field"));
    }
    next(err);
  });

// Only tags the editor schema understands; scripts, styles and on* handlers never survive.
const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i", "u", "s", "del", "ul", "ol", "li", "blockquote", "pre", "code", "hr", "a"],
  allowedAttributes: { a: ["href"] },
  allowedSchemes: ["http", "https", "mailto"],
  nonTextTags: ["script", "style", "textarea", "option", "noscript"],
};

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function txtToHtml(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/) // blank line = new paragraph
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

async function toHtml(ext: string, buffer: Buffer) {
  if (ext === ".docx") {
    try {
      // mammoth drops underline unless mapped explicitly.
      return (await mammoth.convertToHtml({ buffer }, { styleMap: ["u => u"] })).value;
    } catch {
      throw new HttpError(400, "Could not read this .docx file");
    }
  }
  const text = buffer.toString("utf8").replace(/^﻿/, "");
  if (!text.trim()) throw new HttpError(400, EMPTY);
  return ext === ".md" ? await marked.parse(text) : txtToHtml(text);
}

export function htmlToDoc(html: string) {
  const clean = sanitizeHtml(html, SANITIZE);
  const doc = generateJSON(clean, [StarterKit]);
  const hasText = JSON.stringify(doc).includes('"text":"');
  return { doc, hasText };
}

export const importRouter = Router();

importRouter.post("/import", requireAuth, receiveFile, async (req, res) => {
  const file = req.file;
  if (!file) throw new HttpError(400, "Choose a file to import");
  // Browsers send the name as UTF-8 but multer decodes it as latin1.
  const name = Buffer.from(file.originalname, "latin1").toString("utf8");
  const ext = path.extname(name).toLowerCase();
  if (!SUPPORTED.has(ext)) throw new HttpError(400, "Unsupported file type. Use .txt, .md or .docx");
  if (file.size === 0) throw new HttpError(400, EMPTY);

  const { doc, hasText } = htmlToDoc(await toHtml(ext, file.buffer));
  if (!hasText) throw new HttpError(400, EMPTY);

  const title = path.basename(name, path.extname(name)).trim().slice(0, 200) || "Untitled document";
  const document = await prisma.document.create({
    data: { title, content: doc as Prisma.InputJsonValue, ownerId: req.userId },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });
  res.status(201).json({ document: { ...document, role: "owner" } });
});
