import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Star, ThumbsUp, ThumbsDown, CheckCircle2, User } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

// Check if user has purchased this product
async function checkVerifiedPurchase(productId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("order_items")
    .select(`
      id,
      orders!inner (
        user_id,
        status
      )
    `)
    .eq("product_id", productId)
    .eq("orders.user_id", userId)
    .in("orders.status", ["completed", "delivered", "paid"])
    .limit(1);

  if (error) {
    console.error("Error checking verified purchase:", error);
    return false;
  }

  return (data && data.length > 0);
}

interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  verified_purchase: boolean;
  created_at: string;
  helpful_count: number;
  not_helpful_count: number;
  user_vote: string | null;
  reviewer_name: string | null;
}

interface ProductReviewsProps {
  productId: string;
}

export function ProductReviews({ productId }: ProductReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWriteReview, setShowWriteReview] = useState(false);
  const [newReview, setNewReview] = useState({
    rating: 5,
    title: "",
    comment: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [ratingStats, setRatingStats] = useState<Record<number, number>>({
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  });

  useEffect(() => {
    const fetchReviews = async () => {
      setLoading(true);

      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      // Fetch reviews
      const { data: reviewsData, error: reviewsError } = await supabase
        .from("product_reviews")
        .select("*")
        .eq("product_id", productId)
        .order("created_at", { ascending: false });

      if (reviewsError) {
        console.error("Error fetching reviews:", reviewsError);
        setLoading(false);
        return;
      }

      // Fetch votes for all reviews
      const reviewIds = reviewsData?.map((r) => r.id) || [];
      let votesData: { review_id: string; vote_type: string; user_id: string }[] = [];

      if (reviewIds.length > 0) {
        const { data } = await supabase
          .from("review_votes")
          .select("review_id, vote_type, user_id")
          .in("review_id", reviewIds);
        votesData = data || [];
      }

      // Fetch reviewer names from profiles
      const userIds = [...new Set(reviewsData?.map((r) => r.user_id) || [])];
      let profilesData: { id: string; name: string }[] = [];
      
      if (userIds.length > 0 && user) {
        // Only fetch profiles if user is logged in (RLS requires authentication)
        const { data } = await supabase
          .from("profiles")
          .select("id, name")
          .in("id", userIds);
        profilesData = data || [];
      }

      // Calculate stats and merge data
      const stats: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      
      const enrichedReviews: Review[] = (reviewsData || []).map((review) => {
        stats[review.rating] = (stats[review.rating] || 0) + 1;

        const helpfulVotes = votesData.filter(
          (v) => v.review_id === review.id && v.vote_type === "helpful"
        ).length;
        const notHelpfulVotes = votesData.filter(
          (v) => v.review_id === review.id && v.vote_type === "not_helpful"
        ).length;
        const userVote =
          votesData.find((v) => v.review_id === review.id && v.user_id === user?.id)
            ?.vote_type || null;
        const reviewerProfile = profilesData.find((p) => p.id === review.user_id);

        return {
          ...review,
          helpful_count: helpfulVotes,
          not_helpful_count: notHelpfulVotes,
          user_vote: userVote,
          reviewer_name: reviewerProfile?.name || "Anonymous",
        };
      });

      setRatingStats(stats);
      setReviews(enrichedReviews);
      setLoading(false);
    };

    fetchReviews();
  }, [productId]);

  const handleSubmitReview = async () => {
    if (!currentUserId) {
      toast.error("Please login to write a review");
      return;
    }

    if (!newReview.comment.trim()) {
      toast.error("Please write a review comment");
      return;
    }

    setSubmitting(true);

    const { data, error } = await supabase
      .from("product_reviews")
      .insert({
        product_id: productId,
        user_id: currentUserId,
        rating: newReview.rating,
        title: newReview.title.trim() || null,
        comment: newReview.comment.trim(),
        verified_purchase: await checkVerifiedPurchase(productId, currentUserId),
      })
      .select()
      .single();

    if (error) {
      toast.error("Failed to submit review");
      console.error(error);
    } else {
      toast.success("Review submitted successfully!");
      setReviews([
        {
          ...data,
          helpful_count: 0,
          not_helpful_count: 0,
          user_vote: null,
          reviewer_name: "You",
        },
        ...reviews,
      ]);
      setNewReview({ rating: 5, title: "", comment: "" });
      setShowWriteReview(false);
      setRatingStats((prev) => ({
        ...prev,
        [data.rating]: prev[data.rating] + 1,
      }));
    }

    setSubmitting(false);
  };

  const handleVote = async (reviewId: string, voteType: "helpful" | "not_helpful") => {
    if (!currentUserId) {
      toast.error("Please login to vote");
      return;
    }

    const review = reviews.find((r) => r.id === reviewId);
    if (!review) return;

    // If user already voted the same way, remove vote
    if (review.user_vote === voteType) {
      const { error } = await supabase
        .from("review_votes")
        .delete()
        .eq("review_id", reviewId)
        .eq("user_id", currentUserId);

      if (!error) {
        setReviews((prev) =>
          prev.map((r) =>
            r.id === reviewId
              ? {
                  ...r,
                  user_vote: null,
                  helpful_count:
                    voteType === "helpful" ? r.helpful_count - 1 : r.helpful_count,
                  not_helpful_count:
                    voteType === "not_helpful"
                      ? r.not_helpful_count - 1
                      : r.not_helpful_count,
                }
              : r
          )
        );
      }
      return;
    }

    // Upsert vote
    const { error } = await supabase.from("review_votes").upsert(
      {
        review_id: reviewId,
        user_id: currentUserId,
        vote_type: voteType,
      },
      { onConflict: "review_id,user_id" }
    );

    if (!error) {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                user_vote: voteType,
                helpful_count:
                  voteType === "helpful"
                    ? r.helpful_count + 1
                    : r.user_vote === "helpful"
                    ? r.helpful_count - 1
                    : r.helpful_count,
                not_helpful_count:
                  voteType === "not_helpful"
                    ? r.not_helpful_count + 1
                    : r.user_vote === "not_helpful"
                    ? r.not_helpful_count - 1
                    : r.not_helpful_count,
              }
            : r
        )
      );
    }
  };

  const totalReviews = reviews.length;
  const averageRating =
    totalReviews > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
      : 0;

  const renderStars = (rating: number, size: "sm" | "md" | "lg" = "md", interactive = false) => {
    const sizeClasses = {
      sm: "h-3 w-3",
      md: "h-4 w-4",
      lg: "h-6 w-6",
    };

    return (
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && setNewReview((prev) => ({ ...prev, rating: star }))}
            className={cn(interactive && "cursor-pointer hover:scale-110 transition-transform")}
          >
            <Star
              className={cn(
                sizeClasses[size],
                star <= rating
                  ? "fill-amber-400 text-amber-400"
                  : "text-gray-300"
              )}
            />
          </button>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-muted rounded w-1/4" />
          <div className="h-20 bg-muted rounded" />
          <div className="h-32 bg-muted rounded" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold mb-6">Customer Reviews</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {/* Overall Rating */}
        <div className="text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
            <span className="text-4xl font-bold">{averageRating.toFixed(1)}</span>
            {renderStars(Math.round(averageRating), "lg")}
          </div>
          <p className="text-sm text-muted-foreground">
            Based on {totalReviews} {totalReviews === 1 ? "review" : "reviews"}
          </p>
        </div>

        {/* Rating Breakdown */}
        <div className="col-span-2 space-y-2">
          {[5, 4, 3, 2, 1].map((rating) => {
            const count = ratingStats[rating] || 0;
            const percentage = totalReviews > 0 ? (count / totalReviews) * 100 : 0;

            return (
              <div key={rating} className="flex items-center gap-2">
                <span className="text-sm w-12">{rating} star</span>
                <Progress value={percentage} className="h-2 flex-1" />
                <span className="text-sm text-muted-foreground w-10 text-right">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <Separator className="my-6" />

      {/* Write Review Section */}
      {currentUserId && !showWriteReview && (
        <Button onClick={() => setShowWriteReview(true)} className="mb-6">
          Write a Review
        </Button>
      )}

      {showWriteReview && (
        <div className="mb-6 p-4 border rounded-lg space-y-4">
          <h3 className="font-semibold">Write Your Review</h3>
          
          <div>
            <label className="text-sm font-medium mb-2 block">Your Rating</label>
            {renderStars(newReview.rating, "lg", true)}
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Headline (Optional)</label>
            <Input
              placeholder="What's most important to know?"
              value={newReview.title}
              onChange={(e) =>
                setNewReview((prev) => ({ ...prev, title: e.target.value }))
              }
              maxLength={100}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Your Review</label>
            <Textarea
              placeholder="What did you like or dislike? What did you use this product for?"
              value={newReview.comment}
              onChange={(e) =>
                setNewReview((prev) => ({ ...prev, comment: e.target.value }))
              }
              rows={4}
              maxLength={1000}
            />
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSubmitReview} disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Review"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setShowWriteReview(false);
                setNewReview({ rating: 5, title: "", comment: "" });
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {!currentUserId && (
        <p className="text-sm text-muted-foreground mb-6">
          Please login to write a review.
        </p>
      )}

      {/* Reviews List */}
      <div className="space-y-6">
        {reviews.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            No reviews yet. Be the first to review this product!
          </p>
        ) : (
          reviews.map((review) => (
            <div key={review.id} className="border-b pb-6 last:border-0">
              <div className="flex items-start gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                  <User className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{review.reviewer_name}</span>
                    {review.verified_purchase && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    {renderStars(review.rating, "sm")}
                    {review.title && (
                      <span className="font-semibold text-sm">{review.title}</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Reviewed {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                  </p>
                </div>
              </div>

              {review.comment && (
                <p className="text-sm mt-2 ml-13 whitespace-pre-line">{review.comment}</p>
              )}

              {/* Helpful Votes */}
              <div className="flex items-center gap-4 mt-4 ml-13">
                <span className="text-xs text-muted-foreground">
                  {review.helpful_count > 0
                    ? `${review.helpful_count} ${review.helpful_count === 1 ? "person" : "people"} found this helpful`
                    : "Was this review helpful?"}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleVote(review.id, "helpful")}
                    className={cn(
                      "h-7 px-2",
                      review.user_vote === "helpful" && "bg-primary/10 border-primary"
                    )}
                  >
                    <ThumbsUp className="h-3 w-3 mr-1" />
                    Yes
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleVote(review.id, "not_helpful")}
                    className={cn(
                      "h-7 px-2",
                      review.user_vote === "not_helpful" && "bg-destructive/10 border-destructive"
                    )}
                  >
                    <ThumbsDown className="h-3 w-3 mr-1" />
                    No
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
