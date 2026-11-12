import { FileText, Pin, Save } from "lucide-react"
import { createPost, deletePost, updatePost } from "@/app/actions/posts"
import { BoardPasswordPanel } from "@/components/admin/board-password-panel"
import { CompressedFileInput } from "@/components/admin/compressed-file-input"
import { ConfirmDeleteButton } from "@/components/admin/confirm-delete-button"
import { SubmitButton } from "@/components/admin/submit-button"
import { Pagination } from "@/components/pagination"
import { accessOptions } from "@/lib/access"
import { getBoardLocks, getPosts, getPostsCount } from "@/lib/queries"

const categories = ["교회소식", "공지사항", "새가족소개", "새가족반", "주보", "가정예배순서지", "봉사 섬김이", "자료실"]
const PAGE_SIZE = 20

const fieldClass =
  "h-11 rounded-md border border-border bg-white px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/40"
const textareaClass =
  "rounded-md border border-border bg-white p-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/40"

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string }>
}) {
  const { page: pageParam, category: categoryParam } = await searchParams
  const category = categoryParam && categories.includes(categoryParam) ? categoryParam : undefined
  const page = Math.max(1, Number(pageParam) || 1)
  const [items, total, locks] = await Promise.all([
    getPosts(category, PAGE_SIZE, (page - 1) * PAGE_SIZE),
    getPostsCount(category),
    getBoardLocks(),
  ])
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  function hrefFor(p: number) {
    const params = new URLSearchParams()
    if (category) params.set("category", category)
    if (p > 1) params.set("page", String(p))
    const qs = params.toString()
    return qs ? `/admin/posts?${qs}` : "/admin/posts"
  }

  return (
    <>
      <div className="border-b border-border pb-6">
        <p className="text-sm font-semibold text-primary">POST MANAGEMENT</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">게시글 관리</h1>
        <p className="mt-2 text-sm text-muted-foreground">교회 소식, 공지사항, 자료실 게시글을 등록하고 수정합니다.</p>
      </div>

      <form action={createPost} className="mt-8 rounded-lg border border-border bg-white p-6 shadow-sm">
        <input type="hidden" name="returnTo" value={hrefFor(1)} />
        <div className="grid gap-4 md:grid-cols-2">
          <input name="title" required placeholder="제목" className={`${fieldClass} md:col-span-2`} />
          <select name="category" defaultValue={category ?? categories[0]} className={fieldClass}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select name="visibility" className={fieldClass}>
            {accessOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <textarea
            name="content"
            required
            rows={8}
            placeholder="내용을 입력해 주세요. 봉사 신청 게시판은 구글폼 링크를 넣으면 제목 클릭 시 바로 이동합니다."
            className={`${textareaClass} md:col-span-2`}
          />
          <label className="grid gap-2 text-sm font-medium text-foreground md:col-span-2">
            첨부파일 <span className="font-normal text-muted-foreground">이미지, PDF, MP3, M4A / 파일당 20MB</span>
            <CompressedFileInput name="files" multiple accept="image/*,application/pdf,audio/mpeg,audio/mp4,text/html,.html,.htm" className="rounded-md border border-border p-3" />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm">
            <input type="checkbox" name="pinned" className="size-4" /> 상단 고정
          </label>
          <SubmitButton className="h-10 px-4" pendingLabel="등록 중...">
            <FileText className="size-4" />
            게시글 등록
          </SubmitButton>
        </div>
      </form>

      <BoardPasswordPanel
        adminPage="/admin/posts"
        boards={categories.map((c) => ({ key: c, label: c }))}
        locks={locks}
        note="설정한 게시판은 관리자 외 모두 비밀번호를 입력해야 글 내용·첨부를 볼 수 있습니다. 제목은 목록에 보입니다."
      />

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-lg font-bold text-foreground">등록된 게시글</h2>
          <span className="text-xs text-muted-foreground">총 {total}개</span>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <a
            href="/admin/posts"
            className={`flex h-8 items-center rounded-full px-3 text-xs font-semibold transition ${
              !category ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-accent"
            }`}
          >
            전체
          </a>
          {categories.map((c) => (
            <a
              key={c}
              href={`/admin/posts?category=${encodeURIComponent(c)}`}
              className={`flex h-8 items-center rounded-full px-3 text-xs font-semibold transition ${
                c === category ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-accent"
              }`}
            >
              {c}
            </a>
          ))}
        </div>
        <div className="space-y-4">
          {items.map((item) => (
            <details key={item.id} className="overflow-hidden rounded-lg border border-border bg-white shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-muted px-5 py-4">
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-semibold text-foreground">
                    {item.pinned && <Pin className="size-4 text-primary" />}
                    <span className="truncate">{item.title}</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {item.category} / {accessOptions.find(([value]) => value === item.visibility)?.[1] ?? "전체 공개"}
                  </span>
                </span>
              </summary>
              <div className="grid gap-4 p-5">
                <form action={updatePost.bind(null, item.id)} className="grid gap-3 md:grid-cols-2">
                  <input type="hidden" name="returnTo" value={hrefFor(page)} />
                  <input name="title" required defaultValue={item.title} className={`${fieldClass} md:col-span-2`} />
                  <select name="category" defaultValue={item.category} className={fieldClass}>
                    {categories.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  <select name="visibility" defaultValue={item.visibility} className={fieldClass}>
                    {accessOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <textarea name="content" required rows={6} defaultValue={item.content} className={`${textareaClass} md:col-span-2`} />
                  <label className="flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm">
                    <input type="checkbox" name="pinned" defaultChecked={item.pinned} className="size-4" /> 상단 고정
                  </label>
                  <div className="flex items-center justify-end">
                    <SubmitButton size="sm" pendingLabel="저장 중...">
                      <Save className="size-4" />
                      수정 저장
                    </SubmitButton>
                  </div>
                </form>
                <form action={deletePost.bind(null, item.id)} className="flex justify-end border-t border-border pt-4">
                  <input type="hidden" name="returnTo" value={hrefFor(1)} />
                  <ConfirmDeleteButton confirmMessage={`'${item.title}' 게시글을 삭제하시겠습니까?`} />
                </form>
              </div>
            </details>
          ))}
        </div>
        <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
      </section>
    </>
  )
}
