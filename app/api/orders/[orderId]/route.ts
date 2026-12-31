import { errorResponse, jsonResponse, getPayment } from "@/lib/payment-backend";

type RouteContext = { params: Promise<{ orderId: string }> };
export const runtime = "nodejs";

export async function GET(request: Request, context: RouteContext) {
  try {
    const { orderId } = await context.params;
    return jsonResponse(await getPayment(request, orderId, "order"));
  } catch (error) {
    return errorResponse(error);
  }
}
