import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { answerClubFaq } from "@/lib/ai-faq";
import { requireAuth } from "@/lib/auth";

const faqSchema = z.object({
  question: z.string().trim().min(2).max(600),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = faqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const reply = await answerClubFaq(parsed.data.question);
    return NextResponse.json(reply);
  } catch (err) {
    console.error("Club FAQ error:", err);
    return NextResponse.json(
      { error: "Failed to answer FAQ question" },
      { status: 500 }
    );
  }
}
