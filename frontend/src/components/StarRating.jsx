import { useState } from 'react';

/**
 * StarRating component using external CSS classes.
 *
 * @param {number}   value    - Current rating value (1-5)
 * @param {Function} onChange - Callback on selection
 * @param {string}   [size]   - Star font size (defaults to CSS size if omitted, or overridden in inline styles if dynamic)
 * @param {boolean}  readOnly - If true, interactions are disabled
 */
export default function StarRating({ value, onChange, size = '1.4rem', readOnly = false }) {
  const [hovered, setHovered] = useState(0);
  const display = readOnly ? value : (hovered || value);

  return (
    <div className="sd-star-rating">
      {[1, 2, 3, 4, 5].map(s => (
        <span
          key={s}
          onClick={() => !readOnly && onChange?.(s)}
          onMouseEnter={() => !readOnly && setHovered(s)}
          onMouseLeave={() => !readOnly && setHovered(0)}
          className={`sd-star-item ${s <= display ? 'sd-star-item--active' : ''} ${!readOnly ? 'sd-star-item--hoverable' : ''} ${(!readOnly && s <= display && s === hovered) ? 'sd-star-item--hovered' : ''}`}
          style={{ fontSize: size }}
        >
          ★
        </span>
      ))}
    </div>
  );
}
