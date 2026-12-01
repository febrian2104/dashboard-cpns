import { getFormations, sourceError } from "@/lib/sscasn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const { rows, meta } = await getFormations();
    const data = rows.map(
      ({ education, description, ageMin, ageMax, requirements, ...summary }) =>
        summary,
    );
    return Response.json(
      { data, meta },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return sourceError();
  }
}
