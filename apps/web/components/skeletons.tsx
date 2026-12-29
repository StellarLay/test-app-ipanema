import { Skeleton } from '@mantine/core'

const Rows = ({ count, height, className }: { count: number; height: number; className?: string }) => {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} radius="lg" />
      ))}
    </div>
  )
}

export const ScreenSkeleton = ({ page }: { page: string }) => {
  return (
    <div role="status" aria-label="Загрузка" className="motion-reduce:[&_*]:animate-none">
      {page === 'auth' ? (
        <div className="mx-auto my-6 grid max-w-5xl overflow-hidden rounded-3xl bg-white md:my-12 md:grid-cols-2">
          <Skeleton className="h-40 md:h-[530px]" radius={0} />
          <div className="grid gap-5 self-center px-6 py-9 md:px-12">
            <Skeleton height={36} width="70%" />
            <Skeleton height={18} width="90%" />
            <Rows count={3} height={44} className="mt-4 grid gap-5" />
          </div>
        </div>
      ) : page === 'public' ? (
        <div className="mx-auto max-w-5xl">
          <Skeleton className="mb-5 h-29 sm:h-38" radius="xl" />
          <div className="grid gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
            <Rows count={5} height={46} className="hidden gap-3 rounded-2xl bg-white p-4 md:grid" />
            <div className="rounded-2xl bg-white p-5">
              <Skeleton height={38} width="60%" />
              <Rows count={7} height={50} className="my-5 grid grid-cols-7 gap-2" />
              <Rows count={12} height={62} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" />
            </div>
          </div>
        </div>
      ) : page === 'calendar' ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <Skeleton width={230} height={50} />
            <Skeleton className="max-w-full" width={470} height={36} />
          </div>
          <Rows count={7} height={50} className="mb-5 grid grid-cols-7 gap-2" />
          <Rows count={5} height={98} className="grid gap-3 md:hidden" />
          <div className="hidden overflow-hidden rounded-2xl bg-white md:block">
            <Skeleton height={42} radius={0} />
            {Array.from({ length: 7 }, (_, index) => (
              <div key={index} className="flex h-16 items-center gap-8 border-t border-slate-100 px-4">
                <Skeleton height={30} width={110} />
                <Skeleton height={42} width="14%" className={index % 2 ? 'ml-[25%]' : 'ml-[8%]'} />
                <Skeleton height={42} width="10%" className="ml-[20%]" />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className={page === 'account' ? 'mx-auto max-w-3xl' : ''}>
          <Skeleton height={32} width={210} className="mb-5" />
          <Rows
            count={6}
            height={page === 'halls' ? 154 : 104}
            className={page === 'halls' ? 'grid gap-4 md:grid-cols-2 xl:grid-cols-3' : 'grid gap-3'}
          />
        </div>
      )}
    </div>
  )
}
