import { createPayment, errorResponse, jsonResponse } from "@/lib/payment-backend";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const result = await createPayment(request, "walletpay");
    return jsonResponse(result.order, result.created ? 201 : 200);
  } catch (error) {
    return errorResponse(error);
  }
}
