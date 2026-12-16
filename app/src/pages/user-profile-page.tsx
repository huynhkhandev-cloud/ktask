import { useParams } from 'react-router'
import { MemberScorePanel } from '../features/analytics'
import { UserProfilePanel } from '../features/workspaces'

export function UserProfilePage() {
  const { userId = '' } = useParams()
  return (
    <UserProfilePanel>
      <MemberScorePanel key={userId} userId={userId} />
    </UserProfilePanel>
  )
}
