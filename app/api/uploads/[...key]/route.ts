import { getCloudflareContext } from "@opennextjs/cloudflare"
import { NextResponse } from "next/server"
import { getDb } from "@/lib/db"
import { attachments, posts } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { canAccess, getViewerAccess } from "@/lib/access"
import { getBoardLocks, getLockedBoards } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params
  const objectKey = key.join("/")
  if (!/^(popups|gallery|attachments|hero)\//.test(objectKey) || key.some((part) => !part || part === "." || part === "..")) {
    return new NextResponse("Not found", { status: 404 })
  }

  let cacheControl = "public, max-age=31536000, immutable"
  if (objectKey.startsWith("attachments/")) {
    const file = await getDb().select({ visibility: posts.visibility, category: posts.category }).from(attachments).innerJoin(posts, eq(attachments.postId, posts.id)).where(eq(attachments.url, `/api/uploads/${objectKey}`)).get()
    if (!file || (file.visibility !== "public" && !canAccess(file.visibility, await getViewerAccess()))) return new NextResponse("Not found", { status: 404 })
    if ((await getLockedBoards()).has(file.category)) return new NextResponse("Not found", { status: 404 })
    // Public-post files are shared-cacheable (worker.ts edge cache, /cdn-cgi/image); member-only and password-board ones never are.
    // ponytail: a post switched to member-only, or a board given a password, stays readable from caches for up to a day.
    cacheControl = file.visibility === "public" && !(await getBoardLocks()).has(file.category) ? "public, max-age=86400" : "private, no-store"
  }

  const { env } = getCloudflareContext()
  const object = await env.POPUP_IMAGES.get(objectKey)
  if (!object) return new NextResponse("Not found", { status: 404 })

  const headers = new Headers()
  // Not object.writeHttpMetadata(headers): that RPCs across the Node/workerd
  // boundary in local dev and throws (DevalueError: Cannot stringify Headers).
  if (object.httpMetadata?.contentType) headers.set("content-type", object.httpMetadata.contentType)
  headers.set("content-length", String(object.size))
  headers.set("etag", object.httpEtag)
  headers.set("cache-control", cacheControl)
  headers.set("x-content-type-options", "nosniff")
  if (object.httpMetadata?.contentType === "text/html") {
    // Uploaded HTML (주보) runs its own inline scripts, so it gets an opaque origin via CSP sandbox:
    // no access to this site's cookies, storage or DOM, even when opened directly. Framable only by our own pages.
    headers.set("content-security-policy", "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'unsafe-inline'; img-src data: https:; connect-src https://cloudflareinsights.com; frame-ancestors 'self'")
    headers.set("x-frame-options", "SAMEORIGIN")
  } else {
    headers.set("content-security-policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
    headers.set("x-frame-options", "DENY")
  }
  return new NextResponse(object.body, { headers })
}
