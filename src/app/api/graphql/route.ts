import { NextResponse } from "next/server";
import { fallbackBuildSequence } from "@/lib/data/build-sequence";

export async function POST(request: Request) {
  let body: { query?: string; variables?: { projectId?: string } };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: [{ message: "Invalid JSON body." }] }, { status: 400 });
  }

  if (!body.query?.includes("buildingBuildSequence")) {
    return NextResponse.json(
      { errors: [{ message: "Unsupported query. Expected buildingBuildSequence." }] },
      { status: 400 },
    );
  }

  const projectId = body.variables?.projectId?.trim();
  const sequence = projectId
    ? {
        ...fallbackBuildSequence,
        projectId,
        projectName: `${projectId} (sample sequence)`,
      }
    : fallbackBuildSequence;

  return NextResponse.json({ data: { buildingBuildSequence: sequence } });
}
