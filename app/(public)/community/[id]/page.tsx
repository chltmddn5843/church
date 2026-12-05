import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { getAdjacentPosts, getPost, incrementPostView } from "@/lib/queries"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Download, ExternalLink, List, User } from "lucide-react"
import { BoardUnlockForm } from "@/components/board-unlock-form"
import { after } from "next/server"
import { BulletinViewer } from "@/components/bulletin-viewer"
import { cn } from "@/lib/utils"
import cloudflareLoader from "@/lib/image-loader"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const post = await getPost(Number(id))
  if (!post) return { title: "게시글을 찾을 수 없습니다" }
  return { title: post.title }
}

export default async function PostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ unlock?: string }>
}) {
  const [{ id }, { unlock }] = await Promise.all([params, searchParams])
  const post = await getPost(Number(id))
  if (!post) notFound()
  if (!post.locked) after(() => incrementPostView(post.id))
  const { prev, next } = await getAdjacentPosts(post.id, post.category, post.createdAt)

  const isBulletin = post.category === "주보"
  // 새가족반 lives in the 제자훈련 page's 수료자 사진 section, not in the community board list.
  const listHref = post.category === "새가족반" ? "/discipleship#graduates" : `/community?category=${encodeURIComponent(post.category)}`
  const bulletinHtml = isBulletin ? post.attachments.find((file) => file.contentType === "text/html") : undefined
  const bulletinPdf = post.attachments.find((file) => file.contentType === "application/pdf")
  const images = bulletinPdf ? [] : post.attachments.filter((file) => file.contentType.startsWith("image/"))
  // 주보 pages through its images in a viewer; every other board shows them in the post body (e.g. notice posters).
  const bulletinImages = isBulletin ? images : []
  const inlineImages = isBulletin ? [] : images
  const usedIds = new Set([bulletinHtml?.id, bulletinPdf?.id, ...images.map((file) => file.id)].filter((id): id is number => id !== undefined))
  const otherAttachments = post.attachments.filter((file) => !usedIds.has(file.id))

  return (
    <article className="py-14 md:py-20">
      <div className={cn("mx-auto px-4", isBulletin ? "max-w-4xl" : "max-w-3xl")}>
        <Button render={<Link href={listHref} />} nativeButton={false} variant="ghost" size="sm" className="mb-6">
          <>
            <ArrowLeft className="mr-1 h-4 w-4" />
            목록으로
          </>
        </Button>

        <p className="text-sm font-semibold text-primary">{post.category}</p>
        <h1 className="mt-2 text-balance break-keep font-serif text-2xl sm:text-3xl font-bold text-foreground md:text-4xl">
          {post.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-6 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <User className="h-4 w-4" />
            {post.authorName}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {new Date(post.createdAt).toLocaleDateString("ko-KR")}
          </span>
          <span>조회 {post.views.toLocaleString("ko-KR")}</span>
        </div>

        {post.locked && <BoardUnlockForm lockKey={post.category} returnTo={`/community/${post.id}`} label={`${post.category} 게시판 비밀번호`} error={unlock} />}
        {post.content && <div className="mt-8 whitespace-pre-line leading-relaxed text-foreground">{post.content}</div>}
        {inlineImages.length > 0 && (
          <div className="mt-8 space-y-6">
            {inlineImages.map((file) => (
              // eslint-disable-next-line @next/next/no-img-element -- R2 files of unknown size; resized by Cloudflare
              <img key={file.id} src={post.protectedBoard ? file.url : cloudflareLoader({ src: file.url, width: 1600 })} alt={file.name.replace(/\.[^.]+$/, "")} loading="lazy" className="mx-auto h-auto w-full max-w-3xl border border-border" />
            ))}
          </div>
        )}
        {bulletinHtml && (
          <div className="mt-8">
            <div className="mb-2 flex justify-end">
              <a href={bulletinHtml.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <ExternalLink className="size-4" />새 창에서 보기
              </a>
            </div>
            {/* sandbox without allow-same-origin: the file's scripts run but can't touch this site (route.ts also sends a CSP sandbox). */}
            <iframe src={bulletinHtml.url} title={post.title} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" className="h-[85vh] w-full border border-border bg-white shadow-sm" />
          </div>
        )}
        {(bulletinPdf || bulletinImages.length > 0) && (
          <BulletinViewer title={post.title} pdf={bulletinPdf ?? null} images={bulletinImages} unoptimized={post.protectedBoard} className="mt-8 h-[80vh] border border-border shadow-sm" />
        )}
        {otherAttachments.length > 0 && <div className="mt-10 space-y-2 border-t pt-6"><h2 className="font-semibold">첨부파일</h2>{otherAttachments.map(file => <a key={file.id} href={file.url} download className="flex items-center gap-2 border p-3 text-sm hover:bg-secondary"><Download className="size-4"/>{file.name} <span className="ml-auto text-muted-foreground">{Math.ceil(file.size / 1024)}KB</span></a>)}</div>}

        {(next || prev) && (
          <div className="mt-12 divide-y divide-border border border-border">
            {next && (
              <Link href={`/community/${next.id}`} className="flex items-center gap-3 px-5 py-4 text-sm transition hover:bg-secondary">
                <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 font-medium text-muted-foreground">다음글</span>
                <span className="truncate text-foreground">{next.title}</span>
              </Link>
            )}
            {prev && (
              <Link href={`/community/${prev.id}`} className="flex items-center gap-3 px-5 py-4 text-sm transition hover:bg-secondary">
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 font-medium text-muted-foreground">이전글</span>
                <span className="truncate text-foreground">{prev.title}</span>
              </Link>
            )}
          </div>
        )}

        <div className="mt-6 text-center">
          <Button render={<Link href={listHref} />} nativeButton={false} variant="outline">
            <>
              <List className="mr-1.5 size-4" /> 목록으로
            </>
          </Button>
        </div>
      </div>
    </article>
  )
}
