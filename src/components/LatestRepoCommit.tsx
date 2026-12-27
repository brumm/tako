import { useMostRecentRepoCommitQuery } from '../hooks/useMostRecentRepoCommitQuery'
import { CollapseAllButton } from './CollapseAllButton'
import { CompareButton } from './CompareButton'
import { Finder } from './Finder'
import { HistoryIcon } from './icons'
import { useTako } from './Tako'

export const LatestRepoCommit = ({ commitCount }: { commitCount?: string }) => {
  const { repository } = useTako()
  const mostRecentCommitQuery = useMostRecentRepoCommitQuery()
  const mostRecentRepoCommit = mostRecentCommitQuery.data

  if (!mostRecentCommitQuery.isPending && !mostRecentRepoCommit) {
    return null
  }

  const commitsUrl = `/${repository.owner}/${repository.repo}/commits/${repository.ref}/`

  return (
    <div
      className="d-flex flex-items-center gap-2 bgColor-muted f5"
      style={{
        padding: '8px 8px 8px 16px',
        borderBottom: 'var(--borderWidth-thin) solid var(--borderColor-muted)',
      }}
    >
      <CollapseAllButton />
      <div className="d-flex flex-items-center gap-2 flex-auto min-width-0">
        {mostRecentRepoCommit?.author && (
          <>
            <a
              href={`/${mostRecentRepoCommit.author.login}`}
              className="d-flex flex-shrink-0"
            >
              <img
                className="avatar circle"
                alt={mostRecentRepoCommit.author.login}
                width="20"
                height="20"
                src={mostRecentRepoCommit.author.avatarUrl}
              />
            </a>
            <a
              href={`/${repository.owner}/${repository.repo}/commits?author=${mostRecentRepoCommit.author.login}`}
              className="Link--primary text-bold no-wrap"
            >
              {mostRecentRepoCommit.author.login}
            </a>
          </>
        )}
        {mostRecentRepoCommit && (
          <span className="Truncate d-none d-sm-flex">
            <a
              href={`/${repository.owner}/${repository.repo}/commit/${mostRecentRepoCommit.sha}`}
              className="Truncate-text Link--secondary"
            >
              {mostRecentRepoCommit.title}
            </a>
          </span>
        )}
      </div>
      <Finder sha={mostRecentRepoCommit?.sha} />
      <CompareButton />
      <a
        href={commitsUrl}
        className="d-none d-lg-flex flex-items-center gap-1 flex-shrink-0 Link--primary text-bold no-wrap"
      >
        <HistoryIcon />
        {mostRecentRepoCommit?.totalCommitCount ?? commitCount} Commits
      </a>
    </div>
  )
}
