import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { PADDLE_PRICES, paddleTransactionIsPaid, verifyPaddleSignature } from "./paddle.server";

const transaction = {
  id: "txn_01m9b000000000000000000000",
  status: "completed",
  currency_code: "INR",
  custom_data: { orderId: "4f4a8a80-90a7-4a52-945f-c6d90d4e2a80", tier: "student" },
  items: [{ price: { id: PADDLE_PRICES.student } }],
  details: { totals: { total: "5000" } },
};
const expected = { orderId: "4f4a8a80-90a7-4a52-945f-c6d90d4e2a80", tier: "student" as const, amountPaise: 5000 };

describe("Paddle payment verification", () => {
  it("accepts only a completed transaction for the exact order, price and ₹50 amount", () => {
    expect(paddleTransactionIsPaid(transaction, expected)).toBe(true);
    expect(paddleTransactionIsPaid({ ...transaction, status: "ready" }, expected)).toBe(false);
    expect(paddleTransactionIsPaid({ ...transaction, details: { totals: { total: "100" } } }, expected)).toBe(false);
    expect(paddleTransactionIsPaid({ ...transaction, custom_data: { ...transaction.custom_data, orderId: "another-order" } }, expected)).toBe(false);
  });

  it("verifies Paddle's signed raw payload and rejects tampering", () => {
    const body = JSON.stringify({ event_type: "transaction.completed", data: { id: transaction.id } });
    const timestamp = 1_800_000_000;
    const secret = "webhook-test-fixture";
    const h1 = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
    const header = `ts=${timestamp};h1=${h1}`;
    expect(verifyPaddleSignature(body, header, secret, timestamp * 1000)).toBe(true);
    expect(verifyPaddleSignature(`${body} `, header, secret, timestamp * 1000)).toBe(false);
    expect(verifyPaddleSignature(body, header, secret, timestamp * 1000 + 6000)).toBe(false);
  });
});
