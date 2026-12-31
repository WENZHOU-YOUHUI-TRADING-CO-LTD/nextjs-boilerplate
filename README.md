This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## 支付 API（仅模拟）

当前 API 是仅供本地开发检查的模拟实现：订单保存在当前 Node.js 进程内存中，重启或切换 Vercel 实例后不会保留；不会调用 ChiCha，不会创建真实收款链接，也不会确认真实付款。未提供已核实的 ChiCha RSA 签名、请求/响应与回调规范，因此没有开放 webhook 或 live 模式。

管理接口使用 `x-admin-api-key` 请求头。`ADMIN_API_KEY` 未设置或少于 32 个字符时，接口会 fail-closed 并返回 `503`。本轮未添加环境变量、数据库、迁移或部署设置。

- `GET /api/health` — 公开健康检查，明确报告 mock 模式。
- `POST /api/qrush/create`、`POST /api/walletpay/create` — 创建内存中的模拟订单。
- `POST /api/qrush/query`、`POST /api/qrush/apiQuery`、`POST /api/walletpay/query` — 查询模拟订单。
- `GET /api/orders`、`GET /api/orders/:orderId`、`GET /api/events/:orderId` — 查询模拟记录。


## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
