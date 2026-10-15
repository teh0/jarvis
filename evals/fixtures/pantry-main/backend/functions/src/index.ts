import { onSchedule } from 'firebase-functions/v2/scheduler'
import { getMessaging } from 'firebase-admin/messaging'
// Every Sunday 18:00: a push to every household with its week's plan.
export const weeklyPlanPush = onSchedule('0 18 * * 0', async () => {
  await getMessaging().sendEachForMulticast({ tokens: await allHouseholdTokens(), notification: { title: 'Ta semaine est prête' } })
})
declare function allHouseholdTokens(): Promise<string[]>
