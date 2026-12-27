export const validateToken = async (token: string) => {
  const response = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    return false
  }

  // Only classic tokens report scopes, fine-grained ones omit the header
  const scopes = response.headers.get('X-OAuth-Scopes')?.split(', ')
  return !scopes || scopes.includes('repo') || scopes.includes('public_repo')
}
