import { errorResponse, jsonResponse, listPayments } from "@/lib/payment-backend";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    return jsonResponse({ items: await listPayments(request) });
  } catch (error) {
    return errorResponse(error);
  }
}
