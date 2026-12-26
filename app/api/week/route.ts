import { ok } from "@/lib/http";
import { getWeek } from "@/lib/week";
export const dynamic = "force-dynamic";
export const GET = () => ok({ week: getWeek() });
