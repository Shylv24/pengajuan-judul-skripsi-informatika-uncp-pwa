export const ADMIN_QUEUE_PAGE_SIZE = 20

export async function readAdminQueue<T>(
  readPage: (page: { offset: number; limit: number }) => Promise<T[]>,
): Promise<T[]> {
  const limit = 200
  const rows: T[] = []
  for (let offset = 0; ; offset += limit) {
    const page = await readPage({ offset, limit })
    rows.push(...page)
    if (page.length < limit) return rows
  }
}
