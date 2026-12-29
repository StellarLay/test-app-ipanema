import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import scalar from '@scalar/fastify-api-reference'
import { openApiSchemas } from './schemas.js'

/** Scalar отдаёт интерфейс и OpenAPI локально. В спецификацию попадают только подключённые контроллеры. */
export async function registerReference(app: NestFastifyApplication) {
  const config = new DocumentBuilder()
    .setTitle('Ipanema · API бронирования')
    .setVersion('1.0.0')
    .setOpenAPIVersion('3.1.0')
    .setDescription(
      [
        '## Быстрый старт',
        '1. В деморежиме выполните **POST /api/auth** с номером администратора `+79000000001` и кодом `0000`. Браузер сохранит cookie сессии.',
        '2. Откройте **GET /api/companies/{companyId}/calendar**. В примерах указаны ID студии Ipanema и завтрашняя дата.',
        '3. Для **POST /api/companies/{companyId}/bookings** проверьте свободный интервал. Для следующей заявки замените `Idempotency-Key` на новый UUID. При повторе той же заявки сохраните ключ.',
        '**Время** — минуты от полуночи по Москве, шаг 30 минут. **Тарифы** — рубли в час. Суммы бронирований и отчётов — копейки.',
      ].join('\n\n'),
    )
    .addCookieAuth(
      'session',
      { type: 'apiKey', description: 'HttpOnly-cookie после входа через POST /api/auth.' },
      'session',
    )
    .addTag('Сессия')
    .addTag('Компании и залы')
    .addTag('Бронирования')
    .addTag('Локации и скидки')
    .addTag('Аналитика')
    .addTag('Интеграции')
    .build()
  const document = SwaggerModule.createDocument(app, config, {
    autoTagControllers: false,
    operationIdFactory: (controller, method) => controller.replace('Controller', '') + '_' + method,
  })
  document.components = { ...document.components, schemas: openApiSchemas() }
  await app.register(scalar, {
    routePrefix: '/api',
    configuration: {
      content: document,
      pageTitle: 'Ipanema · Документация API',
      theme: 'default',
      showDeveloperTools: 'never',
      hideOpenInAiLinks: true,
      hideClientButton: true,
      hideModels: false,
      defaultHttpClient: { targetKey: 'shell', clientKey: 'curl' },
      customCss: `
        .scalar-app .light-mode, .scalar-app.light-mode {
          --scalar-color-accent: #5847e8;
          --scalar-background-2: #f5f6fb;
        }
        .scalar-app .dark-mode, .scalar-app.dark-mode { --scalar-color-accent: #a9a0ff; }
        .scalar-app { --scalar-radius: 6px; }
      `,
    },
  })
}
