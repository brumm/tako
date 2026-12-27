import { useMostRecentRepoCommitQuery } from '../hooks/useMostRecentRepoCommitQuery'
import { CollapseAllButton } from './CollapseAllButton'
import { CompareButton } from './CompareButton'
import { Finder } from './Finder'
import { HistoryIcon } from './icons'
import { useTako } from './Tako'

export const LatestRepoCommit = () => {
  const { repository } = useTako()
  const mostRecentCommitQuery = useMostRecentRepoCommitQuery()
  const mostRecentRepoCommit = mostRecentCommitQuery.data

  if (mostRecentCommitQuery.isLoading || !mostRecentRepoCommit) {
    return null
  }

  const commitUrl = `/${repository.owner}/${repository.repo}/commit/${mostRecentRepoCommit.sha}`
  const commitsUrl = `/${repository.owner}/${repository.repo}/commits/${repository.ref}/`
  const authorUrl = mostRecentRepoCommit.author?.login
    ? `/${mostRecentRepoCommit.author.login}`
    : null

  const [commitMessageTitle] = mostRecentRepoCommit.commit.message.split('\n')

  return (
    <div
      className="d-flex flex-items-center gap-2 p-2 pl-3 bgColor-muted f5"
      style={{
        borderBottom: 'var(--borderWidth-thin) solid var(--borderColor-muted)',
      }}
    >
      <div className="d-flex flex-items-center gap-2 flex-auto min-width-0">
        {mostRecentRepoCommit.author && authorUrl && (
          <>
            <a href={authorUrl} className="d-flex flex-shrink-0">
              <img
                className="avatar circle"
                alt={mostRecentRepoCommit.author.login}
                width="20"
                height="20"
                src={mostRecentRepoCommit.author.avatar_url}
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
        <span className="Truncate d-none d-sm-flex">
          <a href={commitUrl} className="Truncate-text Link--secondary">
            {commitMessageTitle}
          </a>
        </span>
      </div>
      <Finder sha={mostRecentRepoCommit.sha} />
      <CompareButton />
      <a
        href={commitsUrl}
        className="d-none d-lg-flex flex-items-center gap-1 flex-shrink-0 Link--primary text-bold no-wrap"
      >
        <HistoryIcon />
        {mostRecentRepoCommit.totalCommitCount} Commits
      </a>
      <CollapseAllButton />
    </div>
  )
}
