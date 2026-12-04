import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdatePasswordSchema } from "@/lib/validations/auth";

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = UpdatePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user || !user.password) {
      return apiError("Password authentication is not configured for this account", 400);
    }

    const matches = await bcrypt.compare(
      parsed.data.currentPassword,
      user.password
    );
    if (!matches) {
      return apiError("Current password is incorrect", 400);
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await db.user.update({
      where: { id: userId },
      data: { password: newHash },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/profile/password", err);
  }
}
