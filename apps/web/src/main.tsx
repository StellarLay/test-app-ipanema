import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider, createTheme } from '@mantine/core'
import { BrowserRouter } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { api } from './libs/api'
import { App } from './pages/$root'
import './index.css'

const theme = createTheme({
  primaryColor: 'teal',
  defaultRadius: 'md',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <SWRConfig value={{ fetcher: api, shouldRetryOnError: false }}>
        <BrowserRouter><App /></BrowserRouter>
      </SWRConfig>
    </MantineProvider>
  </StrictMode>,
)
