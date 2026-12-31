import { errorResponse, jsonResponse, queryPayment } from "@/lib/payment-backend";

export const runtime = "nodejs";

async function handle(request: Request) {
  try {
    return jsonResponse(await queryPayment(request, "qrush"));
  } catch (error) {
    return errorResponse(error);
  }
}

export const POST = handle;
