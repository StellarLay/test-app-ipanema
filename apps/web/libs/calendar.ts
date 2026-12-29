export const companyCalendarKey = (companyId: string, day: string) =>
  '/companies/' + companyId + '/calendar?day=' + day

export const publicCalendarKey = (slug: string, day: string) => '/public/' + slug + '?day=' + day
