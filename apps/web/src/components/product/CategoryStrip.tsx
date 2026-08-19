import type { Category } from '@estore/types';
import { SmartImage } from '@estore/ui';

export interface CategoryStripProps {
  categories: Category[];
  activeSlug?: string | undefined;
  onSelect: (slug: string | undefined) => void;
}

/** Horizontal category rail shown above the Explore grid. */
export function CategoryStrip({ categories, activeSlug, onSelect }: CategoryStripProps) {
  return (
    <div className="cstrip u-scroll-x" role="group" aria-label="Browse categories">
      <button
        type="button"
        className="cstrip__item cstrip__item--all"
        data-active={!activeSlug ? 'true' : undefined}
        onClick={() => onSelect(undefined)}
      >
        <span className="cstrip__name">Everything</span>
        <span className="cstrip__meta">{categories.length} categories</span>
      </button>

      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          className="cstrip__item"
          data-active={activeSlug === category.slug ? 'true' : undefined}
          onClick={() => onSelect(activeSlug === category.slug ? undefined : category.slug)}
        >
          <span className="cstrip__thumb">
            <SmartImage
              src={category.image_url ?? `/placeholders/${category.slug}.svg`}
              alt=""
              ratio="1 / 1"
              cover
              placeholderLabel="CATEGORY"
              placeholderCaption={category.name}
            />
          </span>
          <span className="cstrip__name">{category.name}</span>
          {category.description ? (
            <span className="cstrip__meta u-truncate">{category.description}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
