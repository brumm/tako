import { format } from 'timeago.js'
import type { BlameRange } from '../lib/blame'
import { getRecencyColor } from '../lib/recency'
import { truncateStyle } from '../lib/truncate-style'

export const BlameGutter = ({
  ranges,
  lineCount,
  lineHeight,
}: {
  ranges: BlameRange[]
  lineCount: number
  lineHeight: number
}) => (
  <div
    className="flex-shrink-0 overflow-hidden"
    style={{ position: 'relative', width: 280, height: lineCount * lineHeight }}
  >
    {ranges.map(({ start, end, commit }) => (
      <div
        key={start}
        className="d-flex flex-items-start gap-2 px-2 width-full"
        style={{
          position: 'absolute',
          top: (start - 1) * lineHeight,
          height: (end - start + 1) * lineHeight,
          backgroundColor: getRecencyColor(commit.date),
          boxShadow: 'inset 0 1px 0 var(--borderColor-muted)',
        }}
      >
        <img
          className="avatar circle flex-shrink-0"
          loading="lazy"
          src={commit.avatarUrl}
          alt=""
          title={commit.author}
          width="14"
          height="14"
          style={{ marginTop: 3 }}
        />
        <a
          href={commit.url}
          title={commit.title}
          className="Link--secondary flex-auto min-width-0"
          style={truncateStyle}
        >
          {commit.title}
        </a>
        <span className="color-fg-muted no-wrap flex-shrink-0">
          {format(commit.date)}
        </span>
      </div>
    ))}
  </div>
)
