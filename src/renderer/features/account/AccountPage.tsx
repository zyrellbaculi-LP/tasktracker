/** Account screen (PLAN 7.4): "Your profile" beside "Settings". */
import { ProfileCard } from './ProfileCard'
import { SettingsCard } from './SettingsCard'

export function AccountPage() {
  return (
    <div className="flex h-full min-h-0 gap-6 px-7 py-6">
      <ProfileCard />
      <SettingsCard />
    </div>
  )
}
