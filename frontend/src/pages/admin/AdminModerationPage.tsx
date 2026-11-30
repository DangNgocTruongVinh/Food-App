import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookPlus, Eye, EyeOff, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { getApiError } from "../../api/client";
import { AdminPager } from "../../components/admin/AdminListParts";
import MemberRecipeCard from "../../components/community/MemberRecipeCard";
import PostImages from "../../components/community/PostImages";
import RecipeAttachmentCard from "../../components/community/RecipeAttachmentCard";
import { Button, ButtonLink, Card, ChoiceGroup, EmptyState, ErrorState, LoadingState, Skeleton, Tag, Toast, useConfirm } from "../../components/ui";
import type { ModerationFilter, ModerationPost } from "../../features/admin/admin.api";
import {
  AI_REVIEW_SKIP_LABELS, deleteCommentConfirmText, deletePostConfirmText, postVisibilityConfirmText, vietnamTime,
} from "../../features/admin/admin-people.logic";
import { adminMutations, adminQueries, invalidateAdminQueries } from "../../features/admin/admin.queries";
import { communityRelativeTime } from "../../features/community/community.logic";

const PAGE_SIZE = 10;

function Time({ value }: { value: string }) {
  return <time className="ad-sub" dateTime={value} title={vietnamTime(value)}>{communityRelativeTime(value)}, {vietnamTime(value)}</time>;
}

/**
 * /admin/moderation: bài mới nhất (tác giả, thời gian thật, nội dung, ảnh, công thức, lượt thích, bình luận); ẩn/hiện hoặc xóa bài,
 * xóa bình luận; bài có công thức tự viết: "Chuyển thành công thức" (mở form tạo món điền sẵn).
 * Lọc "AI đánh dấu": bài AI cho là nghi vấn đang chờ duyệt, kèm lý do; "Duyệt bài" hoặc "Ẩn bài" (ghi nhật ký). AI không xóa bài.
 * Lọc "Chưa kiểm": bài đăng khi AI lỗi/quá giờ/chưa cấu hình, kèm lý do; máy chủ tự kiểm lại mỗi 15 phút.
 */
const FILTER_OPTIONS: ReadonlyArray<readonly [ModerationFilter, string]> = [["all", "Tất cả bài"], ["ai", "AI đánh dấu"], ["skipped", "Chưa kiểm"]];
const EMPTY_MESSAGES: Record<ModerationFilter, string> = {
  all: "Cộng đồng chưa có bài viết nào để kiểm duyệt.",
  ai: "Không có bài nào AI đánh dấu đang chờ duyệt.",
  skipped: "Không có bài nào AI chưa kiểm.",
};
export default function AdminModerationPage() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ModerationFilter>("all");
  const [toast, setToast] = useState("");
  const [actionError, setActionError] = useState("");
  const clearToast = useCallback(() => setToast(""), []);
  const list = useQuery(adminQueries.moderation({ page, pageSize: PAGE_SIZE, filter }));
  const review = useMutation({ ...adminMutations.reviewPost(), onSuccess: () => invalidateAdminQueries(queryClient) });
  const removePost = useMutation({ ...adminMutations.deletePost(), onSuccess: () => invalidateAdminQueries(queryClient) });
  const removeComment = useMutation({ ...adminMutations.deleteComment(), onSuccess: () => invalidateAdminQueries(queryClient) });
  const visibility = useMutation({ ...adminMutations.setPostVisibility(), onSuccess: () => invalidateAdminQueries(queryClient) });

  const toggleHidden = async (post: ModerationPost) => {
    setActionError("");
    if (!(await confirm({ ...postVisibilityConfirmText(post), tone: post.hidden ? undefined : "danger" }))) return;
    visibility.mutate({ postId: post.id, hidden: !post.hidden }, {
      onSuccess: () => setToast(post.hidden ? `Đã hiện lại bài của ${post.author.name}.` : `Đã ẩn bài của ${post.author.name}.`),
      onError: (error) => setActionError(`Chưa đổi được trạng thái bài: ${getApiError(error)}`),
    });
  };

  /** Bài AI đánh dấu: Duyệt (không cần xác nhận, chỉ cho hiện bài) hoặc Ẩn (xác nhận như "Ẩn bài"). */
  const reviewPost = async (post: ModerationPost, decision: "approve" | "hide") => {
    setActionError("");
    if (decision === "hide" && !(await confirm({ ...postVisibilityConfirmText(post), tone: "danger" }))) return;
    review.mutate({ postId: post.id, decision }, {
      onSuccess: () => setToast(decision === "approve" ? `Đã duyệt bài của ${post.author.name}.` : `Đã ẩn bài của ${post.author.name}.`),
      onError: (error) => setActionError(`Chưa xử lý được bài: ${getApiError(error)}`),
    });
  };

  const deletePost = async (post: ModerationPost) => {
    setActionError("");
    if (!(await confirm({ ...deletePostConfirmText(post), tone: "danger" }))) return;
    removePost.mutate(post.id, {
      onSuccess: () => setToast(`Đã xóa bài của ${post.author.name}.`),
      onError: (error) => setActionError(`Chưa xóa được bài: ${getApiError(error)}`),
    });
  };
  const deleteComment = async (comment: ModerationPost["comments"][number]) => {
    setActionError("");
    if (!(await confirm({ ...deleteCommentConfirmText(comment), tone: "danger" }))) return;
    removeComment.mutate(comment.id, {
      onSuccess: () => setToast(`Đã xóa bình luận của ${comment.author.name}.`),
      onError: (error) => setActionError(`Chưa xóa được bình luận: ${getApiError(error)}`),
    });
  };

  const data = list.data;
  return (
    <section className="ad-section" aria-labelledby="ad-moderation-title">
      <h2 id="ad-moderation-title" className="ad-section__title">Kiểm duyệt cộng đồng</h2>
      <ChoiceGroup
        legend="Hiển thị" name="moderation-filter" options={FILTER_OPTIONS} value={filter}
        onChange={(value) => { setFilter(value as ModerationFilter); setPage(1); }}
      />
      {actionError && <ErrorState message={actionError} />}
      {list.isLoading ? (
        <LoadingState label="Đang tải bài viết">{[0, 1].map((index) => <Skeleton key={index} kind="block" height={220} />)}</LoadingState>
      ) : list.isError || !data ? (
        <ErrorState message="Chưa tải được bài viết." onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : !data.items.length ? (
        <Card><EmptyState message={EMPTY_MESSAGES[filter]} /></Card>
      ) : (
        <>
          <ol className="ad-posts">
            {data.items.map((post) => (
              <li key={post.id}>
                <Card as="article" className="ad-post" aria-label={`Bài của ${post.author.name}`}>
                  <header className="ad-post__head">
                    <div className="ad-post__who">
                      <span className="ad-row__strong">{post.author.name}</span>
                      <span className="ad-sub">{post.author.email}</span>
                      <Time value={post.createdAt} />
                    </div>
                    <div className="ad-post__actions">
                      {post.memberRecipe && !post.promotedRecipe && (
                        <ButtonLink icon={<BookPlus />} to={`/admin/recipes/new?fromPost=${encodeURIComponent(post.id)}`}>Chuyển thành công thức</ButtonLink>
                      )}
                      {post.pendingReview ? (
                        <>
                          <Button
                            variant="primary" icon={<ShieldCheck />} busy={review.isPending && review.variables?.postId === post.id}
                            aria-label={`Duyệt bài của ${post.author.name}`} onClick={() => void reviewPost(post, "approve")}
                          >
                            Duyệt bài
                          </Button>
                          <Button icon={<EyeOff />} aria-label={`Ẩn bài AI đánh dấu của ${post.author.name}`} onClick={() => void reviewPost(post, "hide")}>
                            Ẩn bài
                          </Button>
                        </>
                      ) : (
                        <Button
                          icon={post.hidden ? <Eye /> : <EyeOff />}
                          busy={visibility.isPending && visibility.variables?.postId === post.id}
                          aria-label={`${post.hidden ? "Hiện lại" : "Ẩn"} bài của ${post.author.name}`}
                          onClick={() => void toggleHidden(post)}
                        >
                          {post.hidden ? "Hiện lại bài" : "Ẩn bài"}
                        </Button>
                      )}
                      <Button
                        variant="danger"
                        icon={<Trash2 />}
                        busy={removePost.isPending && removePost.variables === post.id}
                        aria-label={`Xóa bài của ${post.author.name}`}
                        onClick={() => void deletePost(post)}
                      >
                        Xóa bài
                      </Button>
                    </div>
                  </header>
                  {post.hidden && <p className="ad-sub"><Tag>Đã ẩn</Tag> Người khác không thấy bài này trên bảng tin.</p>}
                  {post.pendingReview ? (
                    <p className="ad-sub"><Tag>AI đánh dấu</Tag> Chờ duyệt: {post.aiReviewReason ?? "không rõ lý do"}. Người khác chưa thấy bài này.</p>
                  ) : post.aiReviewReason && <p className="ad-sub">AI từng đánh dấu: {post.aiReviewReason}</p>}
                  {post.aiReviewSkipReason && (
                    <p className="ad-sub">
                      <Tag>Chưa kiểm</Tag> AI chưa kiểm duyệt đủ: {AI_REVIEW_SKIP_LABELS[post.aiReviewSkipReason]}. Máy chủ sẽ tự kiểm lại.
                    </p>
                  )}
                  {post.content ? <p className="ad-post__content">{post.content}</p> : <p className="ad-sub">Bài không có chữ.</p>}
                  <PostImages images={post.images} authorName={post.author.name} />
                  {post.recipe && <RecipeAttachmentCard recipe={post.recipe} />}
                  {post.memberRecipe && (
                    <MemberRecipeCard recipe={post.memberRecipe} promoted={post.promotedRecipe} promotedHref={(id) => `/admin/recipes/${id}/edit`} />
                  )}
                  <p className="ad-post__stats"><span>{post.likeCount} lượt thích</span><span>{post.commentCount} bình luận</span></p>
                  {post.comments.length > 0 && (
                    <ul className="ad-comments" aria-label="Bình luận">
                      {post.comments.map((comment) => (
                        <li key={comment.id} className="ad-comment">
                          <div className="ad-comment__body">
                            <p className="ad-comment__head">
                              <span className="ad-row__strong">{comment.author.name}</span>
                              <span className="ad-sub">{comment.author.email}</span>
                              <Time value={comment.createdAt} />
                            </p>
                            <p className="ad-comment__text">{comment.content}</p>
                          </div>
                          <Button
                            variant="danger"
                            busy={removeComment.isPending && removeComment.variables === comment.id}
                            aria-label={`Xóa bình luận của ${comment.author.name}`}
                            onClick={() => void deleteComment(comment)}
                          >
                            Xóa
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </li>
            ))}
          </ol>
          <Card variant="flush" className="ad-posts__pager">
            <AdminPager
              label="Phân trang bài viết" summary={`${data.total} bài viết`}
              page={page} total={data.total} pageSize={PAGE_SIZE} onPageChange={setPage}
            />
          </Card>
        </>
      )}
      <Toast message={toast} onDone={clearToast} />
    </section>
  );
}
