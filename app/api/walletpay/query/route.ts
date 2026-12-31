import { errorResponse, jsonResponse, queryPayment } from "@/lib/payment-backend";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    return jsonResponse(await queryPayment(request, "walletpay"));
  } catch (error) {
    return errorResponse(error);
  }
}
