import { Star } from 'lucide-react';

type Review = { id: string; name: string; rating: number; text: string };
const storageKey = 'sage-landing-reviews-v1';

function readReviews(): Review[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((item): item is Review => item && typeof item.id === 'string' &&
      typeof item.name === 'string' && typeof item.text === 'string' &&
      Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 5);
  } catch { return []; }
}

function RatingDistribution({ reviews }: { reviews: Review[] }) {
  const example = reviews.length === 0;
  const counts = example
    ? [1, 2, 1, 14, 32]
    : [1, 2, 3, 4, 5].map(stars => reviews.filter(review => review.rating === stars).length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const average = counts.reduce((sum, count, index) => sum + count * (index + 1), 0) / total;

  return <div className="rating-distribution" data-reveal="up">
    <div className="rating-distribution-summary">
      <h3>Rating breakdown</h3>
      <div className="rating-average"><Star size={22} fill="currentColor" aria-hidden="true"/> {average.toFixed(1)} <span>/ 5</span></div>
      <p>{example ? 'Example distribution · ' : ''}{total} ratings</p>
    </div>
    <ol className="rating-bars" aria-label={example ? 'Example rating distribution' : 'Local rating distribution'}>
      {[5, 4, 3, 2, 1].map(stars => {
        const count = counts[stars - 1];
        const percent = Math.round(count / total * 100);
        return <li key={stars}>
          <span className="rating-bar-label">{stars} <Star size={14} fill="currentColor" aria-hidden="true"/></span>
          <span className="rating-bar-track" aria-hidden="true"><span style={{ width: `${percent}%` }}/></span>
          <span className="rating-bar-percent">{percent}%</span>
        </li>;
      })}
    </ol>
  </div>;
}

export function Reviews() {
  const reviews = readReviews();
  return <section className="landing-reviews" id="reviews" aria-labelledby="reviews-title">
    <div className="landing-reviews-inner">
      <div data-reveal="up">
        <div className="landing-eyebrow"><span/> Past ratings</div>
        <h2 id="reviews-title">Reviews</h2>
        <p className="reviews-note">A look at ratings for Sage.</p>
      </div>
      <RatingDistribution reviews={reviews}/>
    </div>
  </section>;
}
