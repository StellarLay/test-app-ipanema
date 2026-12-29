import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider, createTheme } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import 'dayjs/locale/ru'
import { BrowserRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { api } from './libs/api'
import { App } from './pages/$root'
import './index.css'

const theme = createTheme({
  primaryColor: 'iris',
  primaryShade: 6,
  colors: {
    iris: ['#f3f2ff', '#e7e5ff', '#d2ceff', '#b6afff', '#968aff', '#7565fb', '#5847e8', '#4937cf', '#3d2cb0', '#302489'],
  },
  defaultRadius: 'md',
  fontFamily: '"Manrope Variable", sans-serif',
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <SWRConfig value={{ fetcher: api, shouldRetryOnError: false }}>
        <DatesProvider settings={{ locale: 'ru', firstDayOfWeek: 1 }}>
          <BrowserRouter><App /></BrowserRouter>
        </DatesProvider>
      </SWRConfig>
    </MantineProvider>
  </StrictMode>,
)
