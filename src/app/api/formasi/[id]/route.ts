import { getFormations, sourceError } from "@/lib/sscasn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const { rows, meta } = await getFormations();
    const data = rows.find((row) => row.id === id);
    if (!data)
      return Response.json(
        { error: "Formasi tidak ditemukan di data saat ini." },
        { status: 404 },
      );
    return Response.json(
      { data, meta },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return sourceError();
  }
}
